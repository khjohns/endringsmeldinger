-- Om aktøren i konteksten står i et steg i pakken i prosjektet i konteksten, også når pakken
-- er lukket og skjult for godkjenneren. Inngangen viser da en pakke som er lukket mens
-- godkjenneren hadde den, som lukket og ikke som manglende tilgang (kravet 20.10 i #831,
-- punkt 2). Gir bare 1 eller ingen rad.
CREATE OR ALTER PROCEDURE koe_api.godkjenner_i_pakken
  @pakke_id uniqueidentifier
WITH EXECUTE AS N'koe_godkjenneroppslag'
AS
BEGIN
  SET NOCOUNT ON;
  IF @@TRANCOUNT = 0 OR TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51000, N'Oppslaget kjøres bare i en transaksjon med konteksten satt', 1;
  DECLARE @prosjekt nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000)),
          @aktor uniqueidentifier = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier);
  IF @prosjekt IS NULL OR @aktor IS NULL
    THROW 51403, N'Ingen tilgang', 1;
  SELECT TOP (1) 1 AS i_kjeden
    FROM koe.godkjenningssteg s
   WHERE s.pakke_id = @pakke_id
     AND s.godkjenner_id = @aktor
     AND s.prosjekt_id = @prosjekt
     AND DATALENGTH(s.prosjekt_id) = DATALENGTH(@prosjekt);
END
GO

GRANT EXECUTE ON koe_api.godkjenner_i_pakken TO koe_runtime;
