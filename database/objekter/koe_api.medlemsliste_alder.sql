-- Alderen er minst 0, så en liste med et tidspunkt etter basens klokke ikke får
-- en negativ alder (#616.2). Synkroniseringen godtar ikke et slikt tidspunkt
-- lenger, men en rad skrevet før denne migrasjonen kan ha det.
CREATE OR ALTER PROCEDURE koe_api.medlemsliste_alder
  @prosjekt nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  IF @prosjekt IS NULL OR LEN(@prosjekt) = 0 OR DATALENGTH(@prosjekt) > 200
     OR DATALENGTH(@prosjekt) <> DATALENGTH(RTRIM(@prosjekt))
    THROW 52043, N'Prosjekt-ID-en er tom, for lang eller har mellomrom til slutt', 1;
  SELECT s.synced_at AS hentet,
         GREATEST(CAST(0 AS bigint), DATEDIFF_BIG(millisecond, s.synced_at, SYSUTCDATETIME()) / 1000) AS alder_sekunder
    FROM koe.app_membership_sync s
    JOIN koe.catenda_project_configs c
      ON c.internal_project_id = s.project_id AND c.catenda_project_id = s.catenda_project_id AND c.is_active = 1
   WHERE s.project_id = @prosjekt;
END
GO

GRANT EXECUTE ON koe_api.medlemsliste_alder TO koe_runtime;
