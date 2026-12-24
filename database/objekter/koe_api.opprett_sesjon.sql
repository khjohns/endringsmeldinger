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

GRANT EXECUTE ON koe_api.opprett_sesjon TO koe_runtime;
