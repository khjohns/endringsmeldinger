-- Brevene som går tapt når basen gjenopprettes til tidspunktet i UTC (#3364), og et antall per
-- kontrakt. Leser bare, og gir verken navn på personer, tittelen på saken eller teksten i brevet.
-- Kjører som brukeren predikatene alt slipper til oppdragene. Ingen rolle har EXECUTE, så bare
-- databaseeieren kan kjøre den.
CREATE OR ALTER PROCEDURE koe_drift.brev_etter_tidspunkt
  @tidspunkt nvarchar(4000)
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @etter datetime2(3) = TRY_CONVERT(datetime2(3), @tidspunkt, 126);
  IF @etter IS NULL
     OR @tidspunkt NOT LIKE N'[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]T[0-9][0-9]:[0-9][0-9]:[0-9][0-9]'
    THROW 52110, N'Tidspunktet er ikke i UTC på formen 2027-01-31T13:45:00', 1;
  IF @etter > SYSUTCDATETIME()
    THROW 52111, N'Tidspunktet er etter klokka i basen, som går i UTC', 1;
  -- COMMIT sendes senest 30 sekunder etter at transaksjonen begynte (`TRANSAKSJONSFRIST_MS`). Et
  -- brev fra det siste minuttet før tidspunktet kan derfor være lagret etter det.
  DECLARE @fra datetime2(3) = DATEADD(second, -60, @etter);

  DECLARE @brev TABLE (
    prosjekt_id nvarchar(100), sak_id nvarchar(36), event_id nvarchar(36), opprettet datetime2(3),
    skrevet nvarchar(4000), side nvarchar(4000), brev nvarchar(4000), catenda_project_id nvarchar(4000),
    levering nvarchar(20), catenda_topic_nummer int, catenda_topic_id nvarchar(100), catenda_dokument_id nvarchar(max),
    er_brev bit);
  -- Et dokument en part har lagt til, er bare vedleggene i Catenda (LV-U11), og hvert punkt i det har
  -- avsenderen (OV-U150 punkt 2). Et vedlegg kvitteres én gang, også når flere dokumenter har det. En
  -- retting uten vedlegg skal ikke leveres.
  -- Et registrert brev fra forrige versjon har ingen punkter, og avsenderen står i dokumentet når den er
  -- motparten. Den formen leses til B-17 er passert (DL-U22, #3648).
  INSERT @brev
  SELECT o.prosjekt_id, o.sak_id, o.event_id, o.opprettet, d.skrevet, d.side,
         COALESCE(d.filnavn, IIF(d.punkter IS NULL, N'registrert brev', N'dokument')), d.catenda_project_id,
         IIF(j.tilstand = N'utfoert', N'levert', N'ikke levert'), t.catenda_topic_nummer, t.catenda_topic_id,
         IIF(d.filnavn IS NOT NULL, k.catenda_id,
           (SELECT STRING_AGG(CAST(v.catenda_id AS nvarchar(max)), N', ')
              FROM koe.brevets_vedlegg(o.innhold) b
              JOIN koe.vedleggskvittering v ON v.vedlegg_id = b.vedlegg_id AND v.operasjon = N'dokument')),
         IIF(d.filnavn IS NOT NULL OR EXISTS (SELECT 1 FROM koe.brevets_vedlegg(o.innhold)), 1, 0)
    FROM koe.leveringsoppdrag o
   CROSS APPLY (SELECT JSON_VALUE(o.innhold, '$.brev.tidsstempel') AS skrevet,
                       COALESCE((SELECT STRING_AGG(a.avsender, N', ') WITHIN GROUP (ORDER BY a.avsender)
                                   FROM (SELECT DISTINCT avsender
                                           FROM OPENJSON(o.innhold, '$.brev.dokument.innhold')
                                                WITH (avsender nvarchar(10) '$.avsender')) a),
                                JSON_VALUE(o.innhold, '$.brev.dokument.avsender'),
                                JSON_VALUE(o.innhold, '$.brev.avsender.part')) AS side,
                       JSON_QUERY(o.innhold, '$.brev.dokument.innhold') AS punkter,
                       JSON_VALUE(o.innhold, '$.dokument.filnavn') AS filnavn,
                       JSON_VALUE(o.innhold, '$.maal.catenda_project_id') AS catenda_project_id) d
    LEFT JOIN koe.jobb j ON j.leveringsoppdrag_id = o.id AND j.jobbtype = N'levering'
    LEFT JOIN koe.leveringskvittering k ON k.leveringsoppdrag_id = o.id AND k.operasjon = N'dokument'
    LEFT JOIN koe.sak_catenda_topic t ON t.sak_id = o.sak_id AND t.prosjekt_id = o.prosjekt_id
   WHERE o.opprettet > @fra;

  SELECT p.name AS kontrakt, b.prosjekt_id, b.brev, b.side,
         b.skrevet AS skrevet_utc, b.levering, IIF(b.opprettet > @etter, N'ja', N'kanskje') AS gaar_tapt,
         b.catenda_topic_nummer, b.catenda_topic_id, b.catenda_dokument_id, b.catenda_project_id,
         b.sak_id, b.event_id
    FROM @brev b
    JOIN koe.projects p ON p.id = b.prosjekt_id
   WHERE b.er_brev = 1
   ORDER BY p.name, b.prosjekt_id, b.opprettet, b.event_id;

  -- En sak fra løsningen får jobben for topicen, og en sak fra en topic står i innboksen.
  SELECT p.name AS kontrakt, p.id AS prosjekt_id,
         (SELECT COUNT(*) FROM @brev b WHERE b.prosjekt_id = p.id AND b.er_brev = 1) AS brev,
         (SELECT COUNT(*) FROM @brev b
           WHERE b.prosjekt_id = p.id AND b.er_brev = 1 AND b.levering = N'ikke levert') AS brev_ikke_levert,
         (SELECT COUNT(*) FROM @brev b WHERE b.prosjekt_id = p.id AND b.er_brev = 0) AS rettinger_uten_brev,
         (SELECT COUNT(*) FROM koe.jobb j
           WHERE j.prosjekt_id = p.id AND j.jobbtype = N'catenda_topic' AND j.opprettet > @fra)
         + (SELECT COUNT(*) FROM koe.innkommende_behandling i
             WHERE i.prosjekt_id = p.id AND i.utfall = N'sak_opprettet' AND i.behandlet > @fra) AS nye_saker
    FROM koe.projects p
   ORDER BY p.name, p.id;
END
