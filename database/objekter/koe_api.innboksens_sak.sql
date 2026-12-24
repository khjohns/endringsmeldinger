CREATE OR ALTER PROCEDURE koe_api.innboksens_sak
  @catenda_prosjekt uniqueidentifier,
  @kommando_id nvarchar(4000),
  @kommando_sha256 nvarchar(4000)
WITH EXECUTE AS N'koe_innboksoppslag'
AS
BEGIN
  SET NOCOUNT ON;
  IF koe.er_uuid(@kommando_id) = 0
    THROW 51422, N'Kommando-ID-en mangler eller er ikke en UUID med små bokstaver', 1;
  IF koe.er_hash(@kommando_sha256) = 0
    THROW 51422, N'Summen for kommandoen er ikke 64 små heksadesimale tegn', 1;
  SELECT TOP (1) k.prosjekt_id, k.sak_id
    FROM koe.kvittering k
   WHERE k.kommando_id = @kommando_id
     AND k.kommando_sha256 = @kommando_sha256
     AND EXISTS (SELECT 1 FROM koe.catenda_project_configs c
                  WHERE c.internal_project_id = k.prosjekt_id
                    AND c.catenda_project_id = @catenda_prosjekt);
END
GO

GRANT EXECUTE ON koe_api.innboksens_sak TO koe_runtime;
