-- Koblingen og kontraktsteamene i prosjektet, for skriptet: koblingen trengs for
-- å kontrollere teamene mot Catenda, og teamene vises.
CREATE OR ALTER PROCEDURE koe_drift.kontraktsteam
  @prosjekt nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  SELECT LOWER(CONVERT(nvarchar(36), c.catenda_project_id)) AS catenda_project_id, c.is_active,
         CAST(CASE WHEN EXISTS (SELECT 1 FROM koe.prosjekt_med_saker s WHERE s.prosjekt_id = c.internal_project_id)
                   THEN 1 ELSE 0 END AS bit) AS har_saker
    FROM koe.catenda_project_configs c
   WHERE c.internal_project_id = @prosjekt;
  SELECT team_id, contract_role
    FROM koe.catenda_contract_teams
   WHERE internal_project_id = @prosjekt
   ORDER BY contract_role, team_id;
END
GO

GRANT EXECUTE ON koe_drift.kontraktsteam TO koe_driftsrolle;
