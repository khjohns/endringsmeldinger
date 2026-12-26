-- Godkjenningene i prosjektet i konteksten går etter hverandre: verdien av et svar kan avhenge av en
-- forlengelse et svar i en annen sak gir (GFK-U43). Låsen tas før låsene på sakene og holdes til
-- transaksjonen er ferdig.
CREATE OR ALTER PROCEDURE koe_api.laas_godkjenningene
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @@TRANCOUNT = 0 OR TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51000, N'Godkjenningene låses bare i en transaksjon med konteksten satt', 1;
  DECLARE @prosjekt nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000));
  IF NOT EXISTS (SELECT 1 FROM koe_sikkerhet.leser_for_byggherren(@prosjekt))
    THROW 51403, N'Ingen tilgang', 1;
  DECLARE @ressurs nvarchar(255) = CONCAT(N'koe.godkjenning:', @prosjekt), @laas int;
  EXEC @laas = sp_getapplock @Resource = @ressurs, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 10000;
  IF @laas < 0
    THROW 51407, N'Fikk ikke låsen på godkjenningene', 1;
END
GO

GRANT EXECUTE ON koe_api.laas_godkjenningene TO koe_runtime;
