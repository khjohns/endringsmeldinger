CREATE OR ALTER TRIGGER koe.godkjenningssteg_uforanderlig ON koe.godkjenningssteg INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'Et godkjenningssteg endres ikke', 1;
END
