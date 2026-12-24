-- Låsen på journalen i en sak er én rad, ikke et område (#3286).
--
-- `koe_api.skriv_hendelse` og serveren (`lesJournal` i `server/lager.ts`) låste radene i saken
-- med HOLDLOCK. Radsikkerheten leser `prosjekt_id`, som ikke står i indeksen på saken og
-- versjonen, så optimalisatoren skannet hele `hendelse_pk`. Da ble hele journalen låst, også
-- for andre saker og kontrakter, og samtidige sendinger ga vranglås (1205).
--
-- Hver sak har nøyaktig én rad med versjon 1, som `koe_api.opprett_sak` skriver og ingen kan
-- endre. Den som holder raden, er alene om å skrive i saken. Låsen tas på samme sted som før,
-- så låserekkefølgen er uendret. `skriv_hendelse` er ellers ordrett som i
-- `20261222160000_kjerneutgave_paa_raden.sql`.

CREATE OR ALTER PROCEDURE koe_api.laas_journalen @sak_id nvarchar(36)
AS
BEGIN
  SET NOCOUNT ON;
  IF @@TRANCOUNT = 0 OR TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51000, N'Journalen låses bare i en transaksjon med konteksten satt', 1;
  -- FORCESEEK: en skanning ville låst radene i andre saker.
  DECLARE @foerste int =
    (SELECT versjon FROM koe.hendelse WITH (UPDLOCK, FORCESEEK (hendelse_sak_versjon (sak_id, versjon)))
      WHERE sak_id = @sak_id AND versjon = 1);
END
GO

GRANT EXECUTE ON koe_api.laas_journalen TO koe_runtime;
