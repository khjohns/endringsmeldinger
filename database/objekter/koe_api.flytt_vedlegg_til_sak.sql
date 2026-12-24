-- Flytter vedleggene i `@ider` (en JSON-liste med ID-er) inn i den nye saken, ubundne, med
-- samme ID, og sletter dem her. Bare aktørens egne vedlegg i prosjektet flyttes, fordi
-- blokkpredikatet `skriver` på `koe.vedlegg` krever at aktøren i konteksten er den som
-- lastet opp. Mangler ett, flyttes ingen (51422). Kalles i opprettelsen etter
-- `koe_api.opprett_sak` og før `koe_api.skriv_hendelse`.
CREATE OR ALTER PROCEDURE koe_api.flytt_vedlegg_til_sak @sak_id nvarchar(36), @ider nvarchar(max)
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @@TRANCOUNT = 0 OR TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51000, N'Vedleggene flyttes bare i en transaksjon med konteksten satt', 1;
  DECLARE @prosjekt nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000));
  DECLARE @aktor uniqueidentifier = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier);
  DECLARE @team nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_team') AS nvarchar(4000));
  IF @prosjekt IS NULL OR @aktor IS NULL OR @team IS NULL
     OR NOT EXISTS (SELECT 1 FROM koe.sak_metadata WHERE sak_id = @sak_id AND prosjekt_id = @prosjekt)
    THROW 51403, N'Ukjent sak', 1;
  IF @ider IS NULL OR ISJSON(@ider, ARRAY) = 0
    THROW 51422, N'Vedleggene er ikke en JSON-liste', 1;
  DECLARE @valgt TABLE (vedlegg_id uniqueidentifier NULL);
  INSERT @valgt (vedlegg_id) SELECT DISTINCT TRY_CAST(value AS uniqueidentifier) FROM OPENJSON(@ider);
  DECLARE @antall int = (SELECT COUNT(*) FROM @valgt);
  IF EXISTS (SELECT 1 FROM @valgt WHERE vedlegg_id IS NULL)
    THROW 51422, N'Et vedlegg har ikke en UUID som ID', 1;
  INSERT koe.vedlegg (vedlegg_id, prosjekt_id, sak_id, filnavn, stoerrelse, innhold_sha256, innhold,
                      lastet_opp_av, lastet_opp_side, lastet_opp_team, lastet_opp)
  SELECT v.vedlegg_id, v.prosjekt_id, @sak_id, v.filnavn, v.stoerrelse, v.innhold_sha256, v.innhold,
         v.lastet_opp_av, v.lastet_opp_side, v.lastet_opp_team, v.lastet_opp
    FROM koe.vedlegg_uten_sak v WITH (UPDLOCK, HOLDLOCK)
    JOIN @valgt s ON s.vedlegg_id = v.vedlegg_id
   WHERE v.prosjekt_id = @prosjekt AND v.lastet_opp_av = @aktor AND v.lastet_opp_team = @team;
  IF @@ROWCOUNT <> @antall
    THROW 51422, N'Et vedlegg finnes ikke blant vedleggene aktøren har lastet opp til en ny sak', 1;
  DELETE v FROM koe.vedlegg_uten_sak v JOIN @valgt s ON s.vedlegg_id = v.vedlegg_id;
END
GO

GRANT EXECUTE ON koe_api.flytt_vedlegg_til_sak TO koe_runtime;
