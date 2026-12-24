CREATE OR ALTER PROCEDURE koe_drift.kontraktsstatus
  @prosjekt nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @aktiv bit = (SELECT is_active FROM koe.projects
                         WHERE id = @prosjekt AND DATALENGTH(id) = DATALENGTH(@prosjekt));
  IF @aktiv IS NULL
    THROW 52073, N'Prosjektet er ikke registrert', 1;
  DECLARE @svar int, @brev int;
  EXEC koe_drift.antall_svar_til_godkjenning @prosjekt, @svar OUTPUT;
  EXEC koe_drift.antall_brev_ikke_levert @prosjekt, @brev OUTPUT;
  SELECT @aktiv AS aktiv,
         (SELECT COUNT(*) FROM koe.sak_aapen WHERE prosjekt_id = @prosjekt AND aapen = 1) AS aapne_saker,
         @svar AS svar_til_godkjenning, @brev AS brev_ikke_levert;
END
GO

GRANT EXECUTE ON koe_drift.kontraktsstatus TO koe_driftsrolle;
