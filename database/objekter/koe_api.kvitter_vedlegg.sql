CREATE OR ALTER PROCEDURE koe_api.kvitter_vedlegg
  @lease uniqueidentifier, @vedlegg_id uniqueidentifier, @operasjon nvarchar(20), @catenda_id nvarchar(100)
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @vedlegg_id IS NULL OR @operasjon IS NULL OR @catenda_id IS NULL OR DATALENGTH(@catenda_id) = 0
    THROW 51422, N'Vedlegget, operasjonen eller Catenda-ID-en mangler', 1;
  DECLARE @naa datetime2(3) = DATETRUNC(millisecond, SYSUTCDATETIME());
  DECLARE @jobb uniqueidentifier, @startet datetime2(3), @kvittert nvarchar(100);

  BEGIN TRANSACTION;
  EXEC koe_api.laas_lease @lease, N'levering', @naa, @jobb OUTPUT, @startet OUTPUT;
  IF NOT EXISTS (
    SELECT 1 FROM koe.jobb j
      JOIN koe.leveringsoppdrag o ON o.id = j.leveringsoppdrag_id
     CROSS APPLY koe.bundet_vedlegg(@vedlegg_id, j.sak_id, j.prosjekt_id) v
     WHERE j.jobb_id = @jobb
       AND EXISTS (SELECT 1 FROM koe.brevets_vedlegg(o.innhold) b WHERE b.vedlegg_id = @vedlegg_id))
    THROW 51422, N'Vedlegget hører ikke til brevet', 1;
  SELECT @kvittert = catenda_id FROM koe.vedleggskvittering WITH (UPDLOCK, HOLDLOCK)
   WHERE vedlegg_id = @vedlegg_id AND operasjon = @operasjon;
  IF @kvittert IS NULL
  BEGIN
    INSERT koe.vedleggskvittering (vedlegg_id, operasjon, prosjekt_id, leveringsoppdrag_id, catenda_id, forsoek_id, kvittert, forutsetning)
    SELECT @vedlegg_id, @operasjon, prosjekt_id, leveringsoppdrag_id, @catenda_id, @lease, @naa,
           IIF(@operasjon = N'dokumentreferanse', N'dokument', NULL)
      FROM koe.jobb WHERE jobb_id = @jobb;
    IF @operasjon = N'dokument'
      UPDATE koe.vedlegg SET innhold = NULL WHERE vedlegg_id = @vedlegg_id;
  END
  ELSE IF @kvittert COLLATE Latin1_General_100_BIN2 <> @catenda_id COLLATE Latin1_General_100_BIN2
    THROW 51409, N'Vedlegget er kvittert med en annen Catenda-ID', 1;
  COMMIT;
END
GO

GRANT EXECUTE ON koe_api.kvitter_vedlegg TO koe_runtime;
