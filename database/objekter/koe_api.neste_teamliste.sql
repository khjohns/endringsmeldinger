-- Prosjektet det er lengst siden lista ble hentet for, når det er minst `@intervall_sekunder`
-- siden forsøket begynte, eller når driften har registrert et team etter det. Kalleren får
-- leasen og teamene som en JSON-liste.
CREATE OR ALTER PROCEDURE koe_api.neste_teamliste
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
