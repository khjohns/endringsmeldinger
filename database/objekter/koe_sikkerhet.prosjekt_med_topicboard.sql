-- #2858, del A: om en topic står på prosjektets topicboard, har ett hjem, som
-- `koe_sikkerhet.aktivt_prosjekt` og `aktivt_medlemskap` (arbeidsvalget 08.12 i #2765).
--
-- - `koe_sikkerhet.prosjekt_med_topicboard` gir prosjektet med en aktiv kobling til
--   Catenda-prosjektet og boardet. `koe_api.topicens_prosjekt` og `koe_api.hent_jobb` leser
--   den, og `koe.topicboard_godtatt` prøver boardet fra kalleren mot den.
-- - `koe_api.opprett_sak` og `koe_api.koble_topic` godtar en topic bare gjennom
--   `koe.topicboard_godtatt`, med Catenda-prosjektet fra webhooken. Boardet sammenlignes
--   som `uniqueidentifier` og må stå i den kanoniske formen (`koe.er_uuid`).
--
-- Prosedyrene er ellers som i katalogen før denne fila.

CREATE OR ALTER FUNCTION koe_sikkerhet.prosjekt_med_topicboard(@catenda_prosjekt uniqueidentifier, @board uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT k.internal_project_id AS prosjekt_id
  FROM koe.catenda_project_configs k
 WHERE k.catenda_project_id = @catenda_prosjekt
   AND k.topic_board_id = @board
   AND k.is_active = 1;
