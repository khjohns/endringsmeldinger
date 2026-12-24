CREATE OR ALTER PROCEDURE koe_drift.kontraktsfrister
  @prosjekt nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  IF NOT EXISTS (SELECT 1 FROM koe.projects WHERE id = @prosjekt)
    THROW 52073, N'Prosjektet er ikke registrert', 1;
  SELECT kontraktssum FROM koe.kontraktssum WHERE prosjekt_id = @prosjekt;
  SELECT fristtype, promille, minstebeloep, beloep_per_dag FROM koe.dagmulktsats WHERE prosjekt_id = @prosjekt;
  SELECT * FROM koe.kontraktsfristene(@prosjekt) ORDER BY frist_id;
END
GO

GRANT EXECUTE ON koe_drift.kontraktsfrister TO koe_driftsrolle;
