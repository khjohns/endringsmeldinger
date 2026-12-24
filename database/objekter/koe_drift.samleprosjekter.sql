-- Prosjektene, og kontraktene med prosjektet de hører til. Uten `@samleprosjekt` er alle med,
-- også kontraktene uten prosjekt.
CREATE OR ALTER PROCEDURE koe_drift.samleprosjekter
  @samleprosjekt uniqueidentifier = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SELECT LOWER(CONVERT(nvarchar(36), id)) AS id, nummer, navn, prosjekttype, adresse, websak_saksnummer,
         registrert_nummer, registrert_navn, registrert_prosjekttype,
         oekonomi_nummer, oekonomi_navn, oekonomi_prosjekttype, oekonomi_koststed, oekonomi_status, oekonomi_hentet
    FROM koe.samleprosjekt
   WHERE @samleprosjekt IS NULL OR id = @samleprosjekt
   ORDER BY nummer, navn, id;
  SELECT id AS prosjekt, name AS navn, LOWER(CONVERT(nvarchar(36), samleprosjekt_id)) AS samleprosjekt,
         oekonomi_status_ved_registrering
    FROM koe.projects
   WHERE @samleprosjekt IS NULL OR samleprosjekt_id = @samleprosjekt
   ORDER BY name, id;
END
GO

GRANT EXECUTE ON koe_drift.samleprosjekter TO koe_driftsrolle;
