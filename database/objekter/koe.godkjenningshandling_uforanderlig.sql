CREATE OR ALTER TRIGGER koe.godkjenningshandling_uforanderlig ON koe.godkjenningshandling INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'En godkjenningshandling endres ikke', 1;
END
