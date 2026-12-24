CREATE OR ALTER PROCEDURE koe_api.vedleggsinnhold
  @lease uniqueidentifier, @vedlegg_id uniqueidentifier
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  DECLARE @naa datetime2(3) = DATETRUNC(millisecond, SYSUTCDATETIME());
  DECLARE @jobb uniqueidentifier, @startet datetime2(3);

  BEGIN TRANSACTION;
  EXEC koe_api.laas_lease @lease, N'levering', @naa, @jobb OUTPUT, @startet OUTPUT;
  SELECT v.innhold
    FROM koe.jobb j
    JOIN koe.leveringsoppdrag o ON o.id = j.leveringsoppdrag_id
   CROSS APPLY koe.bundet_vedlegg(@vedlegg_id, j.sak_id, j.prosjekt_id) v
   WHERE j.jobb_id = @jobb AND v.innhold IS NOT NULL
     AND EXISTS (SELECT 1 FROM koe.brevets_vedlegg(o.innhold) b WHERE b.vedlegg_id = @vedlegg_id);
  COMMIT;
END
GO

GRANT EXECUTE ON koe_api.vedleggsinnhold TO koe_runtime;
