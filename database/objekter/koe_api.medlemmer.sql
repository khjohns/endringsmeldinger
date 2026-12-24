CREATE OR ALTER PROCEDURE koe_api.medlemmer
  @aktor uniqueidentifier,
  @prosjekt nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  IF @prosjekt IS NULL OR LEN(@prosjekt) = 0 OR DATALENGTH(@prosjekt) > 200
     OR DATALENGTH(@prosjekt) <> DATALENGTH(RTRIM(@prosjekt))
    THROW 52043, N'Prosjekt-ID-en er tom, for lang eller har mellomrom til slutt', 1;
  -- Kontrollen står i utvalget, så svaret alltid har et resultatsett, også tomt.
  SELECT m.project_id, m.user_id, m.catenda_subject, m.display_name, m.role,
         m.viewer_override, m.created_at, m.updated_at
    FROM koe.app_project_memberships m
   WHERE m.project_id = @prosjekt AND m.active = 1
     AND EXISTS (SELECT 1 FROM koe_sikkerhet.medlemskap(@prosjekt, @aktor))
   ORDER BY m.display_name, m.user_id;
END
GO

GRANT EXECUTE ON koe_api.medlemmer TO koe_runtime;
