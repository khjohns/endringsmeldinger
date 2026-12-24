CREATE OR ALTER PROCEDURE koe_api.registrer_jobbfeil
  @lease uniqueidentifier, @utfall nvarchar(20), @melding nvarchar(400)
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @utfall IS NULL OR @utfall NOT IN (N'feilet', N'usikkert', N'avvist') OR @melding IS NULL OR LEN(@melding) = 0
    THROW 51422, N'Utfallet eller meldingen mangler', 1;
  DECLARE @naa datetime2(3) = DATETRUNC(millisecond, SYSUTCDATETIME());
  DECLARE @jobb uniqueidentifier, @startet datetime2(3);

  BEGIN TRANSACTION;
  EXEC koe_api.laas_lease @lease, NULL, @naa, @jobb OUTPUT, @startet OUTPUT;
  EXEC koe_api.avslutt_forsoek @jobb, @lease, @startet, @naa, @utfall, @melding;
  SELECT tilstand FROM koe.jobb WHERE jobb_id = @jobb;
  COMMIT;
END
GO

GRANT EXECUTE ON koe_api.registrer_jobbfeil TO koe_runtime;
