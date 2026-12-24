CREATE OR ALTER PROCEDURE koe_api.catenda_identitet
  @subjekt nvarchar(400), @navn nvarchar(400), @bruker uniqueidentifier OUTPUT
AS
BEGIN
  SET NOCOUNT ON;
  IF @subjekt IS NULL OR DATALENGTH(@subjekt) <> 64 OR @subjekt COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^0-9a-f]%'
    THROW 52022, N'Subjektet er ikke normalisert', 1;
  EXEC koe.resolve_identity N'catenda', N'https://api.catenda.com', @subjekt, @navn, @bruker OUTPUT;
END
GO

GRANT EXECUTE ON koe_api.catenda_identitet TO koe_runtime;
