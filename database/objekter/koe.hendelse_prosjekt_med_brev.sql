-- Et brev fra løsningen har `brevtekst`, som i `koe_api.skriv_hendelse`. Bare kontraktens
-- første brev tar låsen, så senere brev venter ikke på hverandre.
CREATE OR ALTER TRIGGER koe.hendelse_prosjekt_med_brev ON koe.hendelse AFTER INSERT AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @nye TABLE (prosjekt_id nvarchar(100));
  INSERT @nye (prosjekt_id)
  SELECT DISTINCT i.prosjekt_id
    FROM inserted i
   WHERE i.event_type = N'dokument_registrert' AND JSON_PATH_EXISTS(i.data, N'$.brevtekst') = 1
     AND NOT EXISTS (SELECT 1 FROM koe.prosjekt_med_brev b WHERE b.prosjekt_id = i.prosjekt_id);
  IF NOT EXISTS (SELECT 1 FROM @nye)
    RETURN;
  INSERT koe.prosjekt_med_brev (prosjekt_id)
  SELECT n.prosjekt_id
    FROM @nye n
   WHERE NOT EXISTS (SELECT 1 FROM koe.prosjekt_med_brev b WITH (UPDLOCK, HOLDLOCK)
                      WHERE b.prosjekt_id = n.prosjekt_id);
END
