-- PDF-en for oppdraget til leasen: den som er lagret, eller `@pdf` når ingen er det.
-- Uten `@pdf` gis bare den lagrede, eller ingen rad.
CREATE OR ALTER PROCEDURE koe_api.lagre_brevdokument
  @lease uniqueidentifier, @pdf varbinary(max), @pdf_sha256 nvarchar(64)
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF IIF(@pdf IS NULL, 1, 0) <> IIF(@pdf_sha256 IS NULL, 1, 0)
    THROW 51422, N'PDF-en eller summen mangler', 1;
  DECLARE @naa datetime2(3) = DATETRUNC(millisecond, SYSUTCDATETIME());
  DECLARE @jobb uniqueidentifier, @startet datetime2(3), @oppdrag uniqueidentifier;

  BEGIN TRANSACTION;
  EXEC koe_api.laas_lease @lease, N'levering', @naa, @jobb OUTPUT, @startet OUTPUT;
  SELECT @oppdrag = leveringsoppdrag_id FROM koe.jobb WHERE jobb_id = @jobb;
  IF @pdf IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM koe.brevdokument WITH (UPDLOCK, HOLDLOCK) WHERE leveringsoppdrag_id = @oppdrag)
    INSERT koe.brevdokument (leveringsoppdrag_id, prosjekt_id, pdf, pdf_sha256, forsoek_id, lagret)
    SELECT leveringsoppdrag_id, prosjekt_id, @pdf, @pdf_sha256, @lease, @naa
      FROM koe.jobb WHERE jobb_id = @jobb;
  SELECT pdf, pdf_sha256 FROM koe.brevdokument WHERE leveringsoppdrag_id = @oppdrag;
  COMMIT;
END
GO

GRANT EXECUTE ON koe_api.lagre_brevdokument TO koe_runtime;
