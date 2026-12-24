-- Bare én instans av serveren skriver kommentarer i Catenda om gangen (#3409). Kjøreren leser
-- kommentarene på topicen før den skriver, så to instanser kunne skrive den samme (#972). Leasen
-- tas før kommentaren velges, og `lease` er NULL når en annen har den.
CREATE PROCEDURE koe_api.ta_kommentarlease
  @leasetid_sekunder int
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  DECLARE @lease uniqueidentifier, @laas int;
  BEGIN TRANSACTION;
  EXEC @laas = sp_getapplock @Resource = N'koe.arbeidslease:valg', @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 2000;
  IF @laas >= 0
    EXEC koe.ta_arbeidslease N'kommentarer', @leasetid_sekunder, @lease OUTPUT;
  COMMIT;
  SELECT @lease AS lease;
END
GO

GRANT EXECUTE ON koe_api.ta_kommentarlease TO koe_runtime;
GO
