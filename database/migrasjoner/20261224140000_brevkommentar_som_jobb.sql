-- Kommentaren på topicen når et brev er levert eller lagt til (#1444, #1175), er en jobb i
-- `koe.jobb` med samme lease, forsøk og grense som topicen og leveringen, og ventetiden mellom
-- forsøk regnes i `koe.neste_forsoek_etter` (#3436). Kvitteringen står i `koe.leveringskvittering`. Brev som
-- er lagret før denne fila, får ingen jobb.

DROP PROCEDURE koe_api.neste_brevkommentar;
DROP PROCEDURE koe_api.registrer_brevkommentar_forsoek;
DROP PROCEDURE koe_api.kvitter_brevkommentar;
GO

ALTER TABLE koe.toemmingsvern DROP CONSTRAINT toemmingsvern_brevkommentar_forsoek, toemmingsvern_brevkommentar;
ALTER TABLE koe.toemmingsvern DROP COLUMN brevkommentar_forsoek_id, brevkommentar_id;
DROP TABLE koe.brevkommentar_forsoek;
DROP TABLE koe.brevkommentar;
GO

ALTER TABLE koe.leveringskvittering DROP CONSTRAINT leveringskvittering_operasjon, leveringskvittering_rekkefoelge;
ALTER TABLE koe.leveringskvittering ADD
  CONSTRAINT leveringskvittering_operasjon
    CHECK (operasjon IN (N'dokument', N'dokumentreferanse', N'kommentar')),
  CONSTRAINT leveringskvittering_rekkefoelge CHECK (
    (operasjon IN (N'dokument', N'kommentar') AND forutsetning IS NULL)
    OR (operasjon = N'dokumentreferanse' AND forutsetning = N'dokument'));
GO

ALTER TABLE koe.jobb DROP CONSTRAINT jobb_jobbtype, jobb_leveringsmaal;
DROP INDEX jobb_en_levering_per_oppdrag ON koe.jobb;
ALTER TABLE koe.jobb ADD
  CONSTRAINT jobb_jobbtype CHECK (jobbtype IN (N'catenda_topic', N'levering', N'brevkommentar')),
  CONSTRAINT jobb_leveringsmaal CHECK (
    (jobbtype <> N'catenda_topic' AND leveringsoppdrag_id IS NOT NULL AND catenda_project_id IS NOT NULL)
    OR (jobbtype = N'catenda_topic' AND leveringsoppdrag_id IS NULL));
CREATE UNIQUE INDEX jobb_en_av_hver_type_per_oppdrag ON koe.jobb (leveringsoppdrag_id, jobbtype)
  WHERE leveringsoppdrag_id IS NOT NULL;
GO

-- Et oppdrag uten Catenda-prosjekt har ingen topic å skrive kommentaren på.
CREATE OR ALTER TRIGGER koe.leveringsoppdrag_levering ON koe.leveringsoppdrag AFTER INSERT AS
BEGIN
  SET NOCOUNT ON;
  INSERT koe.jobb (jobbtype, sak_id, prosjekt_id, catenda_project_id, leveringsoppdrag_id, neste_forsoek)
  SELECT t.jobbtype, i.sak_id, i.prosjekt_id,
         TRY_CAST(JSON_VALUE(i.innhold, '$.maal.catenda_project_id') AS uniqueidentifier), i.id,
         DATETRUNC(millisecond, SYSUTCDATETIME())
    FROM inserted i
   CROSS JOIN (VALUES (N'levering'), (N'brevkommentar')) t (jobbtype)
   WHERE (t.jobbtype = N'brevkommentar' AND JSON_VALUE(i.innhold, '$.maal.catenda_project_id') IS NOT NULL)
      OR (t.jobbtype = N'levering'
          AND (JSON_QUERY(i.innhold, '$.dokument') IS NOT NULL
               OR EXISTS (SELECT 1 FROM koe.brevets_vedlegg(i.innhold))));
END
GO

-- Når det neste forsøket tidligst starter etter `@antall` forsøk, regnet fra `@fra`: etter 30 s,
-- dobbelt så lenge for hvert forsøk, og høyst en time.
CREATE FUNCTION koe.neste_forsoek_etter (@antall int, @fra datetime2(3))
RETURNS datetime2(3)
WITH SCHEMABINDING
AS
BEGIN
  RETURN DATEADD(second, IIF(@antall >= 8, 3600, 30 * POWER(2, @antall - 1)), @fra);
END
GO

CREATE OR ALTER PROCEDURE koe_api.avslutt_forsoek
  @jobb uniqueidentifier, @lease uniqueidentifier, @startet datetime2(3), @naa datetime2(3),
  @utfall nvarchar(20), @melding nvarchar(400)
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  INSERT koe.jobbforsoek (forsoek_id, jobb_id, startet, avsluttet, utfall, melding)
  VALUES (@lease, @jobb, @startet, @naa, @utfall, @melding);
  UPDATE koe.jobb
     SET tilstand = CASE
                      WHEN @utfall = N'utfoert' THEN N'utfoert'
                      WHEN @utfall = N'feilet' AND antall_forsoek < 24 THEN N'venter'
                      ELSE N'parkert'
                    END,
         neste_forsoek = IIF(@utfall = N'utfoert', neste_forsoek,
                             koe.neste_forsoek_etter(antall_forsoek, @naa)),
         lease = NULL, lease_startet = NULL, lease_utloeper = NULL, siste_forsoek = @lease
   WHERE jobb_id = @jobb;
END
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
          OR koe.neste_forsoek_etter(f.antall, f.siste) <= @naa)
   ORDER BY i.id;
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
          OR koe.neste_forsoek_etter(f.antall, f.siste) <= @naa)
   ORDER BY b.innkommende_hendelse_id;
END
GO

CREATE OR ALTER PROCEDURE koe_api.hent_jobb
  @leasetid_sekunder int
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @leasetid_sekunder IS NULL OR @leasetid_sekunder NOT BETWEEN 1 AND 3600
    THROW 51422, N'Leasetiden må være mellom 1 og 3600 sekunder', 1;
  DECLARE @naa datetime2(3) = DATETRUNC(millisecond, SYSUTCDATETIME());
  DECLARE @jobb uniqueidentifier, @lease uniqueidentifier, @startet datetime2(3);

  BEGIN TRANSACTION;
  -- Én kjører velger om gangen, så vilkåret om én levering i saken leser leasen en annen kjører
  -- nettopp har gitt. Valget tar millisekunder; holder en annen transaksjon låsen lenger, får denne
  -- kjøreren ingen jobb etter 2 s, som når READPAST hopper over en låst jobb.
  DECLARE @laas int;
  EXEC @laas = sp_getapplock @Resource = N'koe.jobb:valg', @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 2000;
  IF @laas < 0 GOTO ferdig;
  WHILE 1 = 1
  BEGIN
    SET @jobb = NULL;
    SELECT TOP (1) @jobb = jobb_id, @lease = lease, @startet = lease_startet
      FROM koe.jobb WITH (UPDLOCK, READPAST, ROWLOCK)
     WHERE tilstand = N'venter' AND lease IS NOT NULL AND lease_utloeper <= @naa;
    IF @jobb IS NULL BREAK;
    EXEC koe_api.avslutt_forsoek @jobb, @lease, @startet, @naa, N'feilet', N'Leasen utløp uten kvittering.';
  END

  WHILE 1 = 1
  BEGIN
    SET @jobb = NULL;
    SELECT TOP (1) @jobb = j.jobb_id
      FROM koe.jobb j WITH (UPDLOCK, READPAST, ROWLOCK)
     WHERE j.tilstand = N'venter' AND j.lease IS NULL AND j.neste_forsoek <= @naa
       AND (j.jobbtype = N'catenda_topic' OR EXISTS (SELECT 1 FROM koe.sak_catenda_topic t WHERE t.sak_id = j.sak_id))
       -- Kommentaren om et brev skrives når brevet er levert, eller med en gang når det ikke har
       -- noe å levere.
       AND (j.jobbtype <> N'brevkommentar' OR NOT EXISTS (
             SELECT 1 FROM koe.jobb l
              WHERE l.leveringsoppdrag_id = j.leveringsoppdrag_id AND l.jobbtype = N'levering'
                AND l.tilstand <> N'utfoert'))
       -- Én jobb av hver type om gangen i en sak, så to kjørere ikke velger hver sin mappe for saken
       -- eller skriver hver sin kommentar med samme tekst.
       AND NOT EXISTS (
             SELECT 1 FROM koe.jobb x
              WHERE x.sak_id = j.sak_id AND x.jobbtype = j.jobbtype AND x.lease IS NOT NULL
                AND x.jobb_id <> j.jobb_id)
     ORDER BY j.neste_forsoek, j.jobb_id;
    IF @jobb IS NULL BREAK;
    SET @lease = NEWID();
    IF EXISTS (
      SELECT 1 FROM koe.jobb j
        JOIN koe.catenda_project_configs c
          ON c.internal_project_id = j.prosjekt_id AND c.is_active = 1 AND c.catenda_project_id = j.catenda_project_id
        LEFT JOIN koe.leveringsoppdrag o ON o.id = j.leveringsoppdrag_id
       WHERE j.jobb_id = @jobb
         AND ((j.jobbtype = N'catenda_topic'
               AND EXISTS (SELECT 1 FROM koe_sikkerhet.prosjekt_med_topicboard(j.catenda_project_id, j.catenda_board_id) b
                            WHERE b.prosjekt_id = j.prosjekt_id))
           OR j.jobbtype = N'brevkommentar'
           OR (j.jobbtype = N'levering'
               AND c.library_id = TRY_CAST(JSON_VALUE(o.innhold, '$.maal.library_id') AS uniqueidentifier)
               AND EXISTS (SELECT c.folder_id
                           INTERSECT SELECT TRY_CAST(JSON_VALUE(o.innhold, '$.maal.folder_id') AS uniqueidentifier)))))
    BEGIN
      UPDATE koe.jobb
         SET lease = @lease, lease_startet = @naa, lease_utloeper = DATEADD(second, @leasetid_sekunder, @naa),
             antall_forsoek = antall_forsoek + 1
       WHERE jobb_id = @jobb;
      BREAK;
    END
    INSERT koe.jobbforsoek (forsoek_id, jobb_id, startet, avsluttet, utfall, melding)
    VALUES (@lease, @jobb, NULL, @naa, N'kobling_endret',
            N'Koblingen, boardet, biblioteket eller Catenda-prosjektet er endret etter at jobben ble lagt inn.');
    UPDATE koe.jobb SET tilstand = N'parkert', siste_forsoek = @lease WHERE jobb_id = @jobb;
  END
  ferdig:
  COMMIT;

  SELECT j.jobb_id, j.jobbtype, j.lease, j.sak_id, j.prosjekt_id,
         j.korrelasjons_id, j.logg_aktor_id AS aktor_id,
         LOWER(CONVERT(nvarchar(36), j.catenda_board_id)) AS catenda_board_id, j.tittel,
         o.dokumentnoekkel, o.innhold AS oppdrag,
         t.catenda_board_id AS topic_board_id, t.catenda_topic_id AS topic_id,
         t.catenda_topic_nummer AS topic_nummer,
         (SELECT MAX(JSON_VALUE(a.innhold, '$.maal.mapper.sak')) FROM koe.leveringsoppdrag a
           WHERE a.sak_id = j.sak_id AND a.prosjekt_id = j.prosjekt_id) AS sakens_kode,
         k.catenda_id AS dokument_id,
         -- To brev kan få samme tekst, som to registreringer samme dag. Kommentaren til et annet brev
         -- brukes ikke for dette.
         (SELECT a.catenda_id FROM koe.leveringskvittering a
            JOIN koe.leveringsoppdrag b ON b.id = a.leveringsoppdrag_id
           WHERE j.jobbtype = N'brevkommentar' AND a.operasjon = N'kommentar'
             AND b.sak_id = j.sak_id AND b.prosjekt_id = j.prosjekt_id
             FOR JSON PATH) AS kvitterte_kommentarer
    FROM koe.jobb j
    LEFT JOIN koe.leveringsoppdrag o ON o.id = j.leveringsoppdrag_id
    LEFT JOIN koe.sak_catenda_topic t ON t.sak_id = j.sak_id AND j.jobbtype <> N'catenda_topic'
    LEFT JOIN koe.leveringskvittering k ON k.leveringsoppdrag_id = j.leveringsoppdrag_id AND k.operasjon = N'dokument'
   WHERE j.jobb_id = @jobb AND j.lease = @lease;
END
GO

CREATE PROCEDURE koe_api.kvitter_brevkommentar
  @lease uniqueidentifier, @kommentar_id nvarchar(100)
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @kommentar_id IS NULL OR DATALENGTH(@kommentar_id) = 0
    THROW 51422, N'Kommentaren mangler', 1;
  DECLARE @naa datetime2(3) = DATETRUNC(millisecond, SYSUTCDATETIME());
  DECLARE @jobb uniqueidentifier, @startet datetime2(3);

  BEGIN TRANSACTION;
  EXEC koe_api.laas_lease @lease, N'brevkommentar', @naa, @jobb OUTPUT, @startet OUTPUT;
  INSERT koe.leveringskvittering (leveringsoppdrag_id, operasjon, prosjekt_id, catenda_id, forsoek_id, kvittert)
  SELECT leveringsoppdrag_id, N'kommentar', prosjekt_id, @kommentar_id, @lease, @naa
    FROM koe.jobb WHERE jobb_id = @jobb;
  EXEC koe_api.avslutt_forsoek @jobb, @lease, @startet, @naa, N'utfoert', NULL;
  COMMIT;
END
GO

GRANT EXECUTE ON koe_api.kvitter_brevkommentar TO koe_runtime;
GO
