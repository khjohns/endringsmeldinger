-- Bare én kjører skriver kommentarer på en topic om gangen (#3409). Kjøreren leser kommentarene
-- på topicen før den skriver, så to instanser av serveren kunne skrive den samme (#972). Leasen
-- gjelder topicen, fordi to hendelser eller to brev kan gi samme tekst.

-- Navnet på oppgaven i `koe.arbeidslease`.
CREATE FUNCTION koe.kommentaroppgave(@catenda_topic_id nvarchar(100))
RETURNS nvarchar(200)
AS
BEGIN
  RETURN CONCAT(N'topickommentar:', @catenda_topic_id);
END
GO

-- Som i `20261223190000_innboksen_proeves_igjen.sql`, og kalleren får leasen på topicen.
CREATE OR ALTER PROCEDURE koe_api.neste_kommentar
  @leasetid_sekunder int,
  @naa datetime2(3) = NULL
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  SET @naa = ISNULL(@naa, SYSUTCDATETIME());
  DECLARE @id bigint, @oppgave nvarchar(200), @lease uniqueidentifier, @laas int;
  BEGIN TRANSACTION;
  EXEC @laas = sp_getapplock @Resource = N'koe.arbeidslease:valg', @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 2000;
  IF @laas >= 0
  BEGIN
    SELECT TOP (1) @id = b.innkommende_hendelse_id, @oppgave = koe.kommentaroppgave(b.catenda_topic_id)
      FROM koe.innkommende_behandling b
     CROSS APPLY (SELECT COUNT(*) AS antall, MAX(forsoekt) AS siste
                    FROM koe.innkommende_forsoek
                   WHERE innkommende_hendelse_id = b.innkommende_hendelse_id AND steg = N'kommentar') f
     WHERE b.utfall IN (N'sak_opprettet', N'topic_fra_bh', N'sakstype_ikke_stoettet', N'tittel_kan_ikke_vises',
                        N'feilet')
       AND b.catenda_board_id IS NOT NULL AND b.catenda_topic_id IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM koe.topic_kommentar k WHERE k.innkommende_hendelse_id = b.innkommende_hendelse_id)
       AND NOT (b.utfall IN (N'tittel_kan_ikke_vises', N'feilet') AND EXISTS (
             SELECT 1 FROM koe.sak_catenda_topic t
              WHERE t.prosjekt_id = b.prosjekt_id AND t.catenda_topic_id = b.catenda_topic_id))
       AND (f.antall = 0
            OR f.siste <= DATEADD(second, -IIF(f.antall >= 8, 3600, 30 * POWER(2, f.antall - 1)), @naa))
       AND NOT EXISTS (SELECT 1 FROM koe.arbeidslease a
                        WHERE a.oppgave = koe.kommentaroppgave(b.catenda_topic_id) AND a.utloeper > SYSUTCDATETIME())
     ORDER BY b.innkommende_hendelse_id;
    IF @id IS NOT NULL
      EXEC koe.ta_arbeidslease @oppgave, @leasetid_sekunder, @lease OUTPUT;
  END
  COMMIT;
  SELECT b.innkommende_hendelse_id AS id, b.utfall, b.prosjekt_id, b.sak_id,
         b.catenda_board_id, b.catenda_topic_id, b.melding, i.korrelasjons_id, @lease AS lease
    FROM koe.innkommende_behandling b
    JOIN koe.innkommende_hendelse i ON i.id = b.innkommende_hendelse_id
   WHERE b.innkommende_hendelse_id = @id AND @lease IS NOT NULL;
END
GO

-- Som i `20261217100000_brevkommentar.sql`, og kalleren får leasen på topicen. De kvitterte
-- kommentarene leses etter at leasen er tatt.
CREATE OR ALTER PROCEDURE koe_api.neste_brevkommentar
  @leasetid_sekunder int,
  @naa datetime2(3) = NULL
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  SET @naa = ISNULL(@naa, SYSUTCDATETIME());
  DECLARE @fra datetime2(3) = ISNULL(
    (SELECT anvendt FROM koe_migrering.historikk WHERE versjon = '20261217100000'),
    CAST('0001-01-01' AS datetime2(3)));
  DECLARE @id uniqueidentifier, @oppgave nvarchar(200), @lease uniqueidentifier, @laas int;
  BEGIN TRANSACTION;
  EXEC @laas = sp_getapplock @Resource = N'koe.arbeidslease:valg', @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 2000;
  IF @laas >= 0
  BEGIN
    SELECT TOP (1) @id = o.id, @oppgave = koe.kommentaroppgave(t.catenda_topic_id)
      FROM koe.leveringsoppdrag o
      JOIN koe.sak_catenda_topic t ON t.sak_id = o.sak_id AND t.prosjekt_id = o.prosjekt_id
     CROSS APPLY (SELECT COUNT(*) AS antall, MAX(forsoekt) AS siste
                    FROM koe.brevkommentar_forsoek
                   WHERE leveringsoppdrag_id = o.id) f
     WHERE o.opprettet >= @fra
       AND NOT EXISTS (SELECT 1 FROM koe.brevkommentar k WHERE k.leveringsoppdrag_id = o.id)
       AND NOT EXISTS (SELECT 1 FROM koe.jobb j
                        WHERE j.leveringsoppdrag_id = o.id AND j.tilstand <> N'utfoert')
       AND (f.antall = 0
            OR f.siste <= DATEADD(second, -IIF(f.antall >= 8, 3600, 30 * POWER(2, f.antall - 1)), @naa))
       AND NOT EXISTS (SELECT 1 FROM koe.arbeidslease a
                        WHERE a.oppgave = koe.kommentaroppgave(t.catenda_topic_id) AND a.utloeper > SYSUTCDATETIME())
     ORDER BY o.opprettet, o.id;
    IF @id IS NOT NULL
      EXEC koe.ta_arbeidslease @oppgave, @leasetid_sekunder, @lease OUTPUT;
  END
  COMMIT;
  SELECT LOWER(CONVERT(nvarchar(36), o.id)) AS id, o.prosjekt_id, o.sak_id, o.innhold,
         t.catenda_board_id, t.catenda_topic_id, d.catenda_id AS dokument_id,
         JSON_VALUE(o.innhold, '$.maal.catenda_project_id') AS catenda_project_id,
         JSON_VALUE(o.innhold, '$.maal.library_id') AS library_id,
         (SELECT k.kommentar_id FROM koe.brevkommentar k
            JOIN koe.leveringsoppdrag l ON l.id = k.leveringsoppdrag_id
           WHERE l.sak_id = o.sak_id AND l.prosjekt_id = o.prosjekt_id
             FOR JSON PATH) AS kvitterte_kommentarer,
         @lease AS lease
    FROM koe.leveringsoppdrag o
    JOIN koe.sak_catenda_topic t ON t.sak_id = o.sak_id AND t.prosjekt_id = o.prosjekt_id
    LEFT JOIN koe.leveringskvittering d ON d.leveringsoppdrag_id = o.id AND d.operasjon = N'dokument'
   WHERE o.id = @id AND @lease IS NOT NULL;
END
GO
