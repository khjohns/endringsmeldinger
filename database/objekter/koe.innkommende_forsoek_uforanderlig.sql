CREATE OR ALTER TRIGGER koe.innkommende_forsoek_uforanderlig ON koe.innkommende_forsoek INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'Et forsøk i innboksen endres ikke', 1;
END
