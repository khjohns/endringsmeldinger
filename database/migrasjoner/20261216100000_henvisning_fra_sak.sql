-- Virkning på tvers av saker (#2998, punkt 2–4 i anbefalingen 12.12 i #1423). En handling i én
-- sak skriver en henvisningsrad, `henvisning_fra_sak`, i journalen til saken den rammer, i samme
-- transaksjon. Raden øker saksversjonen der, men er ikke et brev: den får ingen kode, intet
-- løpenummer og intet leveringsoppdrag. Relasjonsprojeksjonen etter B-01 (a), `koe.sakrelasjon`,
-- leses ut av henvisningsradene gjennom `koe.sakrelasjon_fra_journalen`, som også er kilden når
-- den bygges på nytt. Artene står i oppslagstabellen `koe.relasjonsart`, så en ny art er en rad
-- (DL-U16). Navnene er godkjent av oppdragsgiver 16.12 (#2998).

CREATE TABLE koe.relasjonsart (
  art nvarchar(40) NOT NULL CONSTRAINT relasjonsart_pk PRIMARY KEY,
  CONSTRAINT relasjonsart_art_ikke_tom CHECK (DATALENGTH(art) > 0),
  CONSTRAINT relasjonsart_art_form CHECK (NOT art COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^a-z_]%')
);
GO

-- Én rad per henvisningsrad. `sak_id` er saken raden står i, og arten leses fra den mot
-- `fra_sak_id`, saken handlingen ble gjort i. Fremmednøklene holder begge sakene i prosjektet.
CREATE TABLE koe.sakrelasjon (
  event_id nvarchar(36) NOT NULL CONSTRAINT sakrelasjon_pk PRIMARY KEY,
  sak_id nvarchar(36) NOT NULL,
  prosjekt_id nvarchar(100) NOT NULL,
  art nvarchar(40) NOT NULL CONSTRAINT sakrelasjon_relasjonsart FOREIGN KEY REFERENCES koe.relasjonsart (art),
  fra_sak_id nvarchar(36) NOT NULL,
  CONSTRAINT sakrelasjon_annen_sak CHECK (fra_sak_id <> sak_id),
  CONSTRAINT sakrelasjon_art_tegnklasse CHECK (NOT art COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%'),
  CONSTRAINT sakrelasjon_prosjekt_id_tegnklasse
    CHECK (NOT prosjekt_id COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%'),
  CONSTRAINT sakrelasjon_henvisning FOREIGN KEY (event_id, sak_id, prosjekt_id)
    REFERENCES koe.hendelse (event_id, sak_id, prosjekt_id),
  CONSTRAINT sakrelasjon_fra_sak FOREIGN KEY (fra_sak_id, prosjekt_id)
    REFERENCES koe.sak_metadata (sak_id, prosjekt_id)
);
-- EO-U39 punkt 7: en KOE-sak inngår i høyst én endringsordre. Raden skrives først når
-- endringsordren er sendt eller registreringen godkjent (punkt 3 i anbefalingen 12.12).
CREATE UNIQUE INDEX sakrelasjon_hoeyst_en_endringsordre ON koe.sakrelasjon (sak_id)
  WHERE art = N'inngaar_i_endringsordre';
CREATE INDEX sakrelasjon_sak_id ON koe.sakrelasjon (sak_id);
CREATE INDEX sakrelasjon_fra_sak_id ON koe.sakrelasjon (fra_sak_id);
CREATE INDEX sakrelasjon_prosjekt_id ON koe.sakrelasjon (prosjekt_id);
GO

CREATE TRIGGER koe.relasjonsart_uforanderlig ON koe.relasjonsart INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'Relasjonsarten endres og slettes ikke', 1;
END
GO

CREATE TRIGGER koe.sakrelasjon_uforanderlig ON koe.sakrelasjon INSTEAD OF UPDATE, DELETE AS
BEGIN
  SET NOCOUNT ON;
  THROW 51001, N'Relasjonen endres og slettes ikke', 1;
END
GO

-- Projeksjonen slik journalen gir den. Skriveren setter inn fra visningen, og testene
-- sammenlikner tabellen med den.
CREATE VIEW koe.sakrelasjon_fra_journalen AS
SELECT h.event_id, h.sak_id, h.prosjekt_id,
       CAST(JSON_VALUE(h.data, N'$.art') AS nvarchar(40)) AS art,
       CAST(JSON_VALUE(h.data, N'$.fra_sak') AS nvarchar(36)) AS fra_sak_id
  FROM koe.hendelse h
 WHERE h.event_type = N'henvisning_fra_sak';
GO

-- En relasjon godtas bare når den er det henvisningsraden i samme transaksjon og skriving gir.
-- Som `koe.leveringsoppdrag_samme_transaksjon` telles de godkjente radene mot ROWCOUNT_BIG(),
-- fordi radsikkerheten også filtrerer `inserted`.
CREATE TRIGGER koe.sakrelasjon_fra_henvisningen ON koe.sakrelasjon AFTER INSERT AS
BEGIN
  DECLARE @rader bigint = ROWCOUNT_BIG();
  SET NOCOUNT ON;
  IF @rader <> (SELECT COUNT_BIG(*) FROM inserted i
                 WHERE EXISTS (SELECT 1 FROM koe.sakrelasjon_fra_journalen j
                                JOIN koe.hendelse h ON h.event_id = j.event_id
                                WHERE j.event_id = i.event_id AND j.sak_id = i.sak_id
                                  AND j.prosjekt_id = i.prosjekt_id AND j.art = i.art
                                  AND j.fra_sak_id = i.fra_sak_id
                                  AND h.transaksjon = CURRENT_TRANSACTION_ID()
                                  AND h.skriving = TRY_CAST(SESSION_CONTEXT(N'koe_skriving') AS uniqueidentifier)))
    THROW 51002, N'En relasjon kan bare skrives sammen med henvisningsraden', 1;
END
GO

INSERT koe.relasjonsart (art) VALUES (N'inngaar_i_endringsordre');
GO

-- Ingen fremmednøkkel viser til `koe.sakrelasjon`, så vernet stopper TRUNCATE (#582).
ALTER TABLE koe.toemmingsvern ADD
  sakrelasjon_event_id nvarchar(36) NULL
    CONSTRAINT toemmingsvern_sakrelasjon_event_id_form
      CHECK (NOT sakrelasjon_event_id COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%');
GO

ALTER TABLE koe.toemmingsvern ADD CONSTRAINT toemmingsvern_sakrelasjon
  FOREIGN KEY (sakrelasjon_event_id) REFERENCES koe.sakrelasjon (event_id);
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.kontraktsmedlem(prosjekt_id) ON koe.sakrelasjon AFTER INSERT,
  ADD FILTER PREDICATE koe_sikkerhet.sak_synlig(prosjekt_id,sak_id) ON koe.sakrelasjon;
GO

GRANT SELECT ON koe.sakrelasjon TO koe_runtime;
GO

-- Som i `20261215110000_sakstype_og_kodeliste.sql`, med henvisningsraden og relasjonen.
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
  -- Delene er skrevet; ingen senere setning i transaksjonen kan legge til flere.
  EXEC sp_set_session_context N'koe_skriving', NULL;
END
GO
