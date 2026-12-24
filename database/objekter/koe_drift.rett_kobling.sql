CREATE OR ALTER PROCEDURE koe_drift.rett_kobling
  @prosjekt nvarchar(4000),
  @catenda_prosjekt uniqueidentifier,
  @bibliotek uniqueidentifier,
  @mappe uniqueidentifier,
  @board uniqueidentifier,
  @team nvarchar(max),
  @lest_catenda_prosjekt uniqueidentifier,
  @lest_bibliotek uniqueidentifier,
  @lest_mappe uniqueidentifier,
  @lest_board uniqueidentifier,
  @lest_team nvarchar(max),
  @bare_kontroll bit = 0
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  BEGIN TRANSACTION;
  EXEC koe_drift.kontroller_catenda_prosjekt @prosjekt, @catenda_prosjekt;
  IF NOT EXISTS (SELECT 1 FROM koe.projects WITH (UPDLOCK, HOLDLOCK)
                  WHERE id = @prosjekt AND DATALENGTH(id) = DATALENGTH(@prosjekt))
    THROW 52073, N'Prosjektet er ikke registrert', 1;
  DECLARE @naa_catenda_prosjekt uniqueidentifier, @naa_bibliotek uniqueidentifier,
          @naa_mappe uniqueidentifier, @naa_board uniqueidentifier;
  SELECT @naa_catenda_prosjekt = catenda_project_id, @naa_bibliotek = library_id,
         @naa_mappe = folder_id, @naa_board = topic_board_id
    FROM koe.catenda_project_configs WITH (UPDLOCK, HOLDLOCK) WHERE internal_project_id = @prosjekt;
  IF @naa_catenda_prosjekt IS DISTINCT FROM @lest_catenda_prosjekt OR @naa_bibliotek IS DISTINCT FROM @lest_bibliotek
     OR @naa_mappe IS DISTINCT FROM @lest_mappe OR @naa_board IS DISTINCT FROM @lest_board
    THROW 52097, N'Koblingen til Catenda er registrert eller endret etter at den ble lest', 1;
  IF @team IS NOT NULL
    EXEC koe_drift.kontroller_leste_team @prosjekt, @lest_team;
  EXEC koe_drift.skriv_kobling @prosjekt, @catenda_prosjekt, @bibliotek, @mappe, @board, @team, 0;
  DECLARE @lagret_board uniqueidentifier =
    (SELECT topic_board_id FROM koe.catenda_project_configs WHERE internal_project_id = @prosjekt);
  IF @bare_kontroll = 1
    ROLLBACK;
  ELSE
    COMMIT;
  SELECT LOWER(CONVERT(nvarchar(36), @lagret_board)) AS board;
END
GO

GRANT EXECUTE ON koe_drift.rett_kobling TO koe_driftsrolle;
