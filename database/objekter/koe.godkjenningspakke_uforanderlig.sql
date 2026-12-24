CREATE OR ALTER TRIGGER koe.godkjenningspakke_uforanderlig ON koe.godkjenningspakke INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'En godkjenningspakke endres ikke', 1;
END
