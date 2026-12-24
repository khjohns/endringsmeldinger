-- LV-U113, for hver vei inn til tabellen. Endringen har alt ventet på brevene som leste
-- forkortelsen (`koe_api.kontraktsparter`), så raden til det første av dem er lagret.
CREATE OR ALTER TRIGGER koe.kontraktsparter_forkortelsen_laast ON koe.kontraktsparter AFTER UPDATE AS
BEGIN
  SET NOCOUNT ON;
  IF EXISTS (SELECT 1
               FROM inserted i
               JOIN deleted d ON d.prosjekt_id = i.prosjekt_id
               JOIN koe.prosjekt_med_brev b ON b.prosjekt_id = i.prosjekt_id
              WHERE i.kontraktsforkortelse <> d.kontraktsforkortelse)
    THROW 52094, N'Kontraktsforkortelsen kan ikke endres fordi det er sendt brev i kontrakten', 1;
END
