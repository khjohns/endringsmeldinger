-- Bytte av bibliotek ved ny registrering avvises når prosjektet har saker, som
-- bytte av Catenda-prosjekt (#868 punkt 3, svar 4 19.10 i #764). Leveringsjobbene
-- som venter, ville ellers blitt parkert med `kobling_endret`, og nye brev havnet i
-- et annet bibliotek enn de tidligere.
--
-- `koe_drift.kontroller_bytte` er det ene stedet vilkåret og meldingen for 52066
-- står. `registrer_prosjekt` kaller den under låsene, og skriptet kaller den før
-- Catenda-kallene (#877 #879-5). Uten en kobling eller uten saker kaster den ingenting.
--
-- Prosjekt-ID-en og virksomheten prøves som tomme med DATALENGTH, som skrankene
-- (#877 #889-3).

CREATE OR ALTER PROCEDURE koe_drift.kontroller_bytte
  @prosjekt nvarchar(4000),
  @catenda_prosjekt uniqueidentifier,
  @bibliotek uniqueidentifier
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @forrige uniqueidentifier, @forrige_bibliotek uniqueidentifier;
  SELECT @forrige = catenda_project_id, @forrige_bibliotek = library_id
    FROM koe.catenda_project_configs WITH (UPDLOCK, HOLDLOCK)
   WHERE internal_project_id = @prosjekt;
  IF NOT EXISTS (SELECT 1 FROM koe.prosjekt_med_saker WITH (UPDLOCK, HOLDLOCK) WHERE prosjekt_id = @prosjekt)
    RETURN;
  IF @forrige IS NULL OR @forrige <> @catenda_prosjekt
    THROW 52066, N'Prosjektet har saker: Catenda-prosjektet kan ikke byttes', 1;
  IF @forrige_bibliotek <> @bibliotek
    THROW 52066, N'Prosjektet har saker: Catenda-biblioteket kan ikke byttes', 1;
END
GO

GRANT EXECUTE ON koe_drift.kontroller_bytte TO koe_driftsrolle;
