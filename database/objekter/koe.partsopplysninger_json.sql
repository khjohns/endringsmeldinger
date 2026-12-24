-- Opplysningene om parten på `side` i prosjektet som et JSON-objekt i formen driftsskriptet
-- skriver dem, uten felt for det som mangler. NULL når ingen opplysninger er satt.
CREATE OR ALTER FUNCTION koe.partsopplysninger_json(@prosjekt nvarchar(100), @side nvarchar(2))
RETURNS nvarchar(max)
AS
BEGIN
  RETURN (
    SELECT o.organisasjonsnummer, o.organisasjonsform,
           o.forretningsadresse_adresse AS [forretningsadresse.adresse],
           o.forretningsadresse_postnummer AS [forretningsadresse.postnummer],
           o.forretningsadresse_poststed AS [forretningsadresse.poststed],
           o.postadresse_adresse AS [postadresse.adresse],
           o.postadresse_postnummer AS [postadresse.postnummer],
           o.postadresse_poststed AS [postadresse.poststed],
           o.epost, o.telefon
      FROM koe.partsopplysninger o
     WHERE o.prosjekt_id = @prosjekt AND o.side = @side
       FOR JSON PATH, WITHOUT_ARRAY_WRAPPER
  );
END
