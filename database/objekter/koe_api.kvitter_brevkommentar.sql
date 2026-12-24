CREATE OR ALTER PROCEDURE koe_api.kvitter_brevkommentar
  @lease uniqueidentifier, @kommentar_id nvarchar(100)
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @kommentar_id IS NULL OR DATALENGTH(@kommentar_id) = 0
    THROW 51422, N'Kommentaren mangler', 1;
  DECLARE @naa datetime2(3) = DATETRUNC(millisecond, SYSUTCDATETIME());
  DECLARE @jobb uniqueidentifier, @startet datetime2(3);

  BEGIN TRANSACTION;
  EXEC koe_api.laas_lease @lease, N'brevkommentar', @naa, @jobb OUTPUT, @startet OUTPUT;
  INSERT koe.leveringskvittering (leveringsoppdrag_id, operasjon, prosjekt_id, catenda_id, forsoek_id, kvittert)
  SELECT leveringsoppdrag_id, N'kommentar', prosjekt_id, @kommentar_id, @lease, @naa
    FROM koe.jobb WHERE jobb_id = @jobb;
  EXEC koe_api.avslutt_forsoek @jobb, @lease, @startet, @naa, N'utfoert', NULL;
  COMMIT;
END
GO

GRANT EXECUTE ON koe_api.kvitter_brevkommentar TO koe_runtime;
