CREATE OR ALTER TRIGGER koe.sak_kode_uforanderlig ON koe.sak_kode INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'Sakens kode endres og slettes ikke', 1;
END
