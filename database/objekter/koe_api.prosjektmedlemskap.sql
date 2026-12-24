CREATE OR ALTER PROCEDURE koe_api.prosjektmedlemskap
  @aktor uniqueidentifier,
  @prosjekt nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  IF @prosjekt IS NULL OR LEN(@prosjekt) = 0 OR DATALENGTH(@prosjekt) > 200
     OR DATALENGTH(@prosjekt) <> DATALENGTH(RTRIM(@prosjekt))
    THROW 52043, N'Prosjekt-ID-en er tom, for lang eller har mellomrom til slutt', 1;
  SELECT role AS rolle, viewer_override AS leserolle, catenda_subject AS subjekt
    FROM koe_sikkerhet.medlemskap(@prosjekt, @aktor);
END
GO

GRANT EXECUTE ON koe_api.prosjektmedlemskap TO koe_runtime;
