-- Statusen for webhookene i Catenda, for oversikten over kontraktene (G-9 i BF-54, #3249).
--
-- `i_orden` er det Catenda svarte da webhookene sist ble lest. Raden gjelder Catenda-prosjektet
-- den har, så et bytte av prosjekt gjør at webhookene mangler til de er registrert på nytt.
-- Adressen til webhooken har den hemmelige stien og lagres aldri (INT-01).

CREATE TABLE koe.webhookstatus (
  prosjekt_id nvarchar(100) NOT NULL CONSTRAINT webhookstatus_pk PRIMARY KEY
    CONSTRAINT webhookstatus_prosjekt FOREIGN KEY REFERENCES koe.projects (id)
    CONSTRAINT webhookstatus_prosjekt_id_tegnklasse
      CHECK (NOT prosjekt_id COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%'),
  catenda_project_id uniqueidentifier NOT NULL,
  i_orden bit NOT NULL,
  kontrollert datetime2(3) NOT NULL CONSTRAINT webhookstatus_kontrollert DEFAULT DATETRUNC(millisecond, SYSUTCDATETIME())
);
GO

-- `@i_orden` er NULL når statusen er ukjent. Da står det ingen rad.
CREATE PROCEDURE koe_drift.sett_webhookstatus
  @prosjekt nvarchar(4000),
  @catenda_prosjekt uniqueidentifier,
  @i_orden bit
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @i_orden IS NULL
  BEGIN
    DELETE koe.webhookstatus WHERE prosjekt_id = @prosjekt;
    RETURN;
  END
  BEGIN TRANSACTION;
  UPDATE koe.webhookstatus WITH (UPDLOCK, HOLDLOCK)
     SET catenda_project_id = @catenda_prosjekt, i_orden = @i_orden,
         kontrollert = DATETRUNC(millisecond, SYSUTCDATETIME())
   WHERE prosjekt_id = @prosjekt;
  IF @@ROWCOUNT = 0
    INSERT koe.webhookstatus (prosjekt_id, catenda_project_id, i_orden)
    VALUES (@prosjekt, @catenda_prosjekt, @i_orden);
  COMMIT;
END
GO

GRANT EXECUTE ON koe_drift.sett_webhookstatus TO koe_driftsrolle;
GO

-- Som i `20261222120000_kontraktsoversikt.sql`, med statusen for webhookene.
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
         m.kontraktssum, ISNULL(a.antall, 0) AS antall_saker
    FROM koe.projects p
    LEFT JOIN koe.samleprosjekt s ON s.id = p.samleprosjekt_id
    LEFT JOIN koe.kontraktsparter k ON k.prosjekt_id = p.id
    LEFT JOIN koe.catenda_project_configs c ON c.internal_project_id = p.id
    LEFT JOIN koe.webhookstatus w ON w.prosjekt_id = p.id AND w.catenda_project_id = c.catenda_project_id
    LEFT JOIN koe.kontraktssum m ON m.prosjekt_id = p.id
    LEFT JOIN koe.saksantall a ON a.prosjekt_id = p.id
   ORDER BY p.name, p.id;
  SELECT internal_project_id AS prosjekt, team_id, contract_role
    FROM koe.catenda_contract_teams
   ORDER BY internal_project_id, contract_role, team_id;
  SELECT p.id AS prosjekt, f.*
    FROM koe.projects p
   CROSS APPLY koe.kontraktsfristene(p.id) f
   ORDER BY p.id, f.frist_id;
END
GO
