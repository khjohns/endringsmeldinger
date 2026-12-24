-- Et brev er levert når jobben for det er utført, med dokumentet og vedleggene.
CREATE OR ALTER PROCEDURE koe_drift.antall_brev_ikke_levert
  @prosjekt nvarchar(4000),
  @antall int OUTPUT
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  SELECT @antall = COUNT(*)
    FROM koe.jobb
   WHERE prosjekt_id = @prosjekt AND jobbtype = N'levering' AND tilstand <> N'utfoert';
END
