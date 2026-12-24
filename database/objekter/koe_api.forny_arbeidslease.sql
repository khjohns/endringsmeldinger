-- Forlenger leasen til `@leasetid_sekunder` fra nå, som `koe_api.forny_lease` for en jobb.
CREATE OR ALTER PROCEDURE koe_api.forny_arbeidslease
  @lease uniqueidentifier, @leasetid_sekunder int
AS
BEGIN
  SET NOCOUNT ON;
  IF @leasetid_sekunder IS NULL OR @leasetid_sekunder NOT BETWEEN 1 AND 3600
    THROW 51422, N'Leasetiden må være mellom 1 og 3600 sekunder', 1;
  DECLARE @naa datetime2(3) = DATETRUNC(millisecond, SYSUTCDATETIME());
  UPDATE koe.arbeidslease
     SET utloeper = DATEADD(second, @leasetid_sekunder, @naa)
   WHERE lease = @lease AND utloeper > @naa;
  IF @@ROWCOUNT = 0
    THROW 54001, N'Leasen gjelder ikke', 1;
END
GO

GRANT EXECUTE ON koe_api.forny_arbeidslease TO koe_runtime;
