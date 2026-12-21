-- Driften kan slå sammen to brukerrader for samme person også når Catenda-brukeren har skrevet
-- noe (#1767, arbeidsvalget 21.12 innenfor svaret i #1002).
--
-- `koe_drift.koble_catenda_identitet` prøver to retninger, i samme transaksjon:
--
-- 1. Catenda-identiteten, medlemskapene og fraværet flyttes til brukeren med Entra-identiteten, og
--    Catenda-brukeren slettes, som før.
-- 2. Er Catenda-brukeren brukt, flyttes Entra-identiteten og HR-kopien til den, og brukeren med
--    Entra-identiteten slettes.
--
-- «Brukt» avgjøres av fremmednøklene mot `koe.app_users`: en rad som viser til brukeren og ikke
-- flyttes, hindrer slettingen (547), også i en tabell som kommer senere. Er begge brukt, avvises
-- koblingen (52029), og ingenting er endret. Ingen rad i journalen endres. Sesjonene til brukeren
-- som slettes, slettes. `@beholdt` er brukeren som står igjen.
--
-- Kolonnene med en bruker-ID uten fremmednøkkel hindrer ikke slettingen: `koe.kvittering` skrives
-- bare med en hendelse fra samme aktør, lesestatusen skal ikke hindre en kobling (#2561), og
-- driftsloggen og tilgangsloggen beholder ID-en slik den var.

-- En identitet endres fortsatt ikke. Unntaket er at `koe_drift.koble_catenda_identitet` sletter den
-- ene identiteten i sesjonskonteksten, nå også en Entra-identitet, i sin egen transaksjon. Bare
-- eieren har rett på tabellen.
CREATE OR ALTER TRIGGER koe.app_identities_uforanderlig ON koe.app_identities INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  IF EXISTS (SELECT 1 FROM inserted)
     OR (SELECT COUNT(*) FROM deleted) <> 1
     OR NOT EXISTS (SELECT 1 FROM deleted
                     WHERE id = TRY_CAST(SESSION_CONTEXT(N'koe_flytt_identitet') AS uniqueidentifier))
     OR TRY_CAST(SESSION_CONTEXT(N'koe_flytt_transaksjon') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51001, N'En identitet endres ikke', 1;
  DELETE koe.app_identities WHERE id = (SELECT id FROM deleted);
END
GO

CREATE OR ALTER PROCEDURE koe_drift.koble_catenda_identitet
  @subjekt nvarchar(400), @bruker uniqueidentifier, @beholdt uniqueidentifier = NULL OUTPUT
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  SET @beholdt = NULL;
  IF @subjekt IS NULL OR DATALENGTH(@subjekt) <> 64 OR @subjekt COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^0-9a-f]%'
    THROW 52022, N'Subjektet er ikke normalisert', 1;
  BEGIN TRANSACTION;
  IF NOT EXISTS (SELECT 1 FROM koe.app_identities WITH (UPDLOCK, HOLDLOCK)
                  WHERE user_id = @bruker AND provider = N'entra')
    THROW 52027, N'Brukeren har ingen Entra-identitet', 1;
  IF EXISTS (SELECT 1 FROM koe.app_identities WITH (UPDLOCK, HOLDLOCK)
              WHERE user_id = @bruker AND provider = N'catenda' AND subject <> @subjekt)
    THROW 52028, N'Brukeren har en annen Catenda-identitet', 1;
  DECLARE @identitet uniqueidentifier, @annen uniqueidentifier, @drift sysname = ORIGINAL_LOGIN();
  SELECT @identitet = id, @annen = user_id
    FROM koe.app_identities WITH (UPDLOCK, HOLDLOCK)
   WHERE provider = N'catenda' AND issuer = N'https://api.catenda.com' AND subject = @subjekt;
  IF @annen = @bruker
  BEGIN
    COMMIT;
    SET @beholdt = @bruker;
    RETURN;
  END
  IF @annen IS NULL
  BEGIN
    INSERT koe.app_identities (id, user_id, provider, issuer, subject)
    VALUES (NEWID(), @bruker, N'catenda', N'https://api.catenda.com', @subjekt);
    EXEC koe.skriv_tilgangslogg 'catenda_identitet_koblet', @driftsidentitet = @drift, @beroert_bruker = @bruker;
    COMMIT;
    SET @beholdt = @bruker;
    RETURN;
  END
  IF EXISTS (SELECT 1 FROM koe.app_identities WHERE user_id = @annen AND id <> @identitet)
    THROW 52030, N'Catenda-identiteten står på en bruker med en annen identitet', 1;
  DECLARE @transaksjon bigint = CURRENT_TRANSACTION_ID(), @brukt bit = 0;

  -- Et 547 fra slettingen sier at brukeren er brukt. `XACT_ABORT` er av bare rundt den, så
  -- flyttingen kan tas tilbake til lagringspunktet uten at transaksjonen avsluttes.
  SAVE TRANSACTION foer_flyttingen;
  UPDATE koe.app_project_memberships SET user_id = @bruker WHERE user_id = @annen;
  UPDATE koe.app_membership_absences SET user_id = @bruker WHERE user_id = @annen;
  DELETE koe.app_sessions WHERE user_id = @annen;
  EXEC sp_set_session_context N'koe_flytt_identitet', @identitet;
  EXEC sp_set_session_context N'koe_flytt_transaksjon', @transaksjon;
  DELETE koe.app_identities WHERE id = @identitet;
  EXEC sp_set_session_context N'koe_flytt_identitet', NULL;
  EXEC sp_set_session_context N'koe_flytt_transaksjon', NULL;
  INSERT koe.app_identities (id, user_id, provider, issuer, subject)
  VALUES (NEWID(), @bruker, N'catenda', N'https://api.catenda.com', @subjekt);
  SET XACT_ABORT OFF;
  BEGIN TRY
    DELETE koe.app_users WHERE id = @annen;
  END TRY
  BEGIN CATCH
    IF ERROR_NUMBER() <> 547 OR XACT_STATE() <> 1
    BEGIN
      IF XACT_STATE() <> 0 ROLLBACK;
      THROW;
    END;
    SET @brukt = 1;
  END CATCH;
  SET XACT_ABORT ON;
  IF @brukt = 0
  BEGIN
    EXEC koe.skriv_tilgangslogg 'catenda_identitet_koblet', @driftsidentitet = @drift, @beroert_bruker = @bruker;
    COMMIT;
    SET @beholdt = @bruker;
    RETURN;
  END;
  ROLLBACK TRANSACTION foer_flyttingen;

  IF (SELECT COUNT(*) FROM koe.app_identities WITH (UPDLOCK, HOLDLOCK) WHERE user_id = @bruker) <> 1
    THROW 52087, N'Brukeren har flere Entra-identiteter, og Catenda-brukeren er brukt', 1;
  DECLARE @entra uniqueidentifier, @entra_issuer nvarchar(400), @entra_subjekt nvarchar(400);
  SELECT @entra = id, @entra_issuer = issuer, @entra_subjekt = subject
    FROM koe.app_identities WHERE user_id = @bruker AND provider = N'entra';
  UPDATE koe.hr_kopi SET bruker_id = @annen WHERE bruker_id = @bruker;
  DELETE koe.app_sessions WHERE user_id = @bruker;
  EXEC sp_set_session_context N'koe_flytt_identitet', @entra;
  EXEC sp_set_session_context N'koe_flytt_transaksjon', @transaksjon;
  DELETE koe.app_identities WHERE id = @entra;
  EXEC sp_set_session_context N'koe_flytt_identitet', NULL;
  EXEC sp_set_session_context N'koe_flytt_transaksjon', NULL;
  INSERT koe.app_identities (id, user_id, provider, issuer, subject)
  VALUES (NEWID(), @annen, N'entra', @entra_issuer, @entra_subjekt);
  BEGIN TRY
    DELETE koe.app_users WHERE id = @bruker;
  END TRY
  BEGIN CATCH
    IF ERROR_NUMBER() <> 547 THROW;
    ROLLBACK;
    THROW 52029, N'Begge brukerne er brukt, og kan ikke slås sammen', 1;
  END CATCH;
  EXEC koe.skriv_tilgangslogg 'entra_identitet_koblet', @driftsidentitet = @drift, @beroert_bruker = @annen;
  COMMIT;
  SET @beholdt = @annen;
END
GO

-- Brukerne med bare en Entra-identitet, med Catenda-brukerne uten Entra-identitet som har samme
-- e-post. E-posten er et hint til driften: den avgjør ikke hvem personen er, og ingenting kobles her.
CREATE PROCEDURE koe_drift.ukoblede_identiteter
AS
BEGIN
  SET NOCOUNT ON;
  SELECT e.id AS entra_bruker, e.name AS entra_navn, e.email AS entra_epost,
         c.id AS catenda_bruker, c.name AS catenda_navn, c.subject AS catenda_subjekt
    FROM koe.app_users e
    LEFT JOIN (SELECT u.id, u.name, u.email, i.subject
                 FROM koe.app_users u
                 JOIN koe.app_identities i ON i.user_id = u.id
                  AND i.provider = N'catenda' AND i.issuer = N'https://api.catenda.com'
                WHERE NOT EXISTS (SELECT 1 FROM koe.app_identities a WHERE a.user_id = u.id AND a.provider = N'entra')) c
      ON LOWER(TRIM(c.email)) = LOWER(TRIM(e.email)) AND TRIM(e.email) <> N''
   WHERE EXISTS (SELECT 1 FROM koe.app_identities i WHERE i.user_id = e.id AND i.provider = N'entra')
     AND NOT EXISTS (SELECT 1 FROM koe.app_identities i WHERE i.user_id = e.id AND i.provider = N'catenda')
   ORDER BY e.email, e.id, c.id;
END
GO

GRANT EXECUTE ON koe_drift.ukoblede_identiteter TO koe_driftsrolle;
