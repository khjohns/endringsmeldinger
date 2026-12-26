-- Medlemmene som kan velges til å godkjenne for byggherren (GFK-U34 punkt 3): de er med i et av
-- byggherrens kontraktsteam i prosjektet og ikke i et av totalentreprenørens, etter den siste lista
-- over teamene. Har Catenda aldri svart for et av totalentreprenørens team, vet ingen hvem som er med
-- der, og da kan ingen velges (TL-12 i DL-U21). Svaret er en tabell og ikke en del av planen til
-- kalleren (#3373).
CREATE OR ALTER FUNCTION koe.kan_godkjenne(@prosjekt nvarchar(100))
RETURNS @godkjennere TABLE (user_id uniqueidentifier NOT NULL PRIMARY KEY)
AS
BEGIN
  IF NOT EXISTS (SELECT 1 FROM koe_sikkerhet.aktivt_prosjekt(@prosjekt))
    RETURN;
  IF EXISTS (SELECT 1 FROM koe.team_uten_svar(@prosjekt) u
               JOIN koe.catenda_contract_teams t ON t.team_id = u.team_id AND t.internal_project_id = @prosjekt
              WHERE t.contract_role = N'TE')
    RETURN;
  WITH paa_siden AS (
    SELECT m.user_id, t.contract_role
      FROM koe.app_project_memberships m
      JOIN koe.teammedlem tm ON tm.prosjekt_id = m.project_id
       AND (tm.subjekt = m.catenda_subject
            OR EXISTS (SELECT 1 FROM koe.app_identities i
                        WHERE i.user_id = m.user_id AND i.provider = N'catenda'
                          AND i.issuer = N'https://api.catenda.com' AND i.subject = tm.subjekt))
      JOIN koe.catenda_contract_teams t ON t.internal_project_id = tm.prosjekt_id AND t.team_id = tm.team_id
     WHERE m.project_id = @prosjekt AND m.active = 1 AND m.viewer_override = 0 AND m.role IN (N'admin', N'member')
  )
  INSERT @godkjennere (user_id)
  SELECT user_id FROM paa_siden
   GROUP BY user_id
  HAVING MAX(IIF(contract_role = N'BH', 1, 0)) = 1 AND MAX(IIF(contract_role = N'TE', 1, 0)) = 0;
  RETURN;
END
GO
