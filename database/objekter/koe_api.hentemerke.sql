CREATE OR ALTER PROCEDURE koe_api.hentemerke
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @merke bigint = NEXT VALUE FOR koe.hentemerke;
  SELECT CAST(DATETRUNC(millisecond, SYSUTCDATETIME()) AS datetime2(3)) AS hentet, @merke AS merke;
END
GO

GRANT EXECUTE ON koe_api.hentemerke TO koe_runtime;
