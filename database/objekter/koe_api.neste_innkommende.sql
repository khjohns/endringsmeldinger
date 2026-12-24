CREATE OR ALTER PROCEDURE koe_api.neste_innkommende
  @naa datetime2(3) = NULL
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  SET @naa = ISNULL(@naa, SYSUTCDATETIME());
  SELECT TOP (1) i.id, o.id AS opprinnelig_id, o.hendelse_id, i.hendelsestype, i.kropp, i.korrelasjons_id,
         f.uten_topic AS forsoek_uten_topic
    FROM koe.innkommende_hendelse i
    JOIN koe.innkommende_hendelse o ON o.id = ISNULL(i.opprinnelig_id, i.id)
   CROSS APPLY (SELECT COUNT(*) AS antall, MAX(forsoekt) AS siste,
                       ISNULL(SUM(CAST(topic_ikke_funnet AS int)), 0) AS uten_topic
                  FROM koe.innkommende_forsoek
                 WHERE innkommende_hendelse_id = i.id AND steg = N'behandling') f
   WHERE NOT EXISTS (SELECT 1 FROM koe.innkommende_behandling b WHERE b.innkommende_hendelse_id = i.id)
     AND (f.antall = 0
          OR koe.neste_forsoek_etter(f.antall, f.siste) <= @naa)
   ORDER BY i.id;
END
GO

GRANT EXECUTE ON koe_api.neste_innkommende TO koe_runtime;
