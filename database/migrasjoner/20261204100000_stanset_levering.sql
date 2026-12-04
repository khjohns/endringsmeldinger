-- #1046: leveringsoppdragene i saken der leveringen er stanset, for visningen etter LV-U16.
-- Leveringen er stanset når leveringsjobben er parkert, og når den venter på en topic som
-- ikke kommer fordi jobben for topicen er parkert (LV-U9). Begge venter på driften
-- (`koe_api.start_jobb_paa_nytt`). En jobb for topicen blir ikke parkert etter at topicen
-- er kvittert, så en parkert jobb for topicen betyr at saken ikke har topic.
--
-- Kjøretiden har ingen rett på `koe.jobb`; prosedyren eies av `dbo`, så eierskapskjeden gir
-- lesingen, og filterpredikatene på `koe.jobb` og `koe.leveringsoppdrag` gjelder kalleren.
-- Filteret på `koe.jobb` blir det samme som på `koe.leveringsoppdrag` (`oppdrag_synlig`,
-- `20261115120000_godkjenner_brev_og_liste.sql`), så godkjenneren i en åpen pakke i saken
-- (GFK-U9), som leser saken, også ser at leveringen er stanset. Blokkpredikatene står.

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  DROP FILTER PREDICATE ON koe.jobb;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD FILTER PREDICATE koe_sikkerhet.oppdrag_synlig(prosjekt_id, sak_id) ON koe.jobb;
GO

CREATE PROCEDURE koe_api.stansede_leveringer
  @sak_id nvarchar(36)
AS
BEGIN
  SET NOCOUNT ON;
  SELECT LOWER(CONVERT(nvarchar(36), o.id)) AS leveringsoppdrag_id
    FROM koe.jobb j
    JOIN koe.leveringsoppdrag o
      ON o.id = j.leveringsoppdrag_id AND o.prosjekt_id = j.prosjekt_id AND o.sak_id = j.sak_id
   WHERE j.jobbtype = N'levering'
     AND j.sak_id = @sak_id
     AND j.prosjekt_id = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000))
     AND (j.tilstand = N'parkert'
          OR (j.tilstand = N'venter'
              AND EXISTS (SELECT 1 FROM koe.jobb t
                           WHERE t.jobbtype = N'catenda_topic' AND t.tilstand = N'parkert'
                             AND t.sak_id = j.sak_id AND t.prosjekt_id = j.prosjekt_id)));
END
GO

GRANT EXECUTE ON koe_api.stansede_leveringer TO koe_runtime;
