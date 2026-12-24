CREATE OR ALTER PROCEDURE koe_api.koble_topic
  @sak_id nvarchar(36), @prosjekt_id nvarchar(100), @catenda_board_id nvarchar(100), @catenda_topic_id nvarchar(100),
  @catenda_topic_nummer int, @catenda_prosjekt uniqueidentifier
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  IF koe.topicboard_godtatt(@prosjekt_id, @catenda_prosjekt, @catenda_board_id) = 0
    THROW 51412, N'Topicen står ikke på prosjektets topic-board for nye saker', 1;
  INSERT koe.sak_catenda_topic (sak_id, prosjekt_id, catenda_board_id, catenda_topic_id, catenda_topic_nummer)
  VALUES (@sak_id, @prosjekt_id, @catenda_board_id, @catenda_topic_id, @catenda_topic_nummer);
END
