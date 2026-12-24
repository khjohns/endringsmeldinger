CREATE OR ALTER PROCEDURE koe_api.kvitter_kommentar
  @innkommende_hendelse_id bigint,
  @kommentar_id nvarchar(100)
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  INSERT koe.topic_kommentar (innkommende_hendelse_id, kommentar_id)
  SELECT @innkommende_hendelse_id, @kommentar_id
   WHERE NOT EXISTS (
     SELECT 1 FROM koe.topic_kommentar WITH (UPDLOCK, HOLDLOCK)
      WHERE innkommende_hendelse_id = @innkommende_hendelse_id);
END
GO

GRANT EXECUTE ON koe_api.kvitter_kommentar TO koe_runtime;
