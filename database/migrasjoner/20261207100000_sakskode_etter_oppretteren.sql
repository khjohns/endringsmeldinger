-- Sakens kode følger parten som opprettet saken, ikke parten som sender det første brevet
-- (LV-U88 punkt 7, KT-U12 punkt 2, #2730). Før fila fikk en KOE-sak koden `eo` når
-- byggherren sendte det første brevet fra løsningen, og forslaget byggherren fikk før det
-- første brevet, var `EO`. Oppretteren er siden på `sak_opprettet`, som bare
-- `koe_api.opprett_sak` skriver.

-- Som i `20261104100000_sakskode.sql`, med koden etter oppretteren. En sak som ikke er
-- lagret ennå, opprettes av parten i konteksten (KT-U11).
CREATE OR ALTER PROCEDURE koe_api.sakskode @sak_id nvarchar(36)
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
  IF EXISTS (SELECT 1 FROM koe.sak_kode WHERE sak_id = @sak_id AND prosjekt_id = @prosjekt)
    SELECT kode, loepenummer, CAST(1 AS bit) AS tildelt
      FROM koe.sak_kode
     WHERE sak_id = @sak_id AND prosjekt_id = @prosjekt;
  ELSE
  BEGIN
    DECLARE @oppretter nvarchar(2) = ISNULL(
      (SELECT aktor_rolle FROM koe.hendelse
        WHERE sak_id = @sak_id AND prosjekt_id = @prosjekt AND event_type = N'sak_opprettet'),
      @side);
    DECLARE @kode nvarchar(3) = IIF(@oppretter = N'TE', N'koe', N'eo');
    SELECT @kode AS kode, 1 + ISNULL(MAX(loepenummer), 0) AS loepenummer, CAST(0 AS bit) AS tildelt
      FROM koe.sak_kode WITH (UPDLOCK, HOLDLOCK)
     WHERE prosjekt_id = @prosjekt AND kode = @kode;
  END
END
GO

-- Som i `20261104100000_sakskode.sql`, med koden etter oppretteren.
CREATE OR ALTER PROCEDURE koe_api.skriv_hendelse
  @sak_id nvarchar(4000), @forventet_versjon int, @event_id nvarchar(4000), @event_type nvarchar(4000),
  @tidsstempel datetime2(3), @format int, @data nvarchar(max),
  @oppdrag_id nvarchar(4000) = NULL, @dokumentnoekkel nvarchar(4000) = NULL,
  @oppdrag nvarchar(max) = NULL, @oppdrag_sha256 nvarchar(4000) = NULL,
  @kommando_id nvarchar(4000), @kommando_sha256 nvarchar(4000),
  @loepenummer int = NULL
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

  DECLARE @siste int = (SELECT MAX(versjon) FROM koe.hendelse WITH (UPDLOCK, HOLDLOCK) WHERE sak_id = @sak_id);
  IF ISNULL(@siste, 0) <> @forventet_versjon
  BEGIN
    DECLARE @konflikt nvarchar(200) = CONCAT(N'Versjonskonflikt: journalen har versjon ', ISNULL(@siste, 0));
    THROW 51409, @konflikt, 1;
  END

  -- Sakens første brev fra løsningen gir saken koden og løpenummeret (LV-U88 punkt 7).
  DECLARE @oppretter nvarchar(2) =
    (SELECT aktor_rolle FROM koe.hendelse
      WHERE sak_id = @sak_id AND prosjekt_id = @prosjekt AND event_type = N'sak_opprettet');
  IF @oppretter IS NULL
    THROW 51403, N'Ukjent sak', 1;
  DECLARE @kode nvarchar(3) = IIF(@oppretter = N'TE', N'koe', N'eo');
  DECLARE @foerste_brev bit = CASE
    WHEN @event_type = N'dokument_registrert' AND JSON_PATH_EXISTS(@data, N'$.brevtekst') = 1
         AND NOT EXISTS (SELECT 1 FROM koe.sak_kode WITH (UPDLOCK, HOLDLOCK) WHERE sak_id = @sak_id)
    THEN 1 ELSE 0 END;
  IF @foerste_brev = 0 AND @loepenummer IS NOT NULL
    THROW 51422, N'Løpenummeret gis bare for sakens første brev fra løsningen', 1;
  IF @foerste_brev = 1
  BEGIN
    IF @loepenummer IS NULL
      THROW 51422, N'Løpenummeret mangler for sakens første brev fra løsningen', 1;
    DECLARE @neste int = 1 + ISNULL(
      (SELECT MAX(loepenummer) FROM koe.sak_kode WITH (UPDLOCK, HOLDLOCK)
        WHERE prosjekt_id = @prosjekt AND kode = @kode), 0);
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
                       aktor_team_id, refererer_til_event_id, format, data, transaksjon, skriving)
  VALUES (@event_id, @sak_id, @prosjekt, @event_type, @forventet_versjon + 1, @tidsstempel, @aktor, @side,
          @team, NULL, @format, @data, CURRENT_TRANSACTION_ID(), @skriving);
  IF @oppdrag IS NOT NULL
    INSERT koe.leveringsoppdrag (id, prosjekt_id, sak_id, event_id, dokumentnoekkel, innhold, innhold_sha256)
    VALUES (@oppdrag_id, @prosjekt, @sak_id, @event_id, @dokumentnoekkel, @oppdrag, @oppdrag_sha256);
  IF @foerste_brev = 1
    INSERT koe.sak_kode (sak_id, prosjekt_id, kode, loepenummer) VALUES (@sak_id, @prosjekt, @kode, @loepenummer);
  INSERT koe.kvittering (prosjekt_id, aktor_id, kommando_id, kommando_sha256, sak_id, event_id)
  VALUES (@prosjekt, @aktor, @kommando_id, @kommando_sha256, @sak_id, @event_id);
  -- Delene er skrevet; ingen senere setning i transaksjonen kan legge til flere.
  EXEC sp_set_session_context N'koe_skriving', NULL;
END
GO
