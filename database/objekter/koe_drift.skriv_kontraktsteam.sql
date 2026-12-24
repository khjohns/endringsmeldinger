-- `sett_kontraktsteam` slik den var i `20261119210000_tilgangslogg.sql`. Kalleren har kontrollert
-- `@lest`.
CREATE OR ALTER PROCEDURE koe_drift.skriv_kontraktsteam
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
