CREATE OR ALTER PROCEDURE koe_api.lagre_vedlegg
  @vedlegg_id uniqueidentifier, @sak_id nvarchar(36), @filnavn nvarchar(200),
  @innhold varbinary(max), @innhold_sha256 nvarchar(64)
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @@TRANCOUNT = 0 OR TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51000, N'Vedlegget lagres bare i en transaksjon med konteksten satt', 1;
  DECLARE @prosjekt nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000));
  DECLARE @team nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_team') AS nvarchar(4000));
  DECLARE @side nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000));
  IF @team IS NULL
    THROW 51403, N'Uten entydig team lagres ikke noe vedlegg', 1;
  IF DATALENGTH(@team) <> 64 OR @team COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^0-9a-f]%'
     OR @side IS NULL OR DATALENGTH(@side) <> 4 OR @side NOT IN (N'TE', N'BH')
    THROW 51403, N'Teamet eller siden i konteksten har ikke den lagrede formen', 1;
  IF NOT EXISTS (SELECT 1 FROM koe.sak_metadata WHERE sak_id = @sak_id AND prosjekt_id = @prosjekt)
    THROW 51403, N'Ukjent sak', 1;
  IF @innhold IS NULL
    THROW 51422, N'Innholdet mangler', 1;
  INSERT koe.vedlegg (vedlegg_id, prosjekt_id, sak_id, filnavn, stoerrelse, innhold_sha256, innhold,
                      lastet_opp_av, lastet_opp_side, lastet_opp_team)
  VALUES (@vedlegg_id, @prosjekt, @sak_id, @filnavn, DATALENGTH(@innhold), @innhold_sha256, @innhold,
          TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier), @side, @team);
END
GO

GRANT EXECUTE ON koe_api.lagre_vedlegg TO koe_runtime;
