CREATE OR ALTER PROCEDURE koe_api.vedlegg_i_levering
  @lease uniqueidentifier
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  DECLARE @naa datetime2(3) = DATETRUNC(millisecond, SYSUTCDATETIME());
  DECLARE @jobb uniqueidentifier, @startet datetime2(3);

  BEGIN TRANSACTION;
  EXEC koe_api.laas_lease @lease, N'levering', @naa, @jobb OUTPUT, @startet OUTPUT;
  SELECT COALESCE(LOWER(CONVERT(nvarchar(36), v.vedlegg_id)), LOWER(b.vedlegg_tekst)) AS vedlegg_id, b.filnavn,
         CAST(IIF(v.vedlegg_id IS NULL, 0, 1) AS bit) AS finnes,
         kd.catenda_id AS dokument_id, kr.catenda_id AS referanse_id
    FROM koe.jobb j
    JOIN koe.leveringsoppdrag o ON o.id = j.leveringsoppdrag_id
   CROSS APPLY koe.brevets_vedlegg(o.innhold) b
   OUTER APPLY koe.bundet_vedlegg(b.vedlegg_id, j.sak_id, j.prosjekt_id) v
    LEFT JOIN koe.vedleggskvittering kd ON kd.vedlegg_id = v.vedlegg_id AND kd.operasjon = N'dokument'
    LEFT JOIN koe.vedleggskvittering kr ON kr.vedlegg_id = v.vedlegg_id AND kr.operasjon = N'dokumentreferanse'
   WHERE j.jobb_id = @jobb
   ORDER BY b.posisjon;
  COMMIT;
END
GO

GRANT EXECUTE ON koe_api.vedlegg_i_levering TO koe_runtime;
