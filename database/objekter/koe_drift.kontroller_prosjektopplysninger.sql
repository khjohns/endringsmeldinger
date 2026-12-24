-- Formen på opplysningene drift fører om prosjektet. NULL og en tom tekst kontrolleres av kalleren.
CREATE OR ALTER PROCEDURE koe_drift.kontroller_prosjektopplysninger
  @nummer nvarchar(4000),
  @navn nvarchar(4000),
  @prosjekttype nvarchar(4000),
  @adresse nvarchar(4000),
  @websak_saksnummer nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  IF DATALENGTH(@nummer) > 200 OR (DATALENGTH(@nummer) > 0 AND koe.navn_paa_en_linje(@nummer) = 0)
    THROW 52065, N'Prosjektnummeret er for langt, har mellomrom i endene eller har kontrolltegn eller linjeskift', 1;
  IF EXISTS (
    SELECT 1 FROM (VALUES (@navn), (@prosjekttype), (@adresse), (@websak_saksnummer)) felt(verdi)
     WHERE DATALENGTH(verdi) > 0 AND (DATALENGTH(verdi) > 800 OR koe.navn_paa_en_linje(verdi) = 0)
  )
    THROW 52065, N'En opplysning om prosjektet er for lang, har mellomrom i endene eller har kontrolltegn eller linjeskift', 1;
END
