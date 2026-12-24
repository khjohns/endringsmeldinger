CREATE OR ALTER TRIGGER koe.sakrelasjon_uforanderlig ON koe.sakrelasjon INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'Relasjonen endres og slettes ikke', 1;
END
