-- #2800, punkt 1 og 2: to vilkår for godkjenneren har ett hjem hver, som
-- `koe_sikkerhet.aktivt_prosjekt` og `aktivt_medlemskap` (arbeidsvalget 08.12 i #2765).
--
-- - Sidevilkåret, at konteksten har ingen side eller byggherresiden, står i
--   `koe_sikkerhet.godkjennerside`. `godkjenner`, `handling_skriver`, `handling_synlig` og
--   `koe_api.registrer_godkjenningshandling` leser det der.
-- - At personen har en fersk rolle, står i `koe.fersk_fullmakt`: kopien er under 24 timer
--   gammel, rollen er registrert av driften og tenanten er godkjent (GFK-U10).
--   `koe_api.godkjenningskjede` og `registrer_godkjenningshandling` leser den.
--
-- Policyen binder predikatene, så predikatene som leser de tre funksjonene direkte eller
-- gjennom en annen, tas ut av policyen og legges inn igjen. Funksjonene utenom de tre er
-- som i katalogen før denne fila.

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  DROP BLOCK PREDICATE ON koe.godkjenningshandling AFTER INSERT,
  DROP FILTER PREDICATE ON koe.godkjenningshandling,
  DROP FILTER PREDICATE ON koe.godkjenningspakke,
  DROP FILTER PREDICATE ON koe.godkjenningssteg,
  DROP FILTER PREDICATE ON koe.hendelse,
  DROP FILTER PREDICATE ON koe.jobb,
  DROP FILTER PREDICATE ON koe.leveringskvittering,
  DROP FILTER PREDICATE ON koe.leveringsoppdrag,
  DROP FILTER PREDICATE ON koe.sak_kode,
  DROP FILTER PREDICATE ON koe.sak_metadata,
  DROP FILTER PREDICATE ON koe.vedlegg,
  DROP FILTER PREDICATE ON koe.brevdokument;
GO

DROP FUNCTION koe_sikkerhet.vedlegg_synlig_for_godkjenner;

DROP FUNCTION koe_sikkerhet.sak_synlig_eller_grenseoppslag;

DROP FUNCTION koe_sikkerhet.sak_synlig;

DROP FUNCTION koe_sikkerhet.pakke_synlig_eller_oppslag;

DROP FUNCTION koe_sikkerhet.oppdrag_synlig;

DROP FUNCTION koe_sikkerhet.leveringskvittering_synlig;

DROP FUNCTION koe_sikkerhet.handling_synlig_eller_oppslag;

DROP FUNCTION koe_sikkerhet.handling_synlig;

DROP FUNCTION koe_sikkerhet.pakke_synlig;

DROP FUNCTION koe_sikkerhet.handling_skriver;

DROP FUNCTION koe_sikkerhet.godkjenner_i_sak;

DROP FUNCTION koe_sikkerhet.godkjenner;

GO

-- Sidevilkåret for godkjenneren (GFK-U9): konteksten har ingen side, som når godkjenneren
-- når pakken uten medlemskap, eller byggherresiden. Lest som `nvarchar(2)` ville `BHX` bli
-- `BH`, så lengden prøves også (#829 punkt 1).
CREATE FUNCTION koe_sikkerhet.godkjennerside()
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang
 WHERE SESSION_CONTEXT(N'koe_side') IS NULL
    OR (TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000)) = N'BH'
        AND DATALENGTH(TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000))) = 4);
GO

-- Aktøren i konteksten er godkjenner i et steg i den åpne pakken i prosjektet.
CREATE FUNCTION koe_sikkerhet.godkjenner(@prosjekt_id nvarchar(100), @pakke_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang
  FROM koe.godkjenningssteg s
  CROSS APPLY koe_sikkerhet.aktivt_prosjekt(s.prosjekt_id) p
 WHERE s.pakke_id = @pakke_id
   AND s.prosjekt_id = @prosjekt_id
   AND s.prosjekt_id = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000))
   AND DATALENGTH(s.prosjekt_id) = DATALENGTH(TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000)))
   AND s.godkjenner_id = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)
   AND TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) = CURRENT_TRANSACTION_ID()
   AND EXISTS (SELECT 1 FROM koe_sikkerhet.godkjennerside())
   AND NOT EXISTS (SELECT 1 FROM koe.godkjenningshandling h
                    WHERE h.pakke_id = s.pakke_id AND h.handling <> N'godkjent')
   AND EXISTS (SELECT 1 FROM koe.godkjenningssteg u
                WHERE u.pakke_id = s.pakke_id
                  AND NOT EXISTS (SELECT 1 FROM koe.godkjenningshandling h
                                   WHERE h.pakke_id = u.pakke_id AND h.steg = u.steg AND h.handling = N'godkjent'));
GO

-- Aktøren i konteksten er godkjenner i en åpen pakke i saken, som i `sak_synlig`.
CREATE FUNCTION koe_sikkerhet.godkjenner_i_sak(@prosjekt_id nvarchar(100), @sak_id nvarchar(36))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT g.tilgang
  FROM koe.godkjenningspakke p
 CROSS APPLY koe_sikkerhet.godkjenner(p.prosjekt_id, p.pakke_id) g
 WHERE p.sak_id = @sak_id
   AND DATALENGTH(p.sak_id) = DATALENGTH(@sak_id)
   AND p.prosjekt_id = @prosjekt_id;
GO

-- En godkjenning eller retur fra godkjenneren i steget. Trekkingen er teamets: den har
-- ikke noe steg, så den slipper bare gjennom `skriver`.
CREATE FUNCTION koe_sikkerhet.handling_skriver(
  @prosjekt_id nvarchar(100), @pakke_id uniqueidentifier, @steg tinyint,
  @aktor_id uniqueidentifier, @aktor_rolle nvarchar(2), @aktor_team_id nvarchar(32))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.skriver(@prosjekt_id, @aktor_id, @aktor_rolle, @aktor_team_id, 1)
UNION ALL
SELECT 1 AS tilgang
  FROM koe.godkjenningssteg s
  CROSS APPLY koe_sikkerhet.aktivt_prosjekt(s.prosjekt_id) p
 WHERE s.pakke_id = @pakke_id
   AND s.steg = @steg
   AND s.godkjenner_id = @aktor_id
   AND s.aktor_team_id = @aktor_team_id
   AND s.prosjekt_id = @prosjekt_id
   AND s.prosjekt_id = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000))
   AND DATALENGTH(s.prosjekt_id) = DATALENGTH(TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000)))
   AND @aktor_id = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)
   AND @aktor_rolle = N'BH'
   AND TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) = CURRENT_TRANSACTION_ID()
   AND EXISTS (SELECT 1 FROM koe_sikkerhet.godkjennerside());
GO

-- Pakken og stegene: teamet som laget pakken, og godkjenneren mens pakken er åpen.
CREATE FUNCTION koe_sikkerhet.pakke_synlig(
  @prosjekt_id nvarchar(100), @aktor_team_id nvarchar(32), @pakke_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.notat_synlig(@prosjekt_id, @aktor_team_id)
UNION ALL
SELECT tilgang FROM koe_sikkerhet.godkjenner(@prosjekt_id, @pakke_id);
GO

-- Handlingene: som pakken, og godkjennerens egen handling også etter at pakken er lukket,
-- i et aktivt prosjekt og ikke på entreprenørsiden.
CREATE FUNCTION koe_sikkerhet.handling_synlig(
  @prosjekt_id nvarchar(100), @aktor_team_id nvarchar(32), @pakke_id uniqueidentifier,
  @aktor_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.pakke_synlig(@prosjekt_id, @aktor_team_id, @pakke_id)
UNION ALL
SELECT 1 AS tilgang
  FROM koe_sikkerhet.aktivt_prosjekt(@prosjekt_id) p
 WHERE @aktor_id = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)
   AND @prosjekt_id = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000))
   AND DATALENGTH(@prosjekt_id) = DATALENGTH(TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000)))
   AND TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) = CURRENT_TRANSACTION_ID()
   AND EXISTS (SELECT 1 FROM koe_sikkerhet.godkjennerside());
GO

CREATE FUNCTION koe_sikkerhet.handling_synlig_eller_oppslag(
  @prosjekt_id nvarchar(100), @aktor_team_id nvarchar(32), @pakke_id uniqueidentifier,
  @aktor_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.handling_synlig(@prosjekt_id, @aktor_team_id, @pakke_id, @aktor_id)
UNION ALL
SELECT tilgang FROM koe_sikkerhet.godkjenneroppslag(@prosjekt_id);
GO

CREATE FUNCTION koe_sikkerhet.leveringskvittering_synlig(
  @prosjekt_id nvarchar(100), @leveringsoppdrag_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.jobbkjoerer_eller_medlem(@prosjekt_id)
UNION ALL
SELECT g.tilgang
  FROM koe.leveringsoppdrag o
 CROSS APPLY koe_sikkerhet.godkjenner_i_sak(o.prosjekt_id, o.sak_id) g
 WHERE o.id = @leveringsoppdrag_id
   AND o.prosjekt_id = @prosjekt_id;
GO

CREATE FUNCTION koe_sikkerhet.oppdrag_synlig(@prosjekt_id nvarchar(100), @sak_id nvarchar(36))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.jobbkjoerer_eller_medlem(@prosjekt_id)
UNION ALL
SELECT tilgang FROM koe_sikkerhet.godkjenner_i_sak(@prosjekt_id, @sak_id);
GO

CREATE FUNCTION koe_sikkerhet.pakke_synlig_eller_oppslag(
  @prosjekt_id nvarchar(100), @aktor_team_id nvarchar(32), @pakke_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.pakke_synlig(@prosjekt_id, @aktor_team_id, @pakke_id)
UNION ALL
SELECT tilgang FROM koe_sikkerhet.godkjenneroppslag(@prosjekt_id);
GO

-- Som i `20261020190000_godkjenner_tilgang.sql`.
CREATE FUNCTION koe_sikkerhet.sak_synlig(@prosjekt_id nvarchar(100), @sak_id nvarchar(36))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.medlem(@prosjekt_id)
UNION ALL
SELECT g.tilgang
  FROM koe.godkjenningspakke p
 CROSS APPLY koe_sikkerhet.godkjenner(p.prosjekt_id, p.pakke_id) g
 WHERE p.sak_id = @sak_id
   AND DATALENGTH(p.sak_id) = DATALENGTH(@sak_id)
   AND p.prosjekt_id = @prosjekt_id;
GO

CREATE FUNCTION koe_sikkerhet.sak_synlig_eller_grenseoppslag(@prosjekt_id nvarchar(100), @sak_id nvarchar(36))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.sak_synlig(@prosjekt_id, @sak_id)
UNION ALL
SELECT tilgang FROM koe_sikkerhet.grenseoppslag(@prosjekt_id);
GO

-- Bare et vedlegg som er bundet til en hendelse, er sendt; utkastene er teamets.
CREATE FUNCTION koe_sikkerhet.vedlegg_synlig_for_godkjenner(
  @prosjekt_id nvarchar(100), @lastet_opp_team nvarchar(32), @bundet_av_event_id nvarchar(36),
  @sak_id nvarchar(36))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.vedlegg_synlig(@prosjekt_id, @lastet_opp_team, @bundet_av_event_id)
UNION ALL
SELECT tilgang FROM koe_sikkerhet.godkjenner_i_sak(@prosjekt_id, @sak_id)
 WHERE @bundet_av_event_id IS NOT NULL;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.handling_skriver(prosjekt_id,pakke_id,steg,aktor_id,aktor_rolle,aktor_team_id) ON koe.godkjenningshandling AFTER INSERT,
  ADD FILTER PREDICATE koe_sikkerhet.handling_synlig_eller_oppslag(prosjekt_id,aktor_team_id,pakke_id,aktor_id) ON koe.godkjenningshandling,
  ADD FILTER PREDICATE koe_sikkerhet.pakke_synlig_eller_oppslag(prosjekt_id,aktor_team_id,pakke_id) ON koe.godkjenningspakke,
  ADD FILTER PREDICATE koe_sikkerhet.pakke_synlig_eller_oppslag(prosjekt_id,aktor_team_id,pakke_id) ON koe.godkjenningssteg,
  ADD FILTER PREDICATE koe_sikkerhet.sak_synlig(prosjekt_id,sak_id) ON koe.hendelse,
  ADD FILTER PREDICATE koe_sikkerhet.oppdrag_synlig(prosjekt_id,sak_id) ON koe.jobb,
  ADD FILTER PREDICATE koe_sikkerhet.leveringskvittering_synlig(prosjekt_id,leveringsoppdrag_id) ON koe.leveringskvittering,
  ADD FILTER PREDICATE koe_sikkerhet.oppdrag_synlig(prosjekt_id,sak_id) ON koe.leveringsoppdrag,
  ADD FILTER PREDICATE koe_sikkerhet.sak_synlig(prosjekt_id,sak_id) ON koe.sak_kode,
  ADD FILTER PREDICATE koe_sikkerhet.sak_synlig_eller_grenseoppslag(prosjekt_id,sak_id) ON koe.sak_metadata,
  ADD FILTER PREDICATE koe_sikkerhet.vedlegg_synlig_for_godkjenner(prosjekt_id,lastet_opp_team,bundet_av_event_id,sak_id) ON koe.vedlegg,
  ADD FILTER PREDICATE koe_sikkerhet.leveringskvittering_synlig(prosjekt_id,leveringsoppdrag_id) ON koe.brevdokument;
GO

-- Personen i HR-kopien med fullmakten rollen gir: kopien er under 24 timer gammel, rollen
-- er registrert av driften og tenanten er godkjent (GFK-U10).
CREATE FUNCTION koe.fersk_fullmakt()
RETURNS TABLE AS RETURN
SELECT h.bruker_id, h.tenant_id, h.oid, h.leder_oid, h.rolle, r.grense
  FROM koe.hr_kopi h
  JOIN koe.rolle r ON r.rolle = h.rolle
  JOIN koe.entra_tenant t ON t.tenant_id = h.tenant_id
 WHERE h.hentet >= DATEADD(hour, -24, SYSUTCDATETIME());
GO

-- Som i `20261020171000_hierarki_kjede.sql`, med prosjektet, brukeren og tenanten der
-- kjeden stoppet i meldingen (GFK-U10).
CREATE OR ALTER PROCEDURE koe_api.godkjenningskjede
  @beloep decimal(15, 2), @gulv decimal(15, 2)
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @@TRANCOUNT = 0 OR TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51000, N'Kjeden leses bare i en transaksjon med konteksten satt', 1;
  DECLARE @prosjekt nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000));
  DECLARE @aktor uniqueidentifier = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier);
  IF TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000)) IS DISTINCT FROM N'BH'
     OR NOT EXISTS (SELECT 1 FROM koe_sikkerhet.oppretter(@prosjekt, @aktor))
    THROW 51403, N'Bare byggherrens saksbehandler har en godkjenningskjede', 1;
  IF @gulv IS NULL OR @gulv < 0 OR (@beloep IS NOT NULL AND @beloep <> @gulv)
    THROW 51422, N'Verdien er ugyldig', 1;
  DECLARE @melding nvarchar(2048);
  IF NOT EXISTS (SELECT 1 FROM koe.rolle)
  BEGIN
    SET @melding = CONCAT(N'Driften har ikke registrert roller | prosjekt=', @prosjekt, N'; bruker=',
                          LOWER(CONVERT(nvarchar(36), @aktor)));
    THROW 52070, @melding, 1;
  END

  DECLARE @maal decimal(15, 2) = ISNULL(@beloep, @gulv);
  DECLARE @ledd TABLE (
    nivaa int NOT NULL PRIMARY KEY,
    bruker_id uniqueidentifier NOT NULL UNIQUE,
    tenant_id uniqueidentifier NOT NULL,
    leder_oid uniqueidentifier NULL,
    rolle nvarchar(100) NOT NULL,
    grense decimal(15, 2) NULL
  );
  DECLARE @fersk TABLE (
    bruker_id uniqueidentifier NOT NULL PRIMARY KEY,
    tenant_id uniqueidentifier NOT NULL,
    oid uniqueidentifier NOT NULL,
    leder_oid uniqueidentifier NULL,
    rolle nvarchar(100) NOT NULL,
    grense decimal(15, 2) NULL
  );
  INSERT @fersk
  SELECT bruker_id, tenant_id, oid, leder_oid, rolle, grense FROM koe.fersk_fullmakt();

  INSERT @ledd SELECT 0, bruker_id, tenant_id, leder_oid, rolle, grense FROM @fersk WHERE bruker_id = @aktor;
  IF @@ROWCOUNT = 0
  BEGIN
    -- Tenanten fra kopien, også når raden er gammel eller uten rolle.
    SET @melding = CONCAT(N'Saksbehandleren har ingen rolle i en fersk HR-kopi | prosjekt=', @prosjekt,
                          N'; bruker=', LOWER(CONVERT(nvarchar(36), @aktor)), N'; tenant=',
                          (SELECT LOWER(CONVERT(nvarchar(36), tenant_id)) FROM koe.hr_kopi WHERE bruker_id = @aktor));
    THROW 52071, @melding, 1;
  END

  DECLARE @n int = 0, @grense decimal(15, 2), @leder uniqueidentifier, @tenant uniqueidentifier,
          @bruker uniqueidentifier;
  SELECT @grense = grense FROM @ledd WHERE nivaa = 0;
  IF NOT (@grense IS NULL OR (@beloep IS NOT NULL AND @beloep <= @grense))
  BEGIN
    WHILE 1 = 1
    BEGIN
      SELECT @leder = leder_oid, @tenant = tenant_id, @bruker = bruker_id FROM @ledd WHERE nivaa = @n;
      SET @melding = CONCAT(N' | prosjekt=', @prosjekt, N'; bruker=', LOWER(CONVERT(nvarchar(36), @bruker)),
                            N'; tenant=', LOWER(CONVERT(nvarchar(36), @tenant)), N'; leder_oid=',
                            LOWER(CONVERT(nvarchar(36), @leder)));
      IF @leder IS NULL
      BEGIN
        IF @beloep IS NULL AND @n > 0 AND (@grense IS NULL OR @gulv <= @grense)
          BREAK;
        SET @melding = CONCAT(N'Ingen leder i kjeden har en grense som dekker verdien', @melding);
        THROW 52071, @melding, 1;
      END
      IF EXISTS (SELECT 1 FROM @ledd l JOIN @fersk f ON f.bruker_id = l.bruker_id
                  WHERE f.tenant_id = @tenant AND f.oid = @leder)
      BEGIN
        SET @melding = CONCAT(N'Kjeden går i ring', @melding);
        THROW 52071, @melding, 1;
      END
      SET @n += 1;
      INSERT @ledd SELECT @n, bruker_id, tenant_id, leder_oid, rolle, grense
        FROM @fersk WHERE tenant_id = @tenant AND oid = @leder;
      IF @@ROWCOUNT = 0
      BEGIN
        SET @melding = CONCAT(N'En leder i kjeden har ingen rolle i en fersk HR-kopi', @melding);
        THROW 52071, @melding, 1;
      END
      SELECT @grense = grense FROM @ledd WHERE nivaa = @n;
      IF @beloep IS NOT NULL AND (@grense IS NULL OR @maal <= @grense)
        BREAK;
    END
  END

  SELECT nivaa AS steg, LOWER(CONVERT(nvarchar(36), bruker_id)) AS godkjenner_id, rolle, grense
    FROM @ledd WHERE nivaa >= 1 ORDER BY nivaa;
END
GO

-- Som i `20261020171000_hierarki_kjede.sql`, men godkjenningen og returen krever ikke
-- teamet: godkjenneren i steget når pakken gjennom `koe_sikkerhet.godkjenner` (GFK-U9).
-- Handlingen lagres med pakkens team. Trekkingen krever fortsatt teamet som laget
-- pakken (B-04 punkt 3).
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

  DECLARE @maal decimal(15, 2), @pakketeam nvarchar(32);
  SELECT @maal = ISNULL(verdi_beloep, verdi_gulv), @pakketeam = aktor_team_id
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

  DECLARE @tittel nvarchar(200), @grense decimal(15, 2), @ubegrenset bit;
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
    IF @handling = N'godkjent'
    BEGIN
      SELECT @tittel = rolle, @grense = grense, @ubegrenset = IIF(grense IS NULL, 1, 0)
        FROM koe.fersk_fullmakt() WHERE bruker_id = @aktor;
      IF @tittel IS NULL
        THROW 52072, N'Du har ingen rolle i en fersk HR-kopi, så pakken må lages på nytt', 1;
      IF @ubegrenset = 0 AND @grense < @maal
         AND @steg = (SELECT MAX(steg) FROM koe.godkjenningssteg WHERE pakke_id = @pakke_id)
        THROW 52072, N'Grensen din dekker ikke lenger verdien, så pakken må lages på nytt', 1;
    END
  END
  ELSE
    THROW 51422, N'Ukjent handling', 1;

  INSERT koe.godkjenningshandling (pakke_id, loepenr, prosjekt_id, handling, steg, aktor_id, aktor_rolle,
                                   aktor_team_id, fullmakt_tittel, fullmakt_grense, fullmakt_ubegrenset, begrunnelse)
  SELECT @pakke_id, ISNULL(MAX(loepenr), 0) + 1, @prosjekt, @handling, @steg, @aktor, N'BH', @pakketeam,
         @tittel, @grense, @ubegrenset, @begrunnelse
    FROM koe.godkjenningshandling WHERE pakke_id = @pakke_id;
END
GO
