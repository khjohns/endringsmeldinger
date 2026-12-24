-- Lagringen av kontraktsteamene avvises når en annen har endret dem siden de ble lest, og et
-- prosenttegn i et navn ødelegger ikke avvisningen (#3302, G-12 i BF-54).

-- Avviser når kontraktsteamene er andre enn `@lest`. NULL betyr at ingen var registrert. Kalles i
-- transaksjonen som skriver teamene, og låser koblingen til den er ferdig.
CREATE OR ALTER PROCEDURE koe_drift.kontroller_leste_team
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
