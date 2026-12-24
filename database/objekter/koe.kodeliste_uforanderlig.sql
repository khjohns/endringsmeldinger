CREATE OR ALTER TRIGGER koe.kodeliste_uforanderlig ON koe.kodeliste INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'Kodelisten endres og slettes ikke', 1;
END
