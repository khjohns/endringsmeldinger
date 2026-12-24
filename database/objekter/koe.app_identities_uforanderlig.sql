CREATE OR ALTER TRIGGER koe.app_identities_uforanderlig ON koe.app_identities INSTEAD OF UPDATE, DELETE AS
  THROW 51001, N'En identitet endres ikke', 1;
