CREATE OR ALTER TRIGGER koe.topic_kommentar_uforanderlig ON koe.topic_kommentar INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'En kommentarkvittering endres ikke', 1;
END
