CREATE OR ALTER TRIGGER koe.kvittering_uforanderlig ON koe.kvittering INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'En kvittering endres ikke', 1;
END
