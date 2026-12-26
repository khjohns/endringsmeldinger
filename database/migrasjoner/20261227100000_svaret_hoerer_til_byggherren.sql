-- Et svar som er lagt fram til godkjenning, hører til byggherren og ikke til ett team (GFK-U48).
--
-- - Pakken, steget og handlingen leses av alle på byggherrens side, også av en som er med i flere av
--   byggherrens team.
-- - Alle på byggherrens side kan legge fram svaret og trekke det.
-- - Steget og handlingen har ikke lenger teamet. Pakken har teamet til saksbehandleren når det er
--   entydig, for vedleggene i svaret er fortsatt teamets til svaret er sendt.
-- - De interne notatene følger teamet som før.

-- Aktøren i konteksten er på byggherrens side i et av kontraktsteamene, også når kontrakten er inaktiv.
CREATE FUNCTION koe_sikkerhet.leser_for_byggherren(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT m.tilgang
  FROM koe_sikkerhet.kontraktsmedlem(@prosjekt_id) m
 WHERE TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000)) = N'BH';
GO

CREATE FUNCTION koe_sikkerhet.svar_synlig(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.leser_for_byggherren(@prosjekt_id)
UNION ALL
SELECT tilgang FROM koe_sikkerhet.godkjenneroppslag(@prosjekt_id);
GO

CREATE FUNCTION koe_sikkerhet.slipper_svar_synlig(@prosjekt_id nvarchar(100))
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.svar_synlig(@prosjekt_id)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_svar_synlig(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_svar_synlig(@prosjekt_id) = 1;
GO

CREATE FUNCTION koe_sikkerhet.slipper_paa_byggherrens_side(@prosjekt_id nvarchar(100))
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.paa_byggherrens_side(@prosjekt_id)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_paa_byggherrens_side(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_paa_byggherrens_side(@prosjekt_id) = 1;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_svar_synlig(prosjekt_id) ON koe.godkjenningspakke;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_svar_synlig(prosjekt_id) ON koe.godkjenningssteg;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_svar_synlig(prosjekt_id) ON koe.godkjenningshandling;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_paa_byggherrens_side(prosjekt_id)
  ON koe.godkjenningssteg AFTER INSERT;
GO

-- Reglene for handlingen og vedleggene leser steget, og regelen for pakken leser teamet. Kolonnene
-- endres, så reglene slipper ingen gjennom til de nye er på plass.
CREATE FUNCTION koe_sikkerhet.stengt_underveis(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE @prosjekt_id IS NULL AND @prosjekt_id IS NOT NULL;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.stengt_underveis(prosjekt_id) ON koe.godkjenningshandling AFTER INSERT;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.stengt_underveis(prosjekt_id) ON koe.godkjenningspakke AFTER INSERT;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.stengt_underveis(prosjekt_id) ON koe.vedlegg;
GO

DROP FUNCTION koe_sikkerhet.predikat_vedlegg_synlig_eller_til_godkjenning;
DROP FUNCTION koe_sikkerhet.slipper_vedlegg_synlig_eller_til_godkjenning;
DROP FUNCTION koe_sikkerhet.vedlegg_synlig_eller_til_godkjenning;
DROP FUNCTION koe_sikkerhet.predikat_handling_skriver;
DROP FUNCTION koe_sikkerhet.slipper_handling_skriver;
DROP FUNCTION koe_sikkerhet.handling_skriver;
DROP FUNCTION koe_sikkerhet.predikat_handling_synlig;
DROP FUNCTION koe_sikkerhet.slipper_handling_synlig;
DROP FUNCTION koe_sikkerhet.handling_synlig;
DROP FUNCTION koe_sikkerhet.predikat_pakke_synlig_eller_oppslag;
DROP FUNCTION koe_sikkerhet.slipper_pakke_synlig_eller_oppslag;
DROP FUNCTION koe_sikkerhet.pakke_synlig_eller_oppslag;
DROP FUNCTION koe_sikkerhet.pakke_synlig;
DROP FUNCTION koe_sikkerhet.godkjenner;
DROP FUNCTION koe_sikkerhet.aapen_pakke;
GO

ALTER TABLE koe.godkjenningssteg DROP CONSTRAINT godkjenningssteg_pakke, godkjenningssteg_team_form;
ALTER TABLE koe.godkjenningshandling DROP CONSTRAINT godkjenningshandling_pakke, godkjenningshandling_team_form;
ALTER TABLE koe.godkjenningspakke DROP CONSTRAINT godkjenningspakke_omfang;
GO

ALTER TABLE koe.godkjenningssteg DROP COLUMN aktor_team_id;
ALTER TABLE koe.godkjenningshandling DROP COLUMN aktor_team_id;
ALTER TABLE koe.godkjenningspakke ALTER COLUMN aktor_team_id nvarchar(32) NULL;
GO

ALTER TABLE koe.godkjenningspakke ADD CONSTRAINT godkjenningspakke_omfang UNIQUE (pakke_id, prosjekt_id);
GO

ALTER TABLE koe.godkjenningssteg ADD CONSTRAINT godkjenningssteg_pakke
  FOREIGN KEY (pakke_id, prosjekt_id) REFERENCES koe.godkjenningspakke (pakke_id, prosjekt_id);
ALTER TABLE koe.godkjenningshandling ADD CONSTRAINT godkjenningshandling_pakke
  FOREIGN KEY (pakke_id, prosjekt_id) REFERENCES koe.godkjenningspakke (pakke_id, prosjekt_id);
GO

-- Pakken har teamet i konteksten, eller ingen når aktøren er med i flere av byggherrens team.
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_skriver(prosjekt_id, aktor_id, aktor_rolle, aktor_team_id, 0)
  ON koe.godkjenningspakke AFTER INSERT;
GO

-- Steget pakken venter på. Pakken er åpen til den er godkjent, returnert eller trukket.
CREATE FUNCTION koe_sikkerhet.aapen_pakke(@pakke_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT s.pakke_id, s.prosjekt_id, s.steg, s.godkjenner_id
  FROM koe.godkjenningssteg s
 WHERE s.pakke_id = @pakke_id
   AND NOT EXISTS (SELECT 1 FROM koe.godkjenningshandling h WHERE h.pakke_id = s.pakke_id);
GO

-- Godkjenningen og returen er godkjennerens. Alle på byggherrens side kan trekke svaret. Prosedyren
-- prøver at pakken er åpen.
CREATE FUNCTION koe_sikkerhet.handling_skriver(
  @prosjekt_id nvarchar(100), @pakke_id uniqueidentifier, @handling nvarchar(20),
  @aktor_id uniqueidentifier, @aktor_rolle nvarchar(2))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT b.tilgang
  FROM koe.godkjenningssteg s
 CROSS APPLY koe_sikkerhet.paa_byggherrens_side(s.prosjekt_id) b
 WHERE s.pakke_id = @pakke_id
   AND s.prosjekt_id = @prosjekt_id
   AND (@handling = N'trukket' OR (@handling IN (N'godkjent', N'returnert') AND s.godkjenner_id = @aktor_id))
   AND @aktor_id = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)
   AND @aktor_rolle = N'BH';
GO

CREATE FUNCTION koe_sikkerhet.slipper_handling_skriver(
  @prosjekt_id nvarchar(100), @pakke_id uniqueidentifier, @handling nvarchar(20),
  @aktor_id uniqueidentifier, @aktor_rolle nvarchar(2))
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.handling_skriver(@prosjekt_id, @pakke_id, @handling, @aktor_id, @aktor_rolle)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_handling_skriver(
  @prosjekt_id nvarchar(100), @pakke_id uniqueidentifier, @handling nvarchar(20),
  @aktor_id uniqueidentifier, @aktor_rolle nvarchar(2))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_handling_skriver(@prosjekt_id, @pakke_id, @handling, @aktor_id, @aktor_rolle) = 1;
GO

-- Et vedlegg som ikke er sendt, er teamets. Alle på byggherrens side ser det mens svaret som viser
-- til det, venter på godkjenning (D-7 i BF-56, GFK-U48). Teamet er med, så en pakke bare kan vise
-- vedleggene til teamet som la den fram.
CREATE FUNCTION koe_sikkerhet.vedlegg_synlig_eller_til_godkjenning(
  @prosjekt_id nvarchar(100), @lastet_opp_team nvarchar(32), @bundet_av_event_id nvarchar(36),
  @sak_id nvarchar(36), @vedlegg_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.vedlegg_synlig(@prosjekt_id, @lastet_opp_team, @bundet_av_event_id)
UNION ALL
SELECT b.tilgang
  FROM koe.godkjenningspakke p
 CROSS APPLY koe_sikkerhet.aapen_pakke(p.pakke_id) a
 CROSS APPLY koe_sikkerhet.leser_for_byggherren(p.prosjekt_id) b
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
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_handling_skriver(prosjekt_id, pakke_id, handling, aktor_id, aktor_rolle)
  ON koe.godkjenningshandling AFTER INSERT;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_vedlegg_synlig_eller_til_godkjenning(
    prosjekt_id, lastet_opp_team, bundet_av_event_id, sak_id, vedlegg_id)
  ON koe.vedlegg;
GO

DROP FUNCTION koe_sikkerhet.stengt_underveis;
GO
