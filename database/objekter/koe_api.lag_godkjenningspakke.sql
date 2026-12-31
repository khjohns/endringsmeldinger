-- Saksbehandleren legger fram et svar for godkjenneren hen har valgt (GFK-U34 punkt 1 og 3). Svaret
-- hører til byggherren, og teamet er tomt for en som er med i flere av byggherrens team (GFK-U48).
-- Godkjenneren er en annen enn saksbehandleren og er med hos byggherren og ikke hos
-- totalentreprenøren (`koe.kan_godkjenne`).
CREATE OR ALTER PROCEDURE koe_api.lag_godkjenningspakke
  @pakke_id uniqueidentifier, @sak_id nvarchar(36), @saksversjon int, @forrige_pakke_id uniqueidentifier,
  @brev nvarchar(max), @vedlegg nvarchar(max), @fullmaktsgrunnlag nvarchar(max), @beloep decimal(15, 2),
  @gulv decimal(15, 2), @godkjenner_id uniqueidentifier, @kommentar nvarchar(4000), @stilling nvarchar(100)
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @@TRANCOUNT = 0 OR TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51000, N'Pakken lagres bare i en transaksjon med konteksten satt', 1;
  DECLARE @prosjekt nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000));
  DECLARE @aktor uniqueidentifier = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier);
  DECLARE @team nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_team') AS nvarchar(4000));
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
  -- READ_COMMITTED_SNAPSHOT.
  DECLARE @laas int;
  SELECT @laas = COUNT(*) FROM koe.godkjenningspakke WITH (UPDLOCK, HOLDLOCK, INDEX (godkjenningspakke_sak_id))
   WHERE sak_id = @sak_id;
  -- Les brevene først, så streng JSON-kontroll ikke kan feile på rader som radsikkerheten skjuler.
  DECLARE @aapne_brev TABLE (brev nvarchar(max) NOT NULL);
  INSERT @aapne_brev (brev)
    SELECT p.brev FROM koe.godkjenningspakke p
     CROSS APPLY koe_sikkerhet.aapen_pakke(p.pakke_id) a
     WHERE p.sak_id = @sak_id;
  IF EXISTS (
       SELECT 1 FROM @aapne_brev p
        CROSS APPLY OPENJSON(p.brev, 'strict $.kommando.svar') WITH (spor nvarchar(20) 'strict $.spor') ventende
        JOIN OPENJSON(@brev, 'strict $.kommando.svar') WITH (spor nvarchar(20) 'strict $.spor') nytt
          ON nytt.spor = ventende.spor)
    THROW 51409, N'Byggherren har alt et svar til godkjenning i samme spor', 1;
  IF @forrige_pakke_id IS NOT NULL AND EXISTS (
       SELECT 1 FROM koe.godkjenningspakke WHERE forrige_pakke_id = @forrige_pakke_id)
    THROW 51409, N'Den forrige pakken er alt erstattet', 1;
  IF @forrige_pakke_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM koe.godkjenningspakke p
         JOIN koe.godkjenningshandling h ON h.pakke_id = p.pakke_id AND h.handling <> N'godkjent'
        WHERE p.pakke_id = @forrige_pakke_id AND p.sak_id = @sak_id)
    THROW 51409, N'Den forrige pakken er ikke returnert eller trukket i saken', 1;

  EXEC koe_api.krev_svar_for_teamene @prosjekt;
  IF NOT EXISTS (SELECT 1 FROM koe.kan_godkjenne(@prosjekt) WHERE user_id = @godkjenner_id)
    THROW 51422, N'Godkjenneren er ikke med i et team hos byggherren', 1;

  INSERT koe.godkjenningspakke (pakke_id, prosjekt_id, sak_id, saksversjon, forrige_pakke_id, aktor_id, aktor_rolle,
                                aktor_team_id, brev, vedlegg, fullmaktsgrunnlag, verdi_beloep, verdi_gulv,
                                kommentar, stilling)
  VALUES (@pakke_id, @prosjekt, @sak_id, @saksversjon, @forrige_pakke_id, @aktor, N'BH', @team, @brev, @vedlegg,
          @fullmaktsgrunnlag, @beloep, @gulv, @kommentar, @stilling);
  INSERT koe.godkjenningssteg (pakke_id, prosjekt_id, steg, godkjenner_id)
  VALUES (@pakke_id, @prosjekt, 1, @godkjenner_id);
END
GO

GRANT EXECUTE ON koe_api.lag_godkjenningspakke TO koe_runtime;
