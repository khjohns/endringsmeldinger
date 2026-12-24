-- Kontraktsteamene i prosjektet som ikke har fått svar fra Catenda.
CREATE OR ALTER FUNCTION koe.team_uten_svar(@prosjekt nvarchar(100))
RETURNS TABLE
AS
RETURN
  SELECT t.team_id, t.created_at
    FROM koe.catenda_contract_teams t
   WHERE t.internal_project_id = @prosjekt
     AND NOT EXISTS (SELECT 1 FROM koe.teamliste l
                      WHERE l.prosjekt_id = t.internal_project_id AND l.team_id = t.team_id);
