CREATE OR ALTER PROCEDURE koe_drift.sett_kontraktssum
  @prosjekt nvarchar(4000),
  @kontraktssum decimal(15, 2),
  @lest decimal(15, 2) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @kontraktssum IS NULL OR @kontraktssum <= 0
    THROW 52075, N'Kontraktssummen må være større enn 0', 1;
  BEGIN TRANSACTION;
  IF NOT EXISTS (SELECT 1 FROM koe.projects WITH (UPDLOCK, HOLDLOCK) WHERE id = @prosjekt)
    THROW 52073, N'Prosjektet er ikke registrert', 1;
  DECLARE @naa decimal(15, 2);
  SELECT @naa = kontraktssum FROM koe.kontraktssum WITH (UPDLOCK, HOLDLOCK) WHERE prosjekt_id = @prosjekt;
  IF @naa IS DISTINCT FROM @lest
    THROW 52097, N'Kontraktssummen er registrert eller endret etter at den ble lest', 1;
  IF @naa IS NOT NULL
    UPDATE koe.kontraktssum SET kontraktssum = @kontraktssum WHERE prosjekt_id = @prosjekt;
  ELSE
    INSERT koe.kontraktssum (prosjekt_id, kontraktssum) VALUES (@prosjekt, @kontraktssum);
  COMMIT;
END
GO

GRANT EXECUTE ON koe_drift.sett_kontraktssum TO koe_driftsrolle;
