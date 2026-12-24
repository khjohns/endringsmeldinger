CREATE OR ALTER PROCEDURE koe_api.les_brev
  @sak_id nvarchar(36), @event_id nvarchar(36)
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @aktor_id uniqueidentifier = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier);
  DECLARE @prosjekt_id nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000));
  INSERT koe.brevlesing (prosjekt_id, sak_id, aktor_id, event_id)
    SELECT @prosjekt_id, @sak_id, @aktor_id, @event_id
     WHERE NOT EXISTS (
       SELECT 1 FROM koe.brevlesing WITH (UPDLOCK, HOLDLOCK)
        WHERE prosjekt_id = @prosjekt_id AND sak_id = @sak_id
          AND aktor_id = @aktor_id AND event_id = @event_id
     );
END;
GO

GRANT EXECUTE ON koe_api.les_brev TO koe_runtime;
