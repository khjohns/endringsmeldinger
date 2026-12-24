CREATE OR ALTER TRIGGER koe.vedleggskvittering_uforanderlig ON koe.vedleggskvittering INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'En vedleggskvittering endres ikke', 1;
END
