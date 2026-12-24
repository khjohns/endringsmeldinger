CREATE OR ALTER PROCEDURE koe_drift.registrer_prosjekt
  @prosjekt nvarchar(4000),
  @navn nvarchar(4000),
  @beskrivelse nvarchar(max),
  @organisasjon nvarchar(4000),
  @catenda_prosjekt uniqueidentifier,
  @bibliotek uniqueidentifier,
  @mappe uniqueidentifier,
  @board uniqueidentifier,
  @team nvarchar(max),
  @samleprosjekt uniqueidentifier = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @prosjekt IS NULL OR DATALENGTH(@prosjekt) = 0 OR DATALENGTH(@prosjekt) > 200
     OR DATALENGTH(@prosjekt) <> DATALENGTH(LTRIM(RTRIM(@prosjekt)))
    THROW 52065, N'Prosjekt-ID-en er tom, for lang eller har mellomrom i endene', 1;
  IF @organisasjon IS NULL OR DATALENGTH(@organisasjon) = 0 OR DATALENGTH(@organisasjon) > 200
     OR DATALENGTH(@organisasjon) <> DATALENGTH(LTRIM(RTRIM(@organisasjon)))
    THROW 52065, N'Virksomheten er tom, for lang eller har mellomrom i endene; det finnes ingen standardvirksomhet', 1;
  IF @navn IS NULL OR LEN(@navn) = 0 OR DATALENGTH(@navn) > 800 OR koe.navn_paa_en_linje(@navn) = 0
    THROW 52065, N'Navnet er tomt, for langt, har mellomrom i endene eller har kontrolltegn eller linjeskift', 1;

  BEGIN TRANSACTION;
  DECLARE @nytt bit = 1;
  IF EXISTS (SELECT 1 FROM koe.projects WITH (UPDLOCK, HOLDLOCK) WHERE id = @prosjekt)
    SET @nytt = 0;

  IF @samleprosjekt IS NOT NULL
     AND EXISTS (SELECT 1 FROM koe.projects WHERE id = @prosjekt AND samleprosjekt_id <> @samleprosjekt)
    THROW 52090, N'Kontrakten hører til et annet prosjekt: flytt den med koe_drift.flytt_kontrakt', 1;

  -- Kontraktsteam som er registrert, rettes med `sett_kontraktsteam`. Et nytt Catenda-prosjekt har
  -- andre team, og de oppgis på nytt (52067).
  DECLARE @forrige uniqueidentifier;
  SELECT @forrige = catenda_project_id FROM koe.catenda_project_configs WITH (UPDLOCK, HOLDLOCK)
   WHERE internal_project_id = @prosjekt;
  IF @team IS NOT NULL AND @forrige = @catenda_prosjekt
     AND EXISTS (SELECT 1 FROM koe.catenda_contract_teams WHERE internal_project_id = @prosjekt)
    EXEC koe_drift.kontroller_leste_team @prosjekt, @team;

  IF @nytt = 0
    UPDATE koe.projects
       SET name = @navn, description = ISNULL(@beskrivelse, N'Prosjekt ' + @navn)
     WHERE id = @prosjekt;
  ELSE
    INSERT koe.projects (id, name, description, organisasjon_id, is_active)
    VALUES (@prosjekt, @navn, ISNULL(@beskrivelse, N'Prosjekt ' + @navn), @organisasjon, 1);

  UPDATE koe.catenda_project_configs SET is_active = 1 WHERE internal_project_id = @prosjekt AND is_active = 0;
  EXEC koe_drift.skriv_kobling @prosjekt, @catenda_prosjekt, @bibliotek, @mappe, @board, @team, @nytt;

  IF @samleprosjekt IS NOT NULL
    EXEC koe_drift.flytt_kontrakt @prosjekt, @samleprosjekt;

  COMMIT;

  SELECT @nytt AS nytt, p.organisasjon_id,
         LOWER(CONVERT(nvarchar(36), c.topic_board_id)) AS board
    FROM koe.projects p
    JOIN koe.catenda_project_configs c ON c.internal_project_id = p.id
   WHERE p.id = @prosjekt;
END
GO

GRANT EXECUTE ON koe_drift.registrer_prosjekt TO koe_driftsrolle;
