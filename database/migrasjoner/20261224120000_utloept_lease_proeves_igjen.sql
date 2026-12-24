-- En utløpt lease gir et nytt forsøk, og topicen og leveringen har samme grense (#3436,
-- oppdragsgiver 24.12). Forsøket avsluttes som et forsøk som feilet, så det neste venter minst
-- 30 s: et kall det forrige forsøket sendte til Catenda, kan da bli ferdig før det nye ser etter
-- det som finnes der. Feiler forsøk nummer 24, parkeres jobben.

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
                             DATEADD(second, IIF(antall_forsoek >= 8, 3600, 30 * POWER(2, antall_forsoek - 1)), @naa)),
         lease = NULL, lease_startet = NULL, lease_utloeper = NULL, siste_forsoek = @lease
   WHERE jobb_id = @jobb;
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
       AND (j.jobbtype <> N'levering' OR EXISTS (SELECT 1 FROM koe.sak_catenda_topic t WHERE t.sak_id = j.sak_id))
       -- Én levering om gangen i en sak, så to kjørere ikke velger hver sin mappe for saken.
       AND (j.jobbtype <> N'levering' OR NOT EXISTS (
             SELECT 1 FROM koe.jobb x
              WHERE x.sak_id = j.sak_id AND x.jobbtype = N'levering' AND x.lease IS NOT NULL
                AND x.jobb_id <> j.jobb_id))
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
         k.catenda_id AS dokument_id
    FROM koe.jobb j
    LEFT JOIN koe.leveringsoppdrag o ON o.id = j.leveringsoppdrag_id
    LEFT JOIN koe.sak_catenda_topic t ON t.sak_id = j.sak_id AND j.jobbtype = N'levering'
    LEFT JOIN koe.leveringskvittering k ON k.leveringsoppdrag_id = j.leveringsoppdrag_id AND k.operasjon = N'dokument'
   WHERE j.jobb_id = @jobb AND j.lease = @lease;
END
GO
