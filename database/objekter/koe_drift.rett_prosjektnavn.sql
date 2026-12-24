-- Prosjektets navn i brevene (LV-U114). Beskrivelsen registreringen laget av navnet, følger navnet.
CREATE OR ALTER PROCEDURE koe_drift.rett_prosjektnavn
  @prosjekt nvarchar(4000),
  @navn nvarchar(4000),
  @lest nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @navn IS NULL OR LEN(@navn) = 0 OR DATALENGTH(@navn) > 800 OR koe.navn_paa_en_linje(@navn) = 0
    THROW 52065, N'Navnet er tomt, for langt, har mellomrom i endene eller har kontrolltegn eller linjeskift', 1;
  BEGIN TRANSACTION;
  DECLARE @naa nvarchar(400);
  SELECT @naa = name FROM koe.projects WITH (UPDLOCK, HOLDLOCK)
   WHERE id = @prosjekt AND DATALENGTH(id) = DATALENGTH(@prosjekt);
  IF @naa IS NULL
    THROW 52073, N'Prosjektet er ikke registrert', 1;
  IF @naa IS DISTINCT FROM @lest
    THROW 52097, N'Prosjektets navn er endret etter at det ble lest', 1;
  UPDATE koe.projects
     SET name = @navn,
         description = IIF(description = N'Prosjekt ' + @naa, N'Prosjekt ' + @navn, description)
   WHERE id = @prosjekt;
  COMMIT;
END
GO

GRANT EXECUTE ON koe_drift.rett_prosjektnavn TO koe_driftsrolle;
