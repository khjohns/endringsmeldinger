CREATE OR ALTER TRIGGER koe.leveringskvittering_uforanderlig ON koe.leveringskvittering INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'En leveringskvittering endres ikke', 1;
END
