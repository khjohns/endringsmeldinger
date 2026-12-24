-- Saken fra kvitteringen for kommandoen til aktøren i prosjektet, uavhengig av siden
-- (#963), med samme lås og samme avvisning av en annen sum som `koe_api.kvittering`
-- (`20261020110000_laasfeil.sql`).
CREATE OR ALTER PROCEDURE koe_api.kvittert_sak
  @kommando_id nvarchar(4000), @kommando_sha256 nvarchar(4000),
  @sak_id nvarchar(36) OUTPUT
WITH EXECUTE AS N'koe_grenseoppslag'
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @@TRANCOUNT = 0 OR TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51000, N'Kommandoen kjøres bare i en transaksjon med konteksten satt', 1;
  IF koe.er_uuid(@kommando_id) = 0
    THROW 51422, N'Kommando-ID-en mangler eller er ikke en UUID med små bokstaver', 1;
  IF koe.er_hash(@kommando_sha256) = 0
    THROW 51422, N'Summen for kommandoen er ikke 64 små heksadesimale tegn', 1;
  DECLARE @prosjekt nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000)),
          @aktor uniqueidentifier = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier);
  IF @prosjekt IS NULL OR @aktor IS NULL
    THROW 51403, N'Ingen tilgang', 1;
  DECLARE @ressurs nvarchar(255) = N'koe.kvittering:' + CONVERT(nvarchar(64),
    HASHBYTES('SHA2_256', CONCAT(@prosjekt, NCHAR(0), CONVERT(nvarchar(36), @aktor), NCHAR(0), @kommando_id)), 2);
  DECLARE @laas int;
  EXEC @laas = sp_getapplock @Resource = @ressurs, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 10000;
  IF @laas IN (-1, -2, -3)
    THROW 51408, N'Låsen på kvitteringen ble ikke gitt', 1;
  IF @laas < 0
    THROW 51407, N'Kallet på låsen for kvitteringen feilet', 1;
  DECLARE @sum nvarchar(64);
  SELECT @sum = k.kommando_sha256, @sak_id = k.sak_id
    FROM koe.kvittering k
   WHERE k.prosjekt_id = @prosjekt AND k.aktor_id = @aktor AND k.kommando_id = @kommando_id;
  IF @sum IS NOT NULL AND @sum <> @kommando_sha256
    THROW 51410, N'Kommando-ID-en er brukt for en annen kommando', 1;
END
GO

GRANT EXECUTE ON koe_api.kvittert_sak TO koe_runtime;
