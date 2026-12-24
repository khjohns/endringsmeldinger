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

GRANT EXECUTE ON koe_api.registrer_behandling TO koe_runtime;
