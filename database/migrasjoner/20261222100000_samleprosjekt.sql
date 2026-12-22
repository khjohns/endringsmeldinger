-- Prosjektene som samler entreprisekontraktene (#3244, BF-54). En rad i `koe.projects` er
-- kontrakten; `koe.samleprosjekt` er prosjektet med prosjektnummeret. Prosjektet gir ingen
-- tilgang (D-2), så ingen predikater leser tabellen, og kjøretiden har ingen rett til den.
--
-- `registrert_*`, `adresse` og `websak_saksnummer` er ført av drift, og `oekonomi_*` er hentet
-- fra økonomisystemet (#2982). `nummer`, `navn` og `prosjekttype` er de som gjelder (U-8).
CREATE TABLE koe.samleprosjekt (
  id uniqueidentifier NOT NULL CONSTRAINT samleprosjekt_pk PRIMARY KEY,
  registrert_nummer nvarchar(100) NULL
    CONSTRAINT samleprosjekt_registrert_nummer CHECK (registrert_nummer IS NULL OR koe.navn_paa_en_linje(registrert_nummer) = 1),
  registrert_navn nvarchar(400) NULL
    CONSTRAINT samleprosjekt_registrert_navn CHECK (registrert_navn IS NULL OR koe.navn_paa_en_linje(registrert_navn) = 1),
  registrert_prosjekttype nvarchar(400) NULL
    CONSTRAINT samleprosjekt_registrert_prosjekttype CHECK (registrert_prosjekttype IS NULL OR koe.navn_paa_en_linje(registrert_prosjekttype) = 1),
  adresse nvarchar(400) NULL
    CONSTRAINT samleprosjekt_adresse CHECK (adresse IS NULL OR koe.navn_paa_en_linje(adresse) = 1),
  websak_saksnummer nvarchar(400) NULL
    CONSTRAINT samleprosjekt_websak_saksnummer CHECK (websak_saksnummer IS NULL OR koe.navn_paa_en_linje(websak_saksnummer) = 1),
  oekonomi_nummer nvarchar(100) NULL
    CONSTRAINT samleprosjekt_oekonomi_nummer CHECK (oekonomi_nummer IS NULL OR koe.navn_paa_en_linje(oekonomi_nummer) = 1),
  oekonomi_navn nvarchar(400) NULL
    CONSTRAINT samleprosjekt_oekonomi_navn CHECK (oekonomi_navn IS NULL OR koe.navn_paa_en_linje(oekonomi_navn) = 1),
  oekonomi_prosjekttype nvarchar(400) NULL
    CONSTRAINT samleprosjekt_oekonomi_prosjekttype CHECK (oekonomi_prosjekttype IS NULL OR koe.navn_paa_en_linje(oekonomi_prosjekttype) = 1),
  oekonomi_koststed nvarchar(400) NULL
    CONSTRAINT samleprosjekt_oekonomi_koststed CHECK (oekonomi_koststed IS NULL OR koe.navn_paa_en_linje(oekonomi_koststed) = 1),
  oekonomi_status nvarchar(20) NULL
    CONSTRAINT samleprosjekt_oekonomi_status CHECK (oekonomi_status IN (N'aktiv', N'parkert', N'sperret', N'avsluttet')),
  -- Når opplysningene ble hentet. NULL betyr at prosjektet ikke er koblet til økonomisystemet.
  oekonomi_hentet datetime2(3) NULL,
  opprettet datetime2(3) NOT NULL CONSTRAINT samleprosjekt_opprettet DEFAULT DATETRUNC(millisecond, SYSUTCDATETIME()),
  nummer AS COALESCE(oekonomi_nummer, registrert_nummer),
  navn AS COALESCE(oekonomi_navn, registrert_navn),
  prosjekttype AS COALESCE(oekonomi_prosjekttype, registrert_prosjekttype),
  -- Et prosjekt uten nummer får sin egen nøkkel, fordi en unik nøkkel bare godtar én NULL.
  nummernoekkel AS COALESCE(N'nr:' + UPPER(COALESCE(oekonomi_nummer, registrert_nummer)),
                            N'id:' + CONVERT(nvarchar(36), id)) PERSISTED NOT NULL
    CONSTRAINT samleprosjekt_nummer_unik UNIQUE,
  CONSTRAINT samleprosjekt_nummernoekkel CHECK (koe.navn_paa_en_linje(nummernoekkel) = 1),
  CONSTRAINT samleprosjekt_oekonomi_status_tegnklasse
    CHECK (NOT oekonomi_status COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%'),
  CONSTRAINT samleprosjekt_har_navn_eller_nummer
    CHECK (registrert_navn IS NOT NULL OR oekonomi_nummer IS NOT NULL),
  CONSTRAINT samleprosjekt_koblet CHECK (
    (oekonomi_hentet IS NOT NULL AND oekonomi_nummer IS NOT NULL)
    OR (oekonomi_hentet IS NULL AND oekonomi_nummer IS NULL AND oekonomi_navn IS NULL
        AND oekonomi_prosjekttype IS NULL AND oekonomi_koststed IS NULL AND oekonomi_status IS NULL))
);
GO

-- Kontraktene som er registrert før denne fila, har ikke noe prosjekt.
-- `oekonomi_status_ved_registrering` er statusen da kontrakten ble registrert på prosjektet den
-- står på nå (U-5).
ALTER TABLE koe.projects ADD
  samleprosjekt_id uniqueidentifier NULL
    CONSTRAINT projects_samleprosjekt FOREIGN KEY REFERENCES koe.samleprosjekt (id),
  oekonomi_status_ved_registrering nvarchar(20) NULL
    CONSTRAINT projects_oekonomi_status_ved_registrering
      CHECK (oekonomi_status_ved_registrering IN (N'aktiv', N'parkert', N'sperret', N'avsluttet')),
  CONSTRAINT projects_oekonomi_status_ved_registrering_tegnklasse
    CHECK (NOT oekonomi_status_ved_registrering COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%'),
  CONSTRAINT projects_status_krever_samleprosjekt
    CHECK (oekonomi_status_ved_registrering IS NULL OR samleprosjekt_id IS NOT NULL);
GO
CREATE INDEX projects_samleprosjekt_id ON koe.projects (samleprosjekt_id);
GO

-- Avviser et nummer et annet prosjekt har, uansett store og små bokstaver. Kalles i
-- transaksjonen som skriver nummeret, og låser nøkkelen til den er ferdig.
CREATE PROCEDURE koe_drift.kontroller_prosjektnummer
  @samleprosjekt uniqueidentifier,
  @nummer nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @melding nvarchar(2048);
  SELECT @melding = CONCAT(N'Prosjektnummeret er alt registrert på prosjektet «', COALESCE(navn, nummer), N'»')
    FROM koe.samleprosjekt WITH (UPDLOCK, HOLDLOCK)
   WHERE nummernoekkel = N'nr:' + UPPER(@nummer) AND id <> @samleprosjekt;
  IF @melding IS NOT NULL
    THROW 52087, @melding, 1;
END
GO

-- Formen på opplysningene drift fører om prosjektet. NULL og en tom tekst kontrolleres av kalleren.
CREATE PROCEDURE koe_drift.kontroller_prosjektopplysninger
  @nummer nvarchar(4000),
  @navn nvarchar(4000),
  @prosjekttype nvarchar(4000),
  @adresse nvarchar(4000),
  @websak_saksnummer nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  IF DATALENGTH(@nummer) > 200 OR (DATALENGTH(@nummer) > 0 AND koe.navn_paa_en_linje(@nummer) = 0)
    THROW 52065, N'Prosjektnummeret er for langt, har mellomrom i endene eller har kontrolltegn eller linjeskift', 1;
  IF EXISTS (
    SELECT 1 FROM (VALUES (@navn), (@prosjekttype), (@adresse), (@websak_saksnummer)) felt(verdi)
     WHERE DATALENGTH(verdi) > 0 AND (DATALENGTH(verdi) > 800 OR koe.navn_paa_en_linje(verdi) = 0)
  )
    THROW 52065, N'En opplysning om prosjektet er for lang, har mellomrom i endene eller har kontrolltegn eller linjeskift', 1;
END
GO

CREATE PROCEDURE koe_drift.registrer_samleprosjekt
  @navn nvarchar(4000),
  @nummer nvarchar(4000) = NULL,
  @prosjekttype nvarchar(4000) = NULL,
  @adresse nvarchar(4000) = NULL,
  @websak_saksnummer nvarchar(4000) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @navn IS NULL OR DATALENGTH(@navn) = 0
    THROW 52065, N'Prosjektet må ha et navn', 1;
  EXEC koe_drift.kontroller_prosjektopplysninger @nummer, @navn, @prosjekttype, @adresse, @websak_saksnummer;

  DECLARE @id uniqueidentifier = NEWID();
  BEGIN TRANSACTION;
  EXEC koe_drift.kontroller_prosjektnummer @id, @nummer;
  INSERT koe.samleprosjekt (id, registrert_nummer, registrert_navn, registrert_prosjekttype, adresse, websak_saksnummer)
  VALUES (@id, NULLIF(@nummer, N''), @navn, NULLIF(@prosjekttype, N''), NULLIF(@adresse, N''), NULLIF(@websak_saksnummer, N''));
  COMMIT;
  SELECT LOWER(CONVERT(nvarchar(36), @id)) AS id;
END
GO

-- NULL lar opplysningen stå, og en tom tekst fjerner den, som i `koe_drift.sett_kontraktsparter`.
CREATE PROCEDURE koe_drift.rett_samleprosjekt
  @samleprosjekt uniqueidentifier,
  @navn nvarchar(4000) = NULL,
  @nummer nvarchar(4000) = NULL,
  @prosjekttype nvarchar(4000) = NULL,
  @adresse nvarchar(4000) = NULL,
  @websak_saksnummer nvarchar(4000) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF DATALENGTH(@navn) = 0
    THROW 52065, N'Prosjektet må ha et navn', 1;
  EXEC koe_drift.kontroller_prosjektopplysninger @nummer, @navn, @prosjekttype, @adresse, @websak_saksnummer;

  BEGIN TRANSACTION;
  IF NOT EXISTS (SELECT 1 FROM koe.samleprosjekt WITH (UPDLOCK, HOLDLOCK) WHERE id = @samleprosjekt)
    THROW 52088, N'Prosjektet finnes ikke', 1;
  IF EXISTS (SELECT 1 FROM koe.samleprosjekt
              WHERE id = @samleprosjekt
                AND ((@nummer IS NOT NULL AND oekonomi_nummer IS NOT NULL)
                  OR (@navn IS NOT NULL AND oekonomi_navn IS NOT NULL)
                  OR (@prosjekttype IS NOT NULL AND oekonomi_prosjekttype IS NOT NULL)))
    THROW 52089, N'Opplysningen er hentet fra økonomisystemet og rettes der', 1;
  EXEC koe_drift.kontroller_prosjektnummer @samleprosjekt, @nummer;
  UPDATE koe.samleprosjekt
     SET registrert_navn = ISNULL(@navn, registrert_navn),
         registrert_nummer = NULLIF(ISNULL(@nummer, registrert_nummer), N''),
         registrert_prosjekttype = NULLIF(ISNULL(@prosjekttype, registrert_prosjekttype), N''),
         adresse = NULLIF(ISNULL(@adresse, adresse), N''),
         websak_saksnummer = NULLIF(ISNULL(@websak_saksnummer, websak_saksnummer), N'')
   WHERE id = @samleprosjekt;
  COMMIT;
END
GO

-- Endrer bare hvilket prosjekt kontrakten hører til (LV-U114). Står kontrakten alt på
-- prosjektet, beholdes statusen fra registreringen.
CREATE PROCEDURE koe_drift.flytt_kontrakt
  @prosjekt nvarchar(4000),
  @samleprosjekt uniqueidentifier
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @prosjekt IS NULL OR LEN(@prosjekt) = 0 OR DATALENGTH(@prosjekt) > 200
     OR DATALENGTH(@prosjekt) <> DATALENGTH(RTRIM(@prosjekt))
    THROW 52043, N'Prosjekt-ID-en er tom, for lang eller har mellomrom til slutt', 1;

  BEGIN TRANSACTION;
  IF NOT EXISTS (SELECT 1 FROM koe.projects WITH (UPDLOCK, HOLDLOCK) WHERE id = @prosjekt)
    THROW 52073, N'Kontrakten er ikke registrert', 1;
  IF NOT EXISTS (SELECT 1 FROM koe.samleprosjekt WITH (HOLDLOCK) WHERE id = @samleprosjekt)
    THROW 52088, N'Prosjektet finnes ikke', 1;
  UPDATE p
     SET samleprosjekt_id = s.id, oekonomi_status_ved_registrering = s.oekonomi_status
    FROM koe.projects p
    JOIN koe.samleprosjekt s ON s.id = @samleprosjekt
   WHERE p.id = @prosjekt AND (p.samleprosjekt_id IS NULL OR p.samleprosjekt_id <> s.id);
  COMMIT;
END
GO

-- Prosjektene, og kontraktene med prosjektet de hører til. Uten `@samleprosjekt` er alle med,
-- også kontraktene uten prosjekt.
CREATE PROCEDURE koe_drift.samleprosjekter
  @samleprosjekt uniqueidentifier = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SELECT LOWER(CONVERT(nvarchar(36), id)) AS id, nummer, navn, prosjekttype, adresse, websak_saksnummer,
         registrert_nummer, registrert_navn, registrert_prosjekttype,
         oekonomi_nummer, oekonomi_navn, oekonomi_prosjekttype, oekonomi_koststed, oekonomi_status, oekonomi_hentet
    FROM koe.samleprosjekt
   WHERE @samleprosjekt IS NULL OR id = @samleprosjekt
   ORDER BY nummer, navn, id;
  SELECT id AS prosjekt, name AS navn, LOWER(CONVERT(nvarchar(36), samleprosjekt_id)) AS samleprosjekt,
         oekonomi_status_ved_registrering
    FROM koe.projects
   WHERE @samleprosjekt IS NULL OR samleprosjekt_id = @samleprosjekt
   ORDER BY name, id;
END
GO

GRANT EXECUTE ON koe_drift.registrer_samleprosjekt TO koe_driftsrolle;
GRANT EXECUTE ON koe_drift.rett_samleprosjekt TO koe_driftsrolle;
GRANT EXECUTE ON koe_drift.flytt_kontrakt TO koe_driftsrolle;
GRANT EXECUTE ON koe_drift.samleprosjekter TO koe_driftsrolle;
GO

-- Som i `20261221110000_registrering_mappe.sql`, med prosjektet kontrakten hører til. Uten
-- `@samleprosjekt` står tilhørigheten uendret.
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
  IF @navn IS NULL OR LEN(@navn) = 0 OR DATALENGTH(@navn) > 800
    THROW 52065, N'Navnet er tomt eller for langt', 1;
  IF @catenda_prosjekt IS NULL OR @bibliotek IS NULL
    THROW 52065, N'Catenda-prosjektet og biblioteket må oppgis', 1;

  BEGIN TRANSACTION;
  DECLARE @nytt bit = 1;
  IF EXISTS (SELECT 1 FROM koe.projects WITH (UPDLOCK, HOLDLOCK) WHERE id = @prosjekt)
    SET @nytt = 0;

  IF @samleprosjekt IS NOT NULL
     AND EXISTS (SELECT 1 FROM koe.projects WHERE id = @prosjekt AND samleprosjekt_id <> @samleprosjekt)
    THROW 52090, N'Kontrakten hører til et annet prosjekt: flytt den med koe_drift.flytt_kontrakt', 1;

  DECLARE @forrige uniqueidentifier;
  SELECT @forrige = catenda_project_id
    FROM koe.catenda_project_configs WITH (UPDLOCK, HOLDLOCK)
   WHERE internal_project_id = @prosjekt;
  IF @nytt = 0
    EXEC koe_drift.kontroller_bytte @prosjekt, @catenda_prosjekt, @bibliotek;
  IF @nytt = 0 AND (@forrige IS NULL OR @forrige <> @catenda_prosjekt) AND @team IS NULL
    THROW 52067, N'Catenda-prosjektet byttes: kontraktsteamene må oppgis på nytt med --bh og --te', 1;
  EXEC koe_drift.kontroller_mappe @prosjekt, @catenda_prosjekt, @bibliotek, @mappe;

  IF @nytt = 0
    UPDATE koe.projects
       SET name = @navn, description = ISNULL(@beskrivelse, N'Prosjekt ' + @navn), is_active = 1
     WHERE id = @prosjekt;
  ELSE
    INSERT koe.projects (id, name, description, organisasjon_id, is_active)
    VALUES (@prosjekt, @navn, ISNULL(@beskrivelse, N'Prosjekt ' + @navn), @organisasjon, 1);

  IF @forrige IS NOT NULL
    UPDATE koe.catenda_project_configs
       SET catenda_project_id = @catenda_prosjekt, library_id = @bibliotek,
           folder_id = CASE WHEN @mappe IS NOT NULL THEN @mappe
                            WHEN catenda_project_id = @catenda_prosjekt
                                 AND library_id = @bibliotek THEN folder_id END,
           topic_board_id = CASE WHEN @board IS NOT NULL THEN @board
                                 WHEN catenda_project_id = @catenda_prosjekt THEN topic_board_id END,
           is_active = 1
     WHERE internal_project_id = @prosjekt;
  ELSE
    INSERT koe.catenda_project_configs (internal_project_id, catenda_project_id, library_id, folder_id, topic_board_id, is_active)
    VALUES (@prosjekt, @catenda_prosjekt, @bibliotek, @mappe, @board, 1);

  IF @samleprosjekt IS NOT NULL
    EXEC koe_drift.flytt_kontrakt @prosjekt, @samleprosjekt;

  IF @team IS NOT NULL
    EXEC koe_drift.sett_kontraktsteam @prosjekt, @team;
  COMMIT;

  SELECT @nytt AS nytt, p.organisasjon_id,
         LOWER(CONVERT(nvarchar(36), c.topic_board_id)) AS board
    FROM koe.projects p
    JOIN koe.catenda_project_configs c ON c.internal_project_id = p.id
   WHERE p.id = @prosjekt;
END
GO
