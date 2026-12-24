CREATE OR ALTER PROCEDURE koe_api.slett_sesjon
  @token_hash nvarchar(4000),
  @utlogging bit = 0, @korrelasjon uniqueidentifier = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF koe.er_hash(@token_hash) = 0
    THROW 52050, N'Sesjonstokenet er ikke en SHA-256 i små heksadesimale tegn', 1;
  DECLARE @token varchar(64) = @token_hash;
  DECLARE @aktor uniqueidentifier;
  BEGIN TRANSACTION;
  IF @utlogging = 1
    SELECT @aktor = user_id FROM koe.app_sessions WITH (UPDLOCK) WHERE token_hash = @token;
  DELETE koe.app_sessions WHERE token_hash = @token;
  IF @aktor IS NOT NULL
    EXEC koe.skriv_tilgangslogg 'utlogging', @korrelasjon, @aktor;
  COMMIT;
END
GO

GRANT EXECUTE ON koe_api.slett_sesjon TO koe_runtime;
