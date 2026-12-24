CREATE OR ALTER TRIGGER koe.catenda_project_configs_tilgangslogg ON koe.catenda_project_configs
AFTER INSERT, UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  INSERT koe.tilgangslogg (hendelse, utfall, prosjekt_id, driftsidentitet)
  SELECT 'prosjektkobling', 'gjennomfoert', COALESCE(i.internal_project_id, d.internal_project_id),
         ORIGINAL_LOGIN()
    FROM inserted i
    FULL JOIN deleted d ON i.internal_project_id = d.internal_project_id
   WHERE i.catenda_project_id IS DISTINCT FROM d.catenda_project_id
      OR i.is_active IS DISTINCT FROM d.is_active;
END
