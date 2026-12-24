CREATE OR ALTER PROCEDURE koe_api.stansede_leveringer
  @sak_id nvarchar(36)
AS
BEGIN
  SET NOCOUNT ON;
  SELECT LOWER(CONVERT(nvarchar(36), o.id)) AS leveringsoppdrag_id
    FROM koe.jobb j
    JOIN koe.leveringsoppdrag o
      ON o.id = j.leveringsoppdrag_id AND o.prosjekt_id = j.prosjekt_id AND o.sak_id = j.sak_id
   WHERE j.jobbtype = N'levering'
     AND j.sak_id = @sak_id
     AND j.prosjekt_id = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000))
     AND (j.tilstand = N'parkert'
          OR (j.tilstand = N'venter'
              AND EXISTS (SELECT 1 FROM koe.jobb t
                           WHERE t.jobbtype = N'catenda_topic' AND t.tilstand = N'parkert'
                             AND t.sak_id = j.sak_id AND t.prosjekt_id = j.prosjekt_id)));
END
GO

GRANT EXECUTE ON koe_api.stansede_leveringer TO koe_runtime;
