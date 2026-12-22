-- Lesingen av alle kontraktene for driften (G-3 i BF-54, #3246).
--
-- Radsikkerheten skjuler sakene også for eieren, så antallet kan ikke telles i lesingen.
-- `koe.saksantall` har bare kontrakten og antallet, og føres av en trigger i transaksjonen
-- som lagrer saken. Ingen predikater endres, og ingen får lese sakene.
-- `koe.prosjekt_med_saker` kan ikke endres, og kan ha kontrakter uten saker.

CREATE TABLE koe.saksantall (
  prosjekt_id nvarchar(100) NOT NULL CONSTRAINT saksantall_pk PRIMARY KEY
    CONSTRAINT saksantall_prosjekt FOREIGN KEY REFERENCES koe.projects (id)
    CONSTRAINT saksantall_prosjekt_id_tegnklasse
      CHECK (NOT prosjekt_id COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%'),
  antall int NOT NULL CONSTRAINT saksantall_antall CHECK (antall > 0)
);
GO

-- `inserted` filtreres ikke av radsikkerheten. Låsen holdes til transaksjonen er ferdig, så
-- samtidige saker i samme kontrakt telles etter tur. En sak kan ikke slettes eller flyttes.
CREATE TRIGGER koe.sak_metadata_saksantall ON koe.sak_metadata AFTER INSERT AS
BEGIN
  SET NOCOUNT ON;
  UPDATE a
     SET antall = a.antall + n.antall
    FROM koe.saksantall a WITH (UPDLOCK, HOLDLOCK)
    JOIN (SELECT prosjekt_id, COUNT(*) AS antall FROM inserted GROUP BY prosjekt_id) n
      ON n.prosjekt_id = a.prosjekt_id;
  INSERT koe.saksantall (prosjekt_id, antall)
  SELECT i.prosjekt_id, COUNT(*)
    FROM inserted i
   WHERE NOT EXISTS (SELECT 1 FROM koe.saksantall a WITH (UPDLOCK, HOLDLOCK)
                      WHERE a.prosjekt_id = i.prosjekt_id)
   GROUP BY i.prosjekt_id;
END
GO

-- Sakene fra før telles med policyen av. Fila er én transaksjon, og ALTER SECURITY POLICY
-- låser tabellene til den er ferdig, så ingen andre leser uten policyen.
ALTER SECURITY POLICY koe_sikkerhet.tilgang WITH (STATE = OFF);
GO
INSERT koe.saksantall (prosjekt_id, antall)
SELECT prosjekt_id, COUNT(*) FROM koe.sak_metadata GROUP BY prosjekt_id;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang WITH (STATE = ON);
GO

-- Kontraktene med prosjektet, partene, koblingen, summen og antallet saker, så teamene og
-- fristene for alle kontraktene. `lesKontraktsoversikt` i `server/kontraktsoversikt.ts` setter
-- dem sammen og avgjør hva som mangler.
CREATE PROCEDURE koe_drift.kontraktsoversikt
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
         m.kontraktssum, ISNULL(a.antall, 0) AS antall_saker
    FROM koe.projects p
    LEFT JOIN koe.samleprosjekt s ON s.id = p.samleprosjekt_id
    LEFT JOIN koe.kontraktsparter k ON k.prosjekt_id = p.id
    LEFT JOIN koe.catenda_project_configs c ON c.internal_project_id = p.id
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

GRANT EXECUTE ON koe_drift.kontraktsoversikt TO koe_driftsrolle;
GO
