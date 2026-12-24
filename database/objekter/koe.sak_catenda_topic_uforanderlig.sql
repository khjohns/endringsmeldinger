CREATE OR ALTER TRIGGER koe.sak_catenda_topic_uforanderlig ON koe.sak_catenda_topic INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'Topicen til en sak endres ikke', 1;
END
