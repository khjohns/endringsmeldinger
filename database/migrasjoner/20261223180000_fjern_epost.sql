-- Brukeren kjennes igjen på Catenda-ID-en, og e-posten brukes ikke (#3372).

CREATE OR ALTER PROCEDURE koe.resolve_identity
  @provider nvarchar(16), @issuer nvarchar(400), @subject nvarchar(400), @name nvarchar(400),
  @user_id uniqueidentifier OUTPUT
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF DATALENGTH(@provider) <> DATALENGTH(RTRIM(@provider))
     OR DATALENGTH(@issuer) <> DATALENGTH(RTRIM(@issuer))
     OR DATALENGTH(@subject) <> DATALENGTH(RTRIM(@subject))
    THROW 52022, N'Identiteten har mellomrom til slutt', 1;
  BEGIN TRANSACTION;
  SET @user_id = (SELECT user_id FROM koe.app_identities WITH (UPDLOCK, HOLDLOCK)
                   WHERE provider = @provider AND issuer = @issuer AND subject = @subject);
  IF @user_id IS NULL
  BEGIN
    SET @user_id = NEWID();
    INSERT koe.app_users (id, name) VALUES (@user_id, ISNULL(@name, N''));
    INSERT koe.app_identities (id, user_id, provider, issuer, subject)
    VALUES (NEWID(), @user_id, @provider, @issuer, @subject);
  END
  ELSE
    UPDATE koe.app_users
       SET name = ISNULL(NULLIF(@name, N''), name)
     WHERE id = @user_id;
  COMMIT;
END
GO

CREATE OR ALTER PROCEDURE koe_api.catenda_identitet
  @subjekt nvarchar(400), @navn nvarchar(400), @bruker uniqueidentifier OUTPUT
AS
BEGIN
  SET NOCOUNT ON;
  IF @subjekt IS NULL OR DATALENGTH(@subjekt) <> 64 OR @subjekt COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^0-9a-f]%'
    THROW 52022, N'Subjektet er ikke normalisert', 1;
  EXEC koe.resolve_identity N'catenda', N'https://api.catenda.com', @subjekt, @navn, @bruker OUTPUT;
END
GO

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
    subject nvarchar(400) NULL, name nvarchar(400) NULL, role nvarchar(20) NULL);
  INSERT @liste (subject, name, role)
  SELECT subject, name, role
    FROM OPENJSON(@medlemmer)
         WITH (subject nvarchar(400) '$.subject', name nvarchar(400) '$.name', role nvarchar(20) '$.role');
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

  DECLARE @subject nvarchar(400), @name nvarchar(400), @role nvarchar(20), @bruker uniqueidentifier;
  DECLARE @aktiverte TABLE (bruker uniqueidentifier NOT NULL);
  DECLARE @deaktiverte TABLE (bruker uniqueidentifier NOT NULL);
  DECLARE @endret TABLE (foer bit NOT NULL, etter bit NOT NULL);
  DECLARE medlem CURSOR LOCAL FAST_FORWARD FOR
    SELECT subject, NULLIF(name, N''), role FROM @liste ORDER BY subject;
  OPEN medlem;
  FETCH NEXT FROM medlem INTO @subject, @name, @role;
  WHILE @@FETCH_STATUS = 0
  BEGIN
    EXEC koe.resolve_identity N'catenda', N'https://api.catenda.com', @subject, @name, @bruker OUTPUT;
    UPDATE koe.app_project_memberships
       SET catenda_subject = @subject, display_name = ISNULL(@name, display_name), role = @role,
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
        (project_id, user_id, catenda_subject, display_name, role, viewer_override, active)
      VALUES (@prosjekt, @bruker, @subject, ISNULL(@name, N''), @role, 0, 1);
      INSERT @aktiverte (bruker) VALUES (@bruker);
    END
    ELSE IF EXISTS (SELECT 1 FROM @endret WHERE foer = 0 AND etter = 1)
      INSERT @aktiverte (bruker) VALUES (@bruker);
    DELETE @endret;
    FETCH NEXT FROM medlem INTO @subject, @name, @role;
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

CREATE OR ALTER PROCEDURE koe_api.les_sesjon
  @token_hash nvarchar(4000), @levetid int, @inaktivitet int
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF koe.er_hash(@token_hash) = 0
    THROW 52050, N'Sesjonstokenet er ikke en SHA-256 i små heksadesimale tegn', 1;
  EXEC koe.kontroller_sesjonsvarighet @levetid, @inaktivitet;
  DECLARE @token varchar(64) = @token_hash;
  -- `datetime2(7)` i sammenlikningen, som i `rydd_utloepte`.
  DECLARE @klokke datetime2(7) = SYSUTCDATETIME();
  DECLARE @naa datetime2(3) = DATETRUNC(millisecond, @klokke);

  UPDATE s
     SET expires_at = v.ny, sist_brukt = @naa
    FROM koe.app_sessions s
   CROSS APPLY (SELECT LEAST(DATEADD(second, @levetid, s.created_at), DATEADD(second, @inaktivitet, @naa)) AS ny) v
   WHERE s.token_hash = @token AND s.expires_at > @klokke
     AND DATEADD(second, @levetid, s.created_at) > @klokke
     AND DATEADD(second, @inaktivitet, s.sist_brukt) > @klokke
     AND (v.ny > DATEADD(second, LEAST(60, @inaktivitet / 10), s.expires_at) OR v.ny < s.expires_at
          OR @klokke > DATEADD(second, LEAST(60, @inaktivitet / 10), s.sist_brukt));

  SELECT u.id AS bruker, u.name, s.csrf_token, s.expires_at AS utloeper,
         DATEDIFF_BIG(millisecond, @klokke, s.expires_at) / 1000 AS sekunder_igjen
    FROM koe.app_sessions s
    JOIN koe.app_users u ON u.id = s.user_id
   WHERE s.token_hash = @token AND s.expires_at > @klokke
     AND DATEADD(second, @levetid, s.created_at) > @klokke
     AND DATEADD(second, @inaktivitet, s.sist_brukt) > @klokke;
END
GO

CREATE OR ALTER PROCEDURE koe_api.medlemmer
  @aktor uniqueidentifier,
  @prosjekt nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  IF @prosjekt IS NULL OR LEN(@prosjekt) = 0 OR DATALENGTH(@prosjekt) > 200
     OR DATALENGTH(@prosjekt) <> DATALENGTH(RTRIM(@prosjekt))
    THROW 52043, N'Prosjekt-ID-en er tom, for lang eller har mellomrom til slutt', 1;
  -- Kontrollen står i utvalget, så svaret alltid har et resultatsett, også tomt.
  SELECT m.project_id, m.user_id, m.catenda_subject, m.display_name, m.role,
         m.viewer_override, m.created_at, m.updated_at
    FROM koe.app_project_memberships m
   WHERE m.project_id = @prosjekt AND m.active = 1
     AND EXISTS (SELECT 1 FROM koe_sikkerhet.medlemskap(@prosjekt, @aktor))
   ORDER BY m.display_name, m.user_id;
END
GO

-- `DROP COLUMN` lar verdiene stå på datasidene til tabellen bygges på nytt.
ALTER TABLE koe.app_users DROP COLUMN email;
ALTER TABLE koe.app_users REBUILD;
ALTER TABLE koe.app_project_memberships DROP COLUMN user_email;
ALTER TABLE koe.app_project_memberships REBUILD;
GO
