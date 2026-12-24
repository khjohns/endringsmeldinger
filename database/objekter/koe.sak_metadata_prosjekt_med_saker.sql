-- `inserted` filtreres ikke av radsikkerheten. Låsen gjør at samtidige første
-- saker i samme prosjekt venter på hverandre i stedet for å bryte nøkkelen.
CREATE OR ALTER TRIGGER koe.sak_metadata_prosjekt_med_saker ON koe.sak_metadata AFTER INSERT AS
BEGIN
  SET NOCOUNT ON;
  INSERT koe.prosjekt_med_saker (prosjekt_id)
  SELECT DISTINCT i.prosjekt_id
    FROM inserted i
   WHERE NOT EXISTS (SELECT 1 FROM koe.prosjekt_med_saker p WITH (UPDLOCK, HOLDLOCK)
                      WHERE p.prosjekt_id = i.prosjekt_id);
END
