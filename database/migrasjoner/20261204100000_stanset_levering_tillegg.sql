-- #1046: leveringsoppdragene i saken der leveringsjobben er stanset (parkert), for
-- visningen etter LV-U16. Kjøretiden har ingen rett på `koe.jobb`; prosedyren eies av
-- `dbo`, så eierskapskjeden gir lesingen, og filterpredikatene på `koe.jobb` og
-- `koe.leveringsoppdrag` gjelder kalleren. Prosjektet tas fra konteksten.
CREATE PROCEDURE koe_api.stansede_leveringer
  @sak_id nvarchar(36)
AS
BEGIN
  SET NOCOUNT ON;
  SELECT LOWER(CONVERT(nvarchar(36), o.id)) AS leveringsoppdrag_id
    FROM koe.jobb j
    JOIN koe.leveringsoppdrag o
      ON o.id = j.leveringsoppdrag_id AND o.prosjekt_id = j.prosjekt_id AND o.sak_id = j.sak_id
   WHERE j.jobbtype = N'levering'
     AND j.tilstand = N'parkert'
     AND j.sak_id = @sak_id
     AND j.prosjekt_id = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000));
END
GO

GRANT EXECUTE ON koe_api.stansede_leveringer TO koe_runtime;
