CREATE OR ALTER PROCEDURE koe_api.leverte_vedlegg
  @sak_id nvarchar(36)
AS
BEGIN
  SET NOCOUNT ON;
  SELECT LOWER(CONVERT(nvarchar(36), o.id)) AS leveringsoppdrag_id,
         LOWER(b.vedlegg_tekst) AS vedlegg_id, k.kvittert AS levert
    FROM koe.leveringsoppdrag o
   CROSS APPLY koe.brevets_vedlegg(o.innhold) b
    LEFT JOIN koe.vedleggskvittering k
      ON k.vedlegg_id = b.vedlegg_id AND k.prosjekt_id = o.prosjekt_id
     AND k.operasjon = N'dokumentreferanse'
   WHERE o.sak_id = @sak_id
     AND o.prosjekt_id = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000))
   ORDER BY o.id, b.posisjon;
END
GO

GRANT EXECUTE ON koe_api.leverte_vedlegg TO koe_runtime;
