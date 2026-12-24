-- Medlemmene synkroniseres ved innlogging også når kontrakten er inaktiv (DL-U17 punkt 7–9).
CREATE OR ALTER PROCEDURE koe_api.koblede_prosjekter
  @catenda_prosjekter nvarchar(max)
AS
BEGIN
  SET NOCOUNT ON;
  IF @catenda_prosjekter IS NULL OR ISJSON(@catenda_prosjekter, ARRAY) = 0
    THROW 52045, N'Prosjektlisten er ikke en JSON-liste', 1;
  IF EXISTS (SELECT 1 FROM OPENJSON(@catenda_prosjekter)
              WHERE type <> 1 OR DATALENGTH(value) <> 64
                 OR value COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^0-9a-f]%')
    THROW 52045, N'Et element i prosjektlisten er ikke en normalisert Catenda-prosjekt-ID', 1;
  SELECT c.internal_project_id AS prosjekt
    FROM koe.catenda_project_configs c
   WHERE EXISTS (SELECT 1 FROM koe_sikkerhet.koblet_prosjekt(c.internal_project_id))
     AND c.catenda_project_id IN (
       SELECT CAST(STUFF(STUFF(STUFF(STUFF(value, 21, 0, N'-'), 17, 0, N'-'), 13, 0, N'-'), 9, 0, N'-')
                   AS uniqueidentifier)
         FROM OPENJSON(@catenda_prosjekter))
   ORDER BY c.internal_project_id;
END
GO

GRANT EXECUTE ON koe_api.koblede_prosjekter TO koe_runtime;
