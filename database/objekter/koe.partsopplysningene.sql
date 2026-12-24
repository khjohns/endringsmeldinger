-- Opplysningene om én part fra driftsskriptet som rader med feltet og verdien, med en adresse
-- som `postadresse_poststed` og så videre. `koe_drift.sett_kontraktsparter` kontrollerer formen først.
CREATE OR ALTER FUNCTION koe.partsopplysningene(@opplysninger nvarchar(max))
RETURNS @felt TABLE (felt nvarchar(100), verdi nvarchar(max))
AS
BEGIN
  INSERT @felt
    SELECT r.[key], r.value FROM OPENJSON(@opplysninger) r WHERE r.type = 1;
  INSERT @felt
    SELECT r.[key] + N'_' + a.[key], a.value
      FROM OPENJSON(@opplysninger) r CROSS APPLY OPENJSON(r.value) a
     WHERE r.type = 5 AND a.type = 1;
  RETURN;
END
