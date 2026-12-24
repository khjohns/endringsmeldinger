-- Et prosjekt registreres bare med en mappe i biblioteket (LV-U106, #3174).
--
-- `koe_drift.kontroller_mappe` er det ene stedet vilkåret og meldingen for 52086 står.
-- `registrer_prosjekt` kaller den under låsene, og skriptet kaller den før Catenda-kallene, så et
-- board ikke opprettes for en registrering som avvises. Mappen som står, beholdes uten `--mappe`
-- bare når både Catenda-prosjektet og biblioteket er de samme.

CREATE OR ALTER PROCEDURE koe_drift.kontroller_mappe
  @prosjekt nvarchar(4000),
  @catenda_prosjekt uniqueidentifier,
  @bibliotek uniqueidentifier,
  @mappe uniqueidentifier
AS
BEGIN
  SET NOCOUNT ON;
  IF @mappe IS NOT NULL
    RETURN;
  IF NOT EXISTS (SELECT 1 FROM koe.catenda_project_configs WITH (UPDLOCK, HOLDLOCK)
                  WHERE internal_project_id = @prosjekt AND catenda_project_id = @catenda_prosjekt
                    AND library_id = @bibliotek AND folder_id IS NOT NULL)
    THROW 52086, N'Prosjektet har ingen mappe i biblioteket: oppgi mappen med --mappe', 1;
END
GO

GRANT EXECUTE ON koe_drift.kontroller_mappe TO koe_driftsrolle;
