CREATE OR ALTER PROCEDURE koe_api.leveringsmaal
  @sak_id nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  SELECT LOWER(CONVERT(nvarchar(36), c.catenda_project_id)) AS catenda_project_id,
         LOWER(CONVERT(nvarchar(36), c.library_id)) AS library_id,
         LOWER(CONVERT(nvarchar(36), c.folder_id)) AS folder_id,
         t.catenda_board_id AS board_id,
         t.catenda_topic_id AS topic_id,
         t.catenda_topic_nummer AS topic_nummer
    FROM koe.sak_metadata m
    JOIN koe.catenda_project_configs c ON c.internal_project_id = m.prosjekt_id AND c.is_active = 1
    LEFT JOIN koe.sak_catenda_topic t ON t.sak_id = m.sak_id AND t.prosjekt_id = m.prosjekt_id
   WHERE m.sak_id = @sak_id
     AND m.prosjekt_id = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000));
END
GO

GRANT EXECUTE ON koe_api.leveringsmaal TO koe_runtime;
