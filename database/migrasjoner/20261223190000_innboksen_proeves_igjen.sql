-- En uventet feil i behandlingen av innboksen prøves igjen, og driften kan starte en hendelse som
-- har brukt opp forsøkene, på nytt (#3407).
--
-- `koe_api.registrer_behandling` tar imot utfallet `feilet` som før, og basen avgjør om det er
-- endelig, som `koe_api.avslutt_forsoek` gjør for leveringene: de første 23 lagres som forsøk med
-- `uventet`, og nummer 24 blir utfallet. Med ventetiden i `koe_api.neste_innkommende` er det om
-- lag 17 timer etter det første. Regelen gjelder da også en eldre versjon av serveren som kjører
-- mens basen er migrert.
--
-- `koe_api.start_innkommende_paa_nytt` legger hendelsen i innboksen en gang til. Raden viser til
-- den opprinnelige, og `koe_api.neste_innkommende` gir ID-ene derfra, som kommando-ID-en er
-- avledet av. Er saken alt opprettet, finner et nytt forsøk den i kvitteringen.
--
-- `koe_api.neste_kommentar` gir også utfallet `feilet`, når topicen ikke har fått en sak (svar A
-- 23.12 i #3407).

ALTER TABLE koe.innkommende_forsoek ADD
  uventet bit NOT NULL CONSTRAINT innkommende_forsoek_uventet DEFAULT 0;
GO

ALTER TABLE koe.innkommende_forsoek ADD CONSTRAINT innkommende_forsoek_uventet_steg
  CHECK (uventet = 0 OR (steg = N'behandling' AND topic_ikke_funnet = 0));
GO

ALTER TABLE koe.innkommende_hendelse ADD
  opprinnelig_id bigint NULL
    CONSTRAINT innkommende_hendelse_opprinnelig REFERENCES koe.innkommende_hendelse (id),
  startet_av nvarchar(400) NULL;
GO

ALTER TABLE koe.innkommende_hendelse ADD
  CONSTRAINT innkommende_hendelse_startet_av
    CHECK ((opprinnelig_id IS NULL AND startet_av IS NULL)
           OR (opprinnelig_id IS NOT NULL AND startet_av IS NOT NULL));
GO

CREATE OR ALTER PROCEDURE koe_api.neste_innkommende
  @naa datetime2(3) = NULL
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  SET @naa = ISNULL(@naa, SYSUTCDATETIME());
  SELECT TOP (1) i.id, o.id AS opprinnelig_id, o.hendelse_id, i.hendelsestype, i.kropp, i.korrelasjons_id,
         f.uten_topic AS forsoek_uten_topic
    FROM koe.innkommende_hendelse i
    JOIN koe.innkommende_hendelse o ON o.id = ISNULL(i.opprinnelig_id, i.id)
   CROSS APPLY (SELECT COUNT(*) AS antall, MAX(forsoekt) AS siste,
                       ISNULL(SUM(CAST(topic_ikke_funnet AS int)), 0) AS uten_topic
                  FROM koe.innkommende_forsoek
                 WHERE innkommende_hendelse_id = i.id AND steg = N'behandling') f
   WHERE NOT EXISTS (SELECT 1 FROM koe.innkommende_behandling b WHERE b.innkommende_hendelse_id = i.id)
     AND (f.antall = 0
          OR f.siste <= DATEADD(second, -IIF(f.antall >= 8, 3600, 30 * POWER(2, f.antall - 1)), @naa))
   ORDER BY i.id;
END
GO

-- Driften starter behandlingen på nytt når siste utfall for hendelsen er `feilet`. Kjøretiden har
-- ingen rett på prosedyren, som `koe_api.start_jobb_paa_nytt`.
CREATE PROCEDURE koe_api.start_innkommende_paa_nytt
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
GO

-- Gir utfallet hendelsen har etter kallet, eller NULL når den prøves igjen. Har en annen kjører
-- lagret `feilet` mens denne opprettet saken, startes hendelsen på nytt, og den nye raden får saken
-- fra kvitteringen.
CREATE OR ALTER PROCEDURE koe_api.registrer_behandling
  @innkommende_hendelse_id bigint,
  @utfall nvarchar(40),
  @prosjekt_id nvarchar(100),
  @sak_id nvarchar(36),
  @catenda_topic_id nvarchar(100),
  @catenda_board_id nvarchar(100) = NULL,
  @melding nvarchar(400)
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  IF NOT EXISTS (SELECT 1 FROM koe.innkommende_behandling
                  WHERE innkommende_hendelse_id = @innkommende_hendelse_id)
  BEGIN
    IF @utfall = N'feilet'
       AND (SELECT COUNT(*) FROM koe.innkommende_forsoek
             WHERE innkommende_hendelse_id = @innkommende_hendelse_id AND uventet = 1) < 23
      INSERT koe.innkommende_forsoek (innkommende_hendelse_id, steg, melding, uventet)
      VALUES (@innkommende_hendelse_id, N'behandling', @melding, 1);
    ELSE
    BEGIN
      IF @catenda_board_id IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM koe.catenda_project_configs
         WHERE internal_project_id = @prosjekt_id
           AND topic_board_id = TRY_CONVERT(uniqueidentifier, @catenda_board_id))
      AND NOT EXISTS (
        SELECT 1 FROM koe.sak_catenda_topic
         WHERE sak_id = @sak_id AND prosjekt_id = @prosjekt_id
           AND TRY_CONVERT(uniqueidentifier, catenda_board_id) = TRY_CONVERT(uniqueidentifier, @catenda_board_id)
           AND TRY_CONVERT(uniqueidentifier, catenda_topic_id) = TRY_CONVERT(uniqueidentifier, @catenda_topic_id))
        THROW 54003, N'Boardet er verken topicboardet til prosjektet eller boardet i topickoblingen til saken med utfallet', 1;
      INSERT koe.innkommende_behandling
        (innkommende_hendelse_id, utfall, prosjekt_id, sak_id, catenda_topic_id, catenda_board_id, melding)
      SELECT @innkommende_hendelse_id, @utfall, @prosjekt_id, @sak_id, @catenda_topic_id, @catenda_board_id, @melding
       WHERE NOT EXISTS (
         SELECT 1 FROM koe.innkommende_behandling WITH (UPDLOCK, HOLDLOCK)
          WHERE innkommende_hendelse_id = @innkommende_hendelse_id);
    END
  END
  IF @utfall = N'sak_opprettet'
     AND EXISTS (SELECT 1 FROM koe.innkommende_behandling
                  WHERE innkommende_hendelse_id = @innkommende_hendelse_id AND utfall = N'feilet')
     AND NOT EXISTS (SELECT 1 FROM koe.innkommende_hendelse n
                       JOIN koe.innkommende_hendelse i ON n.opprinnelig_id = ISNULL(i.opprinnelig_id, i.id)
                      WHERE i.id = @innkommende_hendelse_id AND n.id > i.id)
    EXEC koe_api.start_innkommende_paa_nytt @innkommende_hendelse_id;
  SELECT (SELECT utfall FROM koe.innkommende_behandling
           WHERE innkommende_hendelse_id = @innkommende_hendelse_id) AS utfall;
END
GO

CREATE OR ALTER PROCEDURE koe_api.neste_kommentar
  @naa datetime2(3) = NULL
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  SET @naa = ISNULL(@naa, SYSUTCDATETIME());
  SELECT TOP (1) b.innkommende_hendelse_id AS id, b.utfall, b.prosjekt_id, b.sak_id,
         b.catenda_board_id, b.catenda_topic_id, b.melding, i.korrelasjons_id
    FROM koe.innkommende_behandling b
    JOIN koe.innkommende_hendelse i ON i.id = b.innkommende_hendelse_id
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
   ORDER BY b.innkommende_hendelse_id;
END
GO
