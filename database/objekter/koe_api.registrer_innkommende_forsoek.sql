CREATE OR ALTER PROCEDURE koe_api.registrer_innkommende_forsoek
  @innkommende_hendelse_id bigint,
  @steg nvarchar(20),
  @melding nvarchar(400),
  @topic_ikke_funnet bit
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  INSERT koe.innkommende_forsoek (innkommende_hendelse_id, steg, melding, topic_ikke_funnet)
  VALUES (@innkommende_hendelse_id, @steg, @melding, @topic_ikke_funnet);
END
GO

GRANT EXECUTE ON koe_api.registrer_innkommende_forsoek TO koe_runtime;
