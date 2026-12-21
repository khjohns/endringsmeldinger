-- Innloggingen ordnes mot medlemslistene etter hentemerkene (#3124, DL-U17 punkt 7, arbeidsvalget 21.12).
--
-- Innloggingen tar et merke fra `koe.hentemerke` før og etter at brukerens prosjekter hentes fra
-- Catenda, som synkroniseringen gjør for medlemslisten. En medlemsliste er nyere enn innloggingen
-- bare når hentingen av den begynte etter at Catenda hadde svart innloggingen. Overlapper
-- hentingene, gjelder innloggingen: den gjør medlemskapet inaktivt, og listen gjør det ikke aktivt.
--
-- `deaktivert_hentemerke` og `hentemerke_etter` er merket etter hentingen som viste at brukeren ikke
-- er med. `deactivated_at` og `observed_at` er fortsatt når den hentingen begynte, men ordner
-- ingenting. Medlemskap som er inaktive, og fravær som er ført, får ett nytt merke, så en henting
-- som pågår under migreringen, ikke gjør dem aktive.

ALTER TABLE koe.app_project_memberships ADD deaktivert_hentemerke bigint NULL;
ALTER TABLE koe.app_membership_absences ADD hentemerke_etter bigint NULL;
GO

UPDATE koe.app_project_memberships
   SET deaktivert_hentemerke = NEXT VALUE FOR koe.hentemerke, updated_at = SYSUTCDATETIME()
 WHERE active = 0;
UPDATE koe.app_membership_absences
   SET hentemerke_etter = NEXT VALUE FOR koe.hentemerke, updated_at = SYSUTCDATETIME();
GO

ALTER TABLE koe.app_membership_absences ALTER COLUMN hentemerke_etter bigint NOT NULL;
ALTER TABLE koe.app_membership_absences
  ADD CONSTRAINT app_membership_absences_hentemerke_etter_standard DEFAULT NEXT VALUE FOR koe.hentemerke FOR hentemerke_etter;
GO

-- Som i `20261218100000_hentemerke.sql`, med `deaktivert_hentemerke`.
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
END
GO

-- Som i `20261218100000_hentemerke.sql`, med merkene i stedet for tidspunktene for medlemskapet og fraværet.
CREATE OR ALTER PROCEDURE koe_api.synkroniser_medlemskap
  @prosjekt nvarchar(4000), @catenda_prosjekt uniqueidentifier, @medlemmer nvarchar(max),
  @hentet datetime2(3), @hentemerke_foer bigint, @hentemerke_etter bigint,
  @skrevet bit OUTPUT, @uavklart bit OUTPUT, @deaktivert int = NULL OUTPUT,
  @korrelasjon uniqueidentifier = NULL, @aktor uniqueidentifier = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  SET @skrevet = 0;
  SET @uavklart = 0;
  SET @deaktivert = 0;
  IF @prosjekt IS NULL OR LEN(@prosjekt) = 0 OR DATALENGTH(@prosjekt) > 200
     OR DATALENGTH(@prosjekt) <> DATALENGTH(RTRIM(@prosjekt))
    THROW 52043, N'Prosjekt-ID-en er tom, for lang eller har mellomrom til slutt', 1;
  IF @hentet IS NULL OR @hentet > SYSUTCDATETIME()
    THROW 52042, N'Hentetidspunktet mangler eller ligger fram i tid etter basens klokke', 1;
  IF @hentemerke_foer IS NULL OR @hentemerke_etter IS NULL OR @hentemerke_foer >= @hentemerke_etter
    THROW 52042, N'Hentemerkene mangler, eller merket før hentingen er ikke mindre enn merket etter', 1;
  IF @medlemmer IS NULL OR ISJSON(@medlemmer, ARRAY) = 0
    THROW 52041, N'Medlemslisten er ikke en JSON-liste', 1;

  IF EXISTS (SELECT 1 FROM OPENJSON(@medlemmer) WHERE type <> 5)
    THROW 52041, N'Et element i medlemslisten er ikke et objekt', 1;
  DECLARE @liste TABLE (
    subject nvarchar(400) NULL, email nvarchar(320) NULL, name nvarchar(400) NULL, role nvarchar(20) NULL);
  INSERT @liste (subject, email, name, role)
  SELECT subject, email, name, role
    FROM OPENJSON(@medlemmer)
         WITH (subject nvarchar(400) '$.subject', email nvarchar(320) '$.email', name nvarchar(400) '$.name', role nvarchar(20) '$.role');
  IF EXISTS (SELECT 1 FROM @liste
              WHERE subject IS NULL OR DATALENGTH(subject) <> 64
                 OR subject COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^0-9a-f]%')
    THROW 52022, N'Subjektet er ikke normalisert', 1;
  IF (SELECT COUNT(*) FROM @liste) <> (SELECT COUNT(DISTINCT subject) FROM @liste)
    THROW 52041, N'Medlemslisten har samme subjekt flere ganger', 1;
  IF EXISTS (SELECT 1 FROM @liste WHERE role IS NULL OR role NOT IN (N'admin', N'member')
                                      OR DATALENGTH(role) <> DATALENGTH(RTRIM(role)))
    THROW 52041, N'Medlemslisten har en ukjent rolle', 1;

  BEGIN TRANSACTION;
  DECLARE @ressurs nvarchar(255) = CONCAT(N'koe.medlemskap:', @prosjekt), @laas int;
  EXEC @laas = sp_getapplock @Resource = @ressurs, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 10000;
  IF @laas < 0
    THROW 52044, N'Fikk ikke låsen for medlemskapet i prosjektet', 1;

  IF NOT EXISTS (SELECT 1 FROM koe.catenda_project_configs WITH (HOLDLOCK)
                  WHERE internal_project_id = @prosjekt AND catenda_project_id = @catenda_prosjekt AND is_active = 1)
    THROW 52040, N'Prosjektet er ikke koblet til dette Catenda-prosjektet', 1;
  DECLARE @lagret_foer bigint, @lagret_etter bigint, @lagret_hentet datetime2(3);
  SELECT @lagret_foer = hentemerke_foer, @lagret_etter = hentemerke_etter, @lagret_hentet = synced_at
    FROM koe.app_membership_sync WHERE project_id = @prosjekt;
  IF @lagret_etter IS NOT NULL AND @hentemerke_foer <= @lagret_etter
  BEGIN
    IF @hentemerke_etter >= @lagret_foer
       AND NOT (@hentemerke_foer = @lagret_foer AND @hentemerke_etter = @lagret_etter)
      SET @uavklart = 1;
    COMMIT;
    RETURN;
  END
  IF @lagret_hentet >= @hentet
  BEGIN
    SET @uavklart = 1;
    COMMIT;
    RETURN;
  END

  DECLARE @subject nvarchar(400), @email nvarchar(320), @name nvarchar(400), @role nvarchar(20), @bruker uniqueidentifier;
  DECLARE @aktiverte TABLE (bruker uniqueidentifier NOT NULL);
  DECLARE @deaktiverte TABLE (bruker uniqueidentifier NOT NULL);
  DECLARE @endret TABLE (foer bit NOT NULL, etter bit NOT NULL);
  DECLARE medlem CURSOR LOCAL FAST_FORWARD FOR
    SELECT subject, NULLIF(email, N''), NULLIF(name, N''), role FROM @liste ORDER BY subject;
  OPEN medlem;
  FETCH NEXT FROM medlem INTO @subject, @email, @name, @role;
  WHILE @@FETCH_STATUS = 0
  BEGIN
    EXEC koe.resolve_identity N'catenda', N'https://api.catenda.com', @subject, @email, @name, @bruker OUTPUT;
    UPDATE koe.app_project_memberships
       SET catenda_subject = @subject, user_email = ISNULL(@email, user_email),
           display_name = ISNULL(@name, display_name), role = @role,
           active = CASE WHEN deaktivert_hentemerke IS NULL OR deaktivert_hentemerke < @hentemerke_foer THEN 1 ELSE active END,
           deactivated_at = CASE WHEN deaktivert_hentemerke IS NULL OR deaktivert_hentemerke < @hentemerke_foer THEN NULL ELSE deactivated_at END,
           deaktivert_hentemerke = CASE WHEN deaktivert_hentemerke < @hentemerke_foer THEN NULL ELSE deaktivert_hentemerke END,
           updated_at = SYSUTCDATETIME()
    OUTPUT deleted.active, inserted.active INTO @endret (foer, etter)
     WHERE project_id = @prosjekt AND user_id = @bruker;
    IF @@ROWCOUNT = 0
       AND NOT EXISTS (SELECT 1 FROM koe.app_membership_absences
                        WHERE project_id = @prosjekt AND user_id = @bruker AND hentemerke_etter >= @hentemerke_foer)
    BEGIN
      INSERT koe.app_project_memberships
        (project_id, user_id, catenda_subject, user_email, display_name, role, viewer_override, active)
      VALUES (@prosjekt, @bruker, @subject, ISNULL(@email, N''), ISNULL(@name, N''), @role, 0, 1);
      INSERT @aktiverte (bruker) VALUES (@bruker);
    END
    ELSE IF EXISTS (SELECT 1 FROM @endret WHERE foer = 0 AND etter = 1)
      INSERT @aktiverte (bruker) VALUES (@bruker);
    DELETE @endret;
    FETCH NEXT FROM medlem INTO @subject, @email, @name, @role;
  END
  CLOSE medlem;
  DEALLOCATE medlem;

  UPDATE koe.app_project_memberships
     SET active = 0, deactivated_at = @hentet, deaktivert_hentemerke = @hentemerke_etter, updated_at = SYSUTCDATETIME()
  OUTPUT inserted.user_id INTO @deaktiverte (bruker)
   WHERE project_id = @prosjekt AND active = 1
     AND NOT EXISTS (SELECT 1 FROM @liste l WHERE l.subject = catenda_subject);
  SET @deaktivert = @@ROWCOUNT;

  UPDATE koe.app_membership_sync
     SET catenda_project_id = @catenda_prosjekt, synced_at = @hentet, hentemerke_foer = @hentemerke_foer,
         hentemerke_etter = @hentemerke_etter, updated_at = SYSUTCDATETIME()
   WHERE project_id = @prosjekt;
  IF @@ROWCOUNT = 0
    INSERT koe.app_membership_sync (project_id, catenda_project_id, synced_at, hentemerke_foer, hentemerke_etter)
    VALUES (@prosjekt, @catenda_prosjekt, @hentet, @hentemerke_foer, @hentemerke_etter);
  DELETE koe.app_membership_absences WHERE project_id = @prosjekt AND hentemerke_etter < @hentemerke_foer;
  SET @skrevet = 1;
  EXEC koe.skriv_tilgangslogg 'medlemssynk', @korrelasjon, @aktor, @prosjekt;
  INSERT koe.tilgangslogg (hendelse, utfall, korrelasjons_id, aktor_id, prosjekt_id, beroert_bruker_id)
  SELECT 'medlem_aktivert', 'gjennomfoert', @korrelasjon, @aktor, @prosjekt, bruker FROM @aktiverte
  UNION ALL
  SELECT 'medlem_deaktivert', 'gjennomfoert', @korrelasjon, @aktor, @prosjekt, bruker FROM @deaktiverte;
  COMMIT;
END
GO

-- Som i `20261119210000_tilgangslogg.sql`, med merkene i stedet for tidspunktene.
CREATE OR ALTER PROCEDURE koe_api.deaktiver_ved_innlogging
  @subjekt nvarchar(400), @catenda_prosjekter nvarchar(max), @hentet datetime2(3),
  @hentemerke_foer bigint, @hentemerke_etter bigint,
  @korrelasjon uniqueidentifier = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @subjekt IS NULL OR DATALENGTH(@subjekt) <> 64
     OR @subjekt COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^0-9a-f]%'
    THROW 52022, N'Subjektet er ikke normalisert', 1;
  IF @hentet IS NULL OR @hentet > SYSUTCDATETIME()
    THROW 52042, N'Hentetidspunktet mangler eller ligger fram i tid etter basens klokke', 1;
  IF @hentemerke_foer IS NULL OR @hentemerke_etter IS NULL OR @hentemerke_foer >= @hentemerke_etter
    THROW 52042, N'Hentemerkene mangler, eller merket før hentingen er ikke mindre enn merket etter', 1;
  IF @catenda_prosjekter IS NULL OR ISJSON(@catenda_prosjekter, ARRAY) = 0
    THROW 52045, N'Prosjektlisten er ikke en JSON-liste', 1;
  IF EXISTS (SELECT 1 FROM OPENJSON(@catenda_prosjekter)
              WHERE type <> 1 OR DATALENGTH(value) <> 64
                 OR value COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^0-9a-f]%')
    THROW 52045, N'Et element i prosjektlisten er ikke en normalisert Catenda-prosjekt-ID', 1;

  DECLARE @liste TABLE (catenda uniqueidentifier NOT NULL PRIMARY KEY);
  INSERT @liste (catenda)
  SELECT DISTINCT CAST(STUFF(STUFF(STUFF(STUFF(value, 21, 0, N'-'), 17, 0, N'-'), 13, 0, N'-'), 9, 0, N'-')
                       AS uniqueidentifier)
    FROM OPENJSON(@catenda_prosjekter);

  DECLARE @resultat TABLE (prosjekt nvarchar(100) NOT NULL);
  DECLARE @bruker uniqueidentifier = (
    SELECT user_id FROM koe.app_identities
     WHERE provider = N'catenda' AND issuer = N'https://api.catenda.com' AND subject = @subjekt);
  IF @bruker IS NULL
  BEGIN
    SELECT prosjekt FROM @resultat;
    RETURN;
  END

  BEGIN TRANSACTION;
  DECLARE @ressurs nvarchar(255) = CONCAT(N'koe.innlogging:', @bruker), @laas int;
  EXEC @laas = sp_getapplock @Resource = @ressurs, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 10000;
  IF @laas < 0
    THROW 52044, N'Fikk ikke låsen for innloggingen til brukeren', 1;

  DECLARE @prosjekter TABLE (prosjekt nvarchar(100) NOT NULL PRIMARY KEY);
  INSERT @prosjekter (prosjekt)
  SELECT internal_project_id FROM koe.catenda_project_configs
   WHERE is_active = 1 AND catenda_project_id NOT IN (SELECT catenda FROM @liste);

  DECLARE @prosjekt nvarchar(100);
  DECLARE prosjekt CURSOR LOCAL FAST_FORWARD FOR SELECT prosjekt FROM @prosjekter ORDER BY prosjekt;
  OPEN prosjekt;
  FETCH NEXT FROM prosjekt INTO @prosjekt;
  WHILE @@FETCH_STATUS = 0
  BEGIN
    SET @ressurs = CONCAT(N'koe.medlemskap:', @prosjekt);
    EXEC @laas = sp_getapplock @Resource = @ressurs, @LockMode = 'Shared', @LockOwner = 'Transaction', @LockTimeout = 10000;
    IF @laas < 0
      THROW 52044, N'Fikk ikke låsen for medlemskapet i prosjektet', 1;
    FETCH NEXT FROM prosjekt INTO @prosjekt;
  END
  CLOSE prosjekt;
  DEALLOCATE prosjekt;

  DELETE p FROM @prosjekter p
   WHERE NOT EXISTS (SELECT 1 FROM koe.catenda_project_configs c WITH (HOLDLOCK)
                      WHERE c.internal_project_id = p.prosjekt AND c.is_active = 1
                        AND c.catenda_project_id NOT IN (SELECT catenda FROM @liste))
      OR EXISTS (SELECT 1 FROM koe.app_membership_sync s
                  WHERE s.project_id = p.prosjekt AND s.hentemerke_foer > @hentemerke_etter);

  UPDATE m
     SET active = 0, deactivated_at = @hentet, deaktivert_hentemerke = @hentemerke_etter, updated_at = SYSUTCDATETIME()
  OUTPUT inserted.project_id INTO @resultat (prosjekt)
    FROM @prosjekter p
    JOIN koe.app_project_memberships m WITH (FORCESEEK) ON m.project_id = p.prosjekt AND m.user_id = @bruker
   WHERE (m.active = 1 OR m.deaktivert_hentemerke IS NULL OR m.deaktivert_hentemerke < @hentemerke_etter);

  DECLARE @fravaer TABLE (prosjekt nvarchar(100) NOT NULL);
  UPDATE a
     SET observed_at = @hentet, hentemerke_etter = @hentemerke_etter, updated_at = SYSUTCDATETIME()
  OUTPUT inserted.project_id INTO @fravaer (prosjekt)
    FROM @prosjekter p
    JOIN koe.app_membership_absences a WITH (FORCESEEK) ON a.project_id = p.prosjekt AND a.user_id = @bruker
   WHERE a.hentemerke_etter < @hentemerke_etter;
  INSERT koe.app_membership_absences (project_id, user_id, observed_at, hentemerke_etter)
  OUTPUT inserted.project_id INTO @fravaer (prosjekt)
  SELECT p.prosjekt, @bruker, @hentet, @hentemerke_etter
    FROM @prosjekter p
   WHERE NOT EXISTS (SELECT 1 FROM koe.app_project_memberships m
                      WHERE m.project_id = p.prosjekt AND m.user_id = @bruker)
     AND NOT EXISTS (SELECT 1 FROM koe.app_membership_absences a
                      WHERE a.project_id = p.prosjekt AND a.user_id = @bruker);
  INSERT koe.tilgangslogg (hendelse, utfall, korrelasjons_id, aktor_id, prosjekt_id, beroert_bruker_id)
  SELECT 'medlem_deaktivert', 'gjennomfoert', @korrelasjon, @bruker, prosjekt, @bruker FROM @resultat
  UNION ALL
  SELECT 'medlem_fravaer', 'gjennomfoert', @korrelasjon, @bruker, prosjekt, @bruker FROM @fravaer;
  COMMIT;
  SELECT prosjekt FROM @resultat ORDER BY prosjekt;
END
GO
