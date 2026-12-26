-- De åpne pakkene der @aktor er godkjenneren, på tvers av prosjektene (G2). Raden har bare
-- prosjektet, saken og pakken. Serveren prøver tilgangen i hvert prosjekt og leser resten under
-- radsikkerheten.
CREATE OR ALTER PROCEDURE koe_api.ventende_pakker
  @aktor uniqueidentifier
WITH EXECUTE AS N'koe_godkjenneroppslag'
AS
BEGIN
  SET NOCOUNT ON;
  IF @aktor IS NULL
    THROW 51403, N'Ingen aktør', 1;
  SELECT LOWER(CONVERT(nvarchar(36), p.pakke_id)) AS pakke_id, p.prosjekt_id, pr.name AS prosjektnavn,
         p.sak_id, p.opprettet
    FROM koe.godkjenningssteg s
   CROSS APPLY koe_sikkerhet.aapen_pakke(s.pakke_id) a
    JOIN koe.godkjenningspakke p ON p.pakke_id = s.pakke_id
    JOIN koe.projects pr ON pr.id = p.prosjekt_id
   CROSS APPLY koe_sikkerhet.aktivt_prosjekt(p.prosjekt_id) aktivt
   WHERE s.godkjenner_id = @aktor
   ORDER BY p.opprettet, p.pakke_id;
END
GO

GRANT EXECUTE ON koe_api.ventende_pakker TO koe_runtime;
