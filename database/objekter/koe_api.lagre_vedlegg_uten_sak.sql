-- Som `koe_api.lagre_vedlegg` i `20261020200000_kontekst_full_lengde.sql`, uten sak og bare for TE.
CREATE OR ALTER PROCEDURE koe_api.lagre_vedlegg_uten_sak
  @vedlegg_id uniqueidentifier, @filnavn nvarchar(200), @innhold varbinary(max), @innhold_sha256 nvarchar(64)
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
  IF @side <> N'TE'
    THROW 51403, N'Bare TE laster opp vedlegg til en ny sak', 1;
  IF @innhold IS NULL
    THROW 51422, N'Innholdet mangler', 1;
  INSERT koe.vedlegg_uten_sak (vedlegg_id, prosjekt_id, filnavn, stoerrelse, innhold_sha256, innhold,
                               lastet_opp_av, lastet_opp_side, lastet_opp_team)
  VALUES (@vedlegg_id, @prosjekt, @filnavn, DATALENGTH(@innhold), @innhold_sha256, @innhold,
          TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier), @side, @team);
END
GO

GRANT EXECUTE ON koe_api.lagre_vedlegg_uten_sak TO koe_runtime;
