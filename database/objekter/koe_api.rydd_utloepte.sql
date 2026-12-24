CREATE OR ALTER PROCEDURE koe_api.rydd_utloepte
  @sesjoner int OUTPUT, @forsoek int OUTPUT
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  -- `datetime2(7)`, så ryddingen ikke runder klokka fram og sletter en sesjon
  -- som `les_sesjon` ennå godtar.
  DECLARE @naa datetime2(7) = SYSUTCDATETIME();
  BEGIN TRANSACTION;
  DELETE koe.app_sessions WHERE expires_at <= @naa;
  SET @sesjoner = @@ROWCOUNT;
  DELETE koe.app_oauth_attempts WHERE expires_at <= @naa;
  SET @forsoek = @@ROWCOUNT;
  COMMIT;
END
GO

GRANT EXECUTE ON koe_api.rydd_utloepte TO koe_runtime;
