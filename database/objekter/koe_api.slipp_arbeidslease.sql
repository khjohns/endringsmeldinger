CREATE OR ALTER PROCEDURE koe_api.slipp_arbeidslease
  @lease uniqueidentifier
AS
BEGIN
  SET NOCOUNT ON;
  DELETE koe.arbeidslease WHERE lease = @lease;
END
GO

GRANT EXECUTE ON koe_api.slipp_arbeidslease TO koe_runtime;
