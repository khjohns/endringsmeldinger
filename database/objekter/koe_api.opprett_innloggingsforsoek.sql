-- Returstien er alt kontrollert av innloggingsinngangen (`safe_return_path` i
-- Python). Basen avviser i tillegg det som åpenbart ikke er en lokal sti.
-- Lengden er i UTF-16-enheter som kolonnen, med `DATALENGTH`, fordi `LEN` ser
-- bort fra mellomrom til slutt og teller kodepunkter.
CREATE OR ALTER PROCEDURE koe_api.opprett_innloggingsforsoek
  @state_hash nvarchar(4000), @nettleser_hash nvarchar(4000), @retursti nvarchar(4000),
  @utloeper datetime2(3) OUTPUT
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF koe.er_hash(@state_hash) = 0 OR koe.er_hash(@nettleser_hash) = 0
    THROW 52050, N'Staten eller nettlesertokenet er ikke en SHA-256 i små heksadesimale tegn', 1;
  IF @retursti IS NULL OR DATALENGTH(@retursti) > 4096
    OR @retursti COLLATE Latin1_General_100_BIN2_UTF8 NOT LIKE N'/%'
    OR @retursti COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'//%'
    OR CHARINDEX(N'\', @retursti) > 0
    OR @retursti COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[' + NCHAR(0) + N'-' + NCHAR(31) + NCHAR(127) + N']%'
    THROW 52052, N'Returstien er ikke en lokal sti', 1;
  SET @utloeper = DATEADD(second, 600, DATETRUNC(millisecond, SYSUTCDATETIME()));
  INSERT koe.app_oauth_attempts (state_hash, browser_hash, return_path, expires_at)
  VALUES (@state_hash, @nettleser_hash, @retursti, @utloeper);
END
GO

GRANT EXECUTE ON koe_api.opprett_innloggingsforsoek TO koe_runtime;
