-- `@i_orden` er NULL når statusen er ukjent. Da står det ingen rad.
CREATE OR ALTER PROCEDURE koe_drift.sett_webhookstatus
  @prosjekt nvarchar(4000),
  @catenda_prosjekt uniqueidentifier,
  @i_orden bit
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @i_orden IS NULL
  BEGIN
    DELETE koe.webhookstatus WHERE prosjekt_id = @prosjekt;
    RETURN;
  END
  BEGIN TRANSACTION;
  UPDATE koe.webhookstatus WITH (UPDLOCK, HOLDLOCK)
     SET catenda_project_id = @catenda_prosjekt, i_orden = @i_orden,
         kontrollert = DATETRUNC(millisecond, SYSUTCDATETIME())
   WHERE prosjekt_id = @prosjekt;
  IF @@ROWCOUNT = 0
    INSERT koe.webhookstatus (prosjekt_id, catenda_project_id, i_orden)
    VALUES (@prosjekt, @catenda_prosjekt, @i_orden);
  COMMIT;
END
GO

GRANT EXECUTE ON koe_drift.sett_webhookstatus TO koe_driftsrolle;
