-- Som i `20261222170000_kontraktsforkortelse.sql`, med satsene for dagmulkten.
CREATE OR ALTER PROCEDURE koe_drift.kontraktsoversikt
AS
BEGIN
  SET NOCOUNT ON;
  SELECT p.id AS prosjekt, p.name AS navn,
         CAST(CASE WHEN EXISTS (SELECT 1 FROM koe_sikkerhet.aktivt_prosjekt(p.id)) THEN 1 ELSE 0 END AS bit) AS aktiv,
         LOWER(CONVERT(nvarchar(36), s.id)) AS samleprosjekt, s.nummer AS samleprosjekt_nummer,
         s.navn AS samleprosjekt_navn, s.prosjekttype AS samleprosjekt_prosjekttype,
         s.adresse AS samleprosjekt_adresse, s.websak_saksnummer AS samleprosjekt_websak_saksnummer,
         s.oekonomi_status AS samleprosjekt_oekonomi_status, p.oekonomi_status_ved_registrering,
         k.byggherre_navn, k.totalentreprenor_navn, k.kontraktsforkortelse, k.kontraktsnavn, k.websak_saksnummer,
         k.byggherre_representant_navn, k.totalentreprenor_representant_navn,
         LOWER(CONVERT(nvarchar(36), c.catenda_project_id)) AS catenda_prosjekt,
         LOWER(CONVERT(nvarchar(36), c.library_id)) AS bibliotek,
         LOWER(CONVERT(nvarchar(36), c.folder_id)) AS mappe,
         LOWER(CONVERT(nvarchar(36), c.topic_board_id)) AS board,
         w.i_orden AS webhooker_i_orden, w.kontrollert AS webhooker_kontrollert,
         m.kontraktssum, ISNULL(a.antall, 0) AS antall_saker,
         CAST(IIF(b.prosjekt_id IS NULL, 0, 1) AS bit) AS har_brev
    FROM koe.projects p
    LEFT JOIN koe.samleprosjekt s ON s.id = p.samleprosjekt_id
    LEFT JOIN koe.kontraktsparter k ON k.prosjekt_id = p.id
    LEFT JOIN koe.catenda_project_configs c ON c.internal_project_id = p.id
    LEFT JOIN koe.webhookstatus w ON w.prosjekt_id = p.id AND w.catenda_project_id = c.catenda_project_id
    LEFT JOIN koe.kontraktssum m ON m.prosjekt_id = p.id
    LEFT JOIN koe.saksantall a ON a.prosjekt_id = p.id
    LEFT JOIN koe.prosjekt_med_brev b ON b.prosjekt_id = p.id
   ORDER BY p.name, p.id;
  SELECT internal_project_id AS prosjekt, team_id, contract_role
    FROM koe.catenda_contract_teams
   ORDER BY internal_project_id, contract_role, team_id;
  SELECT p.id AS prosjekt, f.*
    FROM koe.projects p
   CROSS APPLY koe.kontraktsfristene(p.id) f
   ORDER BY p.id, f.frist_id;
  SELECT prosjekt_id AS prosjekt, fristtype, promille, minstebeloep, beloep_per_dag FROM koe.dagmulktsats;
END
GO

GRANT EXECUTE ON koe_drift.kontraktsoversikt TO koe_driftsrolle;
