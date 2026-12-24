CREATE OR ALTER PROCEDURE koe_api.prosjektkobling
  @prosjekt nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  IF @prosjekt IS NULL OR LEN(@prosjekt) = 0 OR DATALENGTH(@prosjekt) > 200
     OR DATALENGTH(@prosjekt) <> DATALENGTH(RTRIM(@prosjekt))
    THROW 52043, N'Prosjekt-ID-en er tom, for lang eller har mellomrom til slutt', 1;
  SELECT c.catenda_project_id AS catenda_prosjekt, p.is_active AS aktivt
    FROM koe.catenda_project_configs c
   CROSS APPLY koe_sikkerhet.koblet_prosjekt(c.internal_project_id) p
   WHERE c.internal_project_id = @prosjekt;
END
GO

GRANT EXECUTE ON koe_api.prosjektkobling TO koe_runtime;
