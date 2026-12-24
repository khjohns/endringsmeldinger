-- Kontraktsteamene i prosjektet, med siden, om aktøren står i lista for teamet og om Catenda aldri
-- har svart for det, og så tilstanden til lista. For en part er teamene tomme uten et aktivt medlemskap og med leserollen. For en
-- godkjenner kreves ikke medlemskap (GFK-U9). `alder_sekunder` er alderen på det eldste svaret, og
-- NULL til alle teamene har svart. Et team uten svar regnes fra da driften registrerte det.
CREATE OR ALTER PROCEDURE koe_api.teamtilhoerighet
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
