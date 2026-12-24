CREATE OR ALTER TRIGGER koe.tilgangslogg_uforanderlig ON koe.tilgangslogg
INSTEAD OF UPDATE, DELETE AS
  THROW 51001, N'Tilgangsloggen kan ikke endres eller slettes', 1;
