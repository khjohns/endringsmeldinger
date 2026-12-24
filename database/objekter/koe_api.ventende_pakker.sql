-- De åpne pakkene der @aktor står i et steg, på tvers av prosjektene (G2). En pakke er åpen
-- når den verken er returnert eller trukket og minst ett steg ikke er godkjent, som i
-- `koe_sikkerhet.godkjenner`. `venter_paa_deg` er 1 når det første steget uten godkjenning er
-- aktørens. Raden har bare saken, prosjektet og pakken.
CREATE OR ALTER PROCEDURE koe_api.ventende_pakker
  @aktor uniqueidentifier
WITH EXECUTE AS N'koe_godkjenneroppslag'
AS
BEGIN
  SET NOCOUNT ON;
  IF @aktor IS NULL
    THROW 51403, N'Ingen aktør', 1;
  WITH egne AS (
    SELECT s.pakke_id, s.steg,
           (SELECT MIN(u.steg) FROM koe.godkjenningssteg u
             WHERE u.pakke_id = s.pakke_id
               AND NOT EXISTS (SELECT 1 FROM koe.godkjenningshandling h
                                WHERE h.pakke_id = u.pakke_id AND h.steg = u.steg
                                  AND h.handling = N'godkjent')) AS ventende_steg
      FROM koe.godkjenningssteg s
     WHERE s.godkjenner_id = @aktor
       AND NOT EXISTS (SELECT 1 FROM koe.godkjenningshandling h
                        WHERE h.pakke_id = s.pakke_id AND h.handling <> N'godkjent')
  )
  SELECT LOWER(CONVERT(nvarchar(36), p.pakke_id)) AS pakke_id, p.prosjekt_id, pr.name AS prosjektnavn,
         p.sak_id, p.opprettet, e.steg,
         CAST(IIF(e.steg = e.ventende_steg, 1, 0) AS bit) AS venter_paa_deg
    FROM egne e
    JOIN koe.godkjenningspakke p ON p.pakke_id = e.pakke_id
    JOIN koe.projects pr ON pr.id = p.prosjekt_id
    CROSS APPLY koe_sikkerhet.aktivt_prosjekt(p.prosjekt_id) a
   WHERE e.ventende_steg IS NOT NULL
   ORDER BY p.opprettet, p.pakke_id;
END
GO

GRANT EXECUTE ON koe_api.ventende_pakker TO koe_runtime;
