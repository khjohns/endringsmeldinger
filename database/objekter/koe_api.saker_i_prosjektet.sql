-- Sakene blant @saker (en JSON-liste) som er i prosjektet i konteksten, uavhengig av siden.
-- Serveren sammenlikner ID-ene eksakt, så likhet med mellomrom til slutt gir ikke en sak.
CREATE OR ALTER PROCEDURE koe_api.saker_i_prosjektet
  @saker nvarchar(max)
WITH EXECUTE AS N'koe_grenseoppslag'
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @@TRANCOUNT = 0 OR TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51000, N'Oppslaget kjøres bare i en transaksjon med konteksten satt', 1;
  IF ISJSON(@saker) = 0
    THROW 51422, N'Sakene er ikke en JSON-liste', 1;
  SELECT s.sak_id, s.prosjekt_id
    FROM koe.sak_metadata s
   WHERE s.sak_id IN (SELECT [value] FROM OPENJSON(@saker))
     AND s.prosjekt_id = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000));
END
GO

GRANT EXECUTE ON koe_api.saker_i_prosjektet TO koe_runtime;
