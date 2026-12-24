CREATE OR ALTER PROCEDURE koe_api.start_jobb_paa_nytt
  @jobb_id uniqueidentifier
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  DECLARE @naa datetime2(3) = DATETRUNC(millisecond, SYSUTCDATETIME()), @forsoek uniqueidentifier = NEWID(),
          @driften nvarchar(400) = ISNULL(N'sid:' + CONVERT(nvarchar(200), SUSER_SID(ORIGINAL_LOGIN()), 1),
                                          N'driften uten SID');
  BEGIN TRANSACTION;
  IF NOT EXISTS (SELECT 1 FROM koe.jobb WITH (UPDLOCK, ROWLOCK) WHERE jobb_id = @jobb_id AND tilstand = N'parkert')
    THROW 54002, N'Jobben finnes ikke eller er ikke parkert', 1;
  INSERT koe.jobbforsoek (forsoek_id, jobb_id, startet, avsluttet, utfall, melding)
  VALUES (@forsoek, @jobb_id, NULL, @naa, N'startet_paa_nytt', @driften);
  UPDATE koe.jobb
     SET tilstand = N'venter', neste_forsoek = @naa, antall_forsoek = 0, siste_forsoek = @forsoek
   WHERE jobb_id = @jobb_id;
  COMMIT;
END
