-- `@lease` er NULL når en annen har oppgaven. Kalleren har låsen `koe.arbeidslease:valg`, men en
-- fornyelse har den ikke. Derfor avgjør én oppdatering både om leasen er ute og hvem som får den, og
-- en rad som fornyes i samme øyeblikk, hoppes over (#3436).
CREATE OR ALTER PROCEDURE koe.ta_arbeidslease
  @oppgave nvarchar(200),
  @leasetid_sekunder int,
  @lease uniqueidentifier OUTPUT
AS
BEGIN
  SET NOCOUNT ON;
  SET @lease = NULL;
  IF @leasetid_sekunder IS NULL OR @leasetid_sekunder NOT BETWEEN 1 AND 3600
    THROW 51422, N'Leasetiden må være mellom 1 og 3600 sekunder', 1;
  DECLARE @naa datetime2(3) = DATETRUNC(millisecond, SYSUTCDATETIME()), @ny uniqueidentifier = NEWID();
  UPDATE koe.arbeidslease WITH (READPAST, ROWLOCK)
     SET lease = @ny, utloeper = DATEADD(second, @leasetid_sekunder, @naa)
   WHERE oppgave = @oppgave AND utloeper <= @naa;
  IF @@ROWCOUNT = 0
  BEGIN
    INSERT koe.arbeidslease (oppgave, lease, utloeper)
    SELECT @oppgave, @ny, DATEADD(second, @leasetid_sekunder, @naa)
     WHERE NOT EXISTS (SELECT 1 FROM koe.arbeidslease WHERE oppgave = @oppgave);
    IF @@ROWCOUNT = 0 RETURN;
  END
  SET @lease = @ny;
END
