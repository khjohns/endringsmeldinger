CREATE OR ALTER TRIGGER koe.hendelse_uforanderlig ON koe.hendelse INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'Et lagret brev endres ikke', 1;
END
