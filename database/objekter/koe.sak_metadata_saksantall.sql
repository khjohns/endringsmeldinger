-- `inserted` filtreres ikke av radsikkerheten. Låsen holdes til transaksjonen er ferdig, så
-- samtidige saker i samme kontrakt telles etter tur. En sak kan ikke slettes eller flyttes.
CREATE OR ALTER TRIGGER koe.sak_metadata_saksantall ON koe.sak_metadata AFTER INSERT AS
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
