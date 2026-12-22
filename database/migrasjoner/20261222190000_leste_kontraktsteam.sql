-- Lagringen av kontraktsteamene avvises når en annen har endret dem siden de ble lest, og et
-- prosenttegn i et navn ødelegger ikke avvisningen (#3302, G-12 i BF-54).

-- Avviser når kontraktsteamene er andre enn `@lest`. NULL betyr at ingen var registrert. Kalles i
-- transaksjonen som skriver teamene, og låser koblingen til den er ferdig.
CREATE PROCEDURE koe_drift.kontroller_leste_team
  @prosjekt nvarchar(4000),
  @lest nvarchar(max)
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @laas bit;
  SELECT @laas = 1 FROM koe.catenda_project_configs WITH (UPDLOCK, HOLDLOCK) WHERE internal_project_id = @prosjekt;
  DECLARE @leste TABLE (team_id nvarchar(4000), contract_role nvarchar(4000));
  INSERT @leste SELECT team_id, contract_role
    FROM OPENJSON(@lest) WITH (team_id nvarchar(4000), contract_role nvarchar(4000));
  IF EXISTS (SELECT team_id, contract_role FROM koe.catenda_contract_teams WHERE internal_project_id = @prosjekt
             EXCEPT SELECT team_id, contract_role FROM @leste)
     OR EXISTS (SELECT team_id, contract_role FROM @leste
                EXCEPT SELECT team_id, contract_role FROM koe.catenda_contract_teams WHERE internal_project_id = @prosjekt)
    THROW 52097, N'Kontraktsteamene er registrert eller endret etter at de ble lest', 1;
END
GO

-- `sett_kontraktsteam` slik den var i `20261119210000_tilgangslogg.sql`. Kalleren har kontrollert
-- `@lest`.
CREATE PROCEDURE koe_drift.skriv_kontraktsteam
  @prosjekt nvarchar(4000),
  @team nvarchar(max)
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @team IS NULL OR ISJSON(@team, ARRAY) = 0
    THROW 52060, N'Kontraktsteamene er ikke en JSON-liste', 1;
  DECLARE @ny TABLE (team_id nvarchar(4000) NULL, contract_role nvarchar(4000) NULL, type_team int NULL, type_rolle int NULL);
  INSERT @ny (team_id, contract_role, type_team, type_rolle)
  SELECT JSON_VALUE(e.value, N'$.team_id'), JSON_VALUE(e.value, N'$.contract_role'),
         (SELECT type FROM OPENJSON(e.value) WHERE [key] = N'team_id'),
         (SELECT type FROM OPENJSON(e.value) WHERE [key] = N'contract_role')
    FROM OPENJSON(@team) e
   WHERE e.type = 5;
  IF (SELECT COUNT(*) FROM OPENJSON(@team)) <> (SELECT COUNT(*) FROM @ny)
     OR EXISTS (SELECT 1 FROM @ny
                 WHERE type_team IS DISTINCT FROM 1 OR type_rolle IS DISTINCT FROM 1
                    OR DATALENGTH(team_id) <> 64
                    OR team_id COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^0-9a-f]%'
                    OR contract_role COLLATE Latin1_General_100_BIN2_UTF8 NOT IN (N'TE', N'BH'))
    THROW 52060, N'Et kontraktsteam har ikke en normalisert team-ID og siden TE eller BH', 1;
  IF EXISTS (SELECT 1 FROM @ny GROUP BY team_id HAVING COUNT(*) > 1)
    THROW 52061, N'Samme team står mer enn én gang i listen', 1;
  IF NOT EXISTS (SELECT 1 FROM @ny WHERE contract_role = N'TE')
     OR NOT EXISTS (SELECT 1 FROM @ny WHERE contract_role = N'BH')
    THROW 52062, N'Både TE og BH må ha minst ett kontraktsteam', 1;

  BEGIN TRANSACTION;
  IF NOT EXISTS (SELECT 1 FROM koe.catenda_project_configs WITH (UPDLOCK, HOLDLOCK)
                  WHERE internal_project_id = @prosjekt AND is_active = 1)
    THROW 52063, N'Prosjektet har ingen aktiv kobling til Catenda', 1;
  IF EXISTS (SELECT 1 FROM koe.prosjekt_med_saker WITH (UPDLOCK, HOLDLOCK) WHERE prosjekt_id = @prosjekt)
  BEGIN
    IF EXISTS (SELECT 1 FROM koe.catenda_contract_teams t
                WHERE t.internal_project_id = @prosjekt
                  AND NOT EXISTS (SELECT 1 FROM @ny n
                                   WHERE n.team_id = t.team_id AND n.contract_role = t.contract_role))
      THROW 52064, N'Prosjektet har saker: et kontraktsteam kan ikke flyttes til den andre siden eller fjernes', 1;
  END
  ELSE
    DELETE koe.catenda_contract_teams WHERE internal_project_id = @prosjekt;
  INSERT koe.catenda_contract_teams (internal_project_id, team_id, contract_role)
  SELECT @prosjekt, n.team_id, n.contract_role
    FROM @ny n
   WHERE NOT EXISTS (SELECT 1 FROM koe.catenda_contract_teams t
                      WHERE t.internal_project_id = @prosjekt AND t.team_id = n.team_id);
  DECLARE @drift sysname = ORIGINAL_LOGIN();
  EXEC koe.skriv_tilgangslogg 'kontraktsteam', @prosjekt = @prosjekt, @driftsidentitet = @drift;
  COMMIT;
END
GO

CREATE OR ALTER PROCEDURE koe_drift.sett_kontraktsteam
  @prosjekt nvarchar(4000),
  @team nvarchar(max),
  @lest nvarchar(max) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  BEGIN TRANSACTION;
  EXEC koe_drift.kontroller_leste_team @prosjekt, @lest;
  EXEC koe_drift.skriv_kontraktsteam @prosjekt, @team;
  COMMIT;
END
GO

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
GO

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

CREATE OR ALTER PROCEDURE koe_drift.kontroller_catenda_prosjekt
  @prosjekt nvarchar(4000),
  @catenda_prosjekt uniqueidentifier
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @opptatt nvarchar(100);
  SELECT @opptatt = internal_project_id
    FROM koe.catenda_project_configs WITH (UPDLOCK, HOLDLOCK)
   WHERE catenda_project_id = @catenda_prosjekt AND internal_project_id <> @prosjekt;
  IF @opptatt IS NULL
    RETURN;
  DECLARE @melding nvarchar(2048);
  SELECT @melding = CONCAT(N'Catenda-prosjektet er i bruk av kontrakten «', COALESCE(k.kontraktsnavn, p.name),
                           N'» med prosjekt-ID-en ', p.id)
    FROM koe.projects p
    LEFT JOIN koe.kontraktsparter k ON k.prosjekt_id = p.id
   WHERE p.id = @opptatt;
  -- `THROW` leser et prosenttegn i navnet som en formatkode.
  SET @melding = REPLACE(@melding, N'%', N'%%');
  THROW 52091, @melding, 1;
END
GO

CREATE OR ALTER PROCEDURE koe_drift.kontroller_prosjektnummer
  @samleprosjekt uniqueidentifier,
  @nummer nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @melding nvarchar(2048);
  SELECT @melding = CONCAT(N'Prosjektnummeret er alt registrert på prosjektet «', COALESCE(navn, nummer), N'»')
    FROM koe.samleprosjekt WITH (UPDLOCK, HOLDLOCK)
   WHERE nummernoekkel = N'nr:' + UPPER(@nummer) AND id <> @samleprosjekt;
  IF @melding IS NULL
    RETURN;
  -- `THROW` leser et prosenttegn i navnet som en formatkode.
  SET @melding = REPLACE(@melding, N'%', N'%%');
  THROW 52087, @melding, 1;
END
GO
