-- Bare én instans av serveren behandler innboksen og skriver kommentarene i Catenda om gangen
-- (#3409, #3436). Kjøreren leser kommentarene på topicen før den skriver, så to instanser kunne
-- skrive den samme (#972). Leasen tas før raden velges, og `lease` er NULL når en annen har den.
CREATE OR ALTER PROCEDURE koe_api.ta_innbokslease
  @leasetid_sekunder int
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  DECLARE @lease uniqueidentifier, @laas int;
  BEGIN TRANSACTION;
  EXEC @laas = sp_getapplock @Resource = N'koe.arbeidslease:valg', @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 2000;
  IF @laas >= 0
    EXEC koe.ta_arbeidslease N'innboksen', @leasetid_sekunder, @lease OUTPUT;
  COMMIT;
  SELECT @lease AS lease;
END
GO

GRANT EXECUTE ON koe_api.ta_innbokslease TO koe_runtime;
