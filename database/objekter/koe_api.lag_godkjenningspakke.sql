-- Saksbehandleren velger godkjenneren (GFK-U34 punkt 1 og 3). Teamet på byggherrens side
-- slås opp i Catenda, så basen prøver bare medlemskapet.
CREATE OR ALTER PROCEDURE koe_api.lag_godkjenningspakke
  @pakke_id uniqueidentifier, @sak_id nvarchar(36), @forrige_pakke_id uniqueidentifier,
  @brev nvarchar(max), @fullmaktsgrunnlag nvarchar(max), @beloep decimal(15, 2), @gulv decimal(15, 2),
  @godkjenner_id uniqueidentifier
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @@TRANCOUNT = 0 OR TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51000, N'Pakken lagres bare i en transaksjon med konteksten satt', 1;
  DECLARE @prosjekt nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000));
  DECLARE @aktor uniqueidentifier = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier);
  DECLARE @team nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_team') AS nvarchar(4000));
  IF @team IS NULL
    THROW 51403, N'Uten entydig team lagres ingen godkjenningspakke', 1;
  IF TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000)) IS DISTINCT FROM N'BH'
    THROW 51403, N'Bare byggherren lager en godkjenningspakke', 1;
  IF NOT EXISTS (SELECT 1 FROM koe_sikkerhet.oppretter(@prosjekt, @aktor))
    THROW 51403, N'Bare byggherrens saksbehandler lager en godkjenningspakke', 1;
  IF @gulv IS NULL OR @gulv < 0 OR (@beloep IS NOT NULL AND @beloep <> @gulv)
    THROW 51422, N'Verdien er ugyldig', 1;
  IF @godkjenner_id IS NULL OR @godkjenner_id = @aktor
    THROW 51422, N'Godkjenneren må være en annen enn saksbehandleren', 1;
  IF NOT EXISTS (SELECT 1 FROM koe.sak_metadata WHERE sak_id = @sak_id AND prosjekt_id = @prosjekt)
    THROW 51403, N'Ukjent sak', 1;
  EXEC koe_api.krev_aktiv_kontrakt @prosjekt;
  -- Låsen på saken i indeksen hindrer at to pakker lages samtidig. Den tas i en egen
  -- setning, så kontrollen etter leser det en samtidig pakke skrev, også med
  -- READ_COMMITTED_SNAPSHOT. En åpen pakke i et annet team stopper ikke denne.
  DECLARE @laas int;
  SELECT @laas = COUNT(*) FROM koe.godkjenningspakke WITH (UPDLOCK, HOLDLOCK, INDEX (godkjenningspakke_sak_id))
   WHERE sak_id = @sak_id;
  IF EXISTS (
       SELECT 1 FROM koe.godkjenningspakke p
        WHERE p.sak_id = @sak_id AND p.aktor_team_id = @team
          AND NOT EXISTS (SELECT 1 FROM koe.godkjenningshandling h
                           WHERE h.pakke_id = p.pakke_id AND h.handling <> N'godkjent')
          AND EXISTS (SELECT 1 FROM koe.godkjenningssteg s
                       WHERE s.pakke_id = p.pakke_id AND NOT EXISTS (
                         SELECT 1 FROM koe.godkjenningshandling h
                          WHERE h.pakke_id = s.pakke_id AND h.steg = s.steg AND h.handling = N'godkjent')))
    THROW 51409, N'Teamet har en åpen pakke i saken', 1;
  IF @forrige_pakke_id IS NOT NULL AND EXISTS (
       SELECT 1 FROM koe.godkjenningspakke WHERE forrige_pakke_id = @forrige_pakke_id)
    THROW 51409, N'Den forrige pakken er alt erstattet', 1;
  IF @forrige_pakke_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM koe.godkjenningspakke p
         JOIN koe.godkjenningshandling h ON h.pakke_id = p.pakke_id AND h.handling <> N'godkjent'
        WHERE p.pakke_id = @forrige_pakke_id AND p.sak_id = @sak_id AND p.aktor_team_id = @team)
    THROW 51409, N'Den forrige pakken er ikke returnert eller trukket i saken', 1;

  IF NOT EXISTS (SELECT 1 FROM koe_sikkerhet.aktivt_medlemskap(@prosjekt, @godkjenner_id) WHERE viewer_override = 0)
    THROW 51422, N'Godkjenneren er ikke medlem av prosjektet', 1;

  INSERT koe.godkjenningspakke (pakke_id, prosjekt_id, sak_id, forrige_pakke_id, aktor_id, aktor_rolle,
                                aktor_team_id, brev, fullmaktsgrunnlag, verdi_beloep, verdi_gulv)
  VALUES (@pakke_id, @prosjekt, @sak_id, @forrige_pakke_id, @aktor, N'BH', @team, @brev, @fullmaktsgrunnlag,
          @beloep, @gulv);
  INSERT koe.godkjenningssteg (pakke_id, prosjekt_id, aktor_team_id, steg, godkjenner_id)
  VALUES (@pakke_id, @prosjekt, @team, 1, @godkjenner_id);
END
GO

GRANT EXECUTE ON koe_api.lag_godkjenningspakke TO koe_runtime;
