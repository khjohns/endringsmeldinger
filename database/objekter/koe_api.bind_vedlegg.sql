CREATE OR ALTER PROCEDURE koe_api.bind_vedlegg @event_id nvarchar(36), @sak_id nvarchar(36), @pakke_id uniqueidentifier = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @@TRANCOUNT = 0 OR TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51000, N'Vedleggene bindes bare i en transaksjon med konteksten satt', 1;
  DECLARE @prosjekt nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000));
  DECLARE @team nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_team') AS nvarchar(4000));
  DECLARE @data nvarchar(max) =
    (SELECT data FROM koe.hendelse WHERE event_id = @event_id AND sak_id = @sak_id AND prosjekt_id = @prosjekt);
  IF @data IS NULL
    THROW 51403, N'Ukjent hendelse', 1;
  DECLARE @vedlegg TABLE (
    vedlegg_id uniqueidentifier NULL,
    filnavn nvarchar(200) NULL,
    innhold_sha256 nvarchar(64) NULL);
  INSERT @vedlegg (vedlegg_id, filnavn, innhold_sha256)
  SELECT TRY_CAST(vedlegg_id AS uniqueidentifier), filnavn, innhold_sha256
    FROM OPENJSON(@data, N'$.dokumentasjon')
         WITH (vedlegg_id nvarchar(36) N'$.vedlegg_id', filnavn nvarchar(200) N'$.filnavn',
               innhold_sha256 nvarchar(64) N'$.innhold_sha256');
  UPDATE v SET bundet_av_event_id = @event_id
    FROM koe.vedlegg v JOIN @vedlegg b ON b.vedlegg_id = v.vedlegg_id
   WHERE v.sak_id = @sak_id AND v.prosjekt_id = @prosjekt AND v.bundet_av_event_id IS NULL
     AND (v.lastet_opp_team = @team
          -- Svaret godkjenneren sender, har vedleggene til teamet som la det fram (D-7 i BF-56).
          OR EXISTS (SELECT 1 FROM koe.godkjenningspakke p
                      CROSS APPLY koe_sikkerhet.aapen_pakke(p.pakke_id) a
                      CROSS APPLY koe_sikkerhet.paa_byggherrens_side(p.prosjekt_id) b
                      CROSS APPLY OPENJSON(p.vedlegg) f
                      WHERE p.pakke_id = @pakke_id AND p.sak_id = @sak_id AND p.prosjekt_id = @prosjekt
                        AND a.godkjenner_id = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)
                        AND v.lastet_opp_team = p.aktor_team_id
                        AND TRY_CAST(f.value AS uniqueidentifier) = v.vedlegg_id));
  IF EXISTS (
    SELECT 1 FROM @vedlegg b
     WHERE NOT EXISTS (
       SELECT 1 FROM koe.vedlegg v
        WHERE v.vedlegg_id = b.vedlegg_id AND v.sak_id = @sak_id AND v.prosjekt_id = @prosjekt
          AND v.bundet_av_event_id IS NOT NULL
          AND v.filnavn COLLATE Latin1_General_100_BIN2 = b.filnavn COLLATE Latin1_General_100_BIN2
          AND v.innhold_sha256 COLLATE Latin1_General_100_BIN2 = b.innhold_sha256 COLLATE Latin1_General_100_BIN2))
    THROW 51422, N'Et vedlegg i hendelsen finnes ikke i saken', 1;
END
GO

GRANT EXECUTE ON koe_api.bind_vedlegg TO koe_runtime;
