-- Lista over hvem som er i kontraktsteamene (DL-U21, #3282).
--
-- `koe.teamliste` er det siste svaret fra Catenda for hvert team, og `koe.teammedlem` er
-- medlemmene i det. Svarene ordnes etter hentemerkene, som medlemslistene (DL-U17 punkt 7).
-- `koe.teamhenting` har én rad per prosjekt: når hentingen sist ble forsøkt, om noen av teamene
-- manglet svar, og om lista har hatt svar for alle teamene siden koblingen ble satt.
--
-- `koe.arbeidslease` er leasen på en oppgave som ikke er en jobb i `koe.jobb`, så to instanser
-- av serveren ikke gjør den samme.

CREATE TABLE koe.teamliste (
  prosjekt_id nvarchar(100) NOT NULL CONSTRAINT teamliste_prosjekt FOREIGN KEY REFERENCES koe.projects (id)
    CONSTRAINT teamliste_prosjekt_id_tegnklasse
      CHECK (NOT prosjekt_id COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%'),
  team_id nvarchar(32) NOT NULL CONSTRAINT teamliste_team_id_form
    CHECK (DATALENGTH(team_id) = 64 AND team_id COLLATE Latin1_General_100_BIN2_UTF8 NOT LIKE N'%[^0-9a-f]%'),
  hentet datetime2(3) NOT NULL,
  hentemerke_foer bigint NOT NULL,
  hentemerke_etter bigint NOT NULL,
  CONSTRAINT teamliste_pk PRIMARY KEY (prosjekt_id, team_id),
  CONSTRAINT teamliste_hentemerker CHECK (hentemerke_foer < hentemerke_etter)
);
GO

CREATE TABLE koe.teammedlem (
  prosjekt_id nvarchar(100) NOT NULL CONSTRAINT teammedlem_prosjekt_id_tegnklasse
    CHECK (NOT prosjekt_id COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%'),
  team_id nvarchar(32) NOT NULL CONSTRAINT teammedlem_team_id_form
    CHECK (DATALENGTH(team_id) = 64 AND team_id COLLATE Latin1_General_100_BIN2_UTF8 NOT LIKE N'%[^0-9a-f]%'),
  subjekt nvarchar(32) NOT NULL CONSTRAINT teammedlem_subjekt_form
    CHECK (DATALENGTH(subjekt) = 64 AND subjekt COLLATE Latin1_General_100_BIN2_UTF8 NOT LIKE N'%[^0-9a-f]%'),
  CONSTRAINT teammedlem_pk PRIMARY KEY (prosjekt_id, team_id, subjekt),
  CONSTRAINT teammedlem_teamliste FOREIGN KEY (prosjekt_id, team_id)
    REFERENCES koe.teamliste (prosjekt_id, team_id)
);
GO

CREATE TABLE koe.teamhenting (
  prosjekt_id nvarchar(100) NOT NULL CONSTRAINT teamhenting_pk PRIMARY KEY
    CONSTRAINT teamhenting_prosjekt FOREIGN KEY REFERENCES koe.projects (id)
    CONSTRAINT teamhenting_prosjekt_id_tegnklasse
      CHECK (NOT prosjekt_id COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%'),
  forsoekt datetime2(3) NULL,
  feilet bit NOT NULL,
  fullstendig bit NOT NULL,
  -- En henting som begynte før koblingen til Catenda ble endret, skrives ikke (DL-U17 punkt 9).
  koblingsmerke bigint NOT NULL
);
GO

-- Kontraktsteamene i prosjektet som ikke har fått svar fra Catenda.
CREATE FUNCTION koe.team_uten_svar(@prosjekt nvarchar(100))
RETURNS TABLE
AS
RETURN
  SELECT t.team_id, t.created_at
    FROM koe.catenda_contract_teams t
   WHERE t.internal_project_id = @prosjekt
     AND NOT EXISTS (SELECT 1 FROM koe.teamliste l
                      WHERE l.prosjekt_id = t.internal_project_id AND l.team_id = t.team_id);
GO

CREATE TABLE koe.arbeidslease (
  oppgave nvarchar(200) NOT NULL CONSTRAINT arbeidslease_pk PRIMARY KEY
    CONSTRAINT arbeidslease_oppgave_tegnklasse
      CHECK (NOT oppgave COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%'),
  lease uniqueidentifier NOT NULL CONSTRAINT arbeidslease_lease UNIQUE,
  utloeper datetime2(3) NOT NULL
);
GO

-- `@lease` er NULL når en annen har oppgaven. Kalleren har låsen `koe.arbeidslease:valg`.
CREATE PROCEDURE koe.ta_arbeidslease
  @oppgave nvarchar(200),
  @leasetid_sekunder int,
  @lease uniqueidentifier OUTPUT
AS
BEGIN
  SET NOCOUNT ON;
  SET @lease = NULL;
  IF @leasetid_sekunder IS NULL OR @leasetid_sekunder NOT BETWEEN 1 AND 3600
    THROW 51422, N'Leasetiden må være mellom 1 og 3600 sekunder', 1;
  DECLARE @naa datetime2(3) = DATETRUNC(millisecond, SYSUTCDATETIME()), @ny uniqueidentifier = NEWID();
  IF EXISTS (SELECT 1 FROM koe.arbeidslease WHERE oppgave = @oppgave AND utloeper > @naa) RETURN;
  DELETE koe.arbeidslease WHERE oppgave = @oppgave;
  INSERT koe.arbeidslease (oppgave, lease, utloeper)
  VALUES (@oppgave, @ny, DATEADD(second, @leasetid_sekunder, @naa));
  SET @lease = @ny;
END
GO

CREATE PROCEDURE koe_api.slipp_arbeidslease
  @lease uniqueidentifier
AS
BEGIN
  SET NOCOUNT ON;
  DELETE koe.arbeidslease WHERE lease = @lease;
END
GO

GRANT EXECUTE ON koe_api.slipp_arbeidslease TO koe_runtime;
GO

-- Prosjektet det er lengst siden lista ble hentet for, når det er minst `@intervall_sekunder`
-- siden forsøket begynte, eller når driften har registrert et team etter det. Kalleren får
-- leasen og teamene som en JSON-liste.
CREATE PROCEDURE koe_api.neste_teamliste
  @intervall_sekunder int,
  @leasetid_sekunder int
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @intervall_sekunder IS NULL OR @intervall_sekunder < 1
    THROW 51422, N'Intervallet må være minst ett sekund', 1;
  DECLARE @naa datetime2(3) = DATETRUNC(millisecond, SYSUTCDATETIME()),
          @prosjekt nvarchar(100), @catenda_prosjekt uniqueidentifier, @lease uniqueidentifier, @laas int;
  BEGIN TRANSACTION;
  EXEC @laas = sp_getapplock @Resource = N'koe.arbeidslease:valg', @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 2000;
  IF @laas >= 0
  BEGIN
    SELECT TOP (1) @prosjekt = c.internal_project_id, @catenda_prosjekt = c.catenda_project_id
      FROM koe.catenda_project_configs c
     CROSS APPLY koe_sikkerhet.koblet_prosjekt(c.internal_project_id) p
      LEFT JOIN koe.teamhenting h ON h.prosjekt_id = c.internal_project_id
     WHERE EXISTS (SELECT 1 FROM koe.catenda_contract_teams t WHERE t.internal_project_id = c.internal_project_id)
       AND (h.forsoekt IS NULL
            OR h.forsoekt <= DATEADD(second, -@intervall_sekunder, @naa)
            OR EXISTS (SELECT 1 FROM koe.team_uten_svar(c.internal_project_id) u WHERE u.created_at > h.forsoekt))
       AND NOT EXISTS (SELECT 1 FROM koe.arbeidslease a
                        WHERE a.oppgave = CONCAT(N'teamliste:', c.internal_project_id) AND a.utloeper > @naa)
     ORDER BY h.forsoekt, c.internal_project_id;
    IF @prosjekt IS NOT NULL
    BEGIN
      DECLARE @oppgave nvarchar(200) = CONCAT(N'teamliste:', @prosjekt);
      EXEC koe.ta_arbeidslease @oppgave, @leasetid_sekunder, @lease OUTPUT;
    END
  END
  COMMIT;
  SELECT @prosjekt AS prosjekt, LOWER(CONVERT(nvarchar(36), @catenda_prosjekt)) AS catenda_prosjekt, @lease AS lease,
         (SELECT team_id FROM koe.catenda_contract_teams WHERE internal_project_id = @prosjekt
           ORDER BY team_id FOR JSON PATH) AS team
   WHERE @lease IS NOT NULL;
END
GO

GRANT EXECUTE ON koe_api.neste_teamliste TO koe_runtime;
GO

-- Skriver svarene fra én henting. `@svar` er en JSON-liste med `team_id` og `subjekter` for hvert
-- team Catenda svarte for; et team uten svar beholder det forrige (TL-14). `@uavklart` er 1 når
-- hentingen overlappet en annen, og da henter kalleren på nytt.
CREATE PROCEDURE koe_api.lagre_teamliste
  @prosjekt nvarchar(4000),
  @catenda_prosjekt uniqueidentifier,
  @svar nvarchar(max),
  @hentet datetime2(3),
  @hentemerke_foer bigint,
  @hentemerke_etter bigint,
  @feilet bit,
  @uavklart bit OUTPUT,
  @lagt_til int OUTPUT,
  @fjernet int OUTPUT,
  @feilet_foer bit OUTPUT
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  SET @uavklart = 0;
  SET @lagt_til = 0;
  SET @fjernet = 0;
  SET @feilet_foer = 0;
  IF @hentet IS NULL OR @hentet > SYSUTCDATETIME()
    THROW 52042, N'Hentetidspunktet mangler eller ligger fram i tid etter basens klokke', 1;
  IF @hentemerke_foer IS NULL OR @hentemerke_etter IS NULL OR @hentemerke_foer >= @hentemerke_etter
    THROW 52042, N'Hentemerkene mangler, eller merket før hentingen er ikke mindre enn merket etter', 1;
  IF @feilet IS NULL OR @svar IS NULL OR ISJSON(@svar, ARRAY) = 0
    THROW 52041, N'Svarene for teamene er ikke en JSON-liste, eller utfallet mangler', 1;
  DECLARE @team TABLE (team_id nvarchar(400) NOT NULL PRIMARY KEY);
  DECLARE @medlem TABLE (team_id nvarchar(400) NOT NULL, subjekt nvarchar(400) NOT NULL, PRIMARY KEY (team_id, subjekt));
  INSERT @team (team_id)
  SELECT team_id FROM OPENJSON(@svar) WITH (team_id nvarchar(400) '$.team_id');
  INSERT @medlem (team_id, subjekt)
  SELECT s.team_id, m.value
    FROM OPENJSON(@svar) WITH (team_id nvarchar(400) '$.team_id', subjekter nvarchar(max) '$.subjekter' AS JSON) s
   CROSS APPLY OPENJSON(s.subjekter) m;

  BEGIN TRANSACTION;
  DECLARE @ressurs nvarchar(255) = CONCAT(N'koe.teamliste:', @prosjekt), @laas int;
  EXEC @laas = sp_getapplock @Resource = @ressurs, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 10000;
  IF @laas < 0
    THROW 52044, N'Fikk ikke låsen for lista over teamene i prosjektet', 1;
  IF NOT EXISTS (SELECT 1 FROM koe.catenda_project_configs WITH (HOLDLOCK)
                  WHERE internal_project_id = @prosjekt AND catenda_project_id = @catenda_prosjekt AND is_active = 1)
    THROW 52040, N'Prosjektet er ikke koblet til dette Catenda-prosjektet', 1;
  IF EXISTS (SELECT 1 FROM koe.teamhenting WHERE prosjekt_id = @prosjekt AND koblingsmerke >= @hentemerke_foer)
  BEGIN
    SET @uavklart = 1;
    COMMIT;
    RETURN;
  END

  DELETE @team
   WHERE team_id NOT IN (SELECT team_id FROM koe.catenda_contract_teams WHERE internal_project_id = @prosjekt);
  IF EXISTS (SELECT 1 FROM @team s JOIN koe.teamliste l ON l.prosjekt_id = @prosjekt AND l.team_id = s.team_id
              WHERE @hentemerke_foer <= l.hentemerke_etter AND @hentemerke_etter >= l.hentemerke_foer)
    SET @uavklart = 1;
  DELETE s
    FROM @team s JOIN koe.teamliste l ON l.prosjekt_id = @prosjekt AND l.team_id = s.team_id
   WHERE @hentemerke_foer <= l.hentemerke_etter;

  DELETE m
    FROM koe.teammedlem m
   WHERE m.prosjekt_id = @prosjekt
     AND NOT EXISTS (SELECT 1 FROM koe.catenda_contract_teams t
                      WHERE t.internal_project_id = @prosjekt AND t.team_id = m.team_id);
  DELETE l
    FROM koe.teamliste l
   WHERE l.prosjekt_id = @prosjekt
     AND NOT EXISTS (SELECT 1 FROM koe.catenda_contract_teams t
                      WHERE t.internal_project_id = @prosjekt AND t.team_id = l.team_id);
  UPDATE l
     SET hentet = @hentet, hentemerke_foer = @hentemerke_foer, hentemerke_etter = @hentemerke_etter
    FROM koe.teamliste l JOIN @team s ON s.team_id = l.team_id
   WHERE l.prosjekt_id = @prosjekt;
  INSERT koe.teamliste (prosjekt_id, team_id, hentet, hentemerke_foer, hentemerke_etter)
  SELECT @prosjekt, s.team_id, @hentet, @hentemerke_foer, @hentemerke_etter
    FROM @team s
   WHERE NOT EXISTS (SELECT 1 FROM koe.teamliste l WHERE l.prosjekt_id = @prosjekt AND l.team_id = s.team_id);
  DELETE m
    FROM koe.teammedlem m JOIN @team s ON s.team_id = m.team_id
   WHERE m.prosjekt_id = @prosjekt
     AND NOT EXISTS (SELECT 1 FROM @medlem n WHERE n.team_id = m.team_id AND n.subjekt = m.subjekt);
  SET @fjernet = @@ROWCOUNT;
  INSERT koe.teammedlem (prosjekt_id, team_id, subjekt)
  SELECT @prosjekt, n.team_id, n.subjekt
    FROM @medlem n JOIN @team s ON s.team_id = n.team_id
   WHERE NOT EXISTS (SELECT 1 FROM koe.teammedlem m
                      WHERE m.prosjekt_id = @prosjekt AND m.team_id = n.team_id AND m.subjekt = n.subjekt);
  SET @lagt_til = @@ROWCOUNT;

  IF @uavklart = 0
  BEGIN
    DECLARE @fullstendig bit = CASE WHEN EXISTS (SELECT 1 FROM koe.team_uten_svar(@prosjekt)) THEN 0 ELSE 1 END;
    IF NOT EXISTS (SELECT 1 FROM koe.teamhenting WHERE prosjekt_id = @prosjekt)
      INSERT koe.teamhenting (prosjekt_id, forsoekt, feilet, fullstendig, koblingsmerke)
      VALUES (@prosjekt, @hentet, @feilet, @fullstendig, 0);
    ELSE
      UPDATE koe.teamhenting
         SET @feilet_foer = feilet, forsoekt = @hentet, feilet = @feilet, fullstendig = fullstendig | @fullstendig
       WHERE prosjekt_id = @prosjekt AND (forsoekt IS NULL OR forsoekt <= @hentet);
  END
  COMMIT;
END
GO

GRANT EXECUTE ON koe_api.lagre_teamliste TO koe_runtime;
GO

-- Kontraktsteamene i prosjektet, med siden, om aktøren står i lista for teamet og om Catenda aldri
-- har svart for det, og så tilstanden til lista. For en part er teamene tomme uten et aktivt medlemskap og med leserollen. For en
-- godkjenner kreves ikke medlemskap (GFK-U9). `alder_sekunder` er alderen på det eldste svaret, og
-- NULL til alle teamene har svart. Et team uten svar regnes fra da driften registrerte det.
CREATE PROCEDURE koe_api.teamtilhoerighet
  @aktor uniqueidentifier,
  @prosjekt nvarchar(4000),
  @godkjenner bit
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @prosjekt IS NULL OR LEN(@prosjekt) = 0 OR DATALENGTH(@prosjekt) > 200
     OR DATALENGTH(@prosjekt) <> DATALENGTH(RTRIM(@prosjekt))
    THROW 52043, N'Prosjekt-ID-en er tom, for lang eller har mellomrom til slutt', 1;
  IF @godkjenner IS NULL
    THROW 51422, N'Det må sies om oppslaget gjelder en godkjenner', 1;
  DECLARE @subjekt TABLE (subjekt nvarchar(400) NOT NULL PRIMARY KEY);
  INSERT @subjekt (subjekt)
  SELECT subject FROM koe.app_identities
   WHERE user_id = @aktor AND provider = N'catenda' AND issuer = N'https://api.catenda.com'
  UNION
  SELECT catenda_subject FROM koe_sikkerhet.medlemskap(@prosjekt, @aktor);

  BEGIN TRANSACTION;
  -- En ny liste kan ikke skrives mellom de to spørringene, så alderen gjelder medlemmene som ble lest.
  DECLARE @ressurs nvarchar(255) = CONCAT(N'koe.teamliste:', @prosjekt), @laas int;
  EXEC @laas = sp_getapplock @Resource = @ressurs, @LockMode = 'Shared', @LockOwner = 'Transaction', @LockTimeout = 10000;
  IF @laas < 0
    THROW 52044, N'Fikk ikke låsen for lista over teamene i prosjektet', 1;
  DECLARE @naa datetime2(3) = SYSUTCDATETIME();
  SELECT t.team_id AS team, t.contract_role AS side,
         CAST(CASE WHEN EXISTS (SELECT 1 FROM koe.teammedlem m JOIN @subjekt s ON s.subjekt = m.subjekt
                                 WHERE m.prosjekt_id = t.internal_project_id AND m.team_id = t.team_id)
                   THEN 1 ELSE 0 END AS bit) AS er_medlem,
         CAST(CASE WHEN EXISTS (SELECT 1 FROM koe.team_uten_svar(@prosjekt) u WHERE u.team_id = t.team_id)
                   THEN 1 ELSE 0 END AS bit) AS uten_svar
    FROM koe.catenda_contract_teams t
   CROSS APPLY koe_sikkerhet.koblet_prosjekt(t.internal_project_id) p
   WHERE t.internal_project_id = @prosjekt
     AND (@godkjenner = 1
          OR EXISTS (SELECT 1 FROM koe_sikkerhet.medlemskap(@prosjekt, @aktor) m WHERE m.viewer_override = 0));
  SELECT CASE WHEN h.fullstendig = 1
              THEN CAST(GREATEST(0, DATEDIFF_BIG(millisecond, a.eldste, @naa) / 1000) AS int) END AS alder_sekunder,
         -- GREATEST hopper over NULL, og et prosjekt uten forsøk ville sett ut som nettopp hentet.
         CASE WHEN h.forsoekt IS NOT NULL
              THEN CAST(GREATEST(0, DATEDIFF_BIG(millisecond, h.forsoekt, @naa) / 1000) AS int) END AS forsoekt_sekunder,
         h.feilet,
         CAST(CASE WHEN EXISTS (SELECT 1 FROM koe.team_uten_svar(@prosjekt) u WHERE u.created_at > h.forsoekt)
                   THEN 1 ELSE 0 END AS bit) AS nytt_team
    FROM koe.teamhenting h
   CROSS APPLY (SELECT MIN(ISNULL(l.hentet, t.created_at)) AS eldste
                  FROM koe.catenda_contract_teams t
                  LEFT JOIN koe.teamliste l ON l.prosjekt_id = t.internal_project_id AND l.team_id = t.team_id
                 WHERE t.internal_project_id = h.prosjekt_id) a
   WHERE h.prosjekt_id = @prosjekt;
  COMMIT;
END
GO

GRANT EXECUTE ON koe_api.teamtilhoerighet TO koe_runtime;
GO

DROP PROCEDURE koe_api.kontraktsteam;
GO

-- Som i `20261218100000_hentemerke.sql`, og lista over teamene hentes på nytt (DL-U17 punkt 9).
CREATE OR ALTER TRIGGER koe.catenda_project_configs_kobling_endret
ON koe.catenda_project_configs
AFTER UPDATE, DELETE
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @naa datetime2(3) = CAST(DATETRUNC(millisecond, SYSUTCDATETIME()) AS datetime2(3));
  DECLARE @merke bigint;
  DECLARE @endret TABLE (prosjekt nvarchar(100) NOT NULL PRIMARY KEY);
  INSERT @endret (prosjekt)
  SELECT d.internal_project_id
    FROM deleted d
    LEFT JOIN inserted i ON i.internal_project_id = d.internal_project_id
   WHERE i.internal_project_id IS NULL
      OR i.catenda_project_id <> d.catenda_project_id
      OR i.is_active <> d.is_active
  UNION
  SELECT i.internal_project_id
    FROM inserted i
    LEFT JOIN deleted d ON d.internal_project_id = i.internal_project_id
   WHERE d.internal_project_id IS NULL;
  IF NOT EXISTS (SELECT 1 FROM @endret) RETURN;
  SET @merke = NEXT VALUE FOR koe.hentemerke;

  UPDATE m
     SET active = 0, deactivated_at = @naa, deaktivert_hentemerke = @merke, updated_at = SYSUTCDATETIME()
    FROM koe.app_project_memberships m
    JOIN @endret e ON e.prosjekt = m.project_id;

  UPDATE s
     SET catenda_project_id = NULL, synced_at = @naa, hentemerke_foer = @merke,
         hentemerke_etter = @merke, updated_at = SYSUTCDATETIME()
    FROM koe.app_membership_sync s
    JOIN @endret e ON e.prosjekt = s.project_id;
  INSERT koe.app_membership_sync (project_id, catenda_project_id, synced_at, hentemerke_foer, hentemerke_etter)
  SELECT e.prosjekt, NULL, @naa, @merke, @merke
    FROM @endret e
   WHERE EXISTS (SELECT 1 FROM koe.projects p WHERE p.id = e.prosjekt)
     AND NOT EXISTS (SELECT 1 FROM koe.app_membership_sync s WHERE s.project_id = e.prosjekt);

  DELETE m FROM koe.teammedlem m JOIN @endret e ON e.prosjekt = m.prosjekt_id;
  DELETE l FROM koe.teamliste l JOIN @endret e ON e.prosjekt = l.prosjekt_id;
  UPDATE h
     SET forsoekt = NULL, feilet = 0, fullstendig = 0, koblingsmerke = @merke
    FROM koe.teamhenting h
    JOIN @endret e ON e.prosjekt = h.prosjekt_id;
  INSERT koe.teamhenting (prosjekt_id, forsoekt, feilet, fullstendig, koblingsmerke)
  SELECT e.prosjekt, NULL, 0, 0, @merke
    FROM @endret e
   WHERE EXISTS (SELECT 1 FROM koe.projects p WHERE p.id = e.prosjekt)
     AND NOT EXISTS (SELECT 1 FROM koe.teamhenting h WHERE h.prosjekt_id = e.prosjekt);
END
GO
