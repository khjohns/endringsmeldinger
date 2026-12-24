CREATE OR ALTER TRIGGER koe.brevdokument_uforanderlig ON koe.brevdokument INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'Et brevdokument endres ikke', 1;
END
