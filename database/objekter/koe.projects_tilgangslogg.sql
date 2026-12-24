CREATE OR ALTER TRIGGER koe.projects_tilgangslogg ON koe.projects AFTER UPDATE AS
BEGIN
  SET NOCOUNT ON;
  INSERT koe.tilgangslogg (hendelse, utfall, prosjekt_id, driftsidentitet)
  SELECT IIF(i.is_active = 1, 'kontrakt_aktiv', 'kontrakt_inaktiv'), 'gjennomfoert', i.id, ORIGINAL_LOGIN()
    FROM inserted i
    JOIN deleted d ON d.id = i.id
   WHERE i.is_active <> d.is_active;
END
