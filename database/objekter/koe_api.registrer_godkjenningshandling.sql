-- Godkjenneren godkjenner eller returnerer, eller teamet trekker svaret. Godkjenneren må være
-- valgbar også når hen handler (GFK-U34 punkt 3). En godkjenning har fullmakten godkjenneren
-- bekreftet og brevet den sendte i samme transaksjon (GFK-U34 punkt 4, GFK-U7).
CREATE OR ALTER PROCEDURE koe_api.registrer_godkjenningshandling
  @pakke_id uniqueidentifier, @handling nvarchar(20), @begrunnelse nvarchar(4000),
  @grunn nvarchar(20) = NULL, @fullmakt nvarchar(20) = NULL, @fullmakt_beloep decimal(15, 2) = NULL,
  @stilling nvarchar(100) = NULL, @event_id nvarchar(36) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @@TRANCOUNT = 0 OR TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51000, N'Handlingen lagres bare i en transaksjon med konteksten satt', 1;
  DECLARE @prosjekt nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000));
  DECLARE @aktor uniqueidentifier = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier);
  DECLARE @team nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_team') AS nvarchar(4000));
  IF NOT EXISTS (SELECT 1 FROM koe_sikkerhet.paa_byggherrens_side(@prosjekt))
    THROW 51403, N'Ukjent pakke', 1;

  EXEC koe_api.krev_aktiv_kontrakt @prosjekt;
  DECLARE @pakketeam nvarchar(32), @saksbehandler uniqueidentifier, @sak_id nvarchar(36), @saksversjon int;
  SELECT @pakketeam = aktor_team_id, @saksbehandler = aktor_id, @sak_id = sak_id, @saksversjon = saksversjon
    FROM koe.godkjenningspakke WITH (UPDLOCK, HOLDLOCK)
   WHERE pakke_id = @pakke_id AND prosjekt_id = @prosjekt;
  IF @@ROWCOUNT = 0
    THROW 51403, N'Ukjent pakke', 1;
  DECLARE @steg tinyint, @godkjenner uniqueidentifier;
  SELECT @steg = steg, @godkjenner = godkjenner_id FROM koe_sikkerhet.aapen_pakke(@pakke_id);
  IF @steg IS NULL
    THROW 51409, N'Pakken er godkjent, returnert eller trukket', 1;

  IF @handling = N'trukket'
  BEGIN
    IF @team IS NULL OR @team <> @pakketeam OR DATALENGTH(@team) <> DATALENGTH(@pakketeam)
      THROW 51403, N'Bare teamet som laget pakken, kan trekke den', 1;
    SET @steg = NULL;
  END
  ELSE IF @handling IN (N'godkjent', N'returnert')
  BEGIN
    IF @aktor IS DISTINCT FROM @godkjenner OR @aktor = @saksbehandler
      THROW 51403, N'Pakken venter ikke på deg', 1;
    EXEC koe_api.krev_svar_for_teamene @prosjekt;
    IF NOT EXISTS (SELECT 1 FROM koe.kan_godkjenne(@prosjekt) WHERE user_id = @aktor)
      THROW 52072, N'Du er ikke lenger med i et team hos byggherren', 1;
    IF @handling = N'godkjent' AND NOT EXISTS (
         SELECT 1 FROM koe.hendelse
          WHERE event_id = @event_id AND sak_id = @sak_id AND prosjekt_id = @prosjekt
            AND aktor_id = @aktor AND versjon = @saksversjon + 1)
      THROW 51422, N'Godkjenningen har ikke sendt svaret som ble lagt fram', 1;
  END
  ELSE
    THROW 51422, N'Ukjent handling', 1;

  INSERT koe.godkjenningshandling (pakke_id, loepenr, prosjekt_id, handling, steg, aktor_id, aktor_rolle,
                                   aktor_team_id, begrunnelse, grunn, fullmakt, fullmakt_beloep, stilling, event_id)
  VALUES (@pakke_id, 1, @prosjekt, @handling, @steg, @aktor, N'BH', @pakketeam, @begrunnelse, @grunn, @fullmakt,
          @fullmakt_beloep, @stilling, @event_id);
END
GO

GRANT EXECUTE ON koe_api.registrer_godkjenningshandling TO koe_runtime;
