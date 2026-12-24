-- Mot endring: saken, brevet og oppdraget endres og slettes aldri, heller ikke
-- av eieren. En tabell i `koe` uten en slik trigger står i den lukkede listen i
-- `server/tester/journal.test.ts`. TRUNCATE avfyrer ingen trigger; saken og
-- brevet har fremmednøkler mot seg og kan ikke tømmes, og oppdraget krever ALTER.
CREATE OR ALTER TRIGGER koe.sak_metadata_uforanderlig ON koe.sak_metadata INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'Saken flyttes og slettes ikke', 1;
END
