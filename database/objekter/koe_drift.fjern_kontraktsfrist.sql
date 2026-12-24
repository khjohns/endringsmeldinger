-- Et krav kan vise til fristen når prosjektet har saker, så da fjernes den ikke.
CREATE OR ALTER PROCEDURE koe_drift.fjern_kontraktsfrist
  @prosjekt nvarchar(4000),
  @frist_id int
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  BEGIN TRANSACTION;
  IF EXISTS (SELECT 1 FROM koe.prosjekt_med_saker WITH (UPDLOCK, HOLDLOCK) WHERE prosjekt_id = @prosjekt)
    THROW 52081, N'Prosjektet har saker, så fristen kan ikke fjernes', 1;
  DELETE koe.kontraktsfrist WHERE prosjekt_id = @prosjekt AND frist_id = @frist_id;
  IF @@ROWCOUNT = 0
    THROW 52080, N'Prosjektet har ingen frist med den ID-en', 1;
  COMMIT;
END
GO

GRANT EXECUTE ON koe_drift.fjern_kontraktsfrist TO koe_driftsrolle;
