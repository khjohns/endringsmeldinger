CREATE OR ALTER PROCEDURE koe_drift.skriv_kobling
  @prosjekt nvarchar(4000),
  @catenda_prosjekt uniqueidentifier,
  @bibliotek uniqueidentifier,
  @mappe uniqueidentifier,
  @board uniqueidentifier,
  @team nvarchar(max),
  @ny_kontrakt bit
AS
BEGIN
  SET NOCOUNT ON;
  IF @catenda_prosjekt IS NULL OR @bibliotek IS NULL
    THROW 52065, N'Catenda-prosjektet og biblioteket må oppgis', 1;
  DECLARE @forrige uniqueidentifier;
  SELECT @forrige = catenda_project_id
    FROM koe.catenda_project_configs WITH (UPDLOCK, HOLDLOCK)
   WHERE internal_project_id = @prosjekt;
  IF @ny_kontrakt = 0
    EXEC koe_drift.kontroller_bytte @prosjekt, @catenda_prosjekt, @bibliotek;
  IF @ny_kontrakt = 0 AND (@forrige IS NULL OR @forrige <> @catenda_prosjekt) AND @team IS NULL
    THROW 52067, N'Catenda-prosjektet byttes: kontraktsteamene må oppgis på nytt med --bh og --te', 1;
  EXEC koe_drift.kontroller_mappe @prosjekt, @catenda_prosjekt, @bibliotek, @mappe;

  IF @forrige IS NOT NULL
    UPDATE koe.catenda_project_configs
       SET catenda_project_id = @catenda_prosjekt, library_id = @bibliotek,
           folder_id = CASE WHEN @mappe IS NOT NULL THEN @mappe
                            WHEN catenda_project_id = @catenda_prosjekt
                                 AND library_id = @bibliotek THEN folder_id END,
           topic_board_id = CASE WHEN @board IS NOT NULL THEN @board
                                 WHEN catenda_project_id = @catenda_prosjekt THEN topic_board_id END
     WHERE internal_project_id = @prosjekt;
  ELSE
    INSERT koe.catenda_project_configs (internal_project_id, catenda_project_id, library_id, folder_id, topic_board_id, is_active)
    VALUES (@prosjekt, @catenda_prosjekt, @bibliotek, @mappe, @board, 1);

  IF @team IS NOT NULL
    EXEC koe_drift.skriv_kontraktsteam @prosjekt, @team;
END
