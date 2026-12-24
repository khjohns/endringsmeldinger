-- Gjør kontrakten inaktiv eller aktiv igjen (DL-U20). Vilkårene bekreftes i
-- `server/kontraktsstatus.ts`. Svarer om statusen ble endret.
CREATE OR ALTER PROCEDURE koe_drift.sett_kontrakt_aktiv
  @prosjekt nvarchar(4000),
  @aktiv bit
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @aktiv IS NULL
    THROW 52093, N'Det må sies om kontrakten skal være aktiv', 1;
  BEGIN TRANSACTION;
  IF NOT EXISTS (SELECT 1 FROM koe.projects WITH (UPDLOCK, HOLDLOCK)
                  WHERE id = @prosjekt AND DATALENGTH(id) = DATALENGTH(@prosjekt))
    THROW 52073, N'Prosjektet er ikke registrert', 1;
  UPDATE koe.projects SET is_active = @aktiv WHERE id = @prosjekt AND is_active <> @aktiv;
  DECLARE @endret bit = @@ROWCOUNT;
  COMMIT;
  SELECT @endret AS endret;
END
GO

GRANT EXECUTE ON koe_drift.sett_kontrakt_aktiv TO koe_driftsrolle;
