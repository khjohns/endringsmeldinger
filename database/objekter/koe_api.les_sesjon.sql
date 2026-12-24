CREATE OR ALTER PROCEDURE koe_api.les_sesjon
  @token_hash nvarchar(4000), @levetid int, @inaktivitet int
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF koe.er_hash(@token_hash) = 0
    THROW 52050, N'Sesjonstokenet er ikke en SHA-256 i små heksadesimale tegn', 1;
  EXEC koe.kontroller_sesjonsvarighet @levetid, @inaktivitet;
  DECLARE @token varchar(64) = @token_hash;
  -- `datetime2(7)` i sammenlikningen, som i `rydd_utloepte`.
  DECLARE @klokke datetime2(7) = SYSUTCDATETIME();
  DECLARE @naa datetime2(3) = DATETRUNC(millisecond, @klokke);

  UPDATE s
     SET expires_at = v.ny, sist_brukt = @naa
    FROM koe.app_sessions s
   CROSS APPLY (SELECT LEAST(DATEADD(second, @levetid, s.created_at), DATEADD(second, @inaktivitet, @naa)) AS ny) v
   WHERE s.token_hash = @token AND s.expires_at > @klokke
     AND DATEADD(second, @levetid, s.created_at) > @klokke
     AND DATEADD(second, @inaktivitet, s.sist_brukt) > @klokke
     AND (v.ny > DATEADD(second, LEAST(60, @inaktivitet / 10), s.expires_at) OR v.ny < s.expires_at
          OR @klokke > DATEADD(second, LEAST(60, @inaktivitet / 10), s.sist_brukt));

  SELECT u.id AS bruker, u.name, s.csrf_token, s.expires_at AS utloeper,
         DATEDIFF_BIG(millisecond, @klokke, s.expires_at) / 1000 AS sekunder_igjen
    FROM koe.app_sessions s
    JOIN koe.app_users u ON u.id = s.user_id
   WHERE s.token_hash = @token AND s.expires_at > @klokke
     AND DATEADD(second, @levetid, s.created_at) > @klokke
     AND DATEADD(second, @inaktivitet, s.sist_brukt) > @klokke;
END
GO

GRANT EXECUTE ON koe_api.les_sesjon TO koe_runtime;
