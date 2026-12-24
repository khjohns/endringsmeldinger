-- Forlenger leasen til `@leasetid_sekunder` fra nå. En utløpt eller ukjent lease
-- fornyes ikke (54001), som i `koe_api.laas_lease`.
CREATE OR ALTER PROCEDURE koe_api.forny_lease
  @lease uniqueidentifier, @leasetid_sekunder int
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @leasetid_sekunder IS NULL OR @leasetid_sekunder NOT BETWEEN 1 AND 3600
    THROW 51422, N'Leasetiden må være mellom 1 og 3600 sekunder', 1;
  DECLARE @naa datetime2(3) = DATETRUNC(millisecond, SYSUTCDATETIME());
  DECLARE @jobb uniqueidentifier, @startet datetime2(3);

  BEGIN TRANSACTION;
  EXEC koe_api.laas_lease @lease, NULL, @naa, @jobb OUTPUT, @startet OUTPUT;
  UPDATE koe.jobb SET lease_utloeper = DATEADD(second, @leasetid_sekunder, @naa) WHERE jobb_id = @jobb;
  COMMIT;
END
GO

GRANT EXECUTE ON koe_api.forny_lease TO koe_runtime;
