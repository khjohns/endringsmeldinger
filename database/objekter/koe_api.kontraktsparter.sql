-- Som i `20261222150000_inaktiv_kontrakt.sql`. Lesingen til et brev holder partene til brevet er
-- skrevet, så forkortelsen ikke endres mellom merkingen og skrivingen (LV-U113). `@laas_partene` er
-- 0 når saken bare vises.
CREATE OR ALTER PROCEDURE koe_api.kontraktsparter
  @aktor uniqueidentifier,
  @prosjekt nvarchar(4000),
  @med_brevhode bit = 0,
  @laas_partene bit = 1
AS
BEGIN
  SET NOCOUNT ON;
  IF @prosjekt IS NULL OR LEN(@prosjekt) = 0 OR DATALENGTH(@prosjekt) > 200
     OR DATALENGTH(@prosjekt) <> DATALENGTH(RTRIM(@prosjekt))
    THROW 52043, N'Prosjekt-ID-en er tom, for lang eller har mellomrom til slutt', 1;
  IF @med_brevhode = 1 AND @laas_partene = 1 AND EXISTS (SELECT 1 FROM koe_sikkerhet.medlemskap(@prosjekt, @aktor))
  BEGIN
    DECLARE @laast int;
    SELECT @laast = COUNT(*) FROM koe.kontraktsparter WITH (HOLDLOCK) WHERE prosjekt_id = @prosjekt;
  END
  SELECT k.*,
         CASE WHEN @med_brevhode = 1 THEN p.name END AS prosjektnavn,
         CASE WHEN @med_brevhode = 1 THEN u.name END AS avsender_navn
    FROM koe_sikkerhet.medlemskap(@prosjekt, @aktor) m
    JOIN koe.projects p ON p.id = m.project_id
    JOIN koe.app_users u ON u.id = m.user_id
   OUTER APPLY koe.partene(p.id) k
   WHERE (@med_brevhode = 1 OR k.kontraktsforkortelse IS NOT NULL);
END
GO

GRANT EXECUTE ON koe_api.kontraktsparter TO koe_runtime;
