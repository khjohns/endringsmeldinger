CREATE OR ALTER PROCEDURE koe_api.kontraktsfrister
AS
BEGIN
  SET NOCOUNT ON;
  IF @@TRANCOUNT = 0 OR TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51000, N'Fristene leses bare i en transaksjon med konteksten satt', 1;
  DECLARE @prosjekt nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000));
  DECLARE @leser bit = IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.medlem(@prosjekt)), 1, 0);
  SELECT kontraktssum FROM koe.kontraktssum WHERE prosjekt_id = @prosjekt AND @leser = 1;
  SELECT fristtype, promille, minstebeloep, beloep_per_dag FROM koe.dagmulktsats
   WHERE prosjekt_id = @prosjekt AND @leser = 1;
  SELECT * FROM koe.kontraktsfristene(@prosjekt) WHERE @leser = 1 ORDER BY frist_id;
END
GO

GRANT EXECUTE ON koe_api.kontraktsfrister TO koe_runtime;
