-- Arbeidsvalget 08.12 i #2765 (andre runde, punkt 1): nedlastingen av et sendt brev gir
-- PDF-en som er lagret for leveringsoppdraget i `koe.brevdokument`, den samme som ble lastet
-- opp til Catenda, når den finnes (MM-U50). Før første leveringsforsøk lager serveren den av
-- oppdraget, som før.
--
-- Kjøretiden har ingen rett på `koe.brevdokument`; prosedyren eies av `dbo`, så
-- eierskapskjeden gir lesingen, og filterpredikatene på tabellen og på `koe.leveringsoppdrag`
-- gjelder kalleren. Filteret på `koe.brevdokument` får samme vilkår som oppdraget nederst i
-- fila.

CREATE PROCEDURE koe_api.lagret_brevdokument
  @leveringsoppdrag_id uniqueidentifier
AS
BEGIN
  SET NOCOUNT ON;
  SELECT d.pdf
    FROM koe.brevdokument d
    JOIN koe.leveringsoppdrag o ON o.id = d.leveringsoppdrag_id
   WHERE d.leveringsoppdrag_id = @leveringsoppdrag_id;
END
GO

GRANT EXECUTE ON koe_api.lagret_brevdokument TO koe_runtime;
GO

-- Arbeidsvalget 08.12 i #2765: godkjenneren i en åpen pakke i saken leser også den lagrede
-- PDF-en, med samme vilkår som for leveringsoppdraget. Filteret er det på
-- `koe.leveringskvittering`, som også er nøklet på oppdraget: partene og jobbkjøreren etter
-- prosjektet, og godkjenneren etter saken til oppdraget (`godkjenner_i_sak`).
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  DROP FILTER PREDICATE ON koe.brevdokument;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD FILTER PREDICATE koe_sikkerhet.leveringskvittering_synlig(prosjekt_id, leveringsoppdrag_id) ON koe.brevdokument;
GO
