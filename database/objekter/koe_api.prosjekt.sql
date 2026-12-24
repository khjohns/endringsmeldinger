CREATE OR ALTER PROCEDURE koe_api.prosjekt
  @aktor uniqueidentifier,
  @prosjekt nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  IF @prosjekt IS NULL OR LEN(@prosjekt) = 0 OR DATALENGTH(@prosjekt) > 200
     OR DATALENGTH(@prosjekt) <> DATALENGTH(RTRIM(@prosjekt))
    THROW 52043, N'Prosjekt-ID-en er tom, for lang eller har mellomrom til slutt', 1;
  SELECT p.id, p.organisasjon_id, p.name, p.description, p.created_at, p.is_active
    FROM koe.projects p
   WHERE p.id = @prosjekt
     AND EXISTS (SELECT 1 FROM koe_sikkerhet.medlemskap(@prosjekt, @aktor));
END
GO

GRANT EXECUTE ON koe_api.prosjekt TO koe_runtime;
