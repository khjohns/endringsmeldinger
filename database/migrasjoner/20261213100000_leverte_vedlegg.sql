-- #2026 og #2028: lesingen av saken gir leveringen per vedlegg, så visningen kan si om
-- vedleggene til et brev er levert til Catenda, også for et registrert brev uten dokument
-- (LV-U11, arbeidsvalget 16.11 i #2026).
--
-- `koe_api.leverte_vedlegg` gir hvert vedlegg i hvert leveringsoppdrag i saken, i
-- rekkefølgen brevet har dem, med tidspunktet i kvitteringen for dokumentreferansen på
-- topicen. Kvitteringen gjelder vedlegget, ikke oppdraget: et vedlegg et senere brev viser til
-- igjen, er levert med det første brevet (`20261020020000_vedleggslevering.sql`). Lista leses
-- med `koe.brevets_vedlegg`, som leveringen.
--
-- Kjøretiden har ingen rett på `koe.vedleggskvittering`; prosedyren eies av `dbo`, så
-- eierskapskjeden gir lesingen, og filterpredikatene gjelder kalleren, som i
-- `koe_api.stansede_leveringer`. Filteret på `koe.vedleggskvittering` blir det samme som på
-- `koe.leveringskvittering` (`leveringskvittering_synlig`), så godkjenneren i en åpen pakke i
-- saken (GFK-U9), som ser at brevet er levert, også ser vedleggene. Blokkpredikatet står.

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  DROP FILTER PREDICATE ON koe.vedleggskvittering;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD FILTER PREDICATE koe_sikkerhet.leveringskvittering_synlig(prosjekt_id, leveringsoppdrag_id) ON koe.vedleggskvittering;
GO

CREATE PROCEDURE koe_api.leverte_vedlegg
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
