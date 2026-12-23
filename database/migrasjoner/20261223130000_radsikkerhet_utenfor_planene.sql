-- #3373: reglene i radsikkerheten er de samme, men oppslagene deres bygges ikke lenger inn i
-- planen for hver spørring.
--
-- - `koe_sikkerhet.slipper_<regel>` kaller regelen og svarer 1 eller 0. `INLINE = OFF` holder
--   den utenfor planene. Den får én egen plan, som alle spørringene deler.
-- - `koe_sikkerhet.predikat_<regel>` er tabellfunksjonen et predikat må være.
-- - Hvert predikat i `koe_sikkerhet.tilgang` byttes på plass, ett per sats (#3357), så ingen
--   tabell står uten predikat underveis.
-- - Filtrene på godkjenningstabellene slipper ingen gjennom mens funksjonene lages. Reglene leser
--   de tabellene, og SQL Server avviser en ny funksjon når filteret på tabellen viser tilbake
--   til den samme regelen.
--
-- Skal en regel endres, tas policyen, predikatet og `slipper_<regel>` ned først, for alle tre
-- er bundet til hverandre. En ny regel i policyen får det samme paret.

CREATE FUNCTION koe_sikkerhet.stengt_underveis(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE @prosjekt_id IS NULL AND @prosjekt_id IS NOT NULL;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.stengt_underveis(prosjekt_id) ON koe.godkjenningshandling;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.stengt_underveis(prosjekt_id) ON koe.godkjenningspakke;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.stengt_underveis(prosjekt_id) ON koe.godkjenningssteg;
GO

CREATE FUNCTION koe_sikkerhet.slipper_aktivt_kontraktsmedlem(@prosjekt_id nvarchar(100))
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.aktivt_kontraktsmedlem(@prosjekt_id)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_aktivt_kontraktsmedlem(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_aktivt_kontraktsmedlem(@prosjekt_id) = 1;
GO

CREATE FUNCTION koe_sikkerhet.slipper_egen_brevlesing(@prosjekt_id nvarchar(100), @aktor_id uniqueidentifier)
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.egen_brevlesing(@prosjekt_id, @aktor_id)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_egen_brevlesing(@prosjekt_id nvarchar(100), @aktor_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_egen_brevlesing(@prosjekt_id, @aktor_id) = 1;
GO

CREATE FUNCTION koe_sikkerhet.slipper_handling_skriver(
  @prosjekt_id nvarchar(100), @pakke_id uniqueidentifier, @steg tinyint,
  @aktor_id uniqueidentifier, @aktor_rolle nvarchar(2), @aktor_team_id nvarchar(32))
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.handling_skriver(@prosjekt_id, @pakke_id, @steg, @aktor_id, @aktor_rolle, @aktor_team_id)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_handling_skriver(
  @prosjekt_id nvarchar(100), @pakke_id uniqueidentifier, @steg tinyint,
  @aktor_id uniqueidentifier, @aktor_rolle nvarchar(2), @aktor_team_id nvarchar(32))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_handling_skriver(@prosjekt_id, @pakke_id, @steg, @aktor_id, @aktor_rolle, @aktor_team_id) = 1;
GO

CREATE FUNCTION koe_sikkerhet.slipper_handling_synlig_eller_oppslag(
  @prosjekt_id nvarchar(100), @aktor_team_id nvarchar(32), @pakke_id uniqueidentifier,
  @aktor_id uniqueidentifier)
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.handling_synlig_eller_oppslag(@prosjekt_id, @aktor_team_id, @pakke_id, @aktor_id)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_handling_synlig_eller_oppslag(
  @prosjekt_id nvarchar(100), @aktor_team_id nvarchar(32), @pakke_id uniqueidentifier,
  @aktor_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_handling_synlig_eller_oppslag(@prosjekt_id, @aktor_team_id, @pakke_id, @aktor_id) = 1;
GO

CREATE FUNCTION koe_sikkerhet.slipper_hendelse_skriver(
  @prosjekt_id nvarchar(100), @aktor_id uniqueidentifier, @aktor_rolle nvarchar(2),
  @aktor_team_id nvarchar(32), @event_type nvarchar(100), @data nvarchar(max))
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.hendelse_skriver(@prosjekt_id, @aktor_id, @aktor_rolle, @aktor_team_id, @event_type, @data)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_hendelse_skriver(
  @prosjekt_id nvarchar(100), @aktor_id uniqueidentifier, @aktor_rolle nvarchar(2),
  @aktor_team_id nvarchar(32), @event_type nvarchar(100), @data nvarchar(max))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_hendelse_skriver(@prosjekt_id, @aktor_id, @aktor_rolle, @aktor_team_id, @event_type, @data) = 1;
GO

CREATE FUNCTION koe_sikkerhet.slipper_jobbkjoerer(@prosjekt_id nvarchar(100))
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.jobbkjoerer(@prosjekt_id)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_jobbkjoerer(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_jobbkjoerer(@prosjekt_id) = 1;
GO

CREATE FUNCTION koe_sikkerhet.slipper_jobbkjoerer_eller_kontraktsmedlem(@prosjekt_id nvarchar(100))
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.jobbkjoerer_eller_kontraktsmedlem(@prosjekt_id)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_jobbkjoerer_eller_kontraktsmedlem(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_jobbkjoerer_eller_kontraktsmedlem(@prosjekt_id) = 1;
GO

CREATE FUNCTION koe_sikkerhet.slipper_jobbkjoerer_eller_medlem(@prosjekt_id nvarchar(100))
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.jobbkjoerer_eller_medlem(@prosjekt_id)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_jobbkjoerer_eller_medlem(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_jobbkjoerer_eller_medlem(@prosjekt_id) = 1;
GO

CREATE FUNCTION koe_sikkerhet.slipper_kontraktsmedlem(@prosjekt_id nvarchar(100))
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.kontraktsmedlem(@prosjekt_id)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_kontraktsmedlem(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_kontraktsmedlem(@prosjekt_id) = 1;
GO

CREATE FUNCTION koe_sikkerhet.slipper_leveringskvittering_synlig(
  @prosjekt_id nvarchar(100), @leveringsoppdrag_id uniqueidentifier)
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.leveringskvittering_synlig(@prosjekt_id, @leveringsoppdrag_id)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_leveringskvittering_synlig(
  @prosjekt_id nvarchar(100), @leveringsoppdrag_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_leveringskvittering_synlig(@prosjekt_id, @leveringsoppdrag_id) = 1;
GO

CREATE FUNCTION koe_sikkerhet.slipper_medlem(@prosjekt_id nvarchar(100))
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.medlem(@prosjekt_id)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_medlem(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_medlem(@prosjekt_id) = 1;
GO

CREATE FUNCTION koe_sikkerhet.slipper_medlem_grenseoppslag_eller_innboksoppslag(@prosjekt_id nvarchar(100))
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.medlem_grenseoppslag_eller_innboksoppslag(@prosjekt_id)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_medlem_grenseoppslag_eller_innboksoppslag(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_medlem_grenseoppslag_eller_innboksoppslag(@prosjekt_id) = 1;
GO

CREATE FUNCTION koe_sikkerhet.slipper_notat_synlig(@prosjekt_id nvarchar(100), @aktor_team_id nvarchar(32))
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.notat_synlig(@prosjekt_id, @aktor_team_id)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_notat_synlig(@prosjekt_id nvarchar(100), @aktor_team_id nvarchar(32))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_notat_synlig(@prosjekt_id, @aktor_team_id) = 1;
GO

CREATE FUNCTION koe_sikkerhet.slipper_oppdrag_synlig(@prosjekt_id nvarchar(100), @sak_id nvarchar(36))
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.oppdrag_synlig(@prosjekt_id, @sak_id)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_oppdrag_synlig(@prosjekt_id nvarchar(100), @sak_id nvarchar(36))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_oppdrag_synlig(@prosjekt_id, @sak_id) = 1;
GO

CREATE FUNCTION koe_sikkerhet.slipper_oppretter(@prosjekt_id nvarchar(100), @created_by uniqueidentifier)
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.oppretter(@prosjekt_id, @created_by)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_oppretter(@prosjekt_id nvarchar(100), @created_by uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_oppretter(@prosjekt_id, @created_by) = 1;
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

CREATE FUNCTION koe_sikkerhet.slipper_sak_synlig(@prosjekt_id nvarchar(100), @sak_id nvarchar(36))
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.sak_synlig(@prosjekt_id, @sak_id)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_sak_synlig(@prosjekt_id nvarchar(100), @sak_id nvarchar(36))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_sak_synlig(@prosjekt_id, @sak_id) = 1;
GO

CREATE FUNCTION koe_sikkerhet.slipper_sak_synlig_eller_grenseoppslag(@prosjekt_id nvarchar(100), @sak_id nvarchar(36))
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.sak_synlig_eller_grenseoppslag(@prosjekt_id, @sak_id)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_sak_synlig_eller_grenseoppslag(@prosjekt_id nvarchar(100), @sak_id nvarchar(36))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_sak_synlig_eller_grenseoppslag(@prosjekt_id, @sak_id) = 1;
GO

CREATE FUNCTION koe_sikkerhet.slipper_skriver(
  @prosjekt_id nvarchar(100), @aktor_id uniqueidentifier, @aktor_rolle nvarchar(2),
  @aktor_team_id nvarchar(32), @team_kreves bit)
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.skriver(@prosjekt_id, @aktor_id, @aktor_rolle, @aktor_team_id, @team_kreves)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_skriver(
  @prosjekt_id nvarchar(100), @aktor_id uniqueidentifier, @aktor_rolle nvarchar(2),
  @aktor_team_id nvarchar(32), @team_kreves bit)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_skriver(@prosjekt_id, @aktor_id, @aktor_rolle, @aktor_team_id, @team_kreves) = 1;
GO

CREATE FUNCTION koe_sikkerhet.slipper_skriver_ogsaa_inaktiv(
  @prosjekt_id nvarchar(100), @aktor_id uniqueidentifier, @aktor_rolle nvarchar(2),
  @aktor_team_id nvarchar(32), @team_kreves bit)
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.skriver_ogsaa_inaktiv(@prosjekt_id, @aktor_id, @aktor_rolle, @aktor_team_id, @team_kreves)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_skriver_ogsaa_inaktiv(
  @prosjekt_id nvarchar(100), @aktor_id uniqueidentifier, @aktor_rolle nvarchar(2),
  @aktor_team_id nvarchar(32), @team_kreves bit)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_skriver_ogsaa_inaktiv(@prosjekt_id, @aktor_id, @aktor_rolle, @aktor_team_id, @team_kreves) = 1;
GO

CREATE FUNCTION koe_sikkerhet.slipper_teamet_i_aktivt_prosjekt(@prosjekt_id nvarchar(100), @aktor_team_id nvarchar(32))
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.teamet_i_aktivt_prosjekt(@prosjekt_id, @aktor_team_id)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_teamet_i_aktivt_prosjekt(@prosjekt_id nvarchar(100), @aktor_team_id nvarchar(32))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_teamet_i_aktivt_prosjekt(@prosjekt_id, @aktor_team_id) = 1;
GO

CREATE FUNCTION koe_sikkerhet.slipper_vedlegg_synlig_for_godkjenner(
  @prosjekt_id nvarchar(100), @lastet_opp_team nvarchar(32),
  @bundet_av_event_id nvarchar(36), @sak_id nvarchar(36))
RETURNS bit WITH SCHEMABINDING, INLINE = OFF AS
BEGIN
  RETURN IIF(EXISTS (SELECT 1 FROM koe_sikkerhet.vedlegg_synlig_for_godkjenner(@prosjekt_id, @lastet_opp_team, @bundet_av_event_id, @sak_id)), 1, 0);
END;
GO

CREATE FUNCTION koe_sikkerhet.predikat_vedlegg_synlig_for_godkjenner(
  @prosjekt_id nvarchar(100), @lastet_opp_team nvarchar(32),
  @bundet_av_event_id nvarchar(36), @sak_id nvarchar(36))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE koe_sikkerhet.slipper_vedlegg_synlig_for_godkjenner(@prosjekt_id, @lastet_opp_team, @bundet_av_event_id, @sak_id) = 1;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_leveringskvittering_synlig(prosjekt_id, leveringsoppdrag_id)
  ON koe.brevdokument;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_jobbkjoerer(prosjekt_id)
  ON koe.brevdokument AFTER INSERT;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_egen_brevlesing(prosjekt_id, aktor_id)
  ON koe.brevlesing;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_egen_brevlesing(prosjekt_id, aktor_id)
  ON koe.brevlesing AFTER INSERT;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_handling_synlig_eller_oppslag(prosjekt_id, aktor_team_id, pakke_id, aktor_id)
  ON koe.godkjenningshandling;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_handling_skriver(prosjekt_id, pakke_id, steg, aktor_id, aktor_rolle, aktor_team_id)
  ON koe.godkjenningshandling AFTER INSERT;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_pakke_synlig_eller_oppslag(prosjekt_id, aktor_team_id, pakke_id)
  ON koe.godkjenningspakke;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_skriver(prosjekt_id, aktor_id, aktor_rolle, aktor_team_id, 1)
  ON koe.godkjenningspakke AFTER INSERT;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_pakke_synlig_eller_oppslag(prosjekt_id, aktor_team_id, pakke_id)
  ON koe.godkjenningssteg;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_teamet_i_aktivt_prosjekt(prosjekt_id, aktor_team_id)
  ON koe.godkjenningssteg AFTER INSERT;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_sak_synlig(prosjekt_id, sak_id)
  ON koe.hendelse;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_hendelse_skriver(prosjekt_id, aktor_id, aktor_rolle, aktor_team_id, event_type, data)
  ON koe.hendelse AFTER INSERT;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_oppdrag_synlig(prosjekt_id, sak_id)
  ON koe.jobb;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_jobbkjoerer_eller_kontraktsmedlem(prosjekt_id)
  ON koe.jobb AFTER INSERT;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_jobbkjoerer(prosjekt_id)
  ON koe.jobb AFTER UPDATE;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_medlem(prosjekt_id)
  ON koe.kjernebuffer;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_kontraktsmedlem(prosjekt_id)
  ON koe.kjernebuffer AFTER INSERT;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_kontraktsmedlem(prosjekt_id)
  ON koe.kjernebuffer AFTER UPDATE;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_medlem_grenseoppslag_eller_innboksoppslag(prosjekt_id)
  ON koe.kvittering;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_kontraktsmedlem(prosjekt_id)
  ON koe.kvittering AFTER INSERT;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_leveringskvittering_synlig(prosjekt_id, leveringsoppdrag_id)
  ON koe.leveringskvittering;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_jobbkjoerer(prosjekt_id)
  ON koe.leveringskvittering AFTER INSERT;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_oppdrag_synlig(prosjekt_id, sak_id)
  ON koe.leveringsoppdrag;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_kontraktsmedlem(prosjekt_id)
  ON koe.leveringsoppdrag AFTER INSERT;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_notat_synlig(prosjekt_id, aktor_team_id)
  ON koe.notat;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_skriver(prosjekt_id, aktor_id, aktor_rolle, aktor_team_id, 1)
  ON koe.notat AFTER INSERT;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_skriver(prosjekt_id, aktor_id, aktor_rolle, aktor_team_id, 1)
  ON koe.notat AFTER UPDATE;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_skriver(prosjekt_id, aktor_id, aktor_rolle, aktor_team_id, 1)
  ON koe.notat BEFORE DELETE;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_skriver(prosjekt_id, aktor_id, aktor_rolle, aktor_team_id, 1)
  ON koe.notat BEFORE UPDATE;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_jobbkjoerer_eller_medlem(prosjekt_id)
  ON koe.sak_catenda_topic;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_jobbkjoerer(prosjekt_id)
  ON koe.sak_catenda_topic AFTER INSERT;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_sak_synlig(prosjekt_id, sak_id)
  ON koe.sak_kode;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_kontraktsmedlem(prosjekt_id)
  ON koe.sak_kode AFTER INSERT;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_sak_synlig_eller_grenseoppslag(prosjekt_id, sak_id)
  ON koe.sak_metadata;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_oppretter(prosjekt_id, created_by)
  ON koe.sak_metadata AFTER INSERT;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_sak_synlig(prosjekt_id, sak_id)
  ON koe.sakrelasjon;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_aktivt_kontraktsmedlem(prosjekt_id)
  ON koe.sakrelasjon AFTER INSERT;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_vedlegg_synlig_for_godkjenner(prosjekt_id, lastet_opp_team, bundet_av_event_id, sak_id)
  ON koe.vedlegg;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_skriver_ogsaa_inaktiv(prosjekt_id, lastet_opp_av, lastet_opp_side, lastet_opp_team, 1)
  ON koe.vedlegg AFTER INSERT;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_notat_synlig(prosjekt_id, lastet_opp_team)
  ON koe.vedlegg BEFORE DELETE;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_notat_synlig(prosjekt_id, lastet_opp_team)
  ON koe.vedlegg_uten_sak;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_skriver(prosjekt_id, lastet_opp_av, lastet_opp_side, lastet_opp_team, 1)
  ON koe.vedlegg_uten_sak AFTER INSERT;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_teamet_i_aktivt_prosjekt(prosjekt_id, lastet_opp_team)
  ON koe.vedlegg_uten_sak BEFORE DELETE;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER FILTER PREDICATE koe_sikkerhet.predikat_leveringskvittering_synlig(prosjekt_id, leveringsoppdrag_id)
  ON koe.vedleggskvittering;
GO

ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ALTER BLOCK PREDICATE koe_sikkerhet.predikat_jobbkjoerer(prosjekt_id)
  ON koe.vedleggskvittering AFTER INSERT;
GO

DROP FUNCTION koe_sikkerhet.stengt_underveis;
GO
