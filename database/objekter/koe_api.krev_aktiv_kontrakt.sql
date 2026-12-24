-- Låser statusen til transaksjonen er ferdig, og avviser en handling i en inaktiv kontrakt (51413).
-- HOLDLOCK leser den siste raden og holder en delt lås, også med READ_COMMITTED_SNAPSHOT, så
-- `koe_drift.sett_kontrakt_aktiv` venter på sendinger som pågår, og en senere sending ser utfallet.
CREATE OR ALTER PROCEDURE koe_api.krev_aktiv_kontrakt
  @prosjekt nvarchar(4000),
  @innlegg bit = 0
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @aktiv bit = (SELECT is_active FROM koe.projects WITH (HOLDLOCK) WHERE id = @prosjekt);
  IF @aktiv = 0 AND @innlegg = 0
    THROW 51413, N'Kontrakten er inaktiv', 1;
END
