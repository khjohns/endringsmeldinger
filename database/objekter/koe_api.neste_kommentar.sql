CREATE OR ALTER PROCEDURE koe_api.neste_kommentar
  @naa datetime2(3) = NULL
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  SET @naa = ISNULL(@naa, SYSUTCDATETIME());
  SELECT TOP (1) b.innkommende_hendelse_id AS id, b.utfall, b.prosjekt_id, b.sak_id,
         b.catenda_board_id, b.catenda_topic_id, b.melding, i.korrelasjons_id
    FROM koe.innkommende_behandling b
    JOIN koe.innkommende_hendelse i ON i.id = b.innkommende_hendelse_id
   CROSS APPLY (SELECT COUNT(*) AS antall, MAX(forsoekt) AS siste
                  FROM koe.innkommende_forsoek
                 WHERE innkommende_hendelse_id = b.innkommende_hendelse_id AND steg = N'kommentar') f
   WHERE b.utfall IN (N'sak_opprettet', N'topic_fra_bh', N'sakstype_ikke_stoettet', N'tittel_kan_ikke_vises',
                      N'feilet')
     AND b.catenda_board_id IS NOT NULL AND b.catenda_topic_id IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM koe.topic_kommentar k WHERE k.innkommende_hendelse_id = b.innkommende_hendelse_id)
     AND NOT (b.utfall IN (N'tittel_kan_ikke_vises', N'feilet') AND EXISTS (
           SELECT 1 FROM koe.sak_catenda_topic t
            WHERE t.prosjekt_id = b.prosjekt_id AND t.catenda_topic_id = b.catenda_topic_id))
     AND (f.antall = 0
          OR koe.neste_forsoek_etter(f.antall, f.siste) <= @naa)
   ORDER BY b.innkommende_hendelse_id;
END
GO

GRANT EXECUTE ON koe_api.neste_kommentar TO koe_runtime;
