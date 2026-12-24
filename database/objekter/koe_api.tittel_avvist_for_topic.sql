-- Om en tidligere hendelse for topicen i prosjektet ble avvist for tittelen, og topicen ikke
-- er koblet til en sak i prosjektet. Da behandles en endring av topicen som et nytt forsøk på opprettelsen.
CREATE OR ALTER PROCEDURE koe_api.tittel_avvist_for_topic
  @prosjekt_id nvarchar(100),
  @catenda_topic_id nvarchar(100)
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  SELECT CAST(IIF(EXISTS (
    SELECT 1 FROM koe.innkommende_behandling
     WHERE utfall = N'tittel_kan_ikke_vises' AND prosjekt_id = @prosjekt_id
       AND catenda_topic_id = @catenda_topic_id)
    AND NOT EXISTS (
    SELECT 1 FROM koe.sak_catenda_topic
     WHERE prosjekt_id = @prosjekt_id AND catenda_topic_id = @catenda_topic_id), 1, 0) AS bit) AS avvist;
END
GO

GRANT EXECUTE ON koe_api.tittel_avvist_for_topic TO koe_runtime;
