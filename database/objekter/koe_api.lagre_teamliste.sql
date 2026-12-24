-- Skriver svarene fra én henting. `@svar` er en JSON-liste med `team_id` og `subjekter` for hvert
-- team Catenda svarte for; et team uten svar beholder det forrige (TL-14). `@uavklart` er 1 når
-- hentingen overlappet en annen, og da henter kalleren på nytt.
CREATE OR ALTER PROCEDURE koe_api.lagre_teamliste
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
