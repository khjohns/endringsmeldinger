CREATE OR ALTER TRIGGER koe.sak_metadata_aapen ON koe.sak_metadata AFTER INSERT AS
BEGIN
  SET NOCOUNT ON;
  INSERT koe.sak_aapen (sak_id, prosjekt_id, aapen)
  SELECT sak_id, prosjekt_id, 1 FROM inserted WHERE sakstype <> N'endringsordre';
END
