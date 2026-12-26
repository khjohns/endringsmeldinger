-- De andre medlemmene saksbehandleren kan velge som godkjenner, med navnet (GFK-U34 punkt 1 og 3).
CREATE OR ALTER PROCEDURE koe_api.mulige_godkjennere
AS
BEGIN
  SET NOCOUNT ON;
  IF @@TRANCOUNT = 0 OR TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51000, N'Godkjennerne leses bare i en transaksjon med konteksten satt', 1;
  DECLARE @prosjekt nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000));
  IF NOT EXISTS (SELECT 1 FROM koe_sikkerhet.paa_byggherrens_side(@prosjekt))
    THROW 51403, N'Bare byggherren velger en godkjenner', 1;
  EXEC koe_api.krev_svar_for_teamene @prosjekt;
  SELECT LOWER(CONVERT(nvarchar(36), u.id)) AS id, u.name AS navn
    FROM koe.kan_godkjenne(@prosjekt) g
    JOIN koe.app_users u ON u.id = g.user_id
   WHERE g.user_id <> TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)
   ORDER BY u.name, u.id;
END
GO

GRANT EXECUTE ON koe_api.mulige_godkjennere TO koe_runtime;
