CREATE OR ALTER PROCEDURE koe_api.topicens_prosjekt
  @catenda_prosjekt uniqueidentifier,
  @board uniqueidentifier,
  @topic uniqueidentifier = NULL
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @prosjekt nvarchar(100) = (
    SELECT TOP (1) t.prosjekt_id FROM koe.sak_catenda_topic t
      JOIN koe.catenda_project_configs k ON k.internal_project_id = t.prosjekt_id
     WHERE @topic IS NOT NULL
       AND TRY_CONVERT(uniqueidentifier, t.catenda_topic_id) = @topic
       AND TRY_CONVERT(uniqueidentifier, t.catenda_board_id) = @board
       AND k.catenda_project_id = @catenda_prosjekt AND k.is_active = 1);
  IF @prosjekt IS NOT NULL
    SELECT @prosjekt AS prosjekt_id, CAST(1 AS bit) AS fra_topickoblingen,
           CAST(IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.aktivt_prosjekt(@prosjekt)), 1, 0) AS bit) AS prosjekt_aktivt;
  ELSE
    SELECT b.prosjekt_id, CAST(0 AS bit) AS fra_topickoblingen,
           CAST(IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.aktivt_prosjekt(b.prosjekt_id)), 1, 0) AS bit) AS prosjekt_aktivt
      FROM koe_sikkerhet.prosjekt_med_topicboard(@catenda_prosjekt, @board) b;
END
GO

GRANT EXECUTE ON koe_api.topicens_prosjekt TO koe_runtime;
