-- Medlemmene som kan velges til å godkjenne for byggherren (GFK-U34 punkt 3): de er med i et av
-- byggherrens kontraktsteam i prosjektet og ikke i et av totalentreprenørens, etter den siste lista
-- over teamene. Har Catenda ikke svart for alle teamene, vet ingen hvem som er med hos
-- totalentreprenøren, og da kan ingen velges.
CREATE OR ALTER FUNCTION koe.kan_godkjenne(@prosjekt nvarchar(100))
RETURNS TABLE
AS
RETURN
  WITH paa_siden AS (
    SELECT m.user_id, t.contract_role
      FROM koe.app_project_memberships a
     CROSS APPLY koe_sikkerhet.aktivt_medlemskap(a.project_id, a.user_id) m
      JOIN koe.teammedlem tm ON tm.prosjekt_id = m.project_id
       AND (tm.subjekt = m.catenda_subject
            OR EXISTS (SELECT 1 FROM koe.app_identities i
                        WHERE i.user_id = m.user_id AND i.provider = N'catenda'
                          AND i.issuer = N'https://api.catenda.com' AND i.subject = tm.subjekt))
      JOIN koe.catenda_contract_teams t ON t.internal_project_id = tm.prosjekt_id AND t.team_id = tm.team_id
     WHERE a.project_id = @prosjekt AND m.viewer_override = 0
  )
  SELECT DISTINCT b.user_id
    FROM paa_siden b
   WHERE b.contract_role = N'BH'
     AND NOT EXISTS (SELECT 1 FROM paa_siden te WHERE te.user_id = b.user_id AND te.contract_role = N'TE')
     AND NOT EXISTS (SELECT 1 FROM koe.team_uten_svar(@prosjekt));
GO
