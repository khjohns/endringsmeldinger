CREATE OR ALTER TRIGGER koe.jobbforsoek_uforanderlig ON koe.jobbforsoek INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'Et jobbforsøk endres ikke', 1;
END
