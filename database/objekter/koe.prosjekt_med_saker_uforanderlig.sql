CREATE OR ALTER TRIGGER koe.prosjekt_med_saker_uforanderlig ON koe.prosjekt_med_saker INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'At prosjektet har saker, endres ikke', 1;
END
