CREATE OR ALTER PROCEDURE koe_api.kvitter_dokument
  @lease uniqueidentifier, @dokument_id nvarchar(100)
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @dokument_id IS NULL OR DATALENGTH(@dokument_id) = 0
    THROW 51422, N'Dokumentet mangler', 1;
  DECLARE @naa datetime2(3) = DATETRUNC(millisecond, SYSUTCDATETIME());
  DECLARE @jobb uniqueidentifier, @startet datetime2(3);

  BEGIN TRANSACTION;
  EXEC koe_api.laas_lease @lease, N'levering', @naa, @jobb OUTPUT, @startet OUTPUT;
  INSERT koe.leveringskvittering (leveringsoppdrag_id, operasjon, prosjekt_id, catenda_id, forsoek_id, kvittert)
  SELECT leveringsoppdrag_id, N'dokument', prosjekt_id, @dokument_id, @lease, @naa
    FROM koe.jobb WHERE jobb_id = @jobb;
  COMMIT;
END
GO

GRANT EXECUTE ON koe_api.kvitter_dokument TO koe_runtime;
