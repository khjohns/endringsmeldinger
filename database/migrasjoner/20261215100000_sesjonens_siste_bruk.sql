-- Siste bruk av sesjonen, så et kortere tidsavbrudd i konfigurasjonen gjelder også
-- en sesjon som alt finnes (#2499, forventet resultat 2 i #1806). `expires_at` er
-- regnet med tidsavbruddet som gjaldt da det ble skrevet, så `les_sesjon` kontrollerer
-- i tillegg `sist_brukt` mot tidsavbruddet som gjelder nå.
--
-- Siste bruk for sesjonene som finnes, kan ikke utledes, så de slettes, og kolonnen
-- har ingen standardverdi.

DELETE koe.app_sessions;
GO

ALTER TABLE koe.app_sessions ADD sist_brukt datetime2(3) NOT NULL;
GO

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
      @innlogging COLLATE Latin1_General_100_BIN2_UTF8 NOT IN ('innlogging_catenda', 'innlogging_entra'))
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

-- Som i `20261127100000_sesjonens_varighet.sql`, og en sesjon som ikke er brukt på mer
-- enn tidsavbruddet som gjelder nå, avvises også når `expires_at` er satt med et lengre.
-- `sist_brukt` skrives med samme terskel som utløpet, også når utløpet står fast ved
-- levetiden, så den ligger høyst ett minutt bak bruken.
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

  SELECT u.id AS bruker, u.email, u.name, s.csrf_token, s.expires_at AS utloeper,
         DATEDIFF_BIG(millisecond, @klokke, s.expires_at) / 1000 AS sekunder_igjen
    FROM koe.app_sessions s
    JOIN koe.app_users u ON u.id = s.user_id
   WHERE s.token_hash = @token AND s.expires_at > @klokke
     AND DATEADD(second, @levetid, s.created_at) > @klokke
     AND DATEADD(second, @inaktivitet, s.sist_brukt) > @klokke;
END
GO
