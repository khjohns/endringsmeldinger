-- Løpenumrene låses med en navngitt lås for kontrakten og koden, ikke med et område (#3359).
--
-- `koe_api.sakskode` og `koe_api.skriv_hendelse` leste det høyeste nummeret med HOLDLOCK. Uten
-- numre fra før venter den andre på slutten av området. Den tredje, som kommer etter at det
-- første nummeret er skrevet, venter på raden. Når den første er ferdig, har de hver sin lås og
-- venter på den andre sin (1205). Låsen er på samme sted som før, så låserekkefølgen er
-- uendret. `sakskode` ser også etter om saken selv fikk koden mens den ventet, ellers viste
-- brevkontrollen neste nummer i stedet for sakens. Prosedyrene er ellers ordrett som i `20261215110000_sakstype_og_kodeliste.sql` og
-- `20261223120000_journallaasen.sql`.

-- Det neste løpenummeret for koden i prosjektet. Låsen holdes til transaksjonen er ferdig, så
-- rekken ikke får hull (LV-U46). Nummeret leses i en egen setning etter låsen, så skrivingen
-- det ble ventet på, er med.
CREATE PROCEDURE koe.neste_loepenummer @prosjekt nvarchar(100), @kode nvarchar(3), @neste int OUTPUT
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  DECLARE @ressurs nvarchar(255) = CONCAT(N'koe.loepenummer:', @prosjekt, N':', @kode), @laas int;
  EXEC @laas = sp_getapplock @Resource = @ressurs, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 10000;
  IF @laas < 0
    THROW 51407, N'Fikk ikke låsen på løpenumrene', 1;
  SET @neste = 1 + ISNULL(
    (SELECT MAX(loepenummer) FROM koe.sak_kode WHERE prosjekt_id = @prosjekt AND kode = @kode), 0);
END
GO

CREATE OR ALTER PROCEDURE koe_api.sakskode @sak_id nvarchar(36), @sakstype nvarchar(40) = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @@TRANCOUNT = 0 OR TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51000, N'Sakens kode leses bare i en transaksjon med konteksten satt', 1;
  IF koe.er_uuid(@sak_id) = 0
    THROW 51422, N'Saks-ID-en er ikke en UUID med små bokstaver', 1;
  DECLARE @prosjekt nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000)),
          @side nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000));
  IF @prosjekt IS NULL OR @side IS NULL OR @side NOT IN (N'TE', N'BH')
    THROW 51403, N'Ingen tilgang', 1;
  DECLARE @kode nvarchar(3), @neste int;
  IF NOT EXISTS (SELECT 1 FROM koe.sak_kode WHERE sak_id = @sak_id AND prosjekt_id = @prosjekt)
  BEGIN
    DECLARE @lagret nvarchar(40) =
      (SELECT sakstype FROM koe.sak_metadata WHERE sak_id = @sak_id AND prosjekt_id = @prosjekt);
    IF @lagret IS NULL AND @sakstype IS NULL
      THROW 51403, N'Ukjent sak', 1;
    SET @kode = (SELECT kode FROM koe.sakstype WHERE sakstype = ISNULL(@lagret, @sakstype));
    IF @kode IS NULL
      THROW 51422, N'Sakstypen har ingen kode i koe.sakstype', 1;
    EXEC koe.neste_loepenummer @prosjekt, @kode, @neste OUTPUT;
  END
  -- Leses etter låsen: saken kan ha fått koden mens det ble ventet.
  IF EXISTS (SELECT 1 FROM koe.sak_kode WHERE sak_id = @sak_id AND prosjekt_id = @prosjekt)
    SELECT kode, loepenummer, CAST(1 AS bit) AS tildelt
      FROM koe.sak_kode
     WHERE sak_id = @sak_id AND prosjekt_id = @prosjekt;
  ELSE
    SELECT @kode AS kode, @neste AS loepenummer, CAST(0 AS bit) AS tildelt;
END
GO

CREATE OR ALTER PROCEDURE koe_api.skriv_hendelse
  @sak_id nvarchar(4000), @forventet_versjon int, @event_id nvarchar(4000), @event_type nvarchar(4000),
  @tidsstempel datetime2(3), @format int, @projeksjonsversjon int, @regelversjon int, @data nvarchar(max),
  @oppdrag_id nvarchar(4000) = NULL, @dokumentnoekkel nvarchar(4000) = NULL,
  @oppdrag nvarchar(max) = NULL, @oppdrag_sha256 nvarchar(4000) = NULL,
  @kommando_id nvarchar(4000), @kommando_sha256 nvarchar(4000),
  @loepenummer int = NULL, @aapen bit = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @@TRANCOUNT = 0 OR TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51000, N'Kommandoen kjøres bare i en transaksjon med konteksten satt', 1;
  IF @sak_id IS NULL
    THROW 51422, N'Saks-ID-en mangler', 1;
  IF koe.er_uuid(@kommando_id) = 0
    THROW 51422, N'Kommando-ID-en mangler eller er ikke en UUID med små bokstaver', 1;
  IF koe.er_hash(@kommando_sha256) = 0
    THROW 51422, N'Summen for kommandoen er ikke 64 små heksadesimale tegn', 1;
  IF @forventet_versjon IS NULL OR @forventet_versjon < 1
    THROW 51422, N'Forventet versjon mangler eller er under 1', 1;
  IF koe.er_uuid(@event_id) = 0
    THROW 51422, N'event_id mangler eller er ikke en UUID med små bokstaver', 1;
  IF @event_type IS NULL OR DATALENGTH(@event_type) = 0
    THROW 51422, N'Hendelsestypen mangler', 1;
  IF DATALENGTH(@event_type) > 200
    THROW 51422, N'Hendelsestypen er over 100 tegn', 1;
  IF @event_type COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^a-z_]%'
    THROW 51422, N'Hendelsestypen har andre tegn enn a–z og _', 1;
  IF @event_type = N'sak_opprettet'
    THROW 51422, N'sak_opprettet skrives bare av opprett_sak', 1;
  IF @tidsstempel IS NULL
    THROW 51422, N'Tidspunktet mangler', 1;
  IF @format IS NULL OR @format < 1
    THROW 51422, N'Formatet mangler eller er under 1', 1;
  IF @projeksjonsversjon IS NULL OR @projeksjonsversjon < 1
    THROW 51422, N'Projeksjonsversjonen mangler eller er under 1', 1;
  IF @regelversjon IS NULL OR @regelversjon < 1
    THROW 51422, N'Regelversjonen mangler eller er under 1', 1;
  IF @data IS NULL OR ISJSON(@data, OBJECT) = 0
    THROW 51422, N'data mangler eller er ikke et JSON-objekt', 1;
  IF (@event_type = N'dokument_registrert'
      AND (@oppdrag IS NULL OR @oppdrag_id IS NULL OR @dokumentnoekkel IS NULL OR @oppdrag_sha256 IS NULL))
     OR (@event_type <> N'dokument_registrert'
         AND (@oppdrag IS NOT NULL OR @oppdrag_id IS NOT NULL OR @dokumentnoekkel IS NOT NULL OR @oppdrag_sha256 IS NOT NULL))
    THROW 51422, N'Leveringsoppdraget kreves for dokument_registrert og bare for den', 1;
  IF @oppdrag IS NOT NULL
  BEGIN
    IF DATALENGTH(@dokumentnoekkel) = 0
      THROW 51422, N'Dokumentnøkkelen er tom', 1;
    IF DATALENGTH(@dokumentnoekkel) > 200
      THROW 51422, N'Dokumentnøkkelen er over 100 tegn', 1;
    IF @dokumentnoekkel COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^-a-z0-9_]%'
      THROW 51422, N'Dokumentnøkkelen har andre tegn enn a–z, 0–9, _ og -', 1;
    IF TRY_CAST(@oppdrag_id AS uniqueidentifier) IS NULL OR DATALENGTH(@oppdrag_id) <> 72
      THROW 51422, N'Oppdragets ID er ikke en UUID', 1;
    IF ISJSON(@oppdrag, OBJECT) = 0
      THROW 51422, N'Oppdraget er ikke et JSON-objekt', 1;
    IF koe.er_hash(@oppdrag_sha256) = 0
      THROW 51422, N'Summen for oppdraget er ikke 64 små heksadesimale tegn', 1;
  END
  DECLARE @prosjekt nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000)),
          @aktor uniqueidentifier = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier),
          @side nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000)),
          @team nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_team') AS nvarchar(4000));
  IF @prosjekt IS NULL OR @aktor IS NULL OR @side IS NULL OR @side NOT IN (N'TE', N'BH')
     OR koe.er_uuid(@sak_id) = 0
     OR NOT EXISTS (SELECT 1 FROM koe.sak_metadata WHERE sak_id = @sak_id AND prosjekt_id = @prosjekt)
    THROW 51403, N'Ukjent sak', 1;

  DECLARE @innlegg bit = IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.innlegg(@event_type, @data)), 1, 0);
  EXEC koe_api.krev_aktiv_kontrakt @prosjekt, @innlegg;
  DECLARE @innlogget datetime2(3) = (SELECT CAST(login_time AS datetime2(3)) FROM sys.dm_exec_sessions WHERE session_id = @@SPID);
  DECLARE @klokke datetime2(3) =
    (SELECT tidspunkt FROM koe.skrivetidspunkt
      WHERE oekt = @@SPID AND transaksjon = CURRENT_TRANSACTION_ID() AND innlogget = @innlogget);
  IF @klokke IS NULL OR @tidsstempel <> @klokke
    THROW 51422, N'Tidspunktet er ikke basens klokke for skrivingen', 1;
  DECLARE @grense bigint = 30000;
  IF DATEDIFF_BIG(millisecond, @klokke, SYSUTCDATETIME()) > @grense
    THROW 51419, N'Det har gått mer enn 30 sekunder siden basen ga tidspunktet', 1;
  DELETE koe.skrivetidspunkt WHERE oekt = @@SPID;

  -- To setninger: siste versjon leses etter at låsen er gitt, så skrivingen det ble ventet på, er med.
  EXEC koe_api.laas_journalen @sak_id;
  DECLARE @siste int = (SELECT MAX(versjon) FROM koe.hendelse WHERE sak_id = @sak_id);
  IF ISNULL(@siste, 0) <> @forventet_versjon
  BEGIN
    DECLARE @konflikt nvarchar(200) = CONCAT(N'Versjonskonflikt: journalen har versjon ', ISNULL(@siste, 0));
    THROW 51409, @konflikt, 1;
  END

  -- Henvisningsraden viser til raden i den andre saken som er skrevet i samme transaksjon
  -- (punkt 2 i anbefalingen 12.12 i #1423, #2998). Den andre saken må være i prosjektet (RV-07).
  IF @event_type = N'henvisning_fra_sak'
  BEGIN
    DECLARE @art nvarchar(4000) = JSON_VALUE(@data, N'$.art'),
            @fra_sak nvarchar(4000) = JSON_VALUE(@data, N'$.fra_sak'),
            @fra_hendelse nvarchar(4000) = JSON_VALUE(@data, N'$.fra_hendelse');
    IF @art IS NULL OR NOT EXISTS (SELECT 1 FROM koe.relasjonsart WHERE art = @art)
      THROW 51422, N'Henvisningen har ingen art fra koe.relasjonsart', 1;
    IF koe.er_uuid(@fra_sak) = 0 OR @fra_sak = @sak_id
      THROW 51422, N'Henvisningen viser ikke til en annen sak', 1;
    IF NOT EXISTS (SELECT 1 FROM koe.sak_metadata WHERE sak_id = @fra_sak AND prosjekt_id = @prosjekt)
      THROW 51403, N'Ukjent sak', 1;
    IF koe.er_uuid(@fra_hendelse) = 0
       OR NOT EXISTS (SELECT 1 FROM koe.hendelse
                       WHERE event_id = @fra_hendelse AND sak_id = @fra_sak AND prosjekt_id = @prosjekt
                         AND transaksjon = CURRENT_TRANSACTION_ID())
      THROW 51422, N'Henvisningen viser ikke til en hendelse skrevet i samme transaksjon', 1;
  END

  -- Sakens første brev fra løsningen gir saken koden og løpenummeret (LV-U88 punkt 7).
  IF NOT EXISTS (SELECT 1 FROM koe.hendelse
                  WHERE sak_id = @sak_id AND prosjekt_id = @prosjekt AND event_type = N'sak_opprettet')
    THROW 51403, N'Ukjent sak', 1;
  DECLARE @kode nvarchar(3);
  DECLARE @foerste_brev bit = CASE
    WHEN @event_type = N'dokument_registrert' AND JSON_PATH_EXISTS(@data, N'$.brevtekst') = 1
         AND NOT EXISTS (SELECT 1 FROM koe.sak_kode WITH (UPDLOCK, HOLDLOCK) WHERE sak_id = @sak_id)
    THEN 1 ELSE 0 END;
  IF @foerste_brev = 0 AND @loepenummer IS NOT NULL
    THROW 51422, N'Løpenummeret gis bare for sakens første brev fra løsningen', 1;
  IF @foerste_brev = 1
  BEGIN
    SET @kode =
      (SELECT t.kode FROM koe.sak_metadata m JOIN koe.sakstype t ON t.sakstype = m.sakstype
        WHERE m.sak_id = @sak_id AND m.prosjekt_id = @prosjekt);
    IF @kode IS NULL
      THROW 51422, N'Sakstypen har ingen kode i koe.sakstype', 1;
    IF @loepenummer IS NULL
      THROW 51422, N'Løpenummeret mangler for sakens første brev fra løsningen', 1;
    DECLARE @neste int;
    EXEC koe.neste_loepenummer @prosjekt, @kode, @neste OUTPUT;
    IF @loepenummer <> @neste
    BEGIN
      DECLARE @tatt nvarchar(200) = CONCAT(N'Løpenummeret er ikke det neste for koden: neste er ', @neste);
      THROW 51411, @tatt, 1;
    END
  END
  IF DATEDIFF_BIG(millisecond, @klokke, SYSUTCDATETIME()) > @grense
    THROW 51419, N'Det har gått mer enn 30 sekunder siden basen ga tidspunktet', 1;

  DECLARE @skriving uniqueidentifier = NEWID();
  EXEC sp_set_session_context N'koe_skriving', @skriving;
  INSERT koe.hendelse (event_id, sak_id, prosjekt_id, event_type, versjon, tidsstempel, aktor_id, aktor_rolle,
                       aktor_team_id, refererer_til_event_id, format, projeksjonsversjon, regelversjon, data,
                       transaksjon, skriving)
  VALUES (@event_id, @sak_id, @prosjekt, @event_type, @forventet_versjon + 1, @tidsstempel, @aktor, @side,
          @team, NULL, @format, @projeksjonsversjon, @regelversjon, @data, CURRENT_TRANSACTION_ID(), @skriving);
  IF @event_type = N'henvisning_fra_sak'
    INSERT koe.sakrelasjon (event_id, sak_id, prosjekt_id, art, fra_sak_id)
    SELECT event_id, sak_id, prosjekt_id, art, fra_sak_id
      FROM koe.sakrelasjon_fra_journalen WHERE event_id = @event_id;
  IF @oppdrag IS NOT NULL
    INSERT koe.leveringsoppdrag (id, prosjekt_id, sak_id, event_id, dokumentnoekkel, innhold, innhold_sha256)
    VALUES (@oppdrag_id, @prosjekt, @sak_id, @event_id, @dokumentnoekkel, @oppdrag, @oppdrag_sha256);
  IF @foerste_brev = 1
    INSERT koe.sak_kode (sak_id, prosjekt_id, kode, loepenummer) VALUES (@sak_id, @prosjekt, @kode, @loepenummer);
  INSERT koe.kvittering (prosjekt_id, aktor_id, kommando_id, kommando_sha256, sak_id, event_id)
  VALUES (@prosjekt, @aktor, @kommando_id, @kommando_sha256, @sak_id, @event_id);
  -- NULL lar tallet stå, for en skriver som ikke har kjernen.
  UPDATE koe.sak_aapen SET aapen = @aapen WHERE sak_id = @sak_id AND aapen <> @aapen;
  -- Delene er skrevet; ingen senere setning i transaksjonen kan legge til flere.
  EXEC sp_set_session_context N'koe_skriving', NULL;
END
GO
