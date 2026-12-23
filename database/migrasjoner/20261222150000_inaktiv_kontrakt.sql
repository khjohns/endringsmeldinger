-- Drift kan gjøre en kontrakt inaktiv og aktiv igjen, og partene leser den mens den er inaktiv
-- (#3233, DL-U17 punkt 10, DL-U20). `koe.projects.is_active` sier om kontrakten er aktiv. Koblingen
-- til Catenda står, så brevene i kø leveres og medlemmene synkroniseres som ellers.
--
-- Predikatene skiller lesingen (`koblet_prosjekt`, `medlemskap`) fra handlingene
-- (`aktivt_prosjekt`, `aktivt_medlemskap`). Policyen binder predikatene, og predikatene binder
-- hverandre, så de tas ned og legges på igjen i samme transaksjon. De som ikke er endret, er
-- ordrett som i katalogen før denne fila.

DROP SECURITY POLICY koe_sikkerhet.tilgang;
GO
DROP FUNCTION koe_sikkerhet.medlem_grenseoppslag_eller_innboksoppslag;
DROP FUNCTION koe_sikkerhet.medlem_eller_grenseoppslag;
DROP FUNCTION koe_sikkerhet.sak_synlig_eller_grenseoppslag;
DROP FUNCTION koe_sikkerhet.grenseoppslag;
DROP FUNCTION koe_sikkerhet.jobbkjoerer_eller_kontraktsmedlem;
DROP FUNCTION koe_sikkerhet.egen_brevlesing;
DROP FUNCTION koe_sikkerhet.leveringskvittering_synlig;
DROP FUNCTION koe_sikkerhet.oppdrag_synlig;
DROP FUNCTION koe_sikkerhet.jobbkjoerer_eller_medlem;
DROP FUNCTION koe_sikkerhet.sak_synlig;
DROP FUNCTION koe_sikkerhet.medlem;
DROP FUNCTION koe_sikkerhet.vedlegg_synlig_for_godkjenner;
DROP FUNCTION koe_sikkerhet.vedlegg_synlig;
DROP FUNCTION koe_sikkerhet.kontraktsmedlem;
DROP FUNCTION koe_sikkerhet.handling_synlig_eller_oppslag;
DROP FUNCTION koe_sikkerhet.handling_synlig;
DROP FUNCTION koe_sikkerhet.pakke_synlig_eller_oppslag;
DROP FUNCTION koe_sikkerhet.pakke_synlig;
DROP FUNCTION koe_sikkerhet.notat_synlig;
DROP FUNCTION koe_sikkerhet.oppretter;
DROP FUNCTION koe_sikkerhet.handling_skriver;
DROP FUNCTION koe_sikkerhet.skriver;
DROP FUNCTION koe_sikkerhet.aktivt_medlemskap;
DROP FUNCTION koe_sikkerhet.godkjenner_i_sak;
DROP FUNCTION koe_sikkerhet.godkjenner;
DROP FUNCTION koe_sikkerhet.godkjenneroppslag;
DROP FUNCTION koe_sikkerhet.aktivt_prosjekt;
GO

-- Hvilke saker som er åpne, for tallet drift ser. Serveren skriver det kjernen utleder
-- (`sakenErAapen` i `server/kontraktsstatus.ts`) sammen med hendelsen. Ingen regel leser det, og
-- bare `koe_drift.kontraktsstatus` gir ut antallet. En endringsordresak har ingen rad.
CREATE TABLE koe.sak_aapen (
  sak_id nvarchar(36) NOT NULL CONSTRAINT sak_aapen_pk PRIMARY KEY,
  prosjekt_id nvarchar(100) NOT NULL
    CONSTRAINT sak_aapen_prosjekt_id_tegnklasse
      CHECK (NOT prosjekt_id COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%'),
  aapen bit NOT NULL,
  CONSTRAINT sak_aapen_sak FOREIGN KEY (sak_id, prosjekt_id) REFERENCES koe.sak_metadata (sak_id, prosjekt_id)
);
CREATE INDEX sak_aapen_prosjekt ON koe.sak_aapen (prosjekt_id) WHERE aapen = 1;
GO

CREATE TRIGGER koe.sak_metadata_aapen ON koe.sak_metadata AFTER INSERT AS
BEGIN
  SET NOCOUNT ON;
  INSERT koe.sak_aapen (sak_id, prosjekt_id, aapen)
  SELECT sak_id, prosjekt_id, 1 FROM inserted WHERE sakstype <> N'endringsordre';
END
GO

-- Sakene fra før, mens policyen er nede. En sak totalentreprenøren har avsluttet, står som åpen
-- til neste hendelse i den, fordi bare kjernen kan utlede det.
INSERT koe.sak_aapen (sak_id, prosjekt_id, aapen)
SELECT m.sak_id, m.prosjekt_id,
       IIF(EXISTS (SELECT 1 FROM koe.sakrelasjon r
                    WHERE r.sak_id = m.sak_id AND r.art = N'inngaar_i_endringsordre'), 0, 1)
  FROM koe.sak_metadata m
 WHERE m.sakstype <> N'endringsordre';
GO

-- Prosjektet kan leses: det er registrert og har en aktiv kobling til Catenda, også når kontrakten
-- er inaktiv (DL-U17 punkt 10). Synkroniseringen av medlemmene går videre så lenge (punkt 7–9).
CREATE FUNCTION koe_sikkerhet.koblet_prosjekt(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT p.id AS prosjekt_id, p.is_active
  FROM koe.projects p
 WHERE p.id = @prosjekt_id
   AND EXISTS (SELECT 1 FROM koe.catenda_project_configs c
                WHERE c.internal_project_id = p.id AND c.is_active = 1);
GO

-- Prosjektet er koblet, og kontrakten er aktiv. Bare da kan noen gjøre en handling, unntatt
-- innlegget (`koe_sikkerhet.innlegg`).
CREATE FUNCTION koe_sikkerhet.aktivt_prosjekt(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS aktivt FROM koe_sikkerhet.koblet_prosjekt(@prosjekt_id) p WHERE p.is_active = 1;
GO

-- Aktørens aktive medlemskap i et koblet prosjekt, med en rolle som gir tilgang. Lesingen bruker
-- det; leserollen og kontraktsteamet prøver kalleren.
CREATE FUNCTION koe_sikkerhet.medlemskap(@prosjekt_id nvarchar(100), @aktor_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT m.project_id, m.user_id, m.role, m.viewer_override, m.catenda_subject, p.is_active AS prosjekt_aktivt
  FROM koe.app_project_memberships m
 CROSS APPLY koe_sikkerhet.koblet_prosjekt(m.project_id) p
 WHERE m.project_id = @prosjekt_id
   AND m.user_id = @aktor_id
   AND m.active = 1
   AND m.role IN (N'admin', N'member');
GO

-- Medlemskapet når kontrakten er aktiv, for handlingene.
CREATE FUNCTION koe_sikkerhet.aktivt_medlemskap(@prosjekt_id nvarchar(100), @aktor_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT m.project_id, m.user_id, m.role, m.viewer_override, m.catenda_subject
  FROM koe_sikkerhet.medlemskap(@prosjekt_id, @aktor_id) m
 WHERE m.prosjekt_aktivt = 1;
GO

-- Hendelsen er et brev med ett innlegg og ingenting annet (MM-U47 punkt 1 og 2). Innlegget er det
-- eneste brevet som kan sendes når kontrakten er inaktiv (MM-U47 E7).
CREATE FUNCTION koe_sikkerhet.innlegg(@event_type nvarchar(100), @data nvarchar(max))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS innlegg
 WHERE @event_type = N'dokument_registrert'
   AND ISJSON(@data, OBJECT) = 1
   AND JSON_VALUE(@data, N'$.utsagn[0].art') = N'innlegg'
   AND JSON_QUERY(@data, N'$.utsagn[1]') IS NULL
   AND JSON_QUERY(@data, N'$.krav[0]') IS NULL
   AND JSON_QUERY(@data, N'$.svar[0]') IS NULL;
GO

CREATE FUNCTION koe_sikkerhet.kontraktsmedlem(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang
  FROM koe_sikkerhet.medlemskap(@prosjekt_id, TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)) m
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

-- Som `kontraktsmedlem`, når kontrakten er aktiv.
CREATE FUNCTION koe_sikkerhet.aktivt_kontraktsmedlem(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT m.tilgang
  FROM koe_sikkerhet.kontraktsmedlem(@prosjekt_id) m
 CROSS APPLY koe_sikkerhet.aktivt_prosjekt(@prosjekt_id) p;
GO

CREATE FUNCTION koe_sikkerhet.medlem(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.kontraktsmedlem(@prosjekt_id)
UNION ALL
SELECT 1 AS tilgang
  FROM koe_sikkerhet.medlemskap(@prosjekt_id, TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)) m
 WHERE m.project_id = @prosjekt_id
   AND m.project_id = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000))
   AND DATALENGTH(m.project_id) = DATALENGTH(TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000)))
   AND m.viewer_override = 1
   AND TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) = CURRENT_TRANSACTION_ID();
GO

CREATE FUNCTION koe_sikkerhet.notat_synlig(@prosjekt_id nvarchar(100), @aktor_team_id nvarchar(32))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang
  FROM koe_sikkerhet.medlemskap(@prosjekt_id, TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)) m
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

-- Teamets egne rader, når kontrakten er aktiv.
CREATE FUNCTION koe_sikkerhet.teamet_i_aktivt_prosjekt(@prosjekt_id nvarchar(100), @aktor_team_id nvarchar(32))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT n.tilgang
  FROM koe_sikkerhet.notat_synlig(@prosjekt_id, @aktor_team_id) n
 CROSS APPLY koe_sikkerhet.aktivt_prosjekt(@prosjekt_id) p;
GO

-- Aktøren skriver i eget navn for siden og teamet i konteksten, også når kontrakten er inaktiv: for
-- vedleggene til en sak, som innlegget kan ha, og for `hendelse_skriver`.
CREATE FUNCTION koe_sikkerhet.skriver_ogsaa_inaktiv(
  @prosjekt_id nvarchar(100), @aktor_id uniqueidentifier, @aktor_rolle nvarchar(2),
  @aktor_team_id nvarchar(32), @team_kreves bit)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang
  FROM koe_sikkerhet.medlemskap(@prosjekt_id, TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)) m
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

-- Som `skriver_ogsaa_inaktiv`, når kontrakten er aktiv.
CREATE FUNCTION koe_sikkerhet.skriver(
  @prosjekt_id nvarchar(100), @aktor_id uniqueidentifier, @aktor_rolle nvarchar(2),
  @aktor_team_id nvarchar(32), @team_kreves bit)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT s.tilgang
  FROM koe_sikkerhet.skriver_ogsaa_inaktiv(@prosjekt_id, @aktor_id, @aktor_rolle, @aktor_team_id, @team_kreves) s
 CROSS APPLY koe_sikkerhet.aktivt_prosjekt(@prosjekt_id) p;
GO

-- En hendelse i journalen: i en inaktiv kontrakt bare innlegget (DL-U17 punkt 10).
CREATE FUNCTION koe_sikkerhet.hendelse_skriver(
  @prosjekt_id nvarchar(100), @aktor_id uniqueidentifier, @aktor_rolle nvarchar(2),
  @aktor_team_id nvarchar(32), @event_type nvarchar(100), @data nvarchar(max))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT s.tilgang
  FROM koe_sikkerhet.skriver_ogsaa_inaktiv(@prosjekt_id, @aktor_id, @aktor_rolle, @aktor_team_id, 0) s
 WHERE EXISTS (SELECT 1 FROM koe_sikkerhet.aktivt_prosjekt(@prosjekt_id))
    OR EXISTS (SELECT 1 FROM koe_sikkerhet.innlegg(@event_type, @data));
GO

CREATE FUNCTION koe_sikkerhet.grenseoppslag(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang
  FROM koe_sikkerhet.medlemskap(@prosjekt_id, TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)) m
 WHERE USER_NAME() = N'koe_grenseoppslag'
   AND m.project_id = @prosjekt_id
   AND m.project_id = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000))
   AND DATALENGTH(m.project_id) = DATALENGTH(TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000)))
   AND TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) = CURRENT_TRANSACTION_ID();
GO

-- Brukeren bak `koe_api.ventende_pakker`, `koe_api.godkjenner_i_pakken` og
-- `koe_drift.antall_svar_til_godkjenning`.
CREATE FUNCTION koe_sikkerhet.godkjenneroppslag(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT 1 AS tilgang
  FROM koe_sikkerhet.koblet_prosjekt(@prosjekt_id) p
 WHERE USER_NAME() = N'koe_godkjenneroppslag';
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
   AND EXISTS (SELECT 1 FROM koe_sikkerhet.godkjennerside())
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
   AND EXISTS (SELECT 1 FROM koe_sikkerhet.godkjennerside());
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
   AND EXISTS (SELECT 1 FROM koe_sikkerhet.godkjennerside());
GO

CREATE FUNCTION koe_sikkerhet.handling_synlig_eller_oppslag(
  @prosjekt_id nvarchar(100), @aktor_team_id nvarchar(32), @pakke_id uniqueidentifier,
  @aktor_id uniqueidentifier)
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.handling_synlig(@prosjekt_id, @aktor_team_id, @pakke_id, @aktor_id)
UNION ALL
SELECT tilgang FROM koe_sikkerhet.godkjenneroppslag(@prosjekt_id);
GO

-- Jobben legges inn av opprettelsen, med siden i konteksten, og av kjøreveien.
CREATE FUNCTION koe_sikkerhet.jobbkjoerer_eller_kontraktsmedlem(@prosjekt_id nvarchar(100))
RETURNS TABLE WITH SCHEMABINDING AS RETURN
SELECT tilgang FROM koe_sikkerhet.jobbkjoerer(@prosjekt_id)
UNION ALL
SELECT tilgang FROM koe_sikkerhet.kontraktsmedlem(@prosjekt_id);
GO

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

-- Som i katalogen før denne fila, men blokkpredikatene på `koe.hendelse`, `koe.vedlegg`,
-- `koe.sakrelasjon`, `koe.godkjenningssteg` og `koe.vedlegg_uten_sak` er byttet. Oppdraget,
-- kvitteringen og sakskoden krever hendelsen i samme transaksjon, så de følger den.
-- Ett predikat per sats: alle i én setning brukte om lag 13 s prosessortid, mot under 1 s nå (#3357).
CREATE SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.jobbkjoerer(prosjekt_id) ON koe.brevdokument AFTER INSERT
  WITH (STATE = ON, SCHEMABINDING = ON);
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD FILTER PREDICATE koe_sikkerhet.leveringskvittering_synlig(prosjekt_id,leveringsoppdrag_id) ON koe.brevdokument;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.egen_brevlesing(prosjekt_id,aktor_id) ON koe.brevlesing AFTER INSERT;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD FILTER PREDICATE koe_sikkerhet.egen_brevlesing(prosjekt_id,aktor_id) ON koe.brevlesing;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.handling_skriver(prosjekt_id,pakke_id,steg,aktor_id,aktor_rolle,aktor_team_id) ON koe.godkjenningshandling AFTER INSERT;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD FILTER PREDICATE koe_sikkerhet.handling_synlig_eller_oppslag(prosjekt_id,aktor_team_id,pakke_id,aktor_id) ON koe.godkjenningshandling;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.skriver(prosjekt_id,aktor_id,aktor_rolle,aktor_team_id,(1)) ON koe.godkjenningspakke AFTER INSERT;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD FILTER PREDICATE koe_sikkerhet.pakke_synlig_eller_oppslag(prosjekt_id,aktor_team_id,pakke_id) ON koe.godkjenningspakke;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.teamet_i_aktivt_prosjekt(prosjekt_id,aktor_team_id) ON koe.godkjenningssteg AFTER INSERT;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD FILTER PREDICATE koe_sikkerhet.pakke_synlig_eller_oppslag(prosjekt_id,aktor_team_id,pakke_id) ON koe.godkjenningssteg;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.hendelse_skriver(prosjekt_id,aktor_id,aktor_rolle,aktor_team_id,event_type,data) ON koe.hendelse AFTER INSERT;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD FILTER PREDICATE koe_sikkerhet.sak_synlig(prosjekt_id,sak_id) ON koe.hendelse;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.jobbkjoerer_eller_kontraktsmedlem(prosjekt_id) ON koe.jobb AFTER INSERT;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.jobbkjoerer(prosjekt_id) ON koe.jobb AFTER UPDATE;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD FILTER PREDICATE koe_sikkerhet.oppdrag_synlig(prosjekt_id,sak_id) ON koe.jobb;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.kontraktsmedlem(prosjekt_id) ON koe.kjernebuffer AFTER INSERT;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.kontraktsmedlem(prosjekt_id) ON koe.kjernebuffer AFTER UPDATE;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD FILTER PREDICATE koe_sikkerhet.medlem(prosjekt_id) ON koe.kjernebuffer;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.kontraktsmedlem(prosjekt_id) ON koe.kvittering AFTER INSERT;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD FILTER PREDICATE koe_sikkerhet.medlem_grenseoppslag_eller_innboksoppslag(prosjekt_id) ON koe.kvittering;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.jobbkjoerer(prosjekt_id) ON koe.leveringskvittering AFTER INSERT;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD FILTER PREDICATE koe_sikkerhet.leveringskvittering_synlig(prosjekt_id,leveringsoppdrag_id) ON koe.leveringskvittering;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.kontraktsmedlem(prosjekt_id) ON koe.leveringsoppdrag AFTER INSERT;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD FILTER PREDICATE koe_sikkerhet.oppdrag_synlig(prosjekt_id,sak_id) ON koe.leveringsoppdrag;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.skriver(prosjekt_id,aktor_id,aktor_rolle,aktor_team_id,(1)) ON koe.notat AFTER INSERT;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.skriver(prosjekt_id,aktor_id,aktor_rolle,aktor_team_id,(1)) ON koe.notat AFTER UPDATE;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.skriver(prosjekt_id,aktor_id,aktor_rolle,aktor_team_id,(1)) ON koe.notat BEFORE DELETE;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.skriver(prosjekt_id,aktor_id,aktor_rolle,aktor_team_id,(1)) ON koe.notat BEFORE UPDATE;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD FILTER PREDICATE koe_sikkerhet.notat_synlig(prosjekt_id,aktor_team_id) ON koe.notat;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.jobbkjoerer(prosjekt_id) ON koe.sak_catenda_topic AFTER INSERT;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD FILTER PREDICATE koe_sikkerhet.jobbkjoerer_eller_medlem(prosjekt_id) ON koe.sak_catenda_topic;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.kontraktsmedlem(prosjekt_id) ON koe.sak_kode AFTER INSERT;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD FILTER PREDICATE koe_sikkerhet.sak_synlig(prosjekt_id,sak_id) ON koe.sak_kode;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.oppretter(prosjekt_id,created_by) ON koe.sak_metadata AFTER INSERT;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD FILTER PREDICATE koe_sikkerhet.sak_synlig_eller_grenseoppslag(prosjekt_id,sak_id) ON koe.sak_metadata;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.aktivt_kontraktsmedlem(prosjekt_id) ON koe.sakrelasjon AFTER INSERT;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD FILTER PREDICATE koe_sikkerhet.sak_synlig(prosjekt_id,sak_id) ON koe.sakrelasjon;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.skriver_ogsaa_inaktiv(prosjekt_id,lastet_opp_av,lastet_opp_side,lastet_opp_team,(1)) ON koe.vedlegg AFTER INSERT;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.notat_synlig(prosjekt_id,lastet_opp_team) ON koe.vedlegg BEFORE DELETE;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD FILTER PREDICATE koe_sikkerhet.vedlegg_synlig_for_godkjenner(prosjekt_id,lastet_opp_team,bundet_av_event_id,sak_id) ON koe.vedlegg;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.skriver(prosjekt_id,lastet_opp_av,lastet_opp_side,lastet_opp_team,(1)) ON koe.vedlegg_uten_sak AFTER INSERT;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.teamet_i_aktivt_prosjekt(prosjekt_id,lastet_opp_team) ON koe.vedlegg_uten_sak BEFORE DELETE;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD FILTER PREDICATE koe_sikkerhet.notat_synlig(prosjekt_id,lastet_opp_team) ON koe.vedlegg_uten_sak;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD BLOCK PREDICATE koe_sikkerhet.jobbkjoerer(prosjekt_id) ON koe.vedleggskvittering AFTER INSERT;
GO
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD FILTER PREDICATE koe_sikkerhet.leveringskvittering_synlig(prosjekt_id,leveringsoppdrag_id) ON koe.vedleggskvittering;
GO

-- Låser statusen til transaksjonen er ferdig, og avviser en handling i en inaktiv kontrakt (51413).
-- HOLDLOCK leser den siste raden og holder en delt lås, også med READ_COMMITTED_SNAPSHOT, så
-- `koe_drift.sett_kontrakt_aktiv` venter på sendinger som pågår, og en senere sending ser utfallet.
CREATE PROCEDURE koe_api.krev_aktiv_kontrakt
  @prosjekt nvarchar(4000),
  @innlegg bit = 0
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @aktiv bit = (SELECT is_active FROM koe.projects WITH (HOLDLOCK) WHERE id = @prosjekt);
  IF @aktiv = 0 AND @innlegg = 0
    THROW 51413, N'Kontrakten er inaktiv', 1;
END
GO

-- Lesingen: medlemmene leser også når kontrakten er inaktiv (DL-U17 punkt 10 og designdelen).
CREATE OR ALTER PROCEDURE koe_api.brukerens_prosjekter
  @aktor uniqueidentifier
AS
BEGIN
  SET NOCOUNT ON;
  SELECT p.id, p.organisasjon_id, p.name, p.description, p.created_at, p.is_active
    FROM koe.projects p
   WHERE EXISTS (SELECT 1 FROM koe_sikkerhet.medlemskap(p.id, @aktor))
   ORDER BY p.name, p.id;
END
GO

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
     AND EXISTS (SELECT 1 FROM koe_sikkerhet.medlemskap(@prosjekt, @aktor));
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
         koe.partsopplysninger_json(k.prosjekt_id, N'BH') AS bh_opplysninger,
         koe.partsopplysninger_json(k.prosjekt_id, N'TE') AS te_opplysninger,
         CASE WHEN @med_brevhode = 1 THEN p.name END AS prosjektnavn,
         CASE WHEN @med_brevhode = 1 THEN u.name END AS avsender_navn
    FROM koe_sikkerhet.medlemskap(@prosjekt, @aktor) m
    JOIN koe.projects p ON p.id = m.project_id
    JOIN koe.app_users u ON u.id = m.user_id
    LEFT JOIN koe.kontraktsparter k ON k.prosjekt_id = p.id
   WHERE (@med_brevhode = 1 OR k.prosjekt_id IS NOT NULL);
END
GO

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
     AND EXISTS (SELECT 1 FROM koe_sikkerhet.medlemskap(@prosjekt, @aktor))
   ORDER BY m.display_name, m.user_id;
END
GO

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
    JOIN koe_sikkerhet.medlemskap(@prosjekt, @aktor) m ON m.project_id = t.internal_project_id
   WHERE t.internal_project_id = @prosjekt
     AND (m.viewer_override = 0 OR @med_leserolle = 1);
END
GO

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
    FROM koe_sikkerhet.medlemskap(@prosjekt, @aktor);
END
GO

CREATE OR ALTER PROCEDURE koe_api.prosjektkobling
  @prosjekt nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  IF @prosjekt IS NULL OR LEN(@prosjekt) = 0 OR DATALENGTH(@prosjekt) > 200
     OR DATALENGTH(@prosjekt) <> DATALENGTH(RTRIM(@prosjekt))
    THROW 52043, N'Prosjekt-ID-en er tom, for lang eller har mellomrom til slutt', 1;
  SELECT c.catenda_project_id AS catenda_prosjekt, p.is_active AS aktivt
    FROM koe.catenda_project_configs c
   CROSS APPLY koe_sikkerhet.koblet_prosjekt(c.internal_project_id) p
   WHERE c.internal_project_id = @prosjekt;
END
GO

-- Medlemmene synkroniseres ved innlogging også når kontrakten er inaktiv (DL-U17 punkt 7–9).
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
   WHERE EXISTS (SELECT 1 FROM koe_sikkerhet.koblet_prosjekt(c.internal_project_id))
     AND c.catenda_project_id IN (
       SELECT CAST(STUFF(STUFF(STUFF(STUFF(value, 21, 0, N'-'), 17, 0, N'-'), 13, 0, N'-'), 9, 0, N'-')
                   AS uniqueidentifier)
         FROM OPENJSON(@catenda_prosjekter))
   ORDER BY c.internal_project_id;
END
GO

-- Handlingene kaller `krev_aktiv_kontrakt` før de skriver.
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
  -- her leses `koe.projects` bare uten oppdateringslås, av `krev_aktiv_kontrakt`,
  -- fremmednøklene og blokkpredikatene.
  DECLARE @catenda_prosjekt uniqueidentifier, @board uniqueidentifier, @aktiv bit;
  SELECT @catenda_prosjekt = catenda_project_id, @board = topic_board_id, @aktiv = is_active
    FROM koe.catenda_project_configs WITH (UPDLOCK, HOLDLOCK)
   WHERE internal_project_id = @prosjekt;
  IF @aktiv IS DISTINCT FROM 1 OR @board IS NULL
    THROW 51412, N'Prosjektet har ikke noe topic-board i Catenda for nye saker', 1;
  IF @catenda_topic_id IS NOT NULL AND (koe.er_uuid(@catenda_topic_id) = 0
      OR koe.topicboard_godtatt(@prosjekt, @catenda_prosjekt_id, @catenda_board_id) = 0)
    THROW 51412, N'Topicen står ikke på prosjektets topic-board for nye saker', 1;
  EXEC koe_api.krev_aktiv_kontrakt @prosjekt;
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

CREATE OR ALTER PROCEDURE koe_api.skriv_hendelse
  @sak_id nvarchar(4000), @forventet_versjon int, @event_id nvarchar(4000), @event_type nvarchar(4000),
  @tidsstempel datetime2(3), @format int, @data nvarchar(max),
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
  -- NULL lar tallet stå, for en skriver som ikke har kjernen.
  UPDATE koe.sak_aapen SET aapen = @aapen WHERE sak_id = @sak_id AND aapen <> @aapen;
  -- Delene er skrevet; ingen senere setning i transaksjonen kan legge til flere.
  EXEC sp_set_session_context N'koe_skriving', NULL;
END
GO

CREATE OR ALTER PROCEDURE koe_api.lag_godkjenningspakke
  @pakke_id uniqueidentifier, @sak_id nvarchar(36), @forrige_pakke_id uniqueidentifier,
  @brev nvarchar(max), @fullmaktsgrunnlag nvarchar(max), @beloep decimal(15, 2), @gulv decimal(15, 2)
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @@TRANCOUNT = 0 OR TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51000, N'Pakken lagres bare i en transaksjon med konteksten satt', 1;
  DECLARE @prosjekt nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000));
  DECLARE @aktor uniqueidentifier = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier);
  DECLARE @team nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_team') AS nvarchar(4000));
  IF @team IS NULL
    THROW 51403, N'Uten entydig team lagres ingen godkjenningspakke', 1;
  IF TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000)) IS DISTINCT FROM N'BH'
    THROW 51403, N'Bare byggherren lager en godkjenningspakke', 1;
  IF NOT EXISTS (SELECT 1 FROM koe.sak_metadata WHERE sak_id = @sak_id AND prosjekt_id = @prosjekt)
    THROW 51403, N'Ukjent sak', 1;
  EXEC koe_api.krev_aktiv_kontrakt @prosjekt;
  -- Låsen på saken i indeksen hindrer at to pakker lages samtidig. Den tas i en egen
  -- setning, så kontrollen etter leser det en samtidig pakke skrev, også med
  -- READ_COMMITTED_SNAPSHOT. En åpen pakke i et annet team stopper ikke denne.
  DECLARE @laas int;
  SELECT @laas = COUNT(*) FROM koe.godkjenningspakke WITH (UPDLOCK, HOLDLOCK, INDEX (godkjenningspakke_sak_id))
   WHERE sak_id = @sak_id;
  IF EXISTS (
       SELECT 1 FROM koe.godkjenningspakke p
        WHERE p.sak_id = @sak_id AND p.aktor_team_id = @team
          AND NOT EXISTS (SELECT 1 FROM koe.godkjenningshandling h
                           WHERE h.pakke_id = p.pakke_id AND h.handling <> N'godkjent')
          AND EXISTS (SELECT 1 FROM koe.godkjenningssteg s
                       WHERE s.pakke_id = p.pakke_id AND NOT EXISTS (
                         SELECT 1 FROM koe.godkjenningshandling h
                          WHERE h.pakke_id = s.pakke_id AND h.steg = s.steg AND h.handling = N'godkjent')))
    THROW 51409, N'Teamet har en åpen pakke i saken', 1;
  IF @forrige_pakke_id IS NOT NULL AND EXISTS (
       SELECT 1 FROM koe.godkjenningspakke WHERE forrige_pakke_id = @forrige_pakke_id)
    THROW 51409, N'Den forrige pakken er alt erstattet', 1;
  IF @forrige_pakke_id IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM koe.godkjenningspakke p
         JOIN koe.godkjenningshandling h ON h.pakke_id = p.pakke_id AND h.handling <> N'godkjent'
        WHERE p.pakke_id = @forrige_pakke_id AND p.sak_id = @sak_id AND p.aktor_team_id = @team)
    THROW 51409, N'Den forrige pakken er ikke returnert eller trukket i saken', 1;

  DECLARE @steg TABLE (
    steg int NOT NULL PRIMARY KEY,
    godkjenner_id nvarchar(36) NOT NULL,
    rolle nvarchar(100) NOT NULL,
    grense decimal(15, 2) NULL
  );
  INSERT @steg EXEC koe_api.godkjenningskjede @beloep, @gulv;
  IF NOT EXISTS (SELECT 1 FROM @steg)
    THROW 51422, N'Saksbehandlerens egen fullmakt dekker verdien, så en pakke trengs ikke', 1;

  INSERT koe.godkjenningspakke (pakke_id, prosjekt_id, sak_id, forrige_pakke_id, aktor_id, aktor_rolle,
                                aktor_team_id, brev, fullmaktsgrunnlag, verdi_beloep, verdi_gulv)
  VALUES (@pakke_id, @prosjekt, @sak_id, @forrige_pakke_id, @aktor, N'BH', @team, @brev, @fullmaktsgrunnlag,
          @beloep, @gulv);
  INSERT koe.godkjenningssteg (pakke_id, prosjekt_id, aktor_team_id, steg, godkjenner_id)
  SELECT @pakke_id, @prosjekt, @team, steg, CAST(godkjenner_id AS uniqueidentifier) FROM @steg;
END
GO

CREATE OR ALTER PROCEDURE koe_api.registrer_godkjenningshandling
  @pakke_id uniqueidentifier, @handling nvarchar(20), @begrunnelse nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @@TRANCOUNT = 0 OR TRY_CAST(SESSION_CONTEXT(N'koe_tx') AS bigint) IS DISTINCT FROM CURRENT_TRANSACTION_ID()
    THROW 51000, N'Handlingen lagres bare i en transaksjon med konteksten satt', 1;
  DECLARE @prosjekt nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_prosjekt') AS nvarchar(4000));
  DECLARE @aktor uniqueidentifier = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier);
  DECLARE @team nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_team') AS nvarchar(4000));
  DECLARE @side nvarchar(4000) = TRY_CAST(SESSION_CONTEXT(N'koe_side') AS nvarchar(4000));
  IF NOT EXISTS (SELECT 1 FROM koe_sikkerhet.godkjennerside())
    THROW 51403, N'Ukjent pakke', 1;

  EXEC koe_api.krev_aktiv_kontrakt @prosjekt;
  DECLARE @maal decimal(15, 2), @pakketeam nvarchar(32);
  SELECT @maal = ISNULL(verdi_beloep, verdi_gulv), @pakketeam = aktor_team_id
    FROM koe.godkjenningspakke WITH (UPDLOCK, HOLDLOCK)
   WHERE pakke_id = @pakke_id AND prosjekt_id = @prosjekt;
  IF @@ROWCOUNT = 0
    THROW 51403, N'Ukjent pakke', 1;
  IF EXISTS (SELECT 1 FROM koe.godkjenningshandling WHERE pakke_id = @pakke_id AND handling <> N'godkjent')
    THROW 51409, N'Pakken er returnert eller trukket', 1;

  DECLARE @steg tinyint, @godkjenner uniqueidentifier;
  SELECT TOP (1) @steg = s.steg, @godkjenner = s.godkjenner_id
    FROM koe.godkjenningssteg s
   WHERE s.pakke_id = @pakke_id
     AND NOT EXISTS (SELECT 1 FROM koe.godkjenningshandling h
                      WHERE h.pakke_id = s.pakke_id AND h.steg = s.steg AND h.handling = N'godkjent')
   ORDER BY s.steg;

  DECLARE @tittel nvarchar(200), @grense decimal(15, 2), @ubegrenset bit;
  IF @handling = N'trukket'
  BEGIN
    IF @side IS NULL OR @team IS NULL OR @team <> @pakketeam OR DATALENGTH(@team) <> DATALENGTH(@pakketeam)
      THROW 51403, N'Bare teamet som laget pakken, kan trekke den', 1;
    SET @steg = NULL;
  END
  ELSE IF @handling IN (N'godkjent', N'returnert')
  BEGIN
    IF @steg IS NULL
      THROW 51409, N'Pakken er godkjent i alle steg', 1;
    IF @aktor IS DISTINCT FROM @godkjenner
      THROW 51403, N'Pakken venter ikke på deg', 1;
    IF @handling = N'godkjent'
    BEGIN
      SELECT @tittel = rolle, @grense = grense, @ubegrenset = IIF(grense IS NULL, 1, 0)
        FROM koe.fersk_fullmakt() WHERE bruker_id = @aktor;
      IF @tittel IS NULL
        THROW 52072, N'Du har ingen rolle i en fersk HR-kopi, så pakken må lages på nytt', 1;
      IF @ubegrenset = 0 AND @grense < @maal
         AND @steg = (SELECT MAX(steg) FROM koe.godkjenningssteg WHERE pakke_id = @pakke_id)
        THROW 52072, N'Grensen din dekker ikke lenger verdien, så pakken må lages på nytt', 1;
    END
  END
  ELSE
    THROW 51422, N'Ukjent handling', 1;

  INSERT koe.godkjenningshandling (pakke_id, loepenr, prosjekt_id, handling, steg, aktor_id, aktor_rolle,
                                   aktor_team_id, fullmakt_tittel, fullmakt_grense, fullmakt_ubegrenset, begrunnelse)
  SELECT @pakke_id, ISNULL(MAX(loepenr), 0) + 1, @prosjekt, @handling, @steg, @aktor, N'BH', @pakketeam,
         @tittel, @grense, @ubegrenset, @begrunnelse
    FROM koe.godkjenningshandling WHERE pakke_id = @pakke_id;
END
GO

-- En ny registrering endrer ikke om kontrakten er aktiv; det gjør bare `sett_kontrakt_aktiv` (DL-U20).
CREATE OR ALTER PROCEDURE koe_drift.registrer_prosjekt
  @prosjekt nvarchar(4000),
  @navn nvarchar(4000),
  @beskrivelse nvarchar(max),
  @organisasjon nvarchar(4000),
  @catenda_prosjekt uniqueidentifier,
  @bibliotek uniqueidentifier,
  @mappe uniqueidentifier,
  @board uniqueidentifier,
  @team nvarchar(max),
  @samleprosjekt uniqueidentifier = NULL
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @prosjekt IS NULL OR DATALENGTH(@prosjekt) = 0 OR DATALENGTH(@prosjekt) > 200
     OR DATALENGTH(@prosjekt) <> DATALENGTH(LTRIM(RTRIM(@prosjekt)))
    THROW 52065, N'Prosjekt-ID-en er tom, for lang eller har mellomrom i endene', 1;
  IF @organisasjon IS NULL OR DATALENGTH(@organisasjon) = 0 OR DATALENGTH(@organisasjon) > 200
     OR DATALENGTH(@organisasjon) <> DATALENGTH(LTRIM(RTRIM(@organisasjon)))
    THROW 52065, N'Virksomheten er tom, for lang eller har mellomrom i endene; det finnes ingen standardvirksomhet', 1;
  IF @navn IS NULL OR LEN(@navn) = 0 OR DATALENGTH(@navn) > 800
    THROW 52065, N'Navnet er tomt eller for langt', 1;
  IF @catenda_prosjekt IS NULL OR @bibliotek IS NULL
    THROW 52065, N'Catenda-prosjektet og biblioteket må oppgis', 1;

  BEGIN TRANSACTION;
  DECLARE @nytt bit = 1;
  IF EXISTS (SELECT 1 FROM koe.projects WITH (UPDLOCK, HOLDLOCK) WHERE id = @prosjekt)
    SET @nytt = 0;

  IF @samleprosjekt IS NOT NULL
     AND EXISTS (SELECT 1 FROM koe.projects WHERE id = @prosjekt AND samleprosjekt_id <> @samleprosjekt)
    THROW 52090, N'Kontrakten hører til et annet prosjekt: flytt den med koe_drift.flytt_kontrakt', 1;

  DECLARE @forrige uniqueidentifier;
  SELECT @forrige = catenda_project_id
    FROM koe.catenda_project_configs WITH (UPDLOCK, HOLDLOCK)
   WHERE internal_project_id = @prosjekt;
  IF @nytt = 0
    EXEC koe_drift.kontroller_bytte @prosjekt, @catenda_prosjekt, @bibliotek;
  IF @nytt = 0 AND (@forrige IS NULL OR @forrige <> @catenda_prosjekt) AND @team IS NULL
    THROW 52067, N'Catenda-prosjektet byttes: kontraktsteamene må oppgis på nytt med --bh og --te', 1;
  EXEC koe_drift.kontroller_mappe @prosjekt, @catenda_prosjekt, @bibliotek, @mappe;

  IF @nytt = 0
    UPDATE koe.projects
       SET name = @navn, description = ISNULL(@beskrivelse, N'Prosjekt ' + @navn)
     WHERE id = @prosjekt;
  ELSE
    INSERT koe.projects (id, name, description, organisasjon_id, is_active)
    VALUES (@prosjekt, @navn, ISNULL(@beskrivelse, N'Prosjekt ' + @navn), @organisasjon, 1);

  IF @forrige IS NOT NULL
    UPDATE koe.catenda_project_configs
       SET catenda_project_id = @catenda_prosjekt, library_id = @bibliotek,
           folder_id = CASE WHEN @mappe IS NOT NULL THEN @mappe
                            WHEN catenda_project_id = @catenda_prosjekt
                                 AND library_id = @bibliotek THEN folder_id END,
           topic_board_id = CASE WHEN @board IS NOT NULL THEN @board
                                 WHEN catenda_project_id = @catenda_prosjekt THEN topic_board_id END,
           is_active = 1
     WHERE internal_project_id = @prosjekt;
  ELSE
    INSERT koe.catenda_project_configs (internal_project_id, catenda_project_id, library_id, folder_id, topic_board_id, is_active)
    VALUES (@prosjekt, @catenda_prosjekt, @bibliotek, @mappe, @board, 1);

  IF @samleprosjekt IS NOT NULL
    EXEC koe_drift.flytt_kontrakt @prosjekt, @samleprosjekt;

  IF @team IS NOT NULL
    EXEC koe_drift.sett_kontraktsteam @prosjekt, @team;
  COMMIT;

  SELECT @nytt AS nytt, p.organisasjon_id,
         LOWER(CONVERT(nvarchar(36), c.topic_board_id)) AS board
    FROM koe.projects p
    JOIN koe.catenda_project_configs c ON c.internal_project_id = p.id
   WHERE p.id = @prosjekt;
END
GO

-- Tilgangsloggen får hver endring av om kontrakten er aktiv, uansett hvem som skriver den.
ALTER TABLE koe.tilgangslogg DROP CONSTRAINT tilgangslogg_hendelse;
ALTER TABLE koe.tilgangslogg ADD CONSTRAINT tilgangslogg_hendelse CHECK (hendelse IN (
    'innlogging_catenda', 'innlogging_entra', 'utlogging', 'autorisasjon',
    'leserolle_satt', 'leserolle_fjernet', 'rolle_satt', 'rolle_fjernet',
    'kontraktsteam', 'prosjektkobling', 'medlemssynk', 'medlem_aktivert', 'medlem_deaktivert', 'medlem_fravaer', 'hr_synk',
    'stillingstittel_satt', 'stillingstittel_fjernet', 'catenda_identitet_koblet', 'entra_identitet_koblet',
    'kontrakt_inaktiv', 'kontrakt_aktiv'));
GO

CREATE TRIGGER koe.projects_tilgangslogg ON koe.projects AFTER UPDATE AS
BEGIN
  SET NOCOUNT ON;
  INSERT koe.tilgangslogg (hendelse, utfall, prosjekt_id, driftsidentitet)
  SELECT IIF(i.is_active = 1, 'kontrakt_aktiv', 'kontrakt_inaktiv'), 'gjennomfoert', i.id, ORIGINAL_LOGIN()
    FROM inserted i
    JOIN deleted d ON d.id = i.id
   WHERE i.is_active <> d.is_active;
END
GO

-- Gjør kontrakten inaktiv eller aktiv igjen (DL-U20). Vilkårene bekreftes i
-- `server/kontraktsstatus.ts`. Svarer om statusen ble endret.
CREATE PROCEDURE koe_drift.sett_kontrakt_aktiv
  @prosjekt nvarchar(4000),
  @aktiv bit
AS
BEGIN
  SET NOCOUNT ON;
  SET XACT_ABORT ON;
  IF @aktiv IS NULL
    THROW 52093, N'Det må sies om kontrakten skal være aktiv', 1;
  BEGIN TRANSACTION;
  IF NOT EXISTS (SELECT 1 FROM koe.projects WITH (UPDLOCK, HOLDLOCK)
                  WHERE id = @prosjekt AND DATALENGTH(id) = DATALENGTH(@prosjekt))
    THROW 52073, N'Prosjektet er ikke registrert', 1;
  UPDATE koe.projects SET is_active = @aktiv WHERE id = @prosjekt AND is_active <> @aktiv;
  DECLARE @endret bit = @@ROWCOUNT;
  COMMIT;
  SELECT @endret AS endret;
END
GO

-- Tallene drift ser før kontrakten gjøres inaktiv (DL-U20). Hver prosedyre gir bare et antall, og
-- kjører som brukeren predikatene alt slipper til radene, så ingen predikater åpnes for drift.
-- En pakke er åpen som i `koe_api.ventende_pakker`.
CREATE PROCEDURE koe_drift.antall_svar_til_godkjenning
  @prosjekt nvarchar(4000),
  @antall int OUTPUT
WITH EXECUTE AS N'koe_godkjenneroppslag'
AS
BEGIN
  SET NOCOUNT ON;
  SELECT @antall = COUNT(*)
    FROM koe.godkjenningspakke p
   WHERE p.prosjekt_id = @prosjekt
     AND NOT EXISTS (SELECT 1 FROM koe.godkjenningshandling h
                      WHERE h.pakke_id = p.pakke_id AND h.handling <> N'godkjent')
     AND EXISTS (SELECT 1 FROM koe.godkjenningssteg s
                  WHERE s.pakke_id = p.pakke_id
                    AND NOT EXISTS (SELECT 1 FROM koe.godkjenningshandling h
                                     WHERE h.pakke_id = s.pakke_id AND h.steg = s.steg
                                       AND h.handling = N'godkjent'));
END
GO

-- Et brev er levert når jobben for det er utført, med dokumentet og vedleggene.
CREATE PROCEDURE koe_drift.antall_brev_ikke_levert
  @prosjekt nvarchar(4000),
  @antall int OUTPUT
WITH EXECUTE AS N'koe_jobbkjoerer'
AS
BEGIN
  SET NOCOUNT ON;
  SELECT @antall = COUNT(*)
    FROM koe.jobb
   WHERE prosjekt_id = @prosjekt AND jobbtype = N'levering' AND tilstand <> N'utfoert';
END
GO

CREATE PROCEDURE koe_drift.kontraktsstatus
  @prosjekt nvarchar(4000)
AS
BEGIN
  SET NOCOUNT ON;
  DECLARE @aktiv bit = (SELECT is_active FROM koe.projects
                         WHERE id = @prosjekt AND DATALENGTH(id) = DATALENGTH(@prosjekt));
  IF @aktiv IS NULL
    THROW 52073, N'Prosjektet er ikke registrert', 1;
  DECLARE @svar int, @brev int;
  EXEC koe_drift.antall_svar_til_godkjenning @prosjekt, @svar OUTPUT;
  EXEC koe_drift.antall_brev_ikke_levert @prosjekt, @brev OUTPUT;
  SELECT @aktiv AS aktiv,
         (SELECT COUNT(*) FROM koe.sak_aapen WHERE prosjekt_id = @prosjekt AND aapen = 1) AS aapne_saker,
         @svar AS svar_til_godkjenning, @brev AS brev_ikke_levert;
END
GO

GRANT EXECUTE ON koe_drift.sett_kontrakt_aktiv TO koe_driftsrolle;
GRANT EXECUTE ON koe_drift.kontraktsstatus TO koe_driftsrolle;
GO
