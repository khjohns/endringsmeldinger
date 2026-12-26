-- Avviser et valg av godkjenner når Catenda aldri har svart for et av totalentreprenørens team: ingen
-- vet da hvem som er med der (TL-12 i DL-U21). `koe.kan_godkjenne` er tom i det samme tilfellet.
CREATE OR ALTER PROCEDURE koe_api.krev_svar_for_teamene
  @prosjekt nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  IF EXISTS (SELECT 1 FROM koe.team_uten_svar(@prosjekt) u
               JOIN koe.catenda_contract_teams t ON t.team_id = u.team_id AND t.internal_project_id = @prosjekt
              WHERE t.contract_role = N'TE')
    THROW 52113, N'Catenda har ikke svart for et av totalentreprenørens team', 1;
END
