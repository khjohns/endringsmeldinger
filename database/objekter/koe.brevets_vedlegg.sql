-- Oppfølgingen av vedleggsleveringen (#876, `20261020020000_vedleggslevering.sql`).
--
-- `koe.brevets_vedlegg` leser vedleggslista i brevet, `$.brev.dokument.dokumentasjon`,
-- for triggeren og de fire prosedyrene. En ID som SQL Server ikke kan lese som en UUID,
-- gir `vedlegg_id` NULL og finnes da aldri. `koe_api.vedlegg_i_levering` gir ID-en til
-- det bundne vedlegget, ikke teksten i brevet.
--
-- `koe_api.kvitter_levering` krever at hvert vedlegg i brevet er bundet i jobbens sak og
-- prosjekt og har en kvittert dokumentreferanse.
--
-- `koe_api.forny_lease` forlenger leasen til et forsøk som pågår. Leveringen fornyer den
-- før hvert vedlegg og før brevet, så leasetiden gjelder ett steg og ikke hele
-- leveringen, som har ett steg per vedlegg.

CREATE OR ALTER FUNCTION koe.brevets_vedlegg (@innhold nvarchar(max))
RETURNS TABLE
AS
RETURN
  SELECT CAST(b.[key] AS int) AS posisjon,
         JSON_VALUE(b.value, '$.vedlegg_id') AS vedlegg_tekst,
         TRY_CAST(JSON_VALUE(b.value, '$.vedlegg_id') AS uniqueidentifier) AS vedlegg_id,
         JSON_VALUE(b.value, '$.filnavn') AS filnavn
    FROM OPENJSON(@innhold, '$.brev.dokument.dokumentasjon') b;
