CREATE OR ALTER PROCEDURE koe_drift.sett_kontraktsteam
  @prosjekt nvarchar(4000),
  @team nvarchar(max),
  @lest nvarchar(max) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  BEGIN TRANSACTION;
  EXEC koe_drift.kontroller_leste_team @prosjekt, @lest;
  EXEC koe_drift.skriv_kontraktsteam @prosjekt, @team;
  COMMIT;
END
GO

GRANT EXECUTE ON koe_drift.sett_kontraktsteam TO koe_driftsrolle;
