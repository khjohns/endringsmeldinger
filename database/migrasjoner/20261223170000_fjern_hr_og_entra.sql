-- Catenda er den eneste innloggingen i løsningen, og HR-dataene brukes ikke (GFK-U34, #3197).
-- `koe.tilgangslogg` beholder hendelsene og kolonnen for Entra og HR, for loggen kan ikke endres.

DROP PROCEDURE koe_api.synkroniser_hr, koe_api.stillingstitler, koe_api.entra_identitet;
DROP PROCEDURE koe_drift.registrer_entra_identitet, koe_drift.koble_catenda_identitet,
  koe_drift.sett_rolle, koe_drift.fjern_rolle, koe_drift.sett_stillingstittel, koe_drift.fjern_stillingstittel;
GO

-- Saksbehandleren velger godkjenneren (GFK-U34 punkt 1 og 3). Teamet på byggherrens side
-- slås opp i Catenda, så basen prøver bare medlemskapet.
CREATE OR ALTER PROCEDURE koe_api.lag_godkjenningspakke
  @pakke_id uniqueidentifier, @sak_id nvarchar(36), @forrige_pakke_id uniqueidentifier,
  @brev nvarchar(max), @fullmaktsgrunnlag nvarchar(max), @beloep decimal(15, 2), @gulv decimal(15, 2),
  @godkjenner_id uniqueidentifier
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @@TRANCOUNT = 0 OR TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51000, N'Pakken lagres bare i en transaksjon med konteksten satt', 1;
  DECLARE @prosjekt nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000));
  DECLARE @aktor uniqueidentifier = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier);
  DECLARE @team nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_team') AS nvarchar(4000));
  IF @team IS NULL
    THROW 51403, N'Uten entydig team lagres ingen godkjenningspakke', 1;
  IF TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000)) IS DISTINCT FROM N'BH'
    THROW 51403, N'Bare byggherren lager en godkjenningspakke', 1;
  IF NOT EXISTS (SELECT 1 FROM koe_sikkerhet.oppretter(@prosjekt, @aktor))
    THROW 51403, N'Bare byggherrens saksbehandler lager en godkjenningspakke', 1;
  IF @gulv IS NULL OR @gulv < 0 OR (@beloep IS NOT NULL AND @beloep <> @gulv)
    THROW 51422, N'Verdien er ugyldig', 1;
  IF @godkjenner_id IS NULL OR @godkjenner_id = @aktor
    THROW 51422, N'Godkjenneren må være en annen enn saksbehandleren', 1;
  IF NOT EXISTS (SELECT 1 FROM koe.sak_metadata WHERE sak_id = @sak_id AND prosjekt_id = @prosjekt)
    THROW 51403, N'Ukjent sak', 1;
  EXEC koe_api.krev_aktiv_kontrakt @prosjekt;
  -- Låsen på saken i indeksen hindrer at to pakker lages samtidig. Den tas i en egen
  -- setning, så kontrollen etter leser det en samtidig pakke skrev, også med
  -- READ_COMMITTED_SNAPSHOT. En åpen pakke i et annet team stopper ikke denne.
  DECLARE @laas int;
  SELECT @laas = COUNT(*) FROM koe.godkjenningspakke WITH (UPDLOCK, HOLDLOCK, INDEX (godkjenningspakke_sak_id))
   WHERE sak_id = @sak_id;
  IF EXISTS (
       SELECT 1 FROM koe.godkjenningspakke p
        WHERE p.sak_id = @sak_id AND p.aktor_team_id = @team
          AND NOT EXISTS (SELECT 1 FROM koe.godkjenningshandling h
                           WHERE h.pakke_id = p.pakke_id AND h.handling <> N'godkjent')
          AND EXISTS (SELECT 1 FROM koe.godkjenningssteg s
                       WHERE s.pakke_id = p.pakke_id AND NOT EXISTS (
                         SELECT 1 FROM koe.godkjenningshandling h
                          WHERE h.pakke_id = s.pakke_id AND h.steg = s.steg AND h.handling = N'godkjent')))
    THROW 51409, N'Teamet har en åpen pakke i saken', 1;
  IF @forrige_pakke_id IS NOT NULL AND EXISTS (
       SELECT 1 FROM koe.godkjenningspakke WHERE forrige_pakke_id = @forrige_pakke_id)
    THROW 51409, N'Den forrige pakken er alt erstattet', 1;
  IF @forrige_pakke_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM koe.godkjenningspakke p
         JOIN koe.godkjenningshandling h ON h.pakke_id = p.pakke_id AND h.handling <> N'godkjent'
        WHERE p.pakke_id = @forrige_pakke_id AND p.sak_id = @sak_id AND p.aktor_team_id = @team)
    THROW 51409, N'Den forrige pakken er ikke returnert eller trukket i saken', 1;

  IF NOT EXISTS (SELECT 1 FROM koe_sikkerhet.aktivt_medlemskap(@prosjekt, @godkjenner_id) WHERE viewer_override = 0)
    THROW 51422, N'Godkjenneren er ikke medlem av prosjektet', 1;

  INSERT koe.godkjenningspakke (pakke_id, prosjekt_id, sak_id, forrige_pakke_id, aktor_id, aktor_rolle,
                                aktor_team_id, brev, fullmaktsgrunnlag, verdi_beloep, verdi_gulv)
  VALUES (@pakke_id, @prosjekt, @sak_id, @forrige_pakke_id, @aktor, N'BH', @team, @brev, @fullmaktsgrunnlag,
          @beloep, @gulv);
  INSERT koe.godkjenningssteg (pakke_id, prosjekt_id, aktor_team_id, steg, godkjenner_id)
  VALUES (@pakke_id, @prosjekt, @team, 1, @godkjenner_id);
END
GO

-- Godkjenneren må fortsatt være medlem når pakken godkjennes eller returneres (GFK-U34 punkt 3).
CREATE OR ALTER PROCEDURE koe_api.registrer_godkjenningshandling
  @pakke_id uniqueidentifier, @handling nvarchar(20), @begrunnelse nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @@TRANCOUNT = 0 OR TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51000, N'Handlingen lagres bare i en transaksjon med konteksten satt', 1;
  DECLARE @prosjekt nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000));
  DECLARE @aktor uniqueidentifier = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier);
  DECLARE @team nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_team') AS nvarchar(4000));
  DECLARE @side nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000));
  IF NOT EXISTS (SELECT 1 FROM koe_sikkerhet.godkjennerside())
    THROW 51403, N'Ukjent pakke', 1;

  EXEC koe_api.krev_aktiv_kontrakt @prosjekt;
  DECLARE @pakketeam nvarchar(32);
  SELECT @pakketeam = aktor_team_id
    FROM koe.godkjenningspakke WITH (UPDLOCK, HOLDLOCK)
   WHERE pakke_id = @pakke_id AND prosjekt_id = @prosjekt;
  IF @@ROWCOUNT = 0
    THROW 51403, N'Ukjent pakke', 1;
  IF EXISTS (SELECT 1 FROM koe.godkjenningshandling WHERE pakke_id = @pakke_id AND handling <> N'godkjent')
    THROW 51409, N'Pakken er returnert eller trukket', 1;

  DECLARE @steg tinyint, @godkjenner uniqueidentifier;
  SELECT TOP (1) @steg = s.steg, @godkjenner = s.godkjenner_id
    FROM koe.godkjenningssteg s
   WHERE s.pakke_id = @pakke_id
     AND NOT EXISTS (SELECT 1 FROM koe.godkjenningshandling h
                      WHERE h.pakke_id = s.pakke_id AND h.steg = s.steg AND h.handling = N'godkjent')
   ORDER BY s.steg;

  IF @handling = N'trukket'
  BEGIN
    IF @side IS NULL OR @team IS NULL OR @team <> @pakketeam OR DATALENGTH(@team) <> DATALENGTH(@pakketeam)
      THROW 51403, N'Bare teamet som laget pakken, kan trekke den', 1;
    SET @steg = NULL;
  END
  ELSE IF @handling IN (N'godkjent', N'returnert')
  BEGIN
    IF @steg IS NULL
      THROW 51409, N'Pakken er godkjent i alle steg', 1;
    IF @aktor IS DISTINCT FROM @godkjenner
      THROW 51403, N'Pakken venter ikke på deg', 1;
    IF NOT EXISTS (SELECT 1 FROM koe_sikkerhet.aktivt_medlemskap(@prosjekt, @aktor) WHERE viewer_override = 0)
      THROW 52072, N'Du er ikke lenger medlem av prosjektet, så teamet må trekke pakken og lage en ny', 1;
  END
  ELSE
    THROW 51422, N'Ukjent handling', 1;

  INSERT koe.godkjenningshandling (pakke_id, loepenr, prosjekt_id, handling, steg, aktor_id, aktor_rolle,
                                   aktor_team_id, begrunnelse)
  SELECT @pakke_id, ISNULL(MAX(loepenr), 0) + 1, @prosjekt, @handling, @steg, @aktor, N'BH', @pakketeam,
         @begrunnelse
    FROM koe.godkjenningshandling WHERE pakke_id = @pakke_id;
END
GO

DROP PROCEDURE koe_api.godkjenningskjede;
DROP FUNCTION koe.fersk_fullmakt;
DROP TABLE koe.hr_kopi;
DROP TABLE koe.stillingstittel;
DROP TABLE koe.rolle;
DROP TABLE koe.entra_tenant;

ALTER TABLE koe.godkjenningshandling DROP CONSTRAINT godkjenningshandling_fryst;
ALTER TABLE koe.godkjenningshandling DROP COLUMN fullmakt_tittel, fullmakt_grense, fullmakt_ubegrenset;
ALTER TABLE koe.godkjenningshandling ADD CONSTRAINT godkjenningshandling_godkjent_steg
  CHECK (handling <> N'godkjent' OR steg IS NOT NULL);
GO

-- Har brukeren også en Catenda-identitet, slettes bare Entra-identiteten. Ellers slettes brukeren
-- også, så personen får én brukerrad ved innlogging med Catenda. Fremmednøklene avgjør om noe
-- viser til brukeren, fordi radsikkerheten skjuler radene for en lesing herfra.
DECLARE @bare_entra TABLE (id uniqueidentifier NOT NULL PRIMARY KEY);
INSERT @bare_entra
SELECT DISTINCT user_id FROM koe.app_identities e
 WHERE provider = N'entra'
   AND NOT EXISTS (SELECT 1 FROM koe.app_identities c WHERE c.user_id = e.user_id AND c.provider = N'catenda');
DELETE s FROM koe.app_sessions s
 WHERE EXISTS (SELECT 1 FROM koe.app_identities i WHERE i.user_id = s.user_id AND i.provider = N'entra');
DISABLE TRIGGER koe.app_identities_uforanderlig ON koe.app_identities;
DELETE koe.app_identities WHERE provider = N'entra';
ENABLE TRIGGER koe.app_identities_uforanderlig ON koe.app_identities;
BEGIN TRY
  DELETE koe.app_users WHERE id IN (SELECT id FROM @bare_entra);
END TRY
BEGIN CATCH
  IF ERROR_NUMBER() = 547
    THROW 52101, N'En bruker med bare en Entra-identitet er vist til fra rader som skal bestå. Ingenting i filen er anvendt. Avklar hvem brukeren er i Catenda før filen kjøres igjen (#3197)', 1;
  THROW;
END CATCH;
ALTER TABLE koe.app_identities DROP CONSTRAINT app_identities_entra_form;
ALTER TABLE koe.app_identities DROP CONSTRAINT app_identities_provider;
ALTER TABLE koe.app_identities ADD CONSTRAINT app_identities_provider CHECK (provider = N'catenda');
GO

CREATE OR ALTER TRIGGER koe.app_identities_uforanderlig ON koe.app_identities INSTEAD OF UPDATE, DELETE AS
  THROW 51001, N'En identitet endres ikke', 1;
GO

CREATE OR ALTER PROCEDURE koe_api.opprett_sesjon
  @token_hash nvarchar(4000), @bruker uniqueidentifier, @csrf_token nvarchar(4000),
  @levetid int, @inaktivitet int,
  @utloeper datetime2(3) OUTPUT,
  @innlogging varchar(40) = NULL,
  @gammel_hash nvarchar(64) = NULL,
  @korrelasjon uniqueidentifier = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF koe.er_hash(@token_hash) = 0
    THROW 52050, N'Sesjonstokenet er ikke en SHA-256 i små heksadesimale tegn', 1;
  IF @csrf_token IS NULL OR DATALENGTH(@csrf_token) < 64 OR DATALENGTH(@csrf_token) > 256
    OR @csrf_token COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^-A-Za-z0-9_]%'
    THROW 52053, N'CSRF-tokenet har ikke formen fra token_urlsafe', 1;
  EXEC koe.kontroller_sesjonsvarighet @levetid, @inaktivitet;
  IF @bruker IS NULL OR NOT EXISTS (SELECT 1 FROM koe.app_users WHERE id = @bruker)
    THROW 52051, N'Brukeren finnes ikke', 1;
  DECLARE @naa datetime2(3) = DATETRUNC(millisecond, SYSUTCDATETIME());
  SET @utloeper = DATEADD(second, @inaktivitet, @naa);
  IF @innlogging IS NOT NULL AND (@korrelasjon IS NULL OR
      @innlogging COLLATE Latin1_General_100_BIN2_UTF8 <> 'innlogging_catenda')
    THROW 52069, N'Ugyldig hendelse eller manglende korrelasjon for tilgangsloggen', 1;

  BEGIN TRANSACTION;
  IF @gammel_hash IS NOT NULL
    EXEC koe_api.slett_sesjon @gammel_hash;
  INSERT koe.app_sessions (token_hash, user_id, csrf_token, expires_at, created_at, sist_brukt)
  VALUES (@token_hash, @bruker, @csrf_token, @utloeper, @naa, @naa);
  IF @innlogging IS NOT NULL
    EXEC koe.skriv_tilgangslogg @innlogging, @korrelasjon, @bruker;
  COMMIT;
END
GO

CREATE OR ALTER PROCEDURE koe_api.logg_tilgang
  @hendelse varchar(40),
  @korrelasjon uniqueidentifier,
  @grunn varchar(40) = NULL,
  @aktor uniqueidentifier = NULL,
  @prosjekt nvarchar(100) = NULL,
  @forsoekt_subjekt uniqueidentifier = NULL
AS
BEGIN
  SET NOCOUNT ON;
  IF @hendelse IS NULL OR @hendelse COLLATE Latin1_General_100_BIN2_UTF8 NOT IN
      ('innlogging_catenda', 'autorisasjon') OR @korrelasjon IS NULL
    THROW 52069, N'Ugyldig hendelse eller manglende korrelasjon for tilgangsloggen', 1;
  EXEC koe.skriv_tilgangslogg @hendelse, @korrelasjon, @aktor, @prosjekt,
    @utfall = 'avvist', @grunn = @grunn,
    @forsoekt_subjekt = @forsoekt_subjekt;
END
GO
