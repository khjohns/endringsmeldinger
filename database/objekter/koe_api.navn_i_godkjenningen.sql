-- Navnet bak saksbehandlerne, godkjennerne og dem som har handlet i pakkene i saken. Pakkene leses
-- under radsikkerheten, så svaret har bare navnene i pakkene aktøren ser (jf. `koe_api.aktornavn`).
CREATE OR ALTER PROCEDURE koe_api.navn_i_godkjenningen
  @sak_id nvarchar(36)
AS
BEGIN
  SET NOCOUNT ON;
  SELECT LOWER(CONVERT(nvarchar(36), u.id)) AS aktor_id, u.name AS navn
    FROM koe.app_users u
   WHERE u.id IN (
     SELECT p.aktor_id FROM koe.godkjenningspakke p WHERE p.sak_id = @sak_id
     UNION
     SELECT s.godkjenner_id FROM koe.godkjenningspakke p
       JOIN koe.godkjenningssteg s ON s.pakke_id = p.pakke_id WHERE p.sak_id = @sak_id
     UNION
     SELECT h.aktor_id FROM koe.godkjenningspakke p
       JOIN koe.godkjenningshandling h ON h.pakke_id = p.pakke_id WHERE p.sak_id = @sak_id);
END
GO

GRANT EXECUTE ON koe_api.navn_i_godkjenningen TO koe_runtime;
