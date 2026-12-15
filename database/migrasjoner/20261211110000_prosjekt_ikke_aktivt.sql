-- #2858, del B: en topic i et prosjekt som ikke er aktivt, får utfallet
-- `prosjekt_ikke_aktivt`, ikke `ukjent_side`. Koblingen kan være aktiv mens prosjektet ikke
-- er det, og da finner `koe_api.topicens_prosjekt` prosjektet (#1210). Prosedyren gir nå også
-- om prosjektet er aktivt, lest fra `koe_sikkerhet.aktivt_prosjekt` (arbeidsvalget 08.12 i
-- #2765). Prosedyren er ellers som i `20261211100000_topicboardet.sql`.

ALTER TABLE koe.innkommende_behandling DROP CONSTRAINT innkommende_behandling_utfall;
GO

ALTER TABLE koe.innkommende_behandling ADD CONSTRAINT innkommende_behandling_utfall CHECK (utfall IN (
  N'sak_opprettet', N'topic_fra_bh', N'sakstype_ikke_stoettet', N'topic_har_sak',
  N'laget_av_integrasjonen', N'ukjent_prosjekt', N'ukjent_forfatter', N'ukjent_side',
  N'avvist', N'ugyldig_hendelse', N'ikke_behandlet_type', N'feilet', N'tittel_kan_ikke_vises',
  N'prosjekt_ikke_aktivt'));
GO

CREATE OR ALTER PROCEDURE koe_api.topicens_prosjekt
  @catenda_prosjekt uniqueidentifier,
  @board uniqueidentifier,
  @topic uniqueidentifier = NULL
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @prosjekt nvarchar(100) = (
    SELECT TOP (1) t.prosjekt_id FROM koe.sak_catenda_topic t
      JOIN koe.catenda_project_configs k ON k.internal_project_id = t.prosjekt_id
     WHERE @topic IS NOT NULL
       AND TRY_CONVERT(uniqueidentifier, t.catenda_topic_id) = @topic
       AND TRY_CONVERT(uniqueidentifier, t.catenda_board_id) = @board
       AND k.catenda_project_id = @catenda_prosjekt AND k.is_active = 1);
  IF @prosjekt IS NOT NULL
    SELECT @prosjekt AS prosjekt_id, CAST(1 AS bit) AS fra_topickoblingen,
           CAST(IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.aktivt_prosjekt(@prosjekt)), 1, 0) AS bit) AS prosjekt_aktivt;
  ELSE
    SELECT b.prosjekt_id, CAST(0 AS bit) AS fra_topickoblingen,
           CAST(IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.aktivt_prosjekt(b.prosjekt_id)), 1, 0) AS bit) AS prosjekt_aktivt
      FROM koe_sikkerhet.prosjekt_med_topicboard(@catenda_prosjekt, @board) b;
END
