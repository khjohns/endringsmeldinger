-- Arbeidsvalget 08.12 i #2765 (andre runde, punkt 1): nedlastingen av et sendt brev gir
-- PDF-en som er lagret for leveringsoppdraget i `koe.brevdokument`, den samme som ble lastet
-- opp til Catenda, når den finnes (MM-U50). Før første leveringsforsøk lager serveren den av
-- oppdraget, som før.
--
-- Kjøretiden har ingen rett på `koe.brevdokument`; prosedyren eies av `dbo`, så
-- eierskapskjeden gir lesingen, og filterpredikatet på tabellen
-- (`koe_sikkerhet.jobbkjoerer_eller_medlem`) og på `koe.leveringsoppdrag`
-- (`koe_sikkerhet.oppdrag_synlig`) gjelder kalleren. Godkjenneren slipper ikke gjennom
-- filteret på `koe.brevdokument` og får PDF-en laget av oppdraget.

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
