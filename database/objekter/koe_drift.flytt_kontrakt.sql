-- Endrer bare hvilket prosjekt kontrakten hører til (LV-U114). Står kontrakten alt på
-- prosjektet, beholdes statusen fra registreringen.
CREATE OR ALTER PROCEDURE koe_drift.flytt_kontrakt
  @prosjekt nvarchar(4000),
  @samleprosjekt uniqueidentifier
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @prosjekt IS NULL OR LEN(@prosjekt) = 0 OR DATALENGTH(@prosjekt) > 200
     OR DATALENGTH(@prosjekt) <> DATALENGTH(RTRIM(@prosjekt))
    THROW 52043, N'Prosjekt-ID-en er tom, for lang eller har mellomrom til slutt', 1;

  BEGIN TRANSACTION;
  IF NOT EXISTS (SELECT 1 FROM koe.projects WITH (UPDLOCK, HOLDLOCK) WHERE id = @prosjekt)
    THROW 52073, N'Kontrakten er ikke registrert', 1;
  IF NOT EXISTS (SELECT 1 FROM koe.samleprosjekt WITH (HOLDLOCK) WHERE id = @samleprosjekt)
    THROW 52088, N'Prosjektet finnes ikke', 1;
  UPDATE p
     SET samleprosjekt_id = s.id, oekonomi_status_ved_registrering = s.oekonomi_status
    FROM koe.projects p
    JOIN koe.samleprosjekt s ON s.id = @samleprosjekt
   WHERE p.id = @prosjekt AND (p.samleprosjekt_id IS NULL OR p.samleprosjekt_id <> s.id);
  COMMIT;
END
GO

GRANT EXECUTE ON koe_drift.flytt_kontrakt TO koe_driftsrolle;
