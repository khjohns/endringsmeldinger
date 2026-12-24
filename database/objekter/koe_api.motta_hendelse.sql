CREATE OR ALTER PROCEDURE koe_api.motta_hendelse
  @kilde nvarchar(4000),
  @hendelse_id nvarchar(4000),
  @hendelsestype nvarchar(4000),
  @kropp nvarchar(max),
  @ny bit OUTPUT,
  @korrelasjons_id uniqueidentifier = NULL
AS
BEGIN
  SET NOCOUNT ON;
  INSERT koe.innkommende_hendelse (kilde, hendelse_id, hendelsestype, kropp, korrelasjons_id)
  SELECT @kilde, @hendelse_id, @hendelsestype, @kropp, @korrelasjons_id
   WHERE NOT EXISTS (
     SELECT 1 FROM koe.innkommende_hendelse WITH (UPDLOCK, HOLDLOCK)
      WHERE kilde = @kilde AND hendelse_id = @hendelse_id);
  SET @ny = CASE WHEN @@ROWCOUNT = 1 THEN 1 ELSE 0 END;
END
GO

GRANT EXECUTE ON koe_api.motta_hendelse TO koe_runtime;
