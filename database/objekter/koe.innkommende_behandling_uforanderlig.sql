CREATE OR ALTER TRIGGER koe.innkommende_behandling_uforanderlig ON koe.innkommende_behandling INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'Et utfall i innboksen endres ikke', 1;
END
