CREATE OR ALTER TRIGGER koe.prosjekt_med_brev_uforanderlig ON koe.prosjekt_med_brev INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'At kontrakten har et sendt brev, endres ikke', 1;
END
