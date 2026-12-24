CREATE OR ALTER PROCEDURE koe_drift.kontraktsparter
  @prosjekt nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  SELECT * FROM koe.partene(@prosjekt);
END
GO

GRANT EXECUTE ON koe_drift.kontraktsparter TO koe_driftsrolle;
