CREATE OR ALTER TRIGGER koe.sakstype_uforanderlig ON koe.sakstype INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'Sakstypen endres og slettes ikke', 1;
END
