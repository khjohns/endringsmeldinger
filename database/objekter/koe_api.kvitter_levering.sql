CREATE OR ALTER PROCEDURE koe_api.kvitter_levering
  @lease uniqueidentifier, @referanse_id nvarchar(100)
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF DATALENGTH(@referanse_id) = 0
    THROW 51422, N'Dokumentreferansen mangler', 1;
  DECLARE @naa datetime2(3) = DATETRUNC(millisecond, SYSUTCDATETIME());
  DECLARE @jobb uniqueidentifier, @startet datetime2(3), @innhold nvarchar(max),
          @sak nvarchar(36), @prosjekt nvarchar(100);

  BEGIN TRANSACTION;
  EXEC koe_api.laas_lease @lease, N'levering', @naa, @jobb OUTPUT, @startet OUTPUT;
  SELECT @innhold = o.innhold, @sak = j.sak_id, @prosjekt = j.prosjekt_id
    FROM koe.jobb j JOIN koe.leveringsoppdrag o ON o.id = j.leveringsoppdrag_id
   WHERE j.jobb_id = @jobb;
  IF IIF(JSON_QUERY(@innhold, '$.dokument') IS NULL, 1, 0) <> IIF(@referanse_id IS NULL, 1, 0)
    THROW 51422, N'Dokumentreferansen mangler, eller oppdraget har ikke noe dokument', 1;
  IF EXISTS (
    SELECT 1 FROM koe.brevets_vedlegg(@innhold) b
     WHERE NOT EXISTS (SELECT 1 FROM koe.bundet_vedlegg(b.vedlegg_id, @sak, @prosjekt) v
                         JOIN koe.vedleggskvittering k
                           ON k.vedlegg_id = v.vedlegg_id AND k.operasjon = N'dokumentreferanse'))
    THROW 51422, N'Et vedlegg i brevet står ikke på topicen', 1;
  IF @referanse_id IS NOT NULL
    INSERT koe.leveringskvittering (leveringsoppdrag_id, operasjon, prosjekt_id, catenda_id, forsoek_id, kvittert, forutsetning)
    SELECT leveringsoppdrag_id, N'dokumentreferanse', prosjekt_id, @referanse_id, @lease, @naa, N'dokument'
      FROM koe.jobb WHERE jobb_id = @jobb;
  EXEC koe_api.avslutt_forsoek @jobb, @lease, @startet, @naa, N'utfoert', NULL;
  COMMIT;
END
GO

GRANT EXECUTE ON koe_api.kvitter_levering TO koe_runtime;
