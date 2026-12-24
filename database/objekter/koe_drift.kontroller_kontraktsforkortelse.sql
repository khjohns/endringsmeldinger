-- Avviser en forkortelse en annen kontrakt har. Låser nøkkelen til transaksjonen er ferdig, så to
-- samtidige registreringer ikke når den unike nøkkelen.
CREATE OR ALTER PROCEDURE koe_drift.kontroller_kontraktsforkortelse
  @prosjekt nvarchar(4000),
  @kontraktsforkortelse nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @opptatt nvarchar(100);
  SELECT @opptatt = prosjekt_id
    FROM koe.kontraktsparter WITH (UPDLOCK, HOLDLOCK)
   WHERE kontraktsforkortelse = @kontraktsforkortelse AND prosjekt_id <> @prosjekt;
  IF @opptatt IS NULL
    RETURN;
  DECLARE @melding nvarchar(2048);
  SELECT @melding = CONCAT(N'Kontraktsforkortelsen er i bruk av kontrakten «', COALESCE(k.kontraktsnavn, p.name),
                           N'» med prosjekt-ID-en ', p.id)
    FROM koe.projects p
    JOIN koe.kontraktsparter k ON k.prosjekt_id = p.id
   WHERE p.id = @opptatt;
  -- `THROW` leser et prosenttegn i navnet som en formatkode.
  SET @melding = REPLACE(@melding, N'%', N'%%');
  THROW 52095, @melding, 1;
END
