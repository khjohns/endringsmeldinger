-- Godkjenningene i prosjektet i konteksten, og brevene som kan endre dagene i en sak, går etter
-- hverandre: verdien av et svar kan avhenge av en forlengelse i en annen sak (GFK-U29 punkt 7 og 8,
-- GFK-U43, #3635). Begge parter tar låsen, og prosedyren gir ingenting tilbake om hvem som holder den.
-- Låsen tas før låsene på løpenumrene og sakene og holdes til transaksjonen er ferdig.
-- Går tidsgrensen ut, er ingenting skrevet, og et nytt forsøk kan gis (51414). -999 er en feil i kallet (51407).
CREATE OR ALTER PROCEDURE koe_api.laas_godkjenningene
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @@TRANCOUNT = 0 OR TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51000, N'Godkjenningene låses bare i en transaksjon med konteksten satt', 1;
  DECLARE @prosjekt nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000));
  IF NOT EXISTS (SELECT 1 FROM koe_sikkerhet.kontraktsmedlem(@prosjekt))
    THROW 51403, N'Ingen tilgang', 1;
  DECLARE @ressurs nvarchar(255) = CONCAT(N'koe.godkjenning:', @prosjekt), @laas int;
  EXEC @laas = sp_getapplock @Resource = @ressurs, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 10000;
  IF @laas IN (-1, -2, -3)
    THROW 51414, N'Låsen på godkjenningene ble ikke gitt', 1;
  IF @laas < 0
    THROW 51407, N'Kallet på låsen for godkjenningene feilet', 1;
END
GO

GRANT EXECUTE ON koe_api.laas_godkjenningene TO koe_runtime;
