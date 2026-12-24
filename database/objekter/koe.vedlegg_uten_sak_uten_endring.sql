CREATE OR ALTER TRIGGER koe.vedlegg_uten_sak_uten_endring ON koe.vedlegg_uten_sak INSTEAD OF UPDATE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'Et vedlegg endres ikke', 1;
END
