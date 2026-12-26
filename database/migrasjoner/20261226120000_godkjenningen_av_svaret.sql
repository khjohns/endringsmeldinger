-- Del A av #818 (GFK-U34): godkjenningen av ett svar fra byggherren.
--
-- - Pakken får saksversjonen svaret ble lagt fram på, vedleggene svaret viser til, kommentaren
--   til godkjenneren og stillingen saksbehandleren har oppgitt.
-- - Handlingen får fullmakten godkjenneren bekreftet, brevet godkjenningen sendte, stillingen og
--   grunnen til returen.
-- - Godkjenneren når saken som medlem av et kontraktsteam på byggherrens side (E3 i GFK-U34). Saken,
--   brevene og leveringen har derfor ikke lenger egne regler for en godkjenner uten medlemskap.
--   Pakken er synlig for godkjenneren mens den er åpen, også når et annet team laget den, og med den
--   vedleggene som ikke er sendt ennå.
-- - Om pakken er åpen, står i `koe_sikkerhet.aapen_pakke`.
--
-- Tabellene har ingen rader før denne fila, for ingen inngang har laget en pakke.

ALTER TABLE koe.godkjenningspakke ADD
  saksversjon int NOT NULL CONSTRAINT godkjenningspakke_saksversjon CHECK (saksversjon >= 1),
  vedlegg nvarchar(max) NOT NULL CONSTRAINT godkjenningspakke_vedlegg CHECK (ISJSON(vedlegg, ARRAY) = 1),
  kommentar nvarchar(4000) NULL,
  stilling nvarchar(100) NULL;

ALTER TABLE koe.godkjenningshandling ADD
  fullmakt nvarchar(20) NULL CONSTRAINT godkjenningshandling_fullmakt
    CHECK (fullmakt IN (N'beloep', N'ubegrenset') AND DATALENGTH(fullmakt) = DATALENGTH(RTRIM(fullmakt))),
  fullmakt_beloep decimal(15, 2) NULL CONSTRAINT godkjenningshandling_fullmakt_beloep CHECK (fullmakt_beloep >= 0),
  stilling nvarchar(100) NULL,
  grunn nvarchar(20) NULL CONSTRAINT godkjenningshandling_grunn
    CHECK (grunn IN (N'endres', N'fullmakt') AND DATALENGTH(grunn) = DATALENGTH(RTRIM(grunn))),
  event_id nvarchar(36) NULL
    CONSTRAINT godkjenningshandling_hendelse FOREIGN KEY REFERENCES koe.hendelse (event_id);
GO

ALTER TABLE koe.godkjenningshandling ADD
  CONSTRAINT godkjenningshandling_fullmakt_tegnklasse
    CHECK (NOT fullmakt COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%'),
  CONSTRAINT godkjenningshandling_grunn_tegnklasse
    CHECK (NOT grunn COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%'),
  CONSTRAINT godkjenningshandling_event_id_tegnklasse
    CHECK (NOT event_id COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%'),
  -- Uten den bekreftede fullmakten og det sendte brevet finnes ingen godkjenning (GFK-U34 punkt 4, GFK-U7).
  CONSTRAINT godkjenningshandling_godkjent
    CHECK ((handling = N'godkjent' AND fullmakt IS NOT NULL AND event_id IS NOT NULL)
           OR (handling <> N'godkjent' AND fullmakt IS NULL AND event_id IS NULL)),
  CONSTRAINT godkjenningshandling_bekreftet_beloep
    CHECK ((fullmakt = N'beloep' AND fullmakt_beloep IS NOT NULL)
           OR (ISNULL(fullmakt, N'') <> N'beloep' AND fullmakt_beloep IS NULL)),
  -- Kommentaren er påkrevd, unntatt når godkjenneren mangler fullmakten (U-14 i BF-56).
  CONSTRAINT godkjenningshandling_returnert
    CHECK ((handling = N'returnert' AND grunn IS NOT NULL AND (grunn = N'fullmakt' OR begrunnelse IS NOT NULL))
           OR (handling <> N'returnert' AND grunn IS NULL));
GO

-- Reglene leser godkjenningstabellene, og SQL Server avviser en ny funksjon når filteret på tabellen
-- viser tilbake til den samme regelen. Filtrene slipper derfor ingen gjennom mens funksjonene lages.
CREATE FUNCTION koe_sikkerhet.stengt_underveis(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE @prosjekt_id IS NULL AND @prosjekt_id IS NOT NULL;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.stengt_underveis(prosjekt_id) ON koe.godkjenningshandling;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.stengt_underveis(prosjekt_id) ON koe.godkjenningshandling AFTER INSERT;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.stengt_underveis(prosjekt_id) ON koe.godkjenningspakke;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.stengt_underveis(prosjekt_id) ON koe.godkjenningssteg;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.stengt_underveis(prosjekt_id) ON koe.vedlegg;
GO

-- Saken, brevene og leveringen leses av medlemmene med siden eller leserollen (DL-U15, E3 i GFK-U34).
CREATE FUNCTION koe_sikkerhet.slipper_medlem_eller_grenseoppslag(@prosjekt_id nvarchar(100))
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.medlem_eller_grenseoppslag(@prosjekt_id)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_medlem_eller_grenseoppslag(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_medlem_eller_grenseoppslag(@prosjekt_id) = 1;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_medlem_eller_grenseoppslag(prosjekt_id) ON koe.sak_metadata;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_medlem(prosjekt_id) ON koe.hendelse;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_medlem(prosjekt_id) ON koe.sak_kode;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_medlem(prosjekt_id) ON koe.sakrelasjon;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_jobbkjoerer_eller_medlem(prosjekt_id) ON koe.jobb;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_jobbkjoerer_eller_medlem(prosjekt_id) ON koe.leveringsoppdrag;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_jobbkjoerer_eller_medlem(prosjekt_id) ON koe.leveringskvittering;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_jobbkjoerer_eller_medlem(prosjekt_id) ON koe.vedleggskvittering;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_jobbkjoerer_eller_medlem(prosjekt_id) ON koe.brevdokument;
GO

DROP FUNCTION koe_sikkerhet.predikat_sak_synlig_eller_grenseoppslag;
DROP FUNCTION koe_sikkerhet.slipper_sak_synlig_eller_grenseoppslag;
DROP FUNCTION koe_sikkerhet.sak_synlig_eller_grenseoppslag;
DROP FUNCTION koe_sikkerhet.predikat_sak_synlig;
DROP FUNCTION koe_sikkerhet.slipper_sak_synlig;
DROP FUNCTION koe_sikkerhet.sak_synlig;
DROP FUNCTION koe_sikkerhet.predikat_leveringskvittering_synlig;
DROP FUNCTION koe_sikkerhet.slipper_leveringskvittering_synlig;
DROP FUNCTION koe_sikkerhet.leveringskvittering_synlig;
DROP FUNCTION koe_sikkerhet.predikat_oppdrag_synlig;
DROP FUNCTION koe_sikkerhet.slipper_oppdrag_synlig;
DROP FUNCTION koe_sikkerhet.oppdrag_synlig;
DROP FUNCTION koe_sikkerhet.predikat_vedlegg_synlig_for_godkjenner;
DROP FUNCTION koe_sikkerhet.slipper_vedlegg_synlig_for_godkjenner;
DROP FUNCTION koe_sikkerhet.vedlegg_synlig_for_godkjenner;
DROP FUNCTION koe_sikkerhet.godkjenner_i_sak;
DROP FUNCTION koe_sikkerhet.predikat_handling_synlig_eller_oppslag;
DROP FUNCTION koe_sikkerhet.slipper_handling_synlig_eller_oppslag;
DROP FUNCTION koe_sikkerhet.handling_synlig_eller_oppslag;
DROP FUNCTION koe_sikkerhet.handling_synlig;
DROP FUNCTION koe_sikkerhet.predikat_pakke_synlig_eller_oppslag;
DROP FUNCTION koe_sikkerhet.slipper_pakke_synlig_eller_oppslag;
DROP FUNCTION koe_sikkerhet.pakke_synlig_eller_oppslag;
DROP FUNCTION koe_sikkerhet.pakke_synlig;
DROP FUNCTION koe_sikkerhet.godkjenner;
DROP FUNCTION koe_sikkerhet.predikat_handling_skriver;
DROP FUNCTION koe_sikkerhet.slipper_handling_skriver;
DROP FUNCTION koe_sikkerhet.handling_skriver;
DROP FUNCTION koe_sikkerhet.godkjennerside;
GO

-- Steget pakken venter på. Pakken er åpen til den er godkjent, returnert eller trukket.
CREATE FUNCTION koe_sikkerhet.aapen_pakke(@pakke_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT s.pakke_id, s.prosjekt_id, s.aktor_team_id, s.steg, s.godkjenner_id
  FROM koe.godkjenningssteg s
 WHERE s.pakke_id = @pakke_id
   AND NOT EXISTS (SELECT 1 FROM koe.godkjenningshandling h WHERE h.pakke_id = s.pakke_id);
GO

-- Aktøren i konteksten er på byggherrens side i et av kontraktsteamene (GFK-U34 punkt 3). At siden er
-- en av kontraktens sider, prøver `kontraktsmedlem` (#829 punkt 1).
CREATE FUNCTION koe_sikkerhet.paa_byggherrens_side(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT m.tilgang
  FROM koe_sikkerhet.aktivt_kontraktsmedlem(@prosjekt_id) m
 WHERE TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000)) = N'BH';
GO

-- Aktøren i konteksten er godkjenneren i den åpne pakken.
CREATE FUNCTION koe_sikkerhet.godkjenner(@prosjekt_id nvarchar(100), @pakke_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT b.tilgang
  FROM koe_sikkerhet.aapen_pakke(@pakke_id) p
 CROSS APPLY koe_sikkerhet.paa_byggherrens_side(p.prosjekt_id) b
 WHERE p.prosjekt_id = @prosjekt_id
   AND p.godkjenner_id = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier);
GO

-- Pakken og steget: teamet som laget pakken, og godkjenneren mens den er åpen.
CREATE FUNCTION koe_sikkerhet.pakke_synlig(
  @prosjekt_id nvarchar(100), @aktor_team_id nvarchar(32), @pakke_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.notat_synlig(@prosjekt_id, @aktor_team_id)
UNION ALL
SELECT tilgang FROM koe_sikkerhet.godkjenner(@prosjekt_id, @pakke_id);
GO

CREATE FUNCTION koe_sikkerhet.pakke_synlig_eller_oppslag(
  @prosjekt_id nvarchar(100), @aktor_team_id nvarchar(32), @pakke_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.pakke_synlig(@prosjekt_id, @aktor_team_id, @pakke_id)
UNION ALL
SELECT tilgang FROM koe_sikkerhet.godkjenneroppslag(@prosjekt_id);
GO

CREATE FUNCTION koe_sikkerhet.slipper_pakke_synlig_eller_oppslag(
  @prosjekt_id nvarchar(100), @aktor_team_id nvarchar(32), @pakke_id uniqueidentifier)
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.pakke_synlig_eller_oppslag(@prosjekt_id, @aktor_team_id, @pakke_id)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_pakke_synlig_eller_oppslag(
  @prosjekt_id nvarchar(100), @aktor_team_id nvarchar(32), @pakke_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_pakke_synlig_eller_oppslag(@prosjekt_id, @aktor_team_id, @pakke_id) = 1;
GO

-- Handlingene: teamet som laget pakken, og aktørens egen handling på byggherrens side, også når
-- pakken er lukket (GFK-U9) og når kontrakten er inaktiv (DL-U17 punkt 10).
CREATE FUNCTION koe_sikkerhet.handling_synlig(
  @prosjekt_id nvarchar(100), @aktor_team_id nvarchar(32), @aktor_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.notat_synlig(@prosjekt_id, @aktor_team_id)
UNION ALL
SELECT tilgang FROM koe_sikkerhet.kontraktsmedlem(@prosjekt_id)
 WHERE @aktor_id = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)
   AND TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000)) = N'BH'
UNION ALL
SELECT tilgang FROM koe_sikkerhet.godkjenneroppslag(@prosjekt_id);
GO

CREATE FUNCTION koe_sikkerhet.slipper_handling_synlig(
  @prosjekt_id nvarchar(100), @aktor_team_id nvarchar(32), @aktor_id uniqueidentifier)
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.handling_synlig(@prosjekt_id, @aktor_team_id, @aktor_id)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_handling_synlig(
  @prosjekt_id nvarchar(100), @aktor_team_id nvarchar(32), @aktor_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_handling_synlig(@prosjekt_id, @aktor_team_id, @aktor_id) = 1;
GO

-- Godkjenningen og returen er godkjennerens, og trekkingen er teamets. Handlingen har teamet til
-- pakken, også når godkjenneren er i et annet team. Prosedyren prøver at pakken er åpen.
CREATE FUNCTION koe_sikkerhet.handling_skriver(
  @prosjekt_id nvarchar(100), @pakke_id uniqueidentifier, @handling nvarchar(20),
  @aktor_id uniqueidentifier, @aktor_rolle nvarchar(2), @aktor_team_id nvarchar(32))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.skriver(@prosjekt_id, @aktor_id, @aktor_rolle, @aktor_team_id, 1)
 WHERE @handling = N'trukket'
UNION ALL
SELECT b.tilgang
  FROM koe.godkjenningssteg s
 CROSS APPLY koe_sikkerhet.paa_byggherrens_side(s.prosjekt_id) b
 WHERE @handling IN (N'godkjent', N'returnert')
   AND s.pakke_id = @pakke_id
   AND s.prosjekt_id = @prosjekt_id
   AND s.aktor_team_id = @aktor_team_id
   AND s.godkjenner_id = @aktor_id
   AND @aktor_id = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)
   AND @aktor_rolle = N'BH';
GO

CREATE FUNCTION koe_sikkerhet.slipper_handling_skriver(
  @prosjekt_id nvarchar(100), @pakke_id uniqueidentifier, @handling nvarchar(20),
  @aktor_id uniqueidentifier, @aktor_rolle nvarchar(2), @aktor_team_id nvarchar(32))
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.handling_skriver(@prosjekt_id, @pakke_id, @handling, @aktor_id, @aktor_rolle, @aktor_team_id)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_handling_skriver(
  @prosjekt_id nvarchar(100), @pakke_id uniqueidentifier, @handling nvarchar(20),
  @aktor_id uniqueidentifier, @aktor_rolle nvarchar(2), @aktor_team_id nvarchar(32))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_handling_skriver(@prosjekt_id, @pakke_id, @handling, @aktor_id, @aktor_rolle, @aktor_team_id) = 1;
GO

-- Et vedlegg som ikke er sendt, er teamets. Godkjenneren ser det mens svaret som viser til det, er
-- til godkjenning (D-7 i BF-56).
CREATE FUNCTION koe_sikkerhet.vedlegg_synlig_eller_til_godkjenning(
  @prosjekt_id nvarchar(100), @lastet_opp_team nvarchar(32), @bundet_av_event_id nvarchar(36),
  @sak_id nvarchar(36), @vedlegg_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.vedlegg_synlig(@prosjekt_id, @lastet_opp_team, @bundet_av_event_id)
UNION ALL
SELECT g.tilgang
  FROM koe.godkjenningspakke p
 CROSS APPLY koe_sikkerhet.godkjenner(p.prosjekt_id, p.pakke_id) g
 WHERE @bundet_av_event_id IS NULL
   AND p.sak_id = @sak_id
   AND p.prosjekt_id = @prosjekt_id
   AND p.aktor_team_id = @lastet_opp_team
   AND EXISTS (SELECT 1 FROM OPENJSON(p.vedlegg) v WHERE TRY_CAST(v.value AS uniqueidentifier) = @vedlegg_id);
GO

CREATE FUNCTION koe_sikkerhet.slipper_vedlegg_synlig_eller_til_godkjenning(
  @prosjekt_id nvarchar(100), @lastet_opp_team nvarchar(32), @bundet_av_event_id nvarchar(36),
  @sak_id nvarchar(36), @vedlegg_id uniqueidentifier)
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.vedlegg_synlig_eller_til_godkjenning(@prosjekt_id, @lastet_opp_team, @bundet_av_event_id, @sak_id, @vedlegg_id)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_vedlegg_synlig_eller_til_godkjenning(
  @prosjekt_id nvarchar(100), @lastet_opp_team nvarchar(32), @bundet_av_event_id nvarchar(36),
  @sak_id nvarchar(36), @vedlegg_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_vedlegg_synlig_eller_til_godkjenning(@prosjekt_id, @lastet_opp_team, @bundet_av_event_id, @sak_id, @vedlegg_id) = 1;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_handling_skriver(
    prosjekt_id, pakke_id, handling, aktor_id, aktor_rolle, aktor_team_id)
  ON koe.godkjenningshandling AFTER INSERT;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_handling_synlig(prosjekt_id, aktor_team_id, aktor_id)
  ON koe.godkjenningshandling;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_pakke_synlig_eller_oppslag(prosjekt_id, aktor_team_id, pakke_id)
  ON koe.godkjenningssteg;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_pakke_synlig_eller_oppslag(prosjekt_id, aktor_team_id, pakke_id)
  ON koe.godkjenningspakke;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_vedlegg_synlig_eller_til_godkjenning(
    prosjekt_id, lastet_opp_team, bundet_av_event_id, sak_id, vedlegg_id)
  ON koe.vedlegg;
GO

DROP FUNCTION koe_sikkerhet.stengt_underveis;
GO
