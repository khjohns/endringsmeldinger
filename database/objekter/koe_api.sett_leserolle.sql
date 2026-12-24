CREATE OR ALTER PROCEDURE koe_api.sett_leserolle
  @aktor uniqueidentifier,
  @prosjekt nvarchar(4000),
  @medlem uniqueidentifier,
  @leserolle bit,
  @endret bit OUTPUT,
  @korrelasjon uniqueidentifier = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  SET @endret = 0;
  IF @prosjekt IS NULL OR LEN(@prosjekt) = 0 OR DATALENGTH(@prosjekt) > 200
     OR DATALENGTH(@prosjekt) <> DATALENGTH(RTRIM(@prosjekt))
    THROW 52043, N'Prosjekt-ID-en er tom, for lang eller har mellomrom til slutt', 1;
  IF @aktor IS NULL OR @medlem IS NULL OR @leserolle IS NULL OR @medlem = @aktor
    RETURN;

  BEGIN TRANSACTION;
  DECLARE @ressurs nvarchar(255) = CONCAT(N'koe.medlemskap:', @prosjekt), @laas int;
  EXEC @laas = sp_getapplock @Resource = @ressurs, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 10000;
  IF @laas < 0
    THROW 52044, N'Fikk ikke låsen for medlemskapet i prosjektet', 1;

  IF EXISTS (SELECT 1 FROM koe_sikkerhet.aktivt_medlemskap(@prosjekt, @aktor)
              WHERE role = N'admin' AND viewer_override = 0)
  BEGIN
    UPDATE koe.app_project_memberships
       SET viewer_override = @leserolle, updated_at = SYSUTCDATETIME()
     WHERE project_id = @prosjekt AND user_id = @medlem AND active = 1;
    SET @endret = CASE WHEN @@ROWCOUNT = 1 THEN 1 ELSE 0 END;
  END
  IF @endret = 1
  BEGIN
    DECLARE @hendelse varchar(40) = CASE WHEN @leserolle = 1 THEN 'leserolle_satt' ELSE 'leserolle_fjernet' END;
    EXEC koe.skriv_tilgangslogg @hendelse, @korrelasjon, @aktor, @prosjekt, @medlem;
  END
  COMMIT;
END
GO

GRANT EXECUTE ON koe_api.sett_leserolle TO koe_runtime;
