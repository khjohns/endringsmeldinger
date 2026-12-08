-- Arbeidsvalget 08.12 i #2765, rad 1 og 2: «Er prosjektet aktivt» og «er aktøren medlem av
-- prosjektet» har ett hjem hver, `koe_sikkerhet.aktivt_prosjekt` og
-- `koe_sikkerhet.aktivt_medlemskap`. Predikatene i `koe_sikkerhet` og oppslagene i `koe_api`
-- som spurte selv, leser dem. Et aktivt prosjekt krever både `koe.projects.is_active` og en
-- aktiv kobling i `koe.catenda_project_configs`, og et medlemskap rollen `admin` eller `member`.
-- Webhooken og jobbene leser fortsatt bare koblingen (#1210).
--
-- Policyen binder predikatene, og predikatene binder hverandre, så policyen og alle
-- funksjonene i `koe_sikkerhet` tas ned og legges på igjen. Funksjonene som ikke er nevnt
-- over, og predikatene på tabellene, er som i katalogen før denne fila.

DROP SECURITY POLICY koe_sikkerhet.tilgang;
GO
DROP FUNCTION koe_sikkerhet.vedlegg_synlig_for_godkjenner;
DROP FUNCTION koe_sikkerhet.vedlegg_synlig;
DROP FUNCTION koe_sikkerhet.sak_synlig_eller_grenseoppslag;
DROP FUNCTION koe_sikkerhet.sak_synlig;
DROP FUNCTION koe_sikkerhet.pakke_synlig_eller_oppslag;
DROP FUNCTION koe_sikkerhet.oppretter;
DROP FUNCTION koe_sikkerhet.oppdrag_synlig;
DROP FUNCTION koe_sikkerhet.medlem_grenseoppslag_eller_innboksoppslag;
DROP FUNCTION koe_sikkerhet.medlem_eller_grenseoppslag;
DROP FUNCTION koe_sikkerhet.leveringskvittering_synlig;
DROP FUNCTION koe_sikkerhet.jobbkjoerer_eller_medlem;
DROP FUNCTION koe_sikkerhet.jobbkjoerer_eller_kontraktsmedlem;
DROP FUNCTION koe_sikkerhet.jobbkjoerer;
DROP FUNCTION koe_sikkerhet.innboksoppslag;
DROP FUNCTION koe_sikkerhet.handling_synlig_eller_oppslag;
DROP FUNCTION koe_sikkerhet.handling_synlig;
DROP FUNCTION koe_sikkerhet.pakke_synlig;
DROP FUNCTION koe_sikkerhet.notat_synlig;
DROP FUNCTION koe_sikkerhet.handling_skriver;
DROP FUNCTION koe_sikkerhet.skriver;
DROP FUNCTION koe_sikkerhet.grenseoppslag;
DROP FUNCTION koe_sikkerhet.godkjenneroppslag;
DROP FUNCTION koe_sikkerhet.godkjenner_i_sak;
DROP FUNCTION koe_sikkerhet.godkjenner;
DROP FUNCTION koe_sikkerhet.egen_brevlesing;
DROP FUNCTION koe_sikkerhet.medlem;
DROP FUNCTION koe_sikkerhet.kontraktsmedlem;
GO

-- Prosjektet er aktivt: raden i `koe.projects` og koblingen til Catenda er begge aktive
-- (arbeidsvalget 08.12 i #2765). Hvert predikat og oppslag som spør om prosjektet er aktivt,
-- leser det her. Webhooken og jobbene leser bare koblingen (#1210).
CREATE FUNCTION koe_sikkerhet.aktivt_prosjekt(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS aktivt
  FROM koe.projects p
 WHERE p.id = @prosjekt_id
   AND p.is_active = 1
   AND EXISTS (SELECT 1 FROM koe.catenda_project_configs c
                WHERE c.internal_project_id = p.id AND c.is_active = 1);
GO

-- Aktørens aktive medlemskap i et aktivt prosjekt, med en rolle som gir tilgang
-- (arbeidsvalget 08.12 i #2765). Hvert predikat og oppslag som spør om aktøren er medlem,
-- leser det her; leserollen og kontraktsteamet prøver kalleren.
CREATE FUNCTION koe_sikkerhet.aktivt_medlemskap(@prosjekt_id nvarchar(100), @aktor_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT m.project_id, m.user_id, m.role, m.viewer_override, m.catenda_subject
  FROM koe.app_project_memberships m
 WHERE m.project_id = @prosjekt_id
   AND m.user_id = @aktor_id
   AND m.active = 1
   AND m.role IN (N'admin', N'member')
   AND EXISTS (SELECT 1 FROM koe_sikkerhet.aktivt_prosjekt(m.project_id));
GO

CREATE FUNCTION koe_sikkerhet.kontraktsmedlem(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang
  FROM koe_sikkerhet.aktivt_medlemskap(@prosjekt_id, TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)) m
 WHERE m.project_id = @prosjekt_id
   AND m.project_id = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000))
   AND DATALENGTH(m.project_id) = DATALENGTH(TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000)))
   AND m.viewer_override = 0
   AND TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) = CURRENT_TRANSACTION_ID()
   AND EXISTS (
     SELECT 1 FROM koe.catenda_contract_teams t
      WHERE t.internal_project_id = m.project_id
        AND t.contract_role = TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000))
        AND DATALENGTH(t.contract_role) = DATALENGTH(TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000)))
        AND ((t.team_id = TRY_CAST(SESSION_CONTEXT(N'koe_team') AS nvarchar(4000))
              AND DATALENGTH(t.team_id) = DATALENGTH(TRY_CAST(SESSION_CONTEXT(N'koe_team') AS nvarchar(4000))))
             OR SESSION_CONTEXT(N'koe_team') IS NULL));
GO

CREATE FUNCTION koe_sikkerhet.medlem(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.kontraktsmedlem(@prosjekt_id)
UNION ALL
SELECT 1 AS tilgang
  FROM koe_sikkerhet.aktivt_medlemskap(@prosjekt_id, TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)) m
 WHERE m.project_id = @prosjekt_id
   AND m.project_id = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000))
   AND DATALENGTH(m.project_id) = DATALENGTH(TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000)))
   AND m.viewer_override = 1
   AND TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) = CURRENT_TRANSACTION_ID();
GO

CREATE FUNCTION koe_sikkerhet.egen_brevlesing(
  @prosjekt_id nvarchar(100), @aktor_id uniqueidentifier
)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.medlem(@prosjekt_id)
 WHERE @aktor_id = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier);
GO

-- Aktøren i konteksten er godkjenner i et steg i den åpne pakken i prosjektet.
CREATE FUNCTION koe_sikkerhet.godkjenner(@prosjekt_id nvarchar(100), @pakke_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang
  FROM koe.godkjenningssteg s
  CROSS APPLY koe_sikkerhet.aktivt_prosjekt(s.prosjekt_id) p
 WHERE s.pakke_id = @pakke_id
   AND s.prosjekt_id = @prosjekt_id
   AND s.prosjekt_id = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000))
   AND DATALENGTH(s.prosjekt_id) = DATALENGTH(TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000)))
   AND s.godkjenner_id = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)
   AND TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) = CURRENT_TRANSACTION_ID()
   AND (SESSION_CONTEXT(N'koe_side') IS NULL
        OR (TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000)) = N'BH'
            AND DATALENGTH(TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000))) = 4))
   AND NOT EXISTS (SELECT 1 FROM koe.godkjenningshandling h
                    WHERE h.pakke_id = s.pakke_id AND h.handling <> N'godkjent')
   AND EXISTS (SELECT 1 FROM koe.godkjenningssteg u
                WHERE u.pakke_id = s.pakke_id
                  AND NOT EXISTS (SELECT 1 FROM koe.godkjenningshandling h
                                   WHERE h.pakke_id = u.pakke_id AND h.steg = u.steg AND h.handling = N'godkjent'));
GO

-- Aktøren i konteksten er godkjenner i en åpen pakke i saken, som i `sak_synlig`.
CREATE FUNCTION koe_sikkerhet.godkjenner_i_sak(@prosjekt_id nvarchar(100), @sak_id nvarchar(36))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT g.tilgang
  FROM koe.godkjenningspakke p
 CROSS APPLY koe_sikkerhet.godkjenner(p.prosjekt_id, p.pakke_id) g
 WHERE p.sak_id = @sak_id
   AND DATALENGTH(p.sak_id) = DATALENGTH(@sak_id)
   AND p.prosjekt_id = @prosjekt_id;
GO

-- Brukeren bak `koe_api.ventende_pakker`, og bare for en pakke i et aktivt prosjekt.
CREATE FUNCTION koe_sikkerhet.godkjenneroppslag(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang
  FROM koe_sikkerhet.aktivt_prosjekt(@prosjekt_id) p
 WHERE USER_NAME() = N'koe_godkjenneroppslag';
GO

CREATE FUNCTION koe_sikkerhet.grenseoppslag(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang
  FROM koe_sikkerhet.aktivt_medlemskap(@prosjekt_id, TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)) m
 WHERE USER_NAME() = N'koe_grenseoppslag'
   AND m.project_id = @prosjekt_id
   AND m.project_id = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000))
   AND DATALENGTH(m.project_id) = DATALENGTH(TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000)))
   AND TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) = CURRENT_TRANSACTION_ID();
GO

CREATE FUNCTION koe_sikkerhet.skriver(
  @prosjekt_id nvarchar(100), @aktor_id uniqueidentifier, @aktor_rolle nvarchar(2),
  @aktor_team_id nvarchar(32), @team_kreves bit)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang
  FROM koe_sikkerhet.aktivt_medlemskap(@prosjekt_id, TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)) m
  JOIN koe.catenda_contract_teams t ON t.internal_project_id = m.project_id
 WHERE m.project_id = @prosjekt_id
   AND m.project_id = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000))
   AND DATALENGTH(m.project_id) = DATALENGTH(TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000)))
   AND m.user_id = @aktor_id
   AND m.viewer_override = 0
   AND t.contract_role = @aktor_rolle
   AND t.contract_role = TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000))
   AND DATALENGTH(t.contract_role) = DATALENGTH(TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000)))
   AND ((t.team_id = @aktor_team_id
         AND t.team_id = TRY_CAST(SESSION_CONTEXT(N'koe_team') AS nvarchar(4000))
         AND DATALENGTH(t.team_id) = DATALENGTH(TRY_CAST(SESSION_CONTEXT(N'koe_team') AS nvarchar(4000))))
        OR (@aktor_team_id IS NULL AND SESSION_CONTEXT(N'koe_team') IS NULL AND @team_kreves = 0))
   AND TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) = CURRENT_TRANSACTION_ID();
GO

-- En godkjenning eller retur fra godkjenneren i steget. Trekkingen er teamets: den har
-- ikke noe steg, så den slipper bare gjennom `skriver`.
CREATE FUNCTION koe_sikkerhet.handling_skriver(
  @prosjekt_id nvarchar(100), @pakke_id uniqueidentifier, @steg tinyint,
  @aktor_id uniqueidentifier, @aktor_rolle nvarchar(2), @aktor_team_id nvarchar(32))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.skriver(@prosjekt_id, @aktor_id, @aktor_rolle, @aktor_team_id, 1)
UNION ALL
SELECT 1 AS tilgang
  FROM koe.godkjenningssteg s
  CROSS APPLY koe_sikkerhet.aktivt_prosjekt(s.prosjekt_id) p
 WHERE s.pakke_id = @pakke_id
   AND s.steg = @steg
   AND s.godkjenner_id = @aktor_id
   AND s.aktor_team_id = @aktor_team_id
   AND s.prosjekt_id = @prosjekt_id
   AND s.prosjekt_id = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000))
   AND DATALENGTH(s.prosjekt_id) = DATALENGTH(TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000)))
   AND @aktor_id = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)
   AND @aktor_rolle = N'BH'
   AND TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) = CURRENT_TRANSACTION_ID()
   AND (SESSION_CONTEXT(N'koe_side') IS NULL
        OR (TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000)) = N'BH'
            AND DATALENGTH(TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000))) = 4));
GO

CREATE FUNCTION koe_sikkerhet.notat_synlig(@prosjekt_id nvarchar(100), @aktor_team_id nvarchar(32))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang
  FROM koe_sikkerhet.aktivt_medlemskap(@prosjekt_id, TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)) m
  JOIN koe.catenda_contract_teams t ON t.internal_project_id = m.project_id
 WHERE m.project_id = @prosjekt_id
   AND m.project_id = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000))
   AND DATALENGTH(m.project_id) = DATALENGTH(TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000)))
   AND m.viewer_override = 0
   AND t.team_id = @aktor_team_id
   AND t.team_id = TRY_CAST(SESSION_CONTEXT(N'koe_team') AS nvarchar(4000))
   AND DATALENGTH(t.team_id) = DATALENGTH(TRY_CAST(SESSION_CONTEXT(N'koe_team') AS nvarchar(4000)))
   AND t.contract_role = TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000))
   AND DATALENGTH(t.contract_role) = DATALENGTH(TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000)))
   AND TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) = CURRENT_TRANSACTION_ID();
GO

-- Pakken og stegene: teamet som laget pakken, og godkjenneren mens pakken er åpen.
CREATE FUNCTION koe_sikkerhet.pakke_synlig(
  @prosjekt_id nvarchar(100), @aktor_team_id nvarchar(32), @pakke_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.notat_synlig(@prosjekt_id, @aktor_team_id)
UNION ALL
SELECT tilgang FROM koe_sikkerhet.godkjenner(@prosjekt_id, @pakke_id);
GO

-- Handlingene: som pakken, og godkjennerens egen handling også etter at pakken er lukket,
-- i et aktivt prosjekt og ikke på entreprenørsiden.
CREATE FUNCTION koe_sikkerhet.handling_synlig(
  @prosjekt_id nvarchar(100), @aktor_team_id nvarchar(32), @pakke_id uniqueidentifier,
  @aktor_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.pakke_synlig(@prosjekt_id, @aktor_team_id, @pakke_id)
UNION ALL
SELECT 1 AS tilgang
  FROM koe_sikkerhet.aktivt_prosjekt(@prosjekt_id) p
 WHERE @aktor_id = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)
   AND @prosjekt_id = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000))
   AND DATALENGTH(@prosjekt_id) = DATALENGTH(TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000)))
   AND TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) = CURRENT_TRANSACTION_ID()
   AND (SESSION_CONTEXT(N'koe_side') IS NULL
        OR (TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000)) = N'BH'
            AND DATALENGTH(TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000))) = 4));
GO

CREATE FUNCTION koe_sikkerhet.handling_synlig_eller_oppslag(
  @prosjekt_id nvarchar(100), @aktor_team_id nvarchar(32), @pakke_id uniqueidentifier,
  @aktor_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.handling_synlig(@prosjekt_id, @aktor_team_id, @pakke_id, @aktor_id)
UNION ALL
SELECT tilgang FROM koe_sikkerhet.godkjenneroppslag(@prosjekt_id);
GO

CREATE FUNCTION koe_sikkerhet.innboksoppslag(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE USER_NAME() = N'koe_innboksoppslag';
GO

CREATE FUNCTION koe_sikkerhet.jobbkjoerer(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang WHERE USER_NAME() = N'koe_jobbkjoerer' AND @prosjekt_id IS NOT NULL;
GO

-- Jobben legges inn av opprettelsen, med siden i konteksten, og av kjøreveien.
CREATE FUNCTION koe_sikkerhet.jobbkjoerer_eller_kontraktsmedlem(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.jobbkjoerer(@prosjekt_id)
UNION ALL
SELECT tilgang FROM koe_sikkerhet.kontraktsmedlem(@prosjekt_id);
GO

-- Som i `20261018100000_jobber.sql`.
CREATE FUNCTION koe_sikkerhet.jobbkjoerer_eller_medlem(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.jobbkjoerer(@prosjekt_id)
UNION ALL
SELECT tilgang FROM koe_sikkerhet.medlem(@prosjekt_id);
GO

CREATE FUNCTION koe_sikkerhet.leveringskvittering_synlig(
  @prosjekt_id nvarchar(100), @leveringsoppdrag_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.jobbkjoerer_eller_medlem(@prosjekt_id)
UNION ALL
SELECT g.tilgang
  FROM koe.leveringsoppdrag o
 CROSS APPLY koe_sikkerhet.godkjenner_i_sak(o.prosjekt_id, o.sak_id) g
 WHERE o.id = @leveringsoppdrag_id
   AND o.prosjekt_id = @prosjekt_id;
GO

CREATE FUNCTION koe_sikkerhet.medlem_eller_grenseoppslag(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.medlem(@prosjekt_id)
UNION ALL
SELECT tilgang FROM koe_sikkerhet.grenseoppslag(@prosjekt_id);
GO

CREATE FUNCTION koe_sikkerhet.medlem_grenseoppslag_eller_innboksoppslag(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.medlem_eller_grenseoppslag(@prosjekt_id)
UNION ALL
SELECT tilgang FROM koe_sikkerhet.innboksoppslag(@prosjekt_id);
GO

CREATE FUNCTION koe_sikkerhet.oppdrag_synlig(@prosjekt_id nvarchar(100), @sak_id nvarchar(36))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.jobbkjoerer_eller_medlem(@prosjekt_id)
UNION ALL
SELECT tilgang FROM koe_sikkerhet.godkjenner_i_sak(@prosjekt_id, @sak_id);
GO

CREATE FUNCTION koe_sikkerhet.oppretter(@prosjekt_id nvarchar(100), @created_by uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang
  FROM koe_sikkerhet.aktivt_medlemskap(@prosjekt_id, TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)) m
  JOIN koe.catenda_contract_teams t ON t.internal_project_id = m.project_id
 WHERE m.project_id = @prosjekt_id
   AND m.project_id = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000))
   AND DATALENGTH(m.project_id) = DATALENGTH(TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000)))
   AND m.user_id = @created_by
   AND m.viewer_override = 0
   AND t.contract_role = TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000))
   AND DATALENGTH(t.contract_role) = DATALENGTH(TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000)))
   AND ((t.team_id = TRY_CAST(SESSION_CONTEXT(N'koe_team') AS nvarchar(4000))
         AND DATALENGTH(t.team_id) = DATALENGTH(TRY_CAST(SESSION_CONTEXT(N'koe_team') AS nvarchar(4000))))
        OR SESSION_CONTEXT(N'koe_team') IS NULL)
   AND TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) = CURRENT_TRANSACTION_ID();
GO

CREATE FUNCTION koe_sikkerhet.pakke_synlig_eller_oppslag(
  @prosjekt_id nvarchar(100), @aktor_team_id nvarchar(32), @pakke_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.pakke_synlig(@prosjekt_id, @aktor_team_id, @pakke_id)
UNION ALL
SELECT tilgang FROM koe_sikkerhet.godkjenneroppslag(@prosjekt_id);
GO

-- Som i `20261020190000_godkjenner_tilgang.sql`.
CREATE FUNCTION koe_sikkerhet.sak_synlig(@prosjekt_id nvarchar(100), @sak_id nvarchar(36))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.medlem(@prosjekt_id)
UNION ALL
SELECT g.tilgang
  FROM koe.godkjenningspakke p
 CROSS APPLY koe_sikkerhet.godkjenner(p.prosjekt_id, p.pakke_id) g
 WHERE p.sak_id = @sak_id
   AND DATALENGTH(p.sak_id) = DATALENGTH(@sak_id)
   AND p.prosjekt_id = @prosjekt_id;
GO

CREATE FUNCTION koe_sikkerhet.sak_synlig_eller_grenseoppslag(@prosjekt_id nvarchar(100), @sak_id nvarchar(36))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.sak_synlig(@prosjekt_id, @sak_id)
UNION ALL
SELECT tilgang FROM koe_sikkerhet.grenseoppslag(@prosjekt_id);
GO

-- Som i `20261018193000_vedlegg.sql`, med `kontraktsmedlem` for et bundet vedlegg.
CREATE FUNCTION koe_sikkerhet.vedlegg_synlig(
  @prosjekt_id nvarchar(100), @lastet_opp_team nvarchar(32), @bundet_av_event_id nvarchar(36))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.notat_synlig(@prosjekt_id, @lastet_opp_team)
UNION ALL
SELECT tilgang FROM koe_sikkerhet.kontraktsmedlem(@prosjekt_id)
 WHERE @bundet_av_event_id IS NOT NULL
UNION ALL
SELECT tilgang FROM koe_sikkerhet.jobbkjoerer(@prosjekt_id) WHERE @bundet_av_event_id IS NOT NULL;
GO

-- Bare et vedlegg som er bundet til en hendelse, er sendt; utkastene er teamets.
CREATE FUNCTION koe_sikkerhet.vedlegg_synlig_for_godkjenner(
  @prosjekt_id nvarchar(100), @lastet_opp_team nvarchar(32), @bundet_av_event_id nvarchar(36),
  @sak_id nvarchar(36))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.vedlegg_synlig(@prosjekt_id, @lastet_opp_team, @bundet_av_event_id)
UNION ALL
SELECT tilgang FROM koe_sikkerhet.godkjenner_i_sak(@prosjekt_id, @sak_id)
 WHERE @bundet_av_event_id IS NOT NULL;
GO

CREATE SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.jobbkjoerer(prosjekt_id) ON koe.brevdokument AFTER INSERT,
  ADD FILTER PREDICATE koe_sikkerhet.jobbkjoerer_eller_medlem(prosjekt_id) ON koe.brevdokument,
  ADD BLOCK PREDICATE koe_sikkerhet.egen_brevlesing(prosjekt_id,aktor_id) ON koe.brevlesing AFTER INSERT,
  ADD FILTER PREDICATE koe_sikkerhet.egen_brevlesing(prosjekt_id,aktor_id) ON koe.brevlesing,
  ADD BLOCK PREDICATE koe_sikkerhet.handling_skriver(prosjekt_id,pakke_id,steg,aktor_id,aktor_rolle,aktor_team_id) ON koe.godkjenningshandling AFTER INSERT,
  ADD FILTER PREDICATE koe_sikkerhet.handling_synlig_eller_oppslag(prosjekt_id,aktor_team_id,pakke_id,aktor_id) ON koe.godkjenningshandling,
  ADD BLOCK PREDICATE koe_sikkerhet.skriver(prosjekt_id,aktor_id,aktor_rolle,aktor_team_id,(1)) ON koe.godkjenningspakke AFTER INSERT,
  ADD FILTER PREDICATE koe_sikkerhet.pakke_synlig_eller_oppslag(prosjekt_id,aktor_team_id,pakke_id) ON koe.godkjenningspakke,
  ADD BLOCK PREDICATE koe_sikkerhet.notat_synlig(prosjekt_id,aktor_team_id) ON koe.godkjenningssteg AFTER INSERT,
  ADD FILTER PREDICATE koe_sikkerhet.pakke_synlig_eller_oppslag(prosjekt_id,aktor_team_id,pakke_id) ON koe.godkjenningssteg,
  ADD BLOCK PREDICATE koe_sikkerhet.skriver(prosjekt_id,aktor_id,aktor_rolle,aktor_team_id,(0)) ON koe.hendelse AFTER INSERT,
  ADD FILTER PREDICATE koe_sikkerhet.sak_synlig(prosjekt_id,sak_id) ON koe.hendelse,
  ADD BLOCK PREDICATE koe_sikkerhet.jobbkjoerer_eller_kontraktsmedlem(prosjekt_id) ON koe.jobb AFTER INSERT,
  ADD BLOCK PREDICATE koe_sikkerhet.jobbkjoerer(prosjekt_id) ON koe.jobb AFTER UPDATE,
  ADD FILTER PREDICATE koe_sikkerhet.oppdrag_synlig(prosjekt_id,sak_id) ON koe.jobb,
  ADD BLOCK PREDICATE koe_sikkerhet.kontraktsmedlem(prosjekt_id) ON koe.kjernebuffer AFTER INSERT,
  ADD BLOCK PREDICATE koe_sikkerhet.kontraktsmedlem(prosjekt_id) ON koe.kjernebuffer AFTER UPDATE,
  ADD FILTER PREDICATE koe_sikkerhet.medlem(prosjekt_id) ON koe.kjernebuffer,
  ADD BLOCK PREDICATE koe_sikkerhet.kontraktsmedlem(prosjekt_id) ON koe.kvittering AFTER INSERT,
  ADD FILTER PREDICATE koe_sikkerhet.medlem_grenseoppslag_eller_innboksoppslag(prosjekt_id) ON koe.kvittering,
  ADD BLOCK PREDICATE koe_sikkerhet.jobbkjoerer(prosjekt_id) ON koe.leveringskvittering AFTER INSERT,
  ADD FILTER PREDICATE koe_sikkerhet.leveringskvittering_synlig(prosjekt_id,leveringsoppdrag_id) ON koe.leveringskvittering,
  ADD BLOCK PREDICATE koe_sikkerhet.kontraktsmedlem(prosjekt_id) ON koe.leveringsoppdrag AFTER INSERT,
  ADD FILTER PREDICATE koe_sikkerhet.oppdrag_synlig(prosjekt_id,sak_id) ON koe.leveringsoppdrag,
  ADD BLOCK PREDICATE koe_sikkerhet.skriver(prosjekt_id,aktor_id,aktor_rolle,aktor_team_id,(1)) ON koe.notat AFTER INSERT,
  ADD BLOCK PREDICATE koe_sikkerhet.skriver(prosjekt_id,aktor_id,aktor_rolle,aktor_team_id,(1)) ON koe.notat AFTER UPDATE,
  ADD BLOCK PREDICATE koe_sikkerhet.skriver(prosjekt_id,aktor_id,aktor_rolle,aktor_team_id,(1)) ON koe.notat BEFORE DELETE,
  ADD BLOCK PREDICATE koe_sikkerhet.skriver(prosjekt_id,aktor_id,aktor_rolle,aktor_team_id,(1)) ON koe.notat BEFORE UPDATE,
  ADD FILTER PREDICATE koe_sikkerhet.notat_synlig(prosjekt_id,aktor_team_id) ON koe.notat,
  ADD BLOCK PREDICATE koe_sikkerhet.jobbkjoerer(prosjekt_id) ON koe.sak_catenda_topic AFTER INSERT,
  ADD FILTER PREDICATE koe_sikkerhet.jobbkjoerer_eller_medlem(prosjekt_id) ON koe.sak_catenda_topic,
  ADD BLOCK PREDICATE koe_sikkerhet.kontraktsmedlem(prosjekt_id) ON koe.sak_kode AFTER INSERT,
  ADD FILTER PREDICATE koe_sikkerhet.sak_synlig(prosjekt_id,sak_id) ON koe.sak_kode,
  ADD BLOCK PREDICATE koe_sikkerhet.oppretter(prosjekt_id,created_by) ON koe.sak_metadata AFTER INSERT,
  ADD FILTER PREDICATE koe_sikkerhet.sak_synlig_eller_grenseoppslag(prosjekt_id,sak_id) ON koe.sak_metadata,
  ADD BLOCK PREDICATE koe_sikkerhet.skriver(prosjekt_id,lastet_opp_av,lastet_opp_side,lastet_opp_team,(1)) ON koe.vedlegg AFTER INSERT,
  ADD BLOCK PREDICATE koe_sikkerhet.notat_synlig(prosjekt_id,lastet_opp_team) ON koe.vedlegg BEFORE DELETE,
  ADD FILTER PREDICATE koe_sikkerhet.vedlegg_synlig_for_godkjenner(prosjekt_id,lastet_opp_team,bundet_av_event_id,sak_id) ON koe.vedlegg,
  ADD BLOCK PREDICATE koe_sikkerhet.skriver(prosjekt_id,lastet_opp_av,lastet_opp_side,lastet_opp_team,(1)) ON koe.vedlegg_uten_sak AFTER INSERT,
  ADD BLOCK PREDICATE koe_sikkerhet.notat_synlig(prosjekt_id,lastet_opp_team) ON koe.vedlegg_uten_sak BEFORE DELETE,
  ADD FILTER PREDICATE koe_sikkerhet.notat_synlig(prosjekt_id,lastet_opp_team) ON koe.vedlegg_uten_sak,
  ADD BLOCK PREDICATE koe_sikkerhet.jobbkjoerer(prosjekt_id) ON koe.vedleggskvittering AFTER INSERT,
  ADD FILTER PREDICATE koe_sikkerhet.jobbkjoerer_eller_medlem(prosjekt_id) ON koe.vedleggskvittering
  WITH (STATE = ON, SCHEMABINDING = ON);
GO

-- Tilgangsoppslagene for `server/autorisasjon.ts` (#658). Kjøretiden har ingen
-- rett på koblingen, medlemskapet eller kontraktsteamene; de tre prosedyrene
-- under leser dem gjennom eierskapskjeden. Hver tar prosjektet som parameter og
-- leser bare det prosjektet. Medlemskapet og kontraktsteamene leses bare for
-- aktøren som spør. Om saken er i prosjektet, leser serveren i `koe.sak_metadata`
-- under radsikkerheten, med aktøren og prosjektet i konteksten.
--
-- Prosjekt-ID-en kontrolleres som i `koe_api.medlemsliste_alder` (52043):
-- sammenlikningen i SQL Server ser bort fra mellomrom til slutt, så `p1 ` ville
-- ellers truffet `p1`.

-- Catenda-prosjektet et prosjekt er koblet til, når koblingen er aktiv
-- (`require_project_access` i `lib/auth/project_access.py`).
CREATE OR ALTER PROCEDURE koe_api.prosjektkobling
  @prosjekt nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  IF @prosjekt IS NULL OR LEN(@prosjekt) = 0 OR DATALENGTH(@prosjekt) > 200
     OR DATALENGTH(@prosjekt) <> DATALENGTH(RTRIM(@prosjekt))
    THROW 52043, N'Prosjekt-ID-en er tom, for lang eller har mellomrom til slutt', 1;
  SELECT catenda_project_id AS catenda_prosjekt
    FROM koe.catenda_project_configs
   WHERE internal_project_id = @prosjekt AND is_active = 1
     AND EXISTS (SELECT 1 FROM koe_sikkerhet.aktivt_prosjekt(@prosjekt));
END
GO

-- Aktørens aktive medlemskap i prosjektet. Et inaktivt medlemskap gir ingen rad.
CREATE OR ALTER PROCEDURE koe_api.prosjektmedlemskap
  @aktor uniqueidentifier,
  @prosjekt nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  IF @prosjekt IS NULL OR LEN(@prosjekt) = 0 OR DATALENGTH(@prosjekt) > 200
     OR DATALENGTH(@prosjekt) <> DATALENGTH(RTRIM(@prosjekt))
    THROW 52043, N'Prosjekt-ID-en er tom, for lang eller har mellomrom til slutt', 1;
  SELECT role AS rolle, viewer_override AS leserolle, catenda_subject AS subjekt
    FROM koe_sikkerhet.aktivt_medlemskap(@prosjekt, @aktor);
END
GO

-- Som i `20261016220000_tilgangsoppslag.sql`, men med `@med_leserolle`. Uten den gir et medlem
-- med leserollen ingen rader, som før. Godkjennerinngangen ber om teamene også med leserollen,
-- fordi den må avvise et medlem i et TE-team uansett rolle (kravet 20.10 i #831, punkt 1).
CREATE OR ALTER PROCEDURE koe_api.kontraktsteam
  @aktor uniqueidentifier,
  @prosjekt nvarchar(4000),
  @med_leserolle bit
AS
BEGIN
  SET NOCOUNT ON;
  IF @prosjekt IS NULL OR LEN(@prosjekt) = 0 OR DATALENGTH(@prosjekt) > 200
     OR DATALENGTH(@prosjekt) <> DATALENGTH(RTRIM(@prosjekt))
    THROW 52043, N'Prosjekt-ID-en er tom, for lang eller har mellomrom til slutt', 1;
  IF @med_leserolle IS NULL
    THROW 51422, N'Det må sies om leserollen er med', 1;
  SELECT t.team_id AS team, t.contract_role AS side
    FROM koe.catenda_contract_teams t
    JOIN koe_sikkerhet.aktivt_medlemskap(@prosjekt, @aktor) m ON m.project_id = t.internal_project_id
   WHERE t.internal_project_id = @prosjekt
     AND (m.viewer_override = 0 OR @med_leserolle = 1);
END
GO

-- Medlemsinngangene i `server/prosjekter.ts` (F-1a, #820), med samme utvalg som
-- `list_members` og `limit_member` i `backend/routes/membership_routes.py`.
-- Kjøretiden har ingen rett på `koe.app_project_memberships`; prosedyrene leser
-- og skriver gjennom eierskapskjeden. Tilgangen er avgjort av serveren før
-- kallet; kontrollen av aktøren her er et vern til.
--
-- Medlemskapet har ingen egen ID i SQL Server; et medlem i prosjektet er
-- brukeren (`user_id`).

-- De aktive medlemmene, for en aktør med aktivt medlemskap i prosjektet.
CREATE OR ALTER PROCEDURE koe_api.medlemmer
  @aktor uniqueidentifier,
  @prosjekt nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  IF @prosjekt IS NULL OR LEN(@prosjekt) = 0 OR DATALENGTH(@prosjekt) > 200
     OR DATALENGTH(@prosjekt) <> DATALENGTH(RTRIM(@prosjekt))
    THROW 52043, N'Prosjekt-ID-en er tom, for lang eller har mellomrom til slutt', 1;
  -- Kontrollen står i utvalget, så svaret alltid har et resultatsett, også tomt.
  SELECT m.project_id, m.user_id, m.catenda_subject, m.user_email, m.display_name, m.role,
         m.viewer_override, m.created_at, m.updated_at
    FROM koe.app_project_memberships m
   WHERE m.project_id = @prosjekt AND m.active = 1
     AND EXISTS (SELECT 1 FROM koe_sikkerhet.aktivt_medlemskap(@prosjekt, @aktor))
   ORDER BY m.display_name, m.user_id;
END
GO

CREATE OR ALTER PROCEDURE koe_api.sett_leserolle
  @aktor uniqueidentifier,
  @prosjekt nvarchar(4000),
  @medlem uniqueidentifier,
  @leserolle bit,
  @endret bit OUTPUT,
  @korrelasjon uniqueidentifier = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  SET @endret = 0;
  IF @prosjekt IS NULL OR LEN(@prosjekt) = 0 OR DATALENGTH(@prosjekt) > 200
     OR DATALENGTH(@prosjekt) <> DATALENGTH(RTRIM(@prosjekt))
    THROW 52043, N'Prosjekt-ID-en er tom, for lang eller har mellomrom til slutt', 1;
  IF @aktor IS NULL OR @medlem IS NULL OR @leserolle IS NULL OR @medlem = @aktor
    RETURN;

  BEGIN TRANSACTION;
  DECLARE @ressurs nvarchar(255) = CONCAT(N'koe.medlemskap:', @prosjekt), @laas int;
  EXEC @laas = sp_getapplock @Resource = @ressurs, @LockMode = 'Exclusive', @LockOwner = 'Transaction', @LockTimeout = 10000;
  IF @laas < 0
    THROW 52044, N'Fikk ikke låsen for medlemskapet i prosjektet', 1;

  IF EXISTS (SELECT 1 FROM koe_sikkerhet.aktivt_medlemskap(@prosjekt, @aktor)
              WHERE role = N'admin' AND viewer_override = 0)
  BEGIN
    UPDATE koe.app_project_memberships
       SET viewer_override = @leserolle, updated_at = SYSUTCDATETIME()
     WHERE project_id = @prosjekt AND user_id = @medlem AND active = 1;
    SET @endret = CASE WHEN @@ROWCOUNT = 1 THEN 1 ELSE 0 END;
  END
  IF @endret = 1
  BEGIN
    DECLARE @hendelse varchar(40) = CASE WHEN @leserolle = 1 THEN 'leserolle_satt' ELSE 'leserolle_fjernet' END;
    EXEC koe.skriv_tilgangslogg @hendelse, @korrelasjon, @aktor, @prosjekt, @medlem;
  END
  COMMIT;
END
GO

CREATE OR ALTER PROCEDURE koe_api.kontraktsparter
  @aktor uniqueidentifier,
  @prosjekt nvarchar(4000),
  @med_brevhode bit = 0
AS
BEGIN
  SET NOCOUNT ON;
  IF @prosjekt IS NULL OR LEN(@prosjekt) = 0 OR DATALENGTH(@prosjekt) > 200
     OR DATALENGTH(@prosjekt) <> DATALENGTH(RTRIM(@prosjekt))
    THROW 52043, N'Prosjekt-ID-en er tom, for lang eller har mellomrom til slutt', 1;
  SELECT k.byggherre_navn, k.totalentreprenor_navn, k.kontraktsforkortelse,
         k.kontraktsnavn, k.websak_saksnummer,
         k.byggherre_representant_navn, k.byggherre_representant_stilling,
         k.totalentreprenor_representant_navn, k.totalentreprenor_representant_stilling,
         (SELECT navn, organisasjon FROM koe.kopimottaker
           WHERE prosjekt_id = k.prosjekt_id AND side = N'BH' ORDER BY plass FOR JSON PATH) AS bh_kopiliste,
         (SELECT navn, organisasjon FROM koe.kopimottaker
           WHERE prosjekt_id = k.prosjekt_id AND side = N'TE' ORDER BY plass FOR JSON PATH) AS te_kopiliste,
         CASE WHEN @med_brevhode = 1 THEN p.name END AS prosjektnavn,
         CASE WHEN @med_brevhode = 1 THEN u.name END AS avsender_navn
    FROM koe_sikkerhet.aktivt_medlemskap(@prosjekt, @aktor) m
    JOIN koe.projects p ON p.id = m.project_id
    JOIN koe.app_users u ON u.id = m.user_id
    LEFT JOIN koe.kontraktsparter k ON k.prosjekt_id = p.id
   WHERE (@med_brevhode = 1 OR k.prosjekt_id IS NOT NULL);
END
GO

-- Ett prosjekt, for en aktør med aktivt medlemskap i det. Tilgangen er avgjort
-- av serveren før kallet; medlemskapet her er et vern til.
CREATE OR ALTER PROCEDURE koe_api.prosjekt
  @aktor uniqueidentifier,
  @prosjekt nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  IF @prosjekt IS NULL OR LEN(@prosjekt) = 0 OR DATALENGTH(@prosjekt) > 200
     OR DATALENGTH(@prosjekt) <> DATALENGTH(RTRIM(@prosjekt))
    THROW 52043, N'Prosjekt-ID-en er tom, for lang eller har mellomrom til slutt', 1;
  SELECT p.id, p.organisasjon_id, p.name, p.description, p.created_at, p.is_active
    FROM koe.projects p
   WHERE p.id = @prosjekt
     AND EXISTS (SELECT 1 FROM koe_sikkerhet.aktivt_medlemskap(@prosjekt, @aktor));
END
GO

-- Prosjektene for `server/prosjekter.ts` (F0b-6, #660), med samme utvalg som
-- `list_projects` og `get_project` i `backend/routes/project_routes.py`.
-- Kjøretiden har ingen rett på `koe.projects`; prosedyrene leser det gjennom
-- eierskapskjeden, og bare prosjekter der aktøren har et aktivt medlemskap.
--
-- `settings` og `created_by` fra PostgreSQL har ingen kolonne i `koe.projects`;
-- serveren svarer med `{}` og `null` (#660).

-- Prosjektene i lista: aktivt medlemskap, aktiv kobling til Catenda og aktivt
-- prosjekt, som `AuthService.user_projects` og `list_active` i Python.
-- Medlemskapet kan endres av synkroniseringen, så serveren leser lista igjen
-- etter den.
CREATE OR ALTER PROCEDURE koe_api.brukerens_prosjekter
  @aktor uniqueidentifier
AS
BEGIN
  SET NOCOUNT ON;
  SELECT p.id, p.organisasjon_id, p.name, p.description, p.created_at, p.is_active
    FROM koe.projects p
   WHERE EXISTS (SELECT 1 FROM koe_sikkerhet.aktivt_medlemskap(p.id, @aktor))
   ORDER BY p.name, p.id;
END
GO

-- De åpne pakkene der @aktor står i et steg, på tvers av prosjektene (G2). En pakke er åpen
-- når den verken er returnert eller trukket og minst ett steg ikke er godkjent, som i
-- `koe_sikkerhet.godkjenner`. `venter_paa_deg` er 1 når det første steget uten godkjenning er
-- aktørens. Raden har bare saken, prosjektet og pakken.
CREATE OR ALTER PROCEDURE koe_api.ventende_pakker
  @aktor uniqueidentifier
WITH EXECUTE AS N'koe_godkjenneroppslag'
AS
BEGIN
  SET NOCOUNT ON;
  IF @aktor IS NULL
    THROW 51403, N'Ingen aktør', 1;
  WITH egne AS (
    SELECT s.pakke_id, s.steg,
           (SELECT MIN(u.steg) FROM koe.godkjenningssteg u
             WHERE u.pakke_id = s.pakke_id
               AND NOT EXISTS (SELECT 1 FROM koe.godkjenningshandling h
                                WHERE h.pakke_id = u.pakke_id AND h.steg = u.steg
                                  AND h.handling = N'godkjent')) AS ventende_steg
      FROM koe.godkjenningssteg s
     WHERE s.godkjenner_id = @aktor
       AND NOT EXISTS (SELECT 1 FROM koe.godkjenningshandling h
                        WHERE h.pakke_id = s.pakke_id AND h.handling <> N'godkjent')
  )
  SELECT LOWER(CONVERT(nvarchar(36), p.pakke_id)) AS pakke_id, p.prosjekt_id, pr.name AS prosjektnavn,
         p.sak_id, p.opprettet, e.steg,
         CAST(IIF(e.steg = e.ventende_steg, 1, 0) AS bit) AS venter_paa_deg
    FROM egne e
    JOIN koe.godkjenningspakke p ON p.pakke_id = e.pakke_id
    JOIN koe.projects pr ON pr.id = p.prosjekt_id
    CROSS APPLY koe_sikkerhet.aktivt_prosjekt(p.prosjekt_id) a
   WHERE e.ventende_steg IS NOT NULL
   ORDER BY p.opprettet, p.pakke_id;
END
GO

-- De aktive prosjektene (`koe_sikkerhet.aktivt_prosjekt`, arbeidsvalget 08.12 i #2765) med
-- kobling til ett av Catenda-prosjektene i listen, for
-- synkroniseringen ved innlogging. Listen er brukerens egne Catenda-prosjekter,
-- hentet med brukerens token, i `catenda_id()`-formen som i
-- `koe_api.deaktiver_ved_innlogging` (52045).
CREATE OR ALTER PROCEDURE koe_api.koblede_prosjekter
  @catenda_prosjekter nvarchar(max)
AS
BEGIN
  SET NOCOUNT ON;
  IF @catenda_prosjekter IS NULL OR ISJSON(@catenda_prosjekter, ARRAY) = 0
    THROW 52045, N'Prosjektlisten er ikke en JSON-liste', 1;
  IF EXISTS (SELECT 1 FROM OPENJSON(@catenda_prosjekter)
              WHERE type <> 1 OR DATALENGTH(value) <> 64
                 OR value COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^0-9a-f]%')
    THROW 52045, N'Et element i prosjektlisten er ikke en normalisert Catenda-prosjekt-ID', 1;
  SELECT c.internal_project_id AS prosjekt
    FROM koe.catenda_project_configs c
   WHERE c.is_active = 1
     AND EXISTS (SELECT 1 FROM koe_sikkerhet.aktivt_prosjekt(c.internal_project_id))
     AND c.catenda_project_id IN (
       SELECT CAST(STUFF(STUFF(STUFF(STUFF(value, 21, 0, N'-'), 17, 0, N'-'), 13, 0, N'-'), 9, 0, N'-')
                   AS uniqueidentifier)
         FROM OPENJSON(@catenda_prosjekter))
   ORDER BY c.internal_project_id;
END
GO

CREATE OR ALTER PROCEDURE koe_api.opprett_sak
  @format int, @data nvarchar(max), @kommando_id nvarchar(4000), @kommando_sha256 nvarchar(4000),
  @catenda_board_id nvarchar(100), @catenda_topic_id nvarchar(100), @catenda_topic_nummer int,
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
      OR @catenda_board_id IS DISTINCT FROM LOWER(CONVERT(nvarchar(36), @board)))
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
    EXEC koe_api.koble_topic @sak_id, @prosjekt, @catenda_board_id, @catenda_topic_id, @catenda_topic_nummer;
  -- Etter innsettingene, så ventingen på låsene teller med.
  IF @fra_klienten = 1 AND DATEDIFF_BIG(millisecond, @tidsstempel, SYSUTCDATETIME()) > 30000
    THROW 51419, N'Det har gått mer enn 30 sekunder siden basen ga tidspunktet', 1;
END
GO
