CREATE OR ALTER TRIGGER koe.innkommende_hendelse_uforanderlig ON koe.innkommende_hendelse INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'En mottatt hendelse endres ikke', 1;
END
