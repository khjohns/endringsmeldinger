-- Driften starter behandlingen på nytt når siste utfall for hendelsen er `feilet`. Kjøretiden har
-- ingen rett på prosedyren, som `koe_api.start_jobb_paa_nytt`.
CREATE OR ALTER PROCEDURE koe_api.start_innkommende_paa_nytt
  @innkommende_hendelse_id bigint
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  DECLARE @opprinnelig bigint,
          @driften nvarchar(400) = ISNULL(N'sid:' + CONVERT(nvarchar(200), SUSER_SID(ORIGINAL_LOGIN()), 1),
                                          N'driften uten SID');
  SELECT @opprinnelig = ISNULL(opprinnelig_id, id)
    FROM koe.innkommende_hendelse WHERE id = @innkommende_hendelse_id;
  BEGIN TRANSACTION;
  -- Låsen på den opprinnelige gjør at to starter samtidig gir én ny rad. Den tas i en egen setning,
  -- for kontrollen under leser et øyeblikksbilde fra da setningen begynte.
  SELECT @opprinnelig = id FROM koe.innkommende_hendelse WITH (UPDLOCK, ROWLOCK) WHERE id = @opprinnelig;
  IF @opprinnelig IS NULL
     OR EXISTS (SELECT 1 FROM koe.innkommende_hendelse i
                  LEFT JOIN koe.innkommende_behandling b ON b.innkommende_hendelse_id = i.id
                 WHERE (i.id = @opprinnelig OR i.opprinnelig_id = @opprinnelig)
                   AND (b.utfall IS NULL OR b.utfall <> N'feilet'))
    THROW 54004, N'Hendelsen finnes ikke, venter på behandling eller har et annet utfall enn feilet', 1;
  INSERT koe.innkommende_hendelse
    (kilde, hendelse_id, hendelsestype, kropp, korrelasjons_id, opprinnelig_id, startet_av)
  SELECT kilde, N'omstart:' + LOWER(CONVERT(nvarchar(36), NEWID())), hendelsestype, kropp,
         korrelasjons_id, id, @driften
    FROM koe.innkommende_hendelse WHERE id = @opprinnelig;
  COMMIT;
END
