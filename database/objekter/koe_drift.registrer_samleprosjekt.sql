CREATE OR ALTER PROCEDURE koe_drift.registrer_samleprosjekt
  @navn nvarchar(4000),
  @nummer nvarchar(4000) = NULL,
  @prosjekttype nvarchar(4000) = NULL,
  @adresse nvarchar(4000) = NULL,
  @websak_saksnummer nvarchar(4000) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @navn IS NULL OR DATALENGTH(@navn) = 0
    THROW 52065, N'Prosjektet må ha et navn', 1;
  EXEC koe_drift.kontroller_prosjektopplysninger @nummer, @navn, @prosjekttype, @adresse, @websak_saksnummer;

  DECLARE @id uniqueidentifier = NEWID();
  BEGIN TRANSACTION;
  EXEC koe_drift.kontroller_prosjektnummer @id, @nummer;
  INSERT koe.samleprosjekt (id, registrert_nummer, registrert_navn, registrert_prosjekttype, adresse, websak_saksnummer)
  VALUES (@id, NULLIF(@nummer, N''), @navn, NULLIF(@prosjekttype, N''), NULLIF(@adresse, N''), NULLIF(@websak_saksnummer, N''));
  COMMIT;
  SELECT LOWER(CONVERT(nvarchar(36), @id)) AS id;
END
GO

GRANT EXECUTE ON koe_drift.registrer_samleprosjekt TO koe_driftsrolle;
