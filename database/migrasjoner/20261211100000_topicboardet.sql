-- #2858, del A: om en topic står på prosjektets topicboard, har ett hjem, som
-- `koe_sikkerhet.aktivt_prosjekt` og `aktivt_medlemskap` (arbeidsvalget 08.12 i #2765).
--
-- - `koe_sikkerhet.prosjekt_med_topicboard` gir prosjektet med en aktiv kobling til
--   Catenda-prosjektet og boardet. `koe_api.topicens_prosjekt` og `koe_api.hent_jobb` leser
--   den, og `koe.topicboard_godtatt` prøver boardet fra kalleren mot den.
-- - `koe_api.opprett_sak` og `koe_api.koble_topic` godtar en topic bare gjennom
--   `koe.topicboard_godtatt`, med Catenda-prosjektet fra webhooken. Boardet sammenlignes
--   som `uniqueidentifier` og må stå i den kanoniske formen (`koe.er_uuid`).
--
-- Prosedyrene er ellers som i katalogen før denne fila.

CREATE FUNCTION koe_sikkerhet.prosjekt_med_topicboard(@catenda_prosjekt uniqueidentifier, @board uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT k.internal_project_id AS prosjekt_id
  FROM koe.catenda_project_configs k
 WHERE k.catenda_project_id = @catenda_prosjekt
   AND k.topic_board_id = @board
   AND k.is_active = 1;
GO

CREATE FUNCTION koe.topicboard_godtatt(
  @prosjekt nvarchar(4000), @catenda_prosjekt uniqueidentifier, @board nvarchar(4000))
RETURNS bit
AS
BEGIN
  IF koe.er_uuid(@board) = 1 AND EXISTS (
      SELECT 1 FROM koe_sikkerhet.prosjekt_med_topicboard(@catenda_prosjekt, TRY_CONVERT(uniqueidentifier, @board))
       WHERE prosjekt_id = @prosjekt)
    RETURN 1;
  RETURN 0;
END
GO

CREATE OR ALTER PROCEDURE koe_api.topicens_prosjekt
  @catenda_prosjekt uniqueidentifier,
  @board uniqueidentifier,
  @topic uniqueidentifier = NULL
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @prosjekt nvarchar(100) = (
    SELECT TOP (1) t.prosjekt_id FROM koe.sak_catenda_topic t
      JOIN koe.catenda_project_configs k ON k.internal_project_id = t.prosjekt_id
     WHERE @topic IS NOT NULL
       AND TRY_CONVERT(uniqueidentifier, t.catenda_topic_id) = @topic
       AND TRY_CONVERT(uniqueidentifier, t.catenda_board_id) = @board
       AND k.catenda_project_id = @catenda_prosjekt AND k.is_active = 1);
  IF @prosjekt IS NOT NULL
    SELECT @prosjekt AS prosjekt_id, CAST(1 AS bit) AS fra_topickoblingen;
  ELSE
    SELECT prosjekt_id, CAST(0 AS bit) AS fra_topickoblingen
      FROM koe_sikkerhet.prosjekt_med_topicboard(@catenda_prosjekt, @board);
END
GO

CREATE OR ALTER PROCEDURE koe_api.koble_topic
  @sak_id nvarchar(36), @prosjekt_id nvarchar(100), @catenda_board_id nvarchar(100), @catenda_topic_id nvarchar(100),
  @catenda_topic_nummer int, @catenda_prosjekt uniqueidentifier
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  IF koe.topicboard_godtatt(@prosjekt_id, @catenda_prosjekt, @catenda_board_id) = 0
    THROW 51412, N'Topicen står ikke på prosjektets topic-board for nye saker', 1;
  INSERT koe.sak_catenda_topic (sak_id, prosjekt_id, catenda_board_id, catenda_topic_id, catenda_topic_nummer)
  VALUES (@sak_id, @prosjekt_id, @catenda_board_id, @catenda_topic_id, @catenda_topic_nummer);
END
GO

CREATE OR ALTER PROCEDURE koe_api.opprett_sak
  @format int, @data nvarchar(max), @kommando_id nvarchar(4000), @kommando_sha256 nvarchar(4000),
  @catenda_board_id nvarchar(100), @catenda_topic_id nvarchar(100), @catenda_topic_nummer int,
  @catenda_prosjekt_id uniqueidentifier = NULL,
  @kontraktsteam nvarchar(max),
  @sak_id nvarchar(36) OUTPUT, @event_id nvarchar(36) OUTPUT, @tidsstempel datetime2(3) OUTPUT
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @@TRANCOUNT = 0 OR TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51000, N'Kommandoen kjøres bare i en transaksjon med konteksten satt', 1;
  IF koe.er_uuid(@kommando_id) = 0
    THROW 51422, N'Kommando-ID-en mangler eller er ikke en UUID med små bokstaver', 1;
  IF koe.er_hash(@kommando_sha256) = 0
    THROW 51422, N'Summen for kommandoen er ikke 64 små heksadesimale tegn', 1;
  DECLARE @fra_klienten bit = IIF(@sak_id IS NULL, 0, 1);
  IF @fra_klienten = 1 AND (koe.er_uuid(@sak_id) = 0 OR koe.er_uuid(@event_id) = 0)
    THROW 51422, N'Saks-ID-en eller hendelses-ID-en er ikke en UUID med små bokstaver', 1;
  IF @fra_klienten = 0 AND @event_id IS NOT NULL
    THROW 51422, N'Hendelses-ID-en gis bare sammen med saks-ID-en', 1;
  IF @fra_klienten = 1 AND @catenda_topic_id IS NOT NULL
    THROW 51422, N'En sak fra en topic får ikke saks-ID-en fra klienten', 1;
  IF @catenda_topic_nummer IS NOT NULL AND @catenda_topic_id IS NULL
    THROW 51422, N'Topicens nummer er gitt uten topicen', 1;
  IF @format IS NULL OR @format < 1
    THROW 51422, N'Formatet mangler eller er under 1', 1;
  IF @data IS NULL OR ISJSON(@data, OBJECT) = 0
    THROW 51422, N'data mangler eller er ikke et JSON-objekt', 1;
  DECLARE @sakstype nvarchar(max), @sakstype_type int, @antall int;
  SELECT @antall = COUNT(*), @sakstype = MAX(value), @sakstype_type = MAX(type)
    FROM OPENJSON(@data) WHERE [key] = N'sakstype';
  IF @antall = 0
    THROW 51422, N'Sakstypen mangler i data', 1;
  IF @antall > 1
    THROW 51422, N'Sakstypen står flere ganger i data', 1;
  IF @sakstype_type <> 1
    THROW 51422, N'Sakstypen er ikke en tekst i data', 1;
  IF DATALENGTH(@sakstype) = 0
    THROW 51422, N'Sakstypen er tom', 1;
  IF DATALENGTH(@sakstype) > 80
    THROW 51422, N'Sakstypen er over 40 tegn', 1;
  IF @sakstype COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^a-z_]%'
    THROW 51422, N'Sakstypen har andre tegn enn a–z og _', 1;
  DECLARE @tittel nvarchar(max), @tittel_type int;
  SELECT @antall = COUNT(*), @tittel = MAX(value), @tittel_type = MAX(type)
    FROM OPENJSON(@data) WHERE [key] = N'sakstittel';
  IF @antall <> 1 OR @tittel_type <> 1 OR LEN(@tittel) = 0
    THROW 51422, N'Sakstittelen mangler, står flere ganger eller er ikke en tekst i data', 1;
  DECLARE @prosjekt nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000)),
          @aktor uniqueidentifier = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier),
          @side nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000)),
          @team nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_team') AS nvarchar(4000));
  IF @prosjekt IS NULL OR @aktor IS NULL OR @side IS NULL OR @side NOT IN (N'TE', N'BH')
    THROW 51403, N'Ingen tilgang', 1;
  -- Låsen på koblingen tas før noe annet leses (#868 punkt 1). `koe_drift.registrer_prosjekt`
  -- og `koe_drift.sett_kontraktsteam` låser også koblingen før `koe.prosjekt_med_saker`,
  -- så de tre går etter hverandre. `registrer_prosjekt` låser `koe.projects` før koblingen;
  -- her leses `koe.projects` bare uten oppdateringslås, av fremmednøklene og blokkpredikatene.
  DECLARE @catenda_prosjekt uniqueidentifier, @board uniqueidentifier, @aktiv bit;
  SELECT @catenda_prosjekt = catenda_project_id, @board = topic_board_id, @aktiv = is_active
    FROM koe.catenda_project_configs WITH (UPDLOCK, HOLDLOCK)
   WHERE internal_project_id = @prosjekt;
  IF @aktiv IS DISTINCT FROM 1 OR @board IS NULL
    THROW 51412, N'Prosjektet har ikke noe topic-board i Catenda for nye saker', 1;
  IF @catenda_topic_id IS NOT NULL AND (koe.er_uuid(@catenda_topic_id) = 0
      OR koe.topicboard_godtatt(@prosjekt, @catenda_prosjekt_id, @catenda_board_id) = 0)
    THROW 51412, N'Topicen står ikke på prosjektets topic-board for nye saker', 1;
  -- Siden og teamet regnet serveren ut før transaksjonen. Et bytte gjør medlemskapene
  -- inaktive, og nye kontraktsteam kan ha tatt teamet ut.
  IF NOT EXISTS (SELECT 1 FROM koe_sikkerhet.oppretter(@prosjekt, @aktor))
  BEGIN
    IF NOT EXISTS (SELECT 1 FROM koe_sikkerhet.aktivt_medlemskap(@prosjekt, @aktor)
                    WHERE viewer_override = 0)
      THROW 51403, N'Aktøren er ikke lenger aktivt medlem av prosjektet', 1;
    THROW 51403, N'Teamet er ikke lenger kontraktsteam på siden i prosjektet', 1;
  END
  -- Siden er avgjort av aktørens team i Catenda og kontraktsteamene serveren leste. Er
  -- kontraktsteamene i basen andre nå, kan siden være flertydig (DL-U4, #877 p30).
  IF @kontraktsteam IS NULL OR ISJSON(@kontraktsteam, ARRAY) = 0
    THROW 51422, N'Kontraktsteamene serveren avgjorde siden av, mangler eller er ikke en JSON-liste', 1;
  DECLARE @lest TABLE (team_id nvarchar(4000) NULL, contract_role nvarchar(4000) NULL);
  INSERT @lest (team_id, contract_role)
  SELECT team_id, contract_role
    FROM OPENJSON(@kontraktsteam) WITH (team_id nvarchar(4000) '$.team_id', contract_role nvarchar(4000) '$.contract_role');
  IF EXISTS (SELECT team_id, contract_role FROM koe.catenda_contract_teams WHERE internal_project_id = @prosjekt
             EXCEPT SELECT team_id, contract_role FROM @lest)
     OR EXISTS (SELECT team_id, contract_role FROM @lest
                EXCEPT SELECT team_id, contract_role FROM koe.catenda_contract_teams WHERE internal_project_id = @prosjekt)
    THROW 51403, N'Kontraktsteamene er endret etter at siden ble avgjort', 1;

  IF @fra_klienten = 0
  BEGIN
    SET @sak_id = LOWER(CONVERT(nvarchar(36), NEWID()));
    SET @event_id = LOWER(CONVERT(nvarchar(36), NEWID()));
    SET @tidsstempel = DATETRUNC(millisecond, SYSUTCDATETIME());
  END
  ELSE
  BEGIN
    -- Samme klokke som `skriv_hendelse` krever for påberopelsen, som sletter raden.
    DECLARE @innlogget datetime2(3) =
      (SELECT CAST(login_time AS datetime2(3)) FROM sys.dm_exec_sessions WHERE session_id = @@SPID);
    SET @tidsstempel =
      (SELECT tidspunkt FROM koe.skrivetidspunkt
        WHERE oekt = @@SPID AND transaksjon = CURRENT_TRANSACTION_ID() AND innlogget = @innlogget);
    IF @tidsstempel IS NULL
      THROW 51422, N'Basen har ikke gitt noe tidspunkt for skrivingen', 1;
  END
  INSERT koe.sak_metadata (sak_id, prosjekt_id, sakstype, created_by) VALUES (@sak_id, @prosjekt, @sakstype, @aktor);
  INSERT koe.hendelse (event_id, sak_id, prosjekt_id, event_type, versjon, tidsstempel, aktor_id, aktor_rolle,
                       aktor_team_id, refererer_til_event_id, format, data, transaksjon, skriving)
  VALUES (@event_id, @sak_id, @prosjekt, N'sak_opprettet', 1, @tidsstempel, @aktor, @side,
          @team, NULL, @format, @data, CURRENT_TRANSACTION_ID(), NEWID());
  IF @fra_klienten = 0
    INSERT koe.kvittering (prosjekt_id, aktor_id, kommando_id, kommando_sha256, sak_id, event_id)
    VALUES (@prosjekt, @aktor, @kommando_id, @kommando_sha256, @sak_id, @event_id);
  IF @catenda_topic_id IS NULL
    INSERT koe.jobb (jobbtype, sak_id, prosjekt_id, catenda_project_id, catenda_board_id, tittel, neste_forsoek)
    VALUES (N'catenda_topic', @sak_id, @prosjekt, @catenda_prosjekt, @board, @tittel, @tidsstempel);
  ELSE
    EXEC koe_api.koble_topic @sak_id, @prosjekt, @catenda_board_id, @catenda_topic_id, @catenda_topic_nummer,
      @catenda_prosjekt_id;
  -- Etter innsettingene, så ventingen på låsene teller med.
  IF @fra_klienten = 1 AND DATEDIFF_BIG(millisecond, @tidsstempel, SYSUTCDATETIME()) > 30000
    THROW 51419, N'Det har gått mer enn 30 sekunder siden basen ga tidspunktet', 1;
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
  DECLARE @utloept TABLE (jobb_id uniqueidentifier PRIMARY KEY, lease uniqueidentifier NOT NULL, startet datetime2(3) NOT NULL);
  DECLARE @jobb uniqueidentifier, @lease uniqueidentifier;

  BEGIN TRANSACTION;
  INSERT @utloept (jobb_id, lease, startet)
  SELECT jobb_id, lease, lease_startet
    FROM koe.jobb WITH (UPDLOCK, READPAST, ROWLOCK)
   WHERE tilstand = N'venter' AND lease IS NOT NULL AND lease_utloeper <= @naa;
  INSERT koe.jobbforsoek (forsoek_id, jobb_id, startet, avsluttet, utfall, melding)
  SELECT lease, jobb_id, startet, @naa, N'usikkert', N'Leasen utløp uten kvittering.'
    FROM @utloept;
  -- Søk på nøkkelen, så oppdateringen ikke venter på rader en annen kjører har låst.
  IF EXISTS (SELECT 1 FROM @utloept)
    UPDATE j
       SET tilstand = N'parkert', lease = NULL, lease_startet = NULL, lease_utloeper = NULL, siste_forsoek = u.lease
      FROM @utloept u INNER LOOP JOIN koe.jobb j WITH (FORCESEEK) ON j.jobb_id = u.jobb_id;

  WHILE 1 = 1
  BEGIN
    SET @jobb = NULL;
    SELECT TOP (1) @jobb = j.jobb_id
      FROM koe.jobb j WITH (UPDLOCK, READPAST, ROWLOCK)
     WHERE j.tilstand = N'venter' AND j.lease IS NULL AND j.neste_forsoek <= @naa
       AND (j.jobbtype <> N'levering' OR EXISTS (SELECT 1 FROM koe.sak_catenda_topic t WHERE t.sak_id = j.sak_id))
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
  COMMIT;

  SELECT j.jobb_id, j.jobbtype, j.lease, j.sak_id, j.prosjekt_id,
         j.korrelasjons_id, j.logg_aktor_id AS aktor_id,
         LOWER(CONVERT(nvarchar(36), j.catenda_board_id)) AS catenda_board_id, j.tittel,
         o.dokumentnoekkel, o.innhold AS oppdrag,
         t.catenda_board_id AS topic_board_id, t.catenda_topic_id AS topic_id, k.catenda_id AS dokument_id
    FROM koe.jobb j
    LEFT JOIN koe.leveringsoppdrag o ON o.id = j.leveringsoppdrag_id
    LEFT JOIN koe.sak_catenda_topic t ON t.sak_id = j.sak_id AND j.jobbtype = N'levering'
    LEFT JOIN koe.leveringskvittering k ON k.leveringsoppdrag_id = j.leveringsoppdrag_id AND k.operasjon = N'dokument'
   WHERE j.jobb_id = @jobb AND j.lease = @lease;
END
