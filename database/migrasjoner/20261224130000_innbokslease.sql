-- `@lease` er NULL når en annen har oppgaven. Kalleren har låsen `koe.arbeidslease:valg`, men en
-- fornyelse har den ikke. Derfor avgjør én oppdatering både om leasen er ute og hvem som får den, og
-- en rad som fornyes i samme øyeblikk, hoppes over (#3436).
CREATE OR ALTER PROCEDURE koe.ta_arbeidslease
  @oppgave nvarchar(200),
  @leasetid_sekunder int,
  @lease uniqueidentifier OUTPUT
AS
BEGIN
  SET NOCOUNT ON;
  SET @lease = NULL;
  IF @leasetid_sekunder IS NULL OR @leasetid_sekunder NOT BETWEEN 1 AND 3600
    THROW 51422, N'Leasetiden må være mellom 1 og 3600 sekunder', 1;
  DECLARE @naa datetime2(3) = DATETRUNC(millisecond, SYSUTCDATETIME()), @ny uniqueidentifier = NEWID();
  UPDATE koe.arbeidslease WITH (READPAST, ROWLOCK)
     SET lease = @ny, utloeper = DATEADD(second, @leasetid_sekunder, @naa)
   WHERE oppgave = @oppgave AND utloeper <= @naa;
  IF @@ROWCOUNT = 0
  BEGIN
    INSERT koe.arbeidslease (oppgave, lease, utloeper)
    SELECT @oppgave, @ny, DATEADD(second, @leasetid_sekunder, @naa)
     WHERE NOT EXISTS (SELECT 1 FROM koe.arbeidslease WHERE oppgave = @oppgave);
    IF @@ROWCOUNT = 0 RETURN;
  END
  SET @lease = @ny;
END
GO

-- Bare én instans av serveren behandler innboksen og skriver kommentarene i Catenda om gangen
-- (#3409, #3436). Kjøreren leser kommentarene på topicen før den skriver, så to instanser kunne
-- skrive den samme (#972). Leasen tas før raden velges, og `lease` er NULL når en annen har den.
CREATE PROCEDURE koe_api.ta_innbokslease
  @leasetid_sekunder int
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  DECLARE @lease uniqueidentifier, @laas int;
  BEGIN TRANSACTION;
  EXEC @laas = sp_getapplock @Resource = N'koe.arbeidslease:valg', @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 2000;
  IF @laas >= 0
    EXEC koe.ta_arbeidslease N'innboksen', @leasetid_sekunder, @lease OUTPUT;
  COMMIT;
  SELECT @lease AS lease;
END
GO

DROP PROCEDURE koe_api.ta_kommentarlease;
GO

-- Forlenger leasen til `@leasetid_sekunder` fra nå, som `koe_api.forny_lease` for en jobb.
CREATE PROCEDURE koe_api.forny_arbeidslease
  @lease uniqueidentifier, @leasetid_sekunder int
AS
BEGIN
  SET NOCOUNT ON;
  IF @leasetid_sekunder IS NULL OR @leasetid_sekunder NOT BETWEEN 1 AND 3600
    THROW 51422, N'Leasetiden må være mellom 1 og 3600 sekunder', 1;
  DECLARE @naa datetime2(3) = DATETRUNC(millisecond, SYSUTCDATETIME());
  UPDATE koe.arbeidslease
     SET utloeper = DATEADD(second, @leasetid_sekunder, @naa)
   WHERE lease = @lease AND utloeper > @naa;
  IF @@ROWCOUNT = 0
    THROW 54001, N'Leasen gjelder ikke', 1;
END
GO

GRANT EXECUTE ON koe_api.ta_innbokslease TO koe_runtime;
GRANT EXECUTE ON koe_api.forny_arbeidslease TO koe_runtime;
GO

-- Gir utfallet hendelsen har etter kallet, eller NULL når den prøves igjen.
CREATE OR ALTER PROCEDURE koe_api.registrer_behandling
  @innkommende_hendelse_id bigint,
  @utfall nvarchar(40),
  @prosjekt_id nvarchar(100),
  @sak_id nvarchar(36),
  @catenda_topic_id nvarchar(100),
  @catenda_board_id nvarchar(100) = NULL,
  @melding nvarchar(400)
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  IF NOT EXISTS (SELECT 1 FROM koe.innkommende_behandling
                  WHERE innkommende_hendelse_id = @innkommende_hendelse_id)
  BEGIN
    IF @utfall = N'feilet'
       AND (SELECT COUNT(*) FROM koe.innkommende_forsoek
             WHERE innkommende_hendelse_id = @innkommende_hendelse_id AND uventet = 1) < 23
      INSERT koe.innkommende_forsoek (innkommende_hendelse_id, steg, melding, uventet)
      VALUES (@innkommende_hendelse_id, N'behandling', @melding, 1);
    ELSE
    BEGIN
      IF @catenda_board_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM koe.catenda_project_configs
         WHERE internal_project_id = @prosjekt_id
           AND topic_board_id = TRY_CONVERT(uniqueidentifier, @catenda_board_id))
      AND NOT EXISTS (
        SELECT 1 FROM koe.sak_catenda_topic
         WHERE sak_id = @sak_id AND prosjekt_id = @prosjekt_id
           AND TRY_CONVERT(uniqueidentifier, catenda_board_id) = TRY_CONVERT(uniqueidentifier, @catenda_board_id)
           AND TRY_CONVERT(uniqueidentifier, catenda_topic_id) = TRY_CONVERT(uniqueidentifier, @catenda_topic_id))
        THROW 54003, N'Boardet er verken topicboardet til prosjektet eller boardet i topickoblingen til saken med utfallet', 1;
      INSERT koe.innkommende_behandling
        (innkommende_hendelse_id, utfall, prosjekt_id, sak_id, catenda_topic_id, catenda_board_id, melding)
      VALUES
        (@innkommende_hendelse_id, @utfall, @prosjekt_id, @sak_id, @catenda_topic_id, @catenda_board_id, @melding);
    END
  END
  SELECT (SELECT utfall FROM koe.innkommende_behandling
           WHERE innkommende_hendelse_id = @innkommende_hendelse_id) AS utfall;
END
GO
