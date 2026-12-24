CREATE OR ALTER PROCEDURE koe_api.sakskode @sak_id nvarchar(36), @sakstype nvarchar(40) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @@TRANCOUNT = 0 OR TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51000, N'Sakens kode leses bare i en transaksjon med konteksten satt', 1;
  IF koe.er_uuid(@sak_id) = 0
    THROW 51422, N'Saks-ID-en er ikke en UUID med små bokstaver', 1;
  DECLARE @prosjekt nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000)),
          @side nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000));
  IF @prosjekt IS NULL OR @side IS NULL OR @side NOT IN (N'TE', N'BH')
    THROW 51403, N'Ingen tilgang', 1;
  DECLARE @kode nvarchar(3), @neste int;
  IF NOT EXISTS (SELECT 1 FROM koe.sak_kode WHERE sak_id = @sak_id AND prosjekt_id = @prosjekt)
  BEGIN
    DECLARE @lagret nvarchar(40) =
      (SELECT sakstype FROM koe.sak_metadata WHERE sak_id = @sak_id AND prosjekt_id = @prosjekt);
    IF @lagret IS NULL AND @sakstype IS NULL
      THROW 51403, N'Ukjent sak', 1;
    SET @kode = (SELECT kode FROM koe.sakstype WHERE sakstype = ISNULL(@lagret, @sakstype));
    IF @kode IS NULL
      THROW 51422, N'Sakstypen har ingen kode i koe.sakstype', 1;
    EXEC koe.neste_loepenummer @prosjekt, @kode, @neste OUTPUT;
  END
  -- Leses etter låsen: saken kan ha fått koden mens det ble ventet.
  IF EXISTS (SELECT 1 FROM koe.sak_kode WHERE sak_id = @sak_id AND prosjekt_id = @prosjekt)
    SELECT kode, loepenummer, CAST(1 AS bit) AS tildelt
      FROM koe.sak_kode
     WHERE sak_id = @sak_id AND prosjekt_id = @prosjekt;
  ELSE
    SELECT @kode AS kode, @neste AS loepenummer, CAST(0 AS bit) AS tildelt;
END
GO

GRANT EXECUTE ON koe_api.sakskode TO koe_runtime;
