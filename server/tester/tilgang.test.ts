/**
 * Radsikkerheten og rettighetene for kjøretiden (#53, del 2), i en base bygget
 * fra `database/migrasjoner/`, etter mønsteret i prøvens `tilgang.test.ts`.
 * Kildene er sikkerhetsinvariantene i CLAUDE.md (prosjektgrensen ved hvert
 * lesepunkt, notater fail-closed på team, aktørfeltene fra serveren), DL-U4
 * (teamet i journalen når det er entydig, siden alltid), DL-U5 (radsikkerheten
 * og rettighetene for kjøretiden nå), MS-05 og `NotatRepository.slett`
 * (forfatteren sletter sitt eget notat) og arbeidsvalg 5 i #53 (rettigheter per
 * objekt). Krever `KOE_SQLSERVER_TILKOBLING`.
 */

import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  avvisning,
  catendaBruker,
  type Foresp,
  iTransaksjon,
  opprettMigrertTestbase,
  type Rad,
  settInn,
} from './sqlserver_migrert.ts';
import {
  feilnummer,
  opprettKjoeretid,
  slettAlle,
  sql,
  SQLSERVER_TILKOBLING,
  type Pool,
  type Testbase,
} from './sqlserver.ts';

const IKKE_NULL = 515;
const INGEN_RETT = 229;
const BLOKKERT = 33504;
const KAN_IKKE_BLI = 15517;

const P1 = 'tilgang-p1';
const P2 = 'tilgang-p2';
const INAKTIVT = 'tilgang-p3';
/** Prosjektet er aktivt i `koe.projects`, men koblingen til Catenda er ikke det. */
const KOBLING_AV = 'tilgang-p5';
const team = () => randomBytes(16).toString('hex');
const TE1 = team();
const TE2 = team();
const BH1 = team();
const TE_P2 = team();
const TE_P3 = team();
const TE_P5 = team();
const KJOERETID = 'koe_runtime_prove';
const SAKSTABELLER = ['sak_metadata', 'hendelse', 'notat', 'leveringsoppdrag', 'kjernebuffer'];

/** Konteksten med valgfrie felt; `iKontekst` fyller inn P1, TE og TE1 for det som mangler. */
type Kontekstvalg = {
  aktor: string;
  prosjekt?: string;
  side?: string | null;
  team?: string | null;
};

describe.skipIf(!SQLSERVER_TILKOBLING)('tilgangen i SQL Server', () => {
  let base: Testbase;
  let kjoeretid: { pool: Pool; slett(): Promise<void> };
  /** Brukerne: TE i to team, en kollega i samme team, BH, en leser, en med inaktivt medlemskap og en i P2. */
  const b: Record<'te' | 'kollega' | 'bh' | 'leser' | 'inaktiv' | 'p2' | 'admin', string> = {
    te: '',
    kollega: '',
    bh: '',
    leser: '',
    inaktiv: '',
    p2: '',
    admin: '',
  };

  beforeAll(async () => {
    base = await opprettMigrertTestbase('tilgang', { maks: 12 });
    for (const navn of Object.keys(b) as (keyof typeof b)[])
      b[navn] = await catendaBruker(base.pool);
    const medlem = (p: string, u: string, leser = 0, aktiv = 1, rolle = 'member') =>
      `(N'${p}', '${u}', N'${team()}', N'', N'${rolle}', ${leser}, ${aktiv})`;
    await base.pool.request().batch(`
      CREATE USER ${KJOERETID} WITHOUT LOGIN;
      ALTER ROLE koe_runtime ADD MEMBER ${KJOERETID};
      INSERT koe.projects (id, name, organisasjon_id, is_active)
      VALUES (N'${P1}', N'P1', N'org', 1), (N'${P2}', N'P2', N'org', 1), (N'${INAKTIVT}', N'P3', N'org', 0),
        (N'${KOBLING_AV}', N'P5', N'org', 1);
      -- Kontraktene hører til samme prosjekt, og det gir ingen tilgang mellom dem (D-2 i BF-54).
      DECLARE @samleprosjekt uniqueidentifier = NEWID();
      INSERT koe.samleprosjekt (id, registrert_navn) VALUES (@samleprosjekt, N'Felles');
      UPDATE koe.projects SET samleprosjekt_id = @samleprosjekt;
      INSERT koe.app_project_memberships
        (project_id, user_id, catenda_subject, display_name, role, viewer_override, active)
      VALUES ${[
        medlem(P1, b.te),
        medlem(P1, b.kollega),
        medlem(P1, b.bh),
        medlem(P1, b.leser, 1),
        medlem(P1, b.inaktiv, 0, 0),
        medlem(P2, b.p2),
        medlem(INAKTIVT, b.te),
        medlem(KOBLING_AV, b.te),
        medlem(P1, b.admin, 0, 1, 'admin'),
        medlem(INAKTIVT, b.admin, 0, 1, 'admin'),
        medlem(KOBLING_AV, b.admin, 0, 1, 'admin'),
      ].join(', ')};
      INSERT koe.catenda_contract_teams (internal_project_id, team_id, contract_role)
      VALUES (N'${P1}', N'${TE1}', N'TE'), (N'${P1}', N'${TE2}', N'TE'), (N'${P1}', N'${BH1}', N'BH'),
             (N'${P2}', N'${TE_P2}', N'TE'), (N'${INAKTIVT}', N'${TE_P3}', N'TE'),
             (N'${KOBLING_AV}', N'${TE_P5}', N'TE');
      -- Koblingen er aktiv også for INAKTIVT; der er det koe.projects som er inaktivt.
      INSERT koe.catenda_project_configs (internal_project_id, catenda_project_id, library_id, topic_board_id, is_active) VALUES 
        (N'${P1}', NEWID(), NEWID(), NEWID(), 1), (N'${P2}', NEWID(), NEWID(), NEWID(), 1),
        (N'${INAKTIVT}', NEWID(), NEWID(), NEWID(), 1), (N'${KOBLING_AV}', NEWID(), NEWID(), NEWID(), 0);`);
    kjoeretid = await opprettKjoeretid(base);
  }, 240_000);
  afterAll(() => slettAlle(kjoeretid, base), 60_000);

  /**
   * Én transaksjon med konteksten satt først, som eieren eller som kjøretiden
   * (med kjøretidens egen innlogging). Feiler arbeidet, rulles transaksjonen tilbake.
   */
  function iKontekst<T>(
    k: Kontekstvalg | null,
    arbeid: (r: Foresp) => Promise<T>,
    som: 'eier' | 'kjoeretid' = 'eier'
  ): Promise<T> {
    const kontekst = k && {
      aktor: k.aktor,
      prosjekt: k.prosjekt ?? P1,
      side: k.side === undefined ? 'TE' : k.side,
      team: k.team === undefined ? TE1 : k.team,
    };
    return iTransaksjon(som === 'kjoeretid' ? kjoeretid.pool : base.pool, kontekst, arbeid);
  }

  const sak = (prosjekt = P1, aktor = b.te): Rad => ({
    sak_id: randomUUID(),
    prosjekt_id: prosjekt,
    sakstype: 'endringsforespoersel',
    created_by: aktor,
  });

  const brev = (s: Rad, overstyr: Rad = {}): Rad => ({
    event_id: randomUUID(),
    sak_id: s.sak_id,
    prosjekt_id: s.prosjekt_id,
    event_type: 'sak_opprettet',
    versjon: 1,
    tidsstempel: new Date(),
    aktor_id: s.created_by,
    aktor_rolle: 'TE',
    aktor_team_id: TE1,
    format: 1,
    data: '{}',
    transaksjon: { sql: 'CURRENT_TRANSACTION_ID()' },
    skriving: { sql: "TRY_CAST(SESSION_CONTEXT(N'koe_skriving') AS uniqueidentifier)" },
    ...overstyr,
  });

  const notat = (s: Rad, overstyr: Rad = {}): Rad => ({
    notat_id: randomUUID(),
    sak_id: s.sak_id,
    prosjekt_id: s.prosjekt_id,
    aktor_id: b.te,
    aktor_rolle: 'TE',
    aktor_team_id: TE1,
    tekst: 'Internt notat',
    ...overstyr,
  });

  /** En sak i P1 med det første brevet, oppdraget, bufferen og et notat fra TE1. */
  async function lagretSak(prosjekt = P1) {
    const aktor = prosjekt === P1 ? b.te : b.p2;
    const teamet = prosjekt === P1 ? TE1 : TE_P2;
    const s = sak(prosjekt, aktor);
    const n = notat(s, { aktor_id: aktor, aktor_team_id: teamet });
    await iKontekst({ aktor, prosjekt, team: teamet }, async (r) => {
      const e = brev(s, { aktor_team_id: teamet });
      await settInn(r, 'sak_metadata', s);
      await settInn(r, 'hendelse', e);
      await settInn(r, 'leveringsoppdrag', {
        id: randomUUID(),
        prosjekt_id: prosjekt,
        sak_id: s.sak_id,
        event_id: e.event_id,
        dokumentnoekkel: e.event_id,
        // Triggeren legger inn jobben for kommentaren, som krever Catenda-prosjektet i målet.
        innhold: JSON.stringify({ maal: { catenda_project_id: randomUUID() } }),
        innhold_sha256: 'a'.repeat(64),
      });
      await settInn(r, 'kjernebuffer', {
        sak_id: s.sak_id,
        prosjekt_id: prosjekt,
        visning: '{}',
        projeksjonsversjon: 1,
        regelversjon: 1,
        leserformat: 1,
        saksversjon: 1,
      });
      await settInn(r, 'notat', n);
    });
    return { s, n };
  }

  /** Antall rader for saken i hver av sakstabellene, slik konteksten ser dem. */
  async function synlig(
    k: Kontekstvalg | null,
    sakId: unknown,
    som: 'eier' | 'kjoeretid' = 'kjoeretid'
  ) {
    return iKontekst(
      k,
      async (r) => {
        const svar: Record<string, number> = {};
        for (const tabell of SAKSTABELLER) {
          const rad = await r()
            .input('sak', sql.NVarChar(36), sakId)
            .query<{ n: number }>(`SELECT COUNT(*) AS n FROM koe.${tabell} WHERE sak_id = @sak`);
          svar[tabell] = rad.recordset[0].n;
        }
        return svar;
      },
      som
    );
  }

  const ALLE = Object.fromEntries(SAKSTABELLER.map((t) => [t, 1]));
  const INGEN = Object.fromEntries(SAKSTABELLER.map((t) => [t, 0]));
  const UTEN_NOTAT = { ...ALLE, notat: 0 };

  describe('lesing over prosjektgrensen', () => {
    it('kontrollsak: kjøretiden ser saken, brevet, oppdraget, bufferen og notatet i teamets kontekst', async () => {
      const { s } = await lagretSak();
      expect(await synlig({ aktor: b.te }, s.sak_id)).toEqual(ALLE);
    });

    it('uten kontekst ser verken kjøretiden eller eieren noe (radsikkerheten gjelder eieren)', async () => {
      const { s } = await lagretSak();
      expect(await synlig(null, s.sak_id)).toEqual(INGEN);
      expect(await synlig(null, s.sak_id, 'eier')).toEqual(INGEN);
    });

    it.each<[string, () => Kontekstvalg]>([
      ['medlemmet i P2, med P2 i konteksten', () => ({ aktor: b.p2, prosjekt: P2, team: TE_P2 })],
      ['medlemmet i P2, med P1 i konteksten', () => ({ aktor: b.p2, prosjekt: P1 })],
      ['TE i P1, med P2 i konteksten', () => ({ aktor: b.te, prosjekt: P2, team: TE_P2 })],
      ['et inaktivt medlemskap', () => ({ aktor: b.inaktiv })],
      ['en ukjent aktør', () => ({ aktor: randomUUID() })],
      ['et prosjekt med en hale i konteksten', () => ({ aktor: b.te, prosjekt: `${P1}x` })],
      [
        'et prosjekt med mellomrom til slutt i konteksten (#581)',
        () => ({ aktor: b.te, prosjekt: `${P1} ` }),
      ],
    ])('%s ser ingenting fra saken i P1', async (_, k) => {
      const { s } = await lagretSak();
      expect(await synlig(k(), s.sak_id)).toEqual(INGEN);
    });

    it('et prosjekt som ikke er aktivt, gir ingenting, også for et aktivt medlem', async () => {
      const s = sak(INAKTIVT);
      const feil = await avvisning(
        iKontekst({ aktor: b.te, prosjekt: INAKTIVT, team: TE_P3 }, (r) =>
          settInn(r, 'sak_metadata', s)
        )
      );
      expect(feil).toBe(BLOKKERT);
    });

    // Arbeidsvalget 08.12 i #2765: «er prosjektet aktivt» og «er aktøren medlem» har ett hjem
    // hver. En modul som nevner flaggene eller medlemskapet, står her med grunnen til at den
    // ikke spør gjennom `koe_sikkerhet.koblet_prosjekt`, `aktivt_prosjekt`, `medlemskap` eller
    // `aktivt_medlemskap` (DL-U17 punkt 10); en ny modul
    // gjør testen rød.
    it('bare de fire funksjonene og modulene med en grunn leser flaggene og medlemskapet direkte', async () => {
      const FLAGGENE: Record<string, string> = {
        'koe_sikkerhet.koblet_prosjekt': 'hjemmet for lesingen',
        'koe_sikkerhet.aktivt_prosjekt': 'hjemmet for handlingene',
        'koe_sikkerhet.medlemskap': 'gir flagget videre fra koblet_prosjekt',
        'koe.projects_tilgangslogg': 'logger endringen av statusen',
        'koe_api.krev_aktiv_kontrakt': 'låser statusen til skrivingen er ferdig',
        'koe_drift.kontraktsstatus': 'driften leser og setter statusen (DL-U20)',
        'koe_drift.sett_kontrakt_aktiv': 'driften leser og setter statusen (DL-U20)',
        'koe.catenda_project_configs_kobling_endret':
          'triggeren som reagerer på at koblingen endres',
        'koe.catenda_project_configs_tilgangslogg': 'logger endringen av koblingen',
        'koe_api.brukerens_prosjekter': 'gir flagget som felt; tilgangen er medlemskap',
        'koe_api.prosjekt': 'gir flagget som felt; tilgangen er medlemskap',
        'koe_api.prosjektkobling': 'gir koblingen og statusen; krever også koblet_prosjekt',
        'koe_api.opprett_sak': 'topic-boardet for nye saker står på koblingen',
        'koe_api.deaktiver_ved_innlogging': 'medlemssynkroniseringen følger koblingen',
        'koe_api.synkroniser_medlemskap': 'medlemssynkroniseringen følger koblingen',
        'koe_api.medlemsliste_alder': 'medlemssynkroniseringen følger koblingen',
        'koe_api.lagre_teamliste': 'lista over teamene følger koblingen (DL-U21)',
        'koe_api.hent_jobb': 'jobbene følger koblingen (#1210)',
        'koe_api.leveringsmaal': 'jobbene følger koblingen (#1210)',
        'koe_api.topicens_prosjekt': 'webhooken følger koblingen (#1210)',
        'koe_sikkerhet.prosjekt_med_topicboard':
          'webhooken og jobbene følger koblingen med topicboardet (#1210, #2858)',
        'koe_drift.kontraktsteam': 'driften leser og setter koblingen',
        'koe_drift.registrer_prosjekt': 'driften leser og setter koblingen',
        'koe_drift.skriv_kontraktsteam': 'driften leser og setter koblingen',
        'koe_drift.skriv_kobling': 'driften leser og setter koblingen',
      };
      const MEDLEMSKAPET: Record<string, string> = {
        'koe_sikkerhet.medlemskap': 'hjemmet',
        'koe.app_project_memberships_tilbakekall': 'triggeren på tabellen',
        'koe.catenda_project_configs_kobling_endret':
          'gjør medlemskapene inaktive når koblingen endres',
        'koe_api.deaktiver_ved_innlogging': 'skriver medlemskapet',
        'koe_api.synkroniser_medlemskap': 'skriver medlemskapet',
        'koe_api.sett_leserolle': 'skriver leserollen; kalleren prøves med aktivt_medlemskap',
        'koe_api.medlemmer': 'lister medlemmene; kalleren prøves med medlemskap',
        'koe.kan_godkjenne':
          'lister medlemmene som kan godkjenne; kontrakten prøves med aktivt_prosjekt',
      };
      const moduler = (moenster: string) =>
        base.pool
          .request()
          .input('m', sql.NVarChar(200), moenster)
          .query<{ navn: string }>(
            `SELECT OBJECT_SCHEMA_NAME(object_id) + N'.' + OBJECT_NAME(object_id) AS navn
               FROM sys.sql_modules WHERE definition LIKE @m ORDER BY navn`
          )
          .then((svar) => svar.recordset.map((m) => m.navn));
      expect(await moduler('%is_active%')).toEqual(Object.keys(FLAGGENE).sort());
      expect(await moduler('%app_project_memberships%')).toEqual(Object.keys(MEDLEMSKAPET).sort());
    });

    // DL-U17 punkt 10: er kontrakten inaktiv, kan medlemmene lese, men ikke handle. Er koblingen
    // ikke aktiv, når ingen prosjektet. Kontrollsaken er P1, der begge er aktive.
    describe('et prosjekt der ett av flaggene er 0, gir lesing, handling eller ingen av dem likt fra hvert predikat og oppslag', () => {
      const prosjekter = [
        ['P1 (kontrollsak)', () => ({ prosjekt: P1, team: TE1 }), true, true],
        ['koe.projects.is_active = 0', () => ({ prosjekt: INAKTIVT, team: TE_P3 }), true, false],
        ['koblingen er ikke aktiv', () => ({ prosjekt: KOBLING_AV, team: TE_P5 }), false, false],
      ] as const;
      const INNLEGG = `N'dokument_registrert', N'{"utsagn":[{"art":"innlegg"}]}'`;
      const SVAR = `N'dokument_registrert', N'{"svar":[{}]}'`;
      const PREDIKATER = [
        ['kontraktsmedlem(@p)', 'lesing'],
        ['medlem(@p)', 'lesing'],
        // Leveringsjobben for innlegget.
        ['jobbkjoerer_eller_kontraktsmedlem(@p)', 'lesing'],
        ['notat_synlig(@p, @t)', 'lesing'],
        ["skriver_ogsaa_inaktiv(@p, @a, N'TE', @t, 1)", 'lesing'],
        [`hendelse_skriver(@p, @a, N'TE', @t, ${INNLEGG})`, 'lesing'],
        [`hendelse_skriver(@p, @a, N'TE', @t, ${SVAR})`, 'handling'],
        ["skriver(@p, @a, N'TE', @t, 1)", 'handling'],
        ['oppretter(@p, @a)', 'handling'],
        ['aktivt_kontraktsmedlem(@p)', 'handling'],
        ['teamet_i_aktivt_prosjekt(@p, @t)', 'handling'],
      ] as const;

      it.each(prosjekter)('%s: predikatene i koe_sikkerhet', async (_, valg, lesing, handling) => {
        const { prosjekt, team: t } = valg();
        const svar = await iKontekst({ aktor: b.te, prosjekt, team: t }, (r) =>
          r()
            .input('p', sql.NVarChar(100), prosjekt)
            .input('a', sql.UniqueIdentifier, b.te)
            .input('t', sql.NVarChar(32), t)
            .query<Record<string, number>>(
              `SELECT ${PREDIKATER.map(
                ([f], i) => `(SELECT COUNT(*) FROM koe_sikkerhet.${f}) AS p${i}`
              ).join(', ')}`
            )
        );
        const rad = svar.recordset[0];
        expect(PREDIKATER.map((_, i) => rad[`p${i}`] > 0)).toEqual(
          PREDIKATER.map(([, krav]) => (krav === 'lesing' ? lesing : handling))
        );
      });

      it.each(prosjekter)('%s: oppslagene i koe_api', async (_, valg, lesing, handling) => {
        const { prosjekt } = valg();
        const kall = (prosedyre: string, ekstra: (r: sql.Request) => sql.Request = (r) => r) =>
          ekstra(
            kjoeretid.pool
              .request()
              .input('aktor', sql.UniqueIdentifier, b.te)
              .input('prosjekt', sql.NVarChar(4000), prosjekt)
          )
            .execute(`koe_api.${prosedyre}`)
            .then((svar) => svar.recordset.length > 0);
        const kobling = await kjoeretid.pool
          .request()
          .input('prosjekt', sql.NVarChar(4000), prosjekt)
          .execute('koe_api.prosjektkobling')
          .then((svar) => svar.recordset.length > 0);
        // En admin setter leserollen til et annet medlem; uten en aktiv admin endres ingenting.
        const leserolle = await kjoeretid.pool
          .request()
          .input('aktor', sql.UniqueIdentifier, b.admin)
          .input('prosjekt', sql.NVarChar(4000), prosjekt)
          .input('medlem', sql.UniqueIdentifier, b.te)
          .input('leserolle', sql.Bit, 0)
          .output('endret', sql.Bit)
          .execute('koe_api.sett_leserolle')
          .then((svar) => (svar.output as { endret: boolean }).endret);
        const mine = await kjoeretid.pool
          .request()
          .input('aktor', sql.UniqueIdentifier, b.te)
          .execute<{ id: string }>('koe_api.brukerens_prosjekter')
          .then((svar) => svar.recordset.some((p) => p.id === prosjekt));
        expect({
          prosjektkobling: kobling,
          prosjektmedlemskap: await kall('prosjektmedlemskap'),
          teamtilhoerighet: await kall('teamtilhoerighet'),
          medlemmer: await kall('medlemmer'),
          prosjekt: await kall('prosjekt'),
          brukerens_prosjekter: mine,
          sett_leserolle: leserolle,
        }).toEqual({
          prosjektkobling: lesing,
          prosjektmedlemskap: lesing,
          teamtilhoerighet: lesing,
          medlemmer: lesing,
          prosjekt: lesing,
          brukerens_prosjekter: lesing,
          sett_leserolle: handling,
        });
      });
    });

    // Kilde: «Prosjektgrensen» i `.claude/rules/tilgang.md`: medlemskapet leses for hver rad, så et
    // tilbakekalt medlemskap gjelder også for en transaksjon som er i gang (#3373).
    it('et medlemskap som trekkes tilbake mens transaksjonen er i gang, stenger lesingen og skrivingen i den', async () => {
      const { s } = await lagretSak();
      const antall = (r: Foresp) =>
        r()
          .input('sak', sql.NVarChar(36), s.sak_id)
          .query<{ n: number }>('SELECT COUNT(*) AS n FROM koe.hendelse WHERE sak_id = @sak')
          .then((x) => x.recordset[0].n);
      const sett = (aktiv: 0 | 1) =>
        base.pool.request().query(
          `UPDATE koe.app_project_memberships SET active = ${aktiv}
              WHERE project_id = N'${P1}' AND user_id = '${b.kollega}'`
        );
      try {
        const feil = await avvisning(
          iKontekst({ aktor: b.kollega }, async (r) => {
            expect(await antall(r)).toBe(1);
            await sett(0);
            expect(await antall(r)).toBe(0);
            await settInn(r, 'notat', notat(s, { aktor_id: b.kollega }));
          })
        );
        expect(feil).toBe(BLOKKERT);
      } finally {
        await sett(1);
      }
    });

    it('konteksten gjelder ikke i en senere transaksjon på samme forbindelse', async () => {
      const { s } = await lagretSak();
      // Én batch, så begge transaksjonene går på samme forbindelse og sesjon.
      const svar = await base.pool
        .request()
        .input('aktor', sql.NVarChar(36), b.te)
        .input('team', sql.NVarChar(32), TE1)
        .input('sak', sql.NVarChar(36), s.sak_id).query<{ i_samme: number; i_neste: number }>(`
          DECLARE @tx bigint, @i_samme int, @i_neste int;
          BEGIN TRANSACTION;
          SET @tx = CURRENT_TRANSACTION_ID();
          EXEC sp_set_session_context N'koe_aktor', @aktor;
          EXEC sp_set_session_context N'koe_prosjekt', N'${P1}';
          EXEC sp_set_session_context N'koe_side', N'TE';
          EXEC sp_set_session_context N'koe_team', @team;
          EXEC sp_set_session_context N'koe_tx', @tx;
          SET @i_samme = (SELECT COUNT(*) FROM koe.hendelse WHERE sak_id = @sak);
          COMMIT;
          BEGIN TRANSACTION;
          SET @i_neste = (SELECT COUNT(*) FROM koe.hendelse WHERE sak_id = @sak);
          COMMIT;
          EXEC sp_set_session_context N'koe_tx', NULL;
          SELECT @i_samme AS i_samme, @i_neste AS i_neste;`);
      expect(svar.recordset).toEqual([{ i_samme: 1, i_neste: 0 }]);
    });
  });

  describe('interne notater: skjerming på team, fail-closed', () => {
    it.each<[string, () => Kontekstvalg, Rad]>([
      ['teamet som skrev, også en kollega', () => ({ aktor: b.kollega }), ALLE],
      ['et annet team på samme side', () => ({ aktor: b.te, team: TE2 }), UTEN_NOTAT],
      ['motparten', () => ({ aktor: b.bh, side: 'BH', team: BH1 }), UTEN_NOTAT],
      ['leserollen i teamet', () => ({ aktor: b.leser }), UTEN_NOTAT],
      ['forfatteren uten team', () => ({ aktor: b.te, team: null }), UTEN_NOTAT],
      ['forfatteren på feil side', () => ({ aktor: b.te, side: 'BH' }), INGEN],
      ['forfatteren med en hale på teamet', () => ({ aktor: b.te, team: `${TE1}0` }), INGEN],
      [
        'forfatteren med mellomrom etter teamet (#581)',
        () => ({ aktor: b.te, team: `${TE1} ` }),
        INGEN,
      ],
      ['forfatteren med mellomrom etter siden (#581)', () => ({ aktor: b.te, side: 'TE ' }), INGEN],
      ['et medlem uten side (#1056)', () => ({ aktor: b.kollega, side: null, team: null }), INGEN],
      [
        'leserollen uten side (DL-U15)',
        () => ({ aktor: b.leser, side: null, team: null }),
        UTEN_NOTAT,
      ],
    ])('%s ser notatet bare når teamet er forfatterens', async (_, k, forventet) => {
      const { s } = await lagretSak();
      expect(await synlig(k(), s.sak_id)).toEqual(forventet);
    });

    it.each<[string, () => Kontekstvalg, () => Rad]>([
      ['et annet team enn konteksten', () => ({ aktor: b.te }), () => ({ aktor_team_id: TE2 })],
      ['et team fra motparten', () => ({ aktor: b.te }), () => ({ aktor_team_id: BH1 })],
      ['en annen aktør enn konteksten', () => ({ aktor: b.te }), () => ({ aktor_id: b.kollega })],
      ['en annen side enn konteksten', () => ({ aktor: b.te }), () => ({ aktor_rolle: 'BH' })],
      ['et team, når konteksten er uten team', () => ({ aktor: b.te, team: null }), () => ({})],
      ['leserollen', () => ({ aktor: b.leser }), () => ({ aktor_id: b.leser })],
    ])('eieren kan ikke skrive et notat med %s (blokkpredikatet)', async (_, k, overstyr) => {
      const { s } = await lagretSak();
      const feil = await avvisning(
        iKontekst(k(), (r) => settInn(r, 'notat', notat(s, overstyr())))
      );
      expect(feil).toBe(BLOKKERT);
    });

    it('et notat uten team avvises av kolonnen (515), og predikatet krever team for notatet', async () => {
      const { s } = await lagretSak();
      const feil = await avvisning(
        iKontekst({ aktor: b.te, team: null }, (r) =>
          settInn(r, 'notat', notat(s, { aktor_team_id: null }))
        )
      );
      expect(feil).toBe(IKKE_NULL);
      const svar = await iKontekst({ aktor: b.te, team: null }, (r) =>
        r()
          .input('p', sql.NVarChar(100), P1)
          .input('a', sql.UniqueIdentifier, b.te)
          .query<{ notat: number; brev: number }>(
            `SELECT SIGN((SELECT COUNT(*) FROM koe_sikkerhet.skriver(@p, @a, N'TE', NULL, 1))) AS notat,
                    SIGN((SELECT COUNT(*) FROM koe_sikkerhet.skriver(@p, @a, N'TE', NULL, 0))) AS brev`
          )
      );
      expect(svar.recordset).toEqual([{ notat: 0, brev: 1 }]);
    });

    it('en kollega i teamet kan ikke endre, flytte eller slette forfatterens notat', async () => {
      const { s, n } = await lagretSak();
      for (const setning of [
        "UPDATE koe.notat SET tekst = N'Endret' WHERE notat_id = @id",
        'UPDATE koe.notat SET aktor_id = @kollega WHERE notat_id = @id',
        'DELETE koe.notat WHERE notat_id = @id',
      ]) {
        const feil = await avvisning(
          iKontekst({ aktor: b.kollega }, (r) =>
            r()
              .input('id', sql.UniqueIdentifier, n.notat_id)
              .input('kollega', sql.UniqueIdentifier, b.kollega)
              .query(setning)
          )
        );
        expect({ setning, feil }).toEqual({ setning, feil: BLOKKERT });
      }
      expect((await synlig({ aktor: b.te }, s.sak_id)).notat).toBe(1);
    });

    it('forfatteren kan ikke flytte notatet til et annet team eller en annen aktør', async () => {
      const { n } = await lagretSak();
      for (const sett of ['aktor_team_id = @team2', 'aktor_id = @kollega']) {
        const feil = await avvisning(
          iKontekst({ aktor: b.te }, (r) =>
            r()
              .input('id', sql.UniqueIdentifier, n.notat_id)
              .input('team2', sql.NVarChar(32), TE2)
              .input('kollega', sql.UniqueIdentifier, b.kollega)
              .query(`UPDATE koe.notat SET ${sett} WHERE notat_id = @id`)
          )
        );
        expect({ sett, feil }).toEqual({ sett, feil: BLOKKERT });
      }
    });

    it('motparten sletter ikke notatet (det er filtrert bort); forfatteren sletter det', async () => {
      const { s, n } = await lagretSak();
      const slett = (k: Kontekstvalg) =>
        iKontekst(k, (r) =>
          r()
            .input('id', sql.UniqueIdentifier, n.notat_id)
            .query('DELETE koe.notat WHERE notat_id = @id')
        );
      expect((await slett({ aktor: b.bh, side: 'BH', team: BH1 })).rowsAffected).toEqual([0]);
      expect((await slett({ aktor: b.te })).rowsAffected).toEqual([1]);
      expect((await synlig({ aktor: b.te }, s.sak_id)).notat).toBe(0);
    });
  });

  describe('skriving i journalen (DL-U4)', () => {
    async function skrivBrev(k: Kontekstvalg, overstyr: Rad) {
      const { s } = await lagretSak();
      return iKontekst(k, (r) => settInn(r, 'hendelse', brev(s, { versjon: 2, ...overstyr })));
    }

    it('kontrollsak: et brev uten team lagres når siden er entydig og konteksten er uten team', async () => {
      await skrivBrev({ aktor: b.te, team: null }, { aktor_team_id: null });
    });

    it('kontrollsak: motparten skriver med sitt team', async () => {
      await skrivBrev(
        { aktor: b.bh, side: 'BH', team: BH1 },
        { aktor_id: b.bh, aktor_rolle: 'BH', aktor_team_id: BH1 }
      );
    });

    it.each<[string, () => Kontekstvalg, () => Rad]>([
      ['uten team når teamet er entydig', () => ({ aktor: b.te }), () => ({ aktor_team_id: null })],
      ['med team når konteksten er uten', () => ({ aktor: b.te, team: null }), () => ({})],
      ['med et annet team enn konteksten', () => ({ aktor: b.te }), () => ({ aktor_team_id: TE2 })],
      ['med motpartens team', () => ({ aktor: b.te }), () => ({ aktor_team_id: BH1 })],
      [
        'på en annen side enn konteksten',
        () => ({ aktor: b.te, team: null }),
        () => ({ aktor_rolle: 'BH', aktor_team_id: null }),
      ],
      ['i en annen aktørs navn', () => ({ aktor: b.te }), () => ({ aktor_id: b.kollega })],
      ['fra leserollen', () => ({ aktor: b.leser }), () => ({ aktor_id: b.leser })],
      ['fra et inaktivt medlemskap', () => ({ aktor: b.inaktiv }), () => ({ aktor_id: b.inaktiv })],
      [
        'med en hale på siden i konteksten',
        () => ({ aktor: b.te, side: 'TEX', team: null }),
        () => ({ aktor_team_id: null }),
      ],
      ['med en hale på teamet i konteksten', () => ({ aktor: b.te, team: `${TE1}0` }), () => ({})],
      [
        'med mellomrom etter prosjektet i konteksten (#581)',
        () => ({ aktor: b.te, prosjekt: `${P1} ` }),
        () => ({}),
      ],
      [
        'med mellomrom etter siden i konteksten (#581)',
        () => ({ aktor: b.te, side: 'TE ', team: null }),
        () => ({ aktor_team_id: null }),
      ],
      [
        'med mellomrom etter teamet i konteksten (#581)',
        () => ({ aktor: b.te, team: `${TE1} ` }),
        () => ({}),
      ],
    ])('et brev %s avvises (blokkpredikatet)', async (_, k, overstyr) => {
      expect(await avvisning(skrivBrev(k(), overstyr()))).toBe(BLOKKERT);
    });

    it('et brev uten team avvises på en side prosjektet ikke har et kontraktsteam på', async () => {
      const { s } = await lagretSak(P2);
      const feil = await avvisning(
        iKontekst({ aktor: b.p2, prosjekt: P2, side: 'BH', team: null }, (r) =>
          settInn(r, 'hendelse', brev(s, { versjon: 2, aktor_rolle: 'BH', aktor_team_id: null }))
        )
      );
      expect(feil).toBe(BLOKKERT);
    });

    it('et brev i en sak i P2 avvises med P1 i konteksten', async () => {
      const { s } = await lagretSak(P2);
      const feil = await avvisning(
        iKontekst({ aktor: b.te }, (r) =>
          settInn(r, 'hendelse', brev(s, { versjon: 2, aktor_id: b.te }))
        )
      );
      expect(feil).toBe(BLOKKERT);
    });
  });

  describe('opprettelse av en sak, bufferen og oppdraget', () => {
    it.each<[string, () => Kontekstvalg, () => Rad]>([
      ['i en annen aktørs navn', () => ({ aktor: b.te }), () => sak(P1, b.kollega)],
      [
        'i et prosjekt aktøren ikke er medlem av',
        () => ({ aktor: b.te, prosjekt: P2, team: TE_P2 }),
        () => sak(P2),
      ],
      ['i P2 med P1 i konteksten', () => ({ aktor: b.te }), () => sak(P2)],
      ['fra leserollen', () => ({ aktor: b.leser }), () => sak(P1, b.leser)],
      [
        'med et team fra en annen side enn konteksten',
        () => ({ aktor: b.te, team: BH1 }),
        () => sak(),
      ],
      [
        'med mellomrom etter prosjektet i konteksten (#581)',
        () => ({ aktor: b.te, prosjekt: `${P1} ` }),
        () => sak(),
      ],
      [
        'med mellomrom etter siden i konteksten (#581)',
        () => ({ aktor: b.te, side: 'TE ' }),
        () => sak(),
      ],
      [
        'med mellomrom etter teamet i konteksten (#581)',
        () => ({ aktor: b.te, team: `${TE1} ` }),
        () => sak(),
      ],
    ])('en sak %s avvises (blokkpredikatet)', async (_, k, s) => {
      const feil = await avvisning(iKontekst(k(), (r) => settInn(r, 'sak_metadata', s())));
      expect(feil).toBe(BLOKKERT);
    });

    it('kontrollsak: en sak opprettes uten team når siden er entydig', async () => {
      await iKontekst({ aktor: b.te, team: null }, (r) => settInn(r, 'sak_metadata', sak()));
    });

    it('bufferen for en sak i P2 skrives ikke med P1 i konteksten', async () => {
      const s = sak(P2, b.p2);
      await iKontekst({ aktor: b.p2, prosjekt: P2, team: TE_P2 }, (r) =>
        settInn(r, 'sak_metadata', s)
      );
      const feil = await avvisning(
        iKontekst({ aktor: b.te }, (r) =>
          settInn(r, 'kjernebuffer', {
            sak_id: s.sak_id,
            prosjekt_id: P2,
            visning: '{}',
            projeksjonsversjon: 1,
            regelversjon: 1,
            leserformat: 1,
            saksversjon: 2,
          })
        )
      );
      expect(feil).toBe(BLOKKERT);
    });
  });

  describe('rettighetene til kjøretiden (arbeidsvalg 5)', () => {
    // 1088 og 33268 er «finnes ikke, eller du har ikke rettighetene».
    it.each<[string, string, number]>([
      ...SAKSTABELLER.flatMap((t): [string, string, number][] => [
        [`INSERT i ${t}`, `INSERT koe.${t} DEFAULT VALUES;`, INGEN_RETT],
        [`UPDATE i ${t}`, `UPDATE koe.${t} SET prosjekt_id = prosjekt_id WHERE 1 = 0;`, INGEN_RETT],
        [`DELETE i ${t}`, `DELETE koe.${t} WHERE 1 = 0;`, INGEN_RETT],
      ]),
      ['TRUNCATE av bufferen', 'TRUNCATE TABLE koe.kjernebuffer;', 1088],
      [
        'å slå av policyen',
        'ALTER SECURITY POLICY koe_sikkerhet.tilgang WITH (STATE = OFF);',
        33268,
      ],
      ['å lese et predikat direkte', "SELECT * FROM koe_sikkerhet.medlem(N'x');", INGEN_RETT],
      ['å slå av en trigger', 'DISABLE TRIGGER koe.hendelse_uforanderlig ON koe.hendelse;', 1088],
      // 230 er «ingen rett på kolonnen»; «levert» leser bare tidspunktet (#805).
      [
        'å lese Catenda-ID-en i kvitteringen',
        'SELECT catenda_id FROM koe.leveringskvittering WHERE 1 = 0;',
        230,
      ],
      ['å lese hele kvitteringen', 'SELECT * FROM koe.leveringskvittering WHERE 1 = 0;', 230],
    ])('kjøretiden avvises ved %s (%i)', async (_, setning, nummer) => {
      const feil = await avvisning(
        base.pool.request().batch(
          `EXECUTE AS USER = '${KJOERETID}';
           BEGIN TRY ${setning} END TRY BEGIN CATCH REVERT; THROW; END CATCH;
           REVERT;`
        )
      );
      expect(feil).toBe(nummer);
    });

    it('policyen er på og bundet etter forsøkene', async () => {
      const svar = await base.pool
        .request()
        .query(`SELECT name, is_enabled, is_schema_bound FROM sys.security_policies`);
      expect(svar.recordset).toEqual([
        { name: 'tilgang', is_enabled: true, is_schema_bound: true },
      ]);
    });

    it('kjøretiden har nøyaktig disse rettighetene', async () => {
      const svar = await base.pool.request().query<{ rett: string }>(
        `SELECT CONCAT(p.state_desc, N' ', p.permission_name, N' ',
                       CASE p.class WHEN 1 THEN CONCAT(OBJECT_SCHEMA_NAME(p.major_id), N'.', OBJECT_NAME(p.major_id))
                                    WHEN 3 THEN CONCAT(N'SCHEMA::', SCHEMA_NAME(p.major_id))
                                    ELSE p.class_desc END,
                       CASE WHEN p.minor_id > 0 THEN CONCAT(N' (', COL_NAME(p.major_id, p.minor_id), N')') END) AS rett
           FROM sys.database_permissions p
          WHERE p.grantee_principal_id = DATABASE_PRINCIPAL_ID(N'koe_runtime')`
      );
      expect(svar.recordset.map((r) => r.rett).sort()).toEqual([
        'GRANT EXECUTE koe_api.aktornavn',
        'GRANT EXECUTE koe_api.bind_vedlegg',
        'GRANT EXECUTE koe_api.bruk_innloggingsforsoek',
        'GRANT EXECUTE koe_api.brukerens_prosjekter',
        'GRANT EXECUTE koe_api.catenda_identitet',
        'GRANT EXECUTE koe_api.deaktiver_ved_innlogging',
        'GRANT EXECUTE koe_api.flytt_vedlegg_til_sak',
        'GRANT EXECUTE koe_api.forny_arbeidslease',
        'GRANT EXECUTE koe_api.forny_lease',
        'GRANT EXECUTE koe_api.godkjenner_i_pakken',
        'GRANT EXECUTE koe_api.hent_jobb',
        'GRANT EXECUTE koe_api.hentemerke',
        'GRANT EXECUTE koe_api.innboksens_sak',
        'GRANT EXECUTE koe_api.koblede_prosjekter',
        'GRANT EXECUTE koe_api.kontraktsfrister',
        'GRANT EXECUTE koe_api.kontraktsparter',
        'GRANT EXECUTE koe_api.kvitter_brevkommentar',
        'GRANT EXECUTE koe_api.kvitter_dokument',
        'GRANT EXECUTE koe_api.kvitter_kommentar',
        'GRANT EXECUTE koe_api.kvitter_levering',
        'GRANT EXECUTE koe_api.kvitter_topic',
        'GRANT EXECUTE koe_api.kvitter_vedlegg',
        'GRANT EXECUTE koe_api.kvittering',
        'GRANT EXECUTE koe_api.kvittert_sak',
        'GRANT EXECUTE koe_api.laas_journalen',
        'GRANT EXECUTE koe_api.lag_godkjenningspakke',
        'GRANT EXECUTE koe_api.lagre_brevdokument',
        'GRANT EXECUTE koe_api.lagre_teamliste',
        'GRANT EXECUTE koe_api.lagre_vedlegg',
        'GRANT EXECUTE koe_api.lagre_vedlegg_uten_sak',
        'GRANT EXECUTE koe_api.lagret_brevdokument',
        'GRANT EXECUTE koe_api.les_brev',
        'GRANT EXECUTE koe_api.les_sesjon',
        'GRANT EXECUTE koe_api.les_tildelt_sakskode',
        'GRANT EXECUTE koe_api.leveringsmaal',
        'GRANT EXECUTE koe_api.leverte_vedlegg',
        'GRANT EXECUTE koe_api.logg_tilgang',
        'GRANT EXECUTE koe_api.medlemmer',
        'GRANT EXECUTE koe_api.medlemsliste_alder',
        'GRANT EXECUTE koe_api.migrasjonshistorikk',
        'GRANT EXECUTE koe_api.motta_hendelse',
        'GRANT EXECUTE koe_api.mulige_godkjennere',
        'GRANT EXECUTE koe_api.navn_i_godkjenningen',
        'GRANT EXECUTE koe_api.neste_innkommende',
        'GRANT EXECUTE koe_api.neste_kommentar',
        'GRANT EXECUTE koe_api.neste_teamliste',
        'GRANT EXECUTE koe_api.opprett_innloggingsforsoek',
        'GRANT EXECUTE koe_api.opprett_sak',
        'GRANT EXECUTE koe_api.opprett_sesjon',
        'GRANT EXECUTE koe_api.prosjekt',
        'GRANT EXECUTE koe_api.prosjektkobling',
        'GRANT EXECUTE koe_api.prosjektmedlemskap',
        'GRANT EXECUTE koe_api.registrer_behandling',
        'GRANT EXECUTE koe_api.registrer_godkjenningshandling',
        'GRANT EXECUTE koe_api.registrer_innkommende_forsoek',
        'GRANT EXECUTE koe_api.registrer_jobbfeil',
        'GRANT EXECUTE koe_api.rydd_utloepte',
        'GRANT EXECUTE koe_api.saker_i_prosjektet',
        'GRANT EXECUTE koe_api.sakskode',
        'GRANT EXECUTE koe_api.saksliste',
        'GRANT EXECUTE koe_api.sett_leserolle',
        'GRANT EXECUTE koe_api.skriv_hendelse',
        'GRANT EXECUTE koe_api.skrivetidspunkt',
        'GRANT EXECUTE koe_api.slett_sesjon',
        'GRANT EXECUTE koe_api.slett_vedlegg',
        'GRANT EXECUTE koe_api.slett_vedlegg_uten_sak',
        'GRANT EXECUTE koe_api.slipp_arbeidslease',
        'GRANT EXECUTE koe_api.stansede_leveringer',
        'GRANT EXECUTE koe_api.synkroniser_medlemskap',
        'GRANT EXECUTE koe_api.ta_innbokslease',
        'GRANT EXECUTE koe_api.teamtilhoerighet',
        'GRANT EXECUTE koe_api.tittel_avvist_for_topic',
        'GRANT EXECUTE koe_api.topicens_prosjekt',
        'GRANT EXECUTE koe_api.vedlegg_i_levering',
        'GRANT EXECUTE koe_api.vedleggsinnhold',
        'GRANT EXECUTE koe_api.ventende_pakker',
        'GRANT SELECT koe.brevlesing',
        'GRANT SELECT koe.godkjenningshandling',
        'GRANT SELECT koe.godkjenningspakke',
        'GRANT SELECT koe.godkjenningssteg',
        'GRANT SELECT koe.hendelse',
        'GRANT SELECT koe.kjernebuffer',
        // Bare kolonnene «levert» trenger (#805).
        'GRANT SELECT koe.leveringskvittering (kvittert)',
        'GRANT SELECT koe.leveringskvittering (leveringsoppdrag_id)',
        'GRANT SELECT koe.leveringskvittering (operasjon)',
        'GRANT SELECT koe.leveringsoppdrag',
        'GRANT SELECT koe.notat',
        'GRANT SELECT koe.sak_metadata',
        // #2998: relasjonene, lest med `lesRelasjoner` i `server/lager.ts`.
        'GRANT SELECT koe.sakrelasjon',
        'GRANT SELECT koe.vedlegg',
        'GRANT SELECT koe.vedlegg_uten_sak',
      ]);
    });

    it('kjøreveien har ingen rettigheter, bare eierskapskjeden i prosedyrene som kjører som den (#741)', async () => {
      const svar = await base.pool.request().query<{ rett: string; innlogging: number }>(
        `SELECT CONCAT(p.state_desc, N' ', p.permission_name, N' ', p.class_desc) AS rett,
                (SELECT COUNT(*) FROM sys.database_principals d
                  WHERE d.name = N'koe_jobbkjoerer' AND d.authentication_type_desc = N'NONE') AS innlogging
           FROM sys.database_permissions p
          WHERE p.grantee_principal_id = DATABASE_PRINCIPAL_ID(N'koe_jobbkjoerer')`
      );
      expect(svar.recordset).toEqual([{ rett: 'GRANT CONNECT DATABASE', innlogging: 1 }]);
      const somDen = await base.pool.request().query<{ prosedyre: string }>(
        `SELECT CONCAT(OBJECT_SCHEMA_NAME(m.object_id), N'.', OBJECT_NAME(m.object_id)) AS prosedyre
           FROM sys.sql_modules m
          WHERE m.execute_as_principal_id = DATABASE_PRINCIPAL_ID(N'koe_jobbkjoerer')`
      );
      expect(somDen.recordset.map((r) => r.prosedyre).sort()).toEqual([
        'koe_api.forny_lease',
        'koe_api.hent_jobb',
        'koe_api.koble_topic',
        'koe_api.kvitter_brevkommentar',
        'koe_api.kvitter_dokument',
        'koe_api.kvitter_kommentar',
        'koe_api.kvitter_levering',
        'koe_api.kvitter_topic',
        'koe_api.kvitter_vedlegg',
        'koe_api.lagre_brevdokument',
        'koe_api.neste_innkommende',
        'koe_api.neste_kommentar',
        'koe_api.registrer_behandling',
        'koe_api.registrer_innkommende_forsoek',
        'koe_api.registrer_jobbfeil',
        'koe_api.start_innkommende_paa_nytt',
        'koe_api.start_jobb_paa_nytt',
        'koe_api.tittel_avvist_for_topic',
        'koe_api.topicens_prosjekt',
        'koe_api.vedlegg_i_levering',
        'koe_api.vedleggsinnhold',
        'koe_drift.antall_brev_ikke_levert',
        'koe_drift.brev_etter_tidspunkt',
      ]);
    });

    it('godkjenneroppslaget har ingen rettigheter, bare eierskapskjeden i prosedyrene som kjører som det (G2 i #831)', async () => {
      const svar = await base.pool.request().query<{ rett: string; innlogging: number }>(
        `SELECT CONCAT(p.state_desc, N' ', p.permission_name, N' ', p.class_desc) AS rett,
                (SELECT COUNT(*) FROM sys.database_principals d
                  WHERE d.name = N'koe_godkjenneroppslag' AND d.authentication_type_desc = N'NONE') AS innlogging
           FROM sys.database_permissions p
          WHERE p.grantee_principal_id = DATABASE_PRINCIPAL_ID(N'koe_godkjenneroppslag')`
      );
      expect(svar.recordset).toEqual([{ rett: 'GRANT CONNECT DATABASE', innlogging: 1 }]);
      const somDen = await base.pool.request().query<{ prosedyre: string }>(
        `SELECT CONCAT(OBJECT_SCHEMA_NAME(m.object_id), N'.', OBJECT_NAME(m.object_id)) AS prosedyre
           FROM sys.sql_modules m
          WHERE m.execute_as_principal_id = DATABASE_PRINCIPAL_ID(N'koe_godkjenneroppslag')`
      );
      expect(somDen.recordset.map((r) => r.prosedyre).sort()).toEqual([
        'koe_api.godkjenner_i_pakken',
        'koe_api.ventende_pakker',
        'koe_drift.antall_svar_til_godkjenning',
      ]);
    });

    it('grenseoppslaget har ingen rettigheter, bare eierskapskjeden i de to prosedyrene som kjører som det (#1106)', async () => {
      const svar = await base.pool.request().query<{ rett: string; innlogging: number }>(
        `SELECT CONCAT(p.state_desc, N' ', p.permission_name, N' ', p.class_desc) AS rett,
                (SELECT COUNT(*) FROM sys.database_principals d
                  WHERE d.name = N'koe_grenseoppslag' AND d.authentication_type_desc = N'NONE') AS innlogging
           FROM sys.database_permissions p
          WHERE p.grantee_principal_id = DATABASE_PRINCIPAL_ID(N'koe_grenseoppslag')`
      );
      expect(svar.recordset).toEqual([{ rett: 'GRANT CONNECT DATABASE', innlogging: 1 }]);
      const somDen = await base.pool.request().query<{ prosedyre: string }>(
        `SELECT CONCAT(OBJECT_SCHEMA_NAME(m.object_id), N'.', OBJECT_NAME(m.object_id)) AS prosedyre
           FROM sys.sql_modules m
          WHERE m.execute_as_principal_id = DATABASE_PRINCIPAL_ID(N'koe_grenseoppslag')`
      );
      expect(somDen.recordset.map((r) => r.prosedyre).sort()).toEqual([
        'koe_api.kvittert_sak',
        'koe_api.saker_i_prosjektet',
      ]);
    });

    it('innboksoppslaget har ingen rettigheter, bare eierskapskjeden i prosedyren som kjører som det, og slipper bare gjennom kvitteringen (#1210)', async () => {
      const svar = await base.pool.request().query<{ rett: string; innlogging: number }>(
        `SELECT CONCAT(p.state_desc, N' ', p.permission_name, N' ', p.class_desc) AS rett,
                (SELECT COUNT(*) FROM sys.database_principals d
                  WHERE d.name = N'koe_innboksoppslag' AND d.authentication_type_desc = N'NONE') AS innlogging
           FROM sys.database_permissions p
          WHERE p.grantee_principal_id = DATABASE_PRINCIPAL_ID(N'koe_innboksoppslag')`
      );
      expect(svar.recordset).toEqual([{ rett: 'GRANT CONNECT DATABASE', innlogging: 1 }]);
      const somDen = await base.pool.request().query<{ prosedyre: string }>(
        `SELECT CONCAT(OBJECT_SCHEMA_NAME(m.object_id), N'.', OBJECT_NAME(m.object_id)) AS prosedyre
           FROM sys.sql_modules m
          WHERE m.execute_as_principal_id = DATABASE_PRINCIPAL_ID(N'koe_innboksoppslag')`
      );
      expect(somDen.recordset.map((r) => r.prosedyre)).toEqual(['koe_api.innboksens_sak']);
      const tabeller = await base.pool.request().query<{ tabell: string }>(
        `SELECT DISTINCT OBJECT_NAME(p.target_object_id) AS tabell
           FROM sys.security_predicates p
          WHERE p.predicate_definition LIKE N'%innboksoppslag%'`
      );
      expect(tabeller.recordset.map((r) => r.tabell)).toEqual(['kvittering']);
    });

    it('kjøretiden kan ikke bli innboksoppslaget selv (#1210)', async () => {
      expect(
        await avvisning(kjoeretid.pool.request().query("EXECUTE AS USER = 'koe_innboksoppslag'"))
      ).toBe(KAN_IKKE_BLI);
    });

    // Kilde: #846 og #829 punkt 1. `TRY_CAST(… AS nvarchar(n))` kutter en lengre verdi uten
    // feil, så en prosedyre eller et predikat kan godta en kontekst radsikkerheten avviser.
    it('ingen definisjon i basen leser tekst fra SESSION_CONTEXT kortere enn nvarchar(4000) (#846)', async () => {
      const svar = await base.pool.request().query<{ navn: string; definisjon: string }>(
        `SELECT CONCAT(OBJECT_SCHEMA_NAME(object_id), N'.', OBJECT_NAME(object_id)) AS navn, definition AS definisjon
             FROM sys.sql_modules WHERE definition LIKE N'%SESSION_CONTEXT%'`
      );
      expect(
        svar.recordset.length,
        'forutsetning: basen har definisjoner som leser konteksten'
      ).toBeGreaterThan(10);
      const kuttende = svar.recordset.flatMap((r) =>
        [
          ...r.definisjon.matchAll(
            /SESSION_CONTEXT\s*\([^)]*\)\s+AS\s+n?var?char\s*\((\d+|max)\)/gi
          ),
        ]
          .filter((m) => m[1].toLowerCase() !== 'max' && Number(m[1]) < 4000)
          .map((m) => `${r.navn}: ${m[0]}`)
      );
      expect(kuttende).toEqual([]);
    });

    it('hver tabell kjøretiden kan lese, har et filterpredikat i policyen', async () => {
      const kjoeretid = await base.pool.request().query<{ tabell: string; filter: number }>(
        `SELECT DISTINCT CONCAT(OBJECT_SCHEMA_NAME(p.major_id), N'.', OBJECT_NAME(p.major_id)) AS tabell,
                (SELECT COUNT(*) FROM sys.security_predicates sp
                  WHERE sp.target_object_id = p.major_id AND sp.predicate_type = 0) AS filter
           FROM sys.database_permissions p JOIN sys.tables t ON t.object_id = p.major_id
          WHERE p.grantee_principal_id = DATABASE_PRINCIPAL_ID(N'koe_runtime') AND p.permission_name = N'SELECT'`
      );
      expect(kjoeretid.recordset.filter((r) => r.filter !== 1)).toEqual([]);
      expect(kjoeretid.recordset.map((r) => r.tabell).sort()).toEqual(
        // Kvitteringen har ingen `sak_id`; den leses for «levert» (#764), og L7 i
        // `levering.test.ts` viser at kjøretiden ikke kan skrive den. Vedleggene prøves
        // i `vedlegg.test.ts`, godkjenningspakkene i `godkjenning.test.ts` og relasjonene
        // mellom sakene i `henvisning.test.ts`.
        [
          ...SAKSTABELLER,
          'sakrelasjon',
          'brevlesing',
          'leveringskvittering',
          'vedlegg',
          'vedlegg_uten_sak',
          'godkjenningspakke',
          'godkjenningssteg',
          'godkjenningshandling',
        ]
          .map((t) => `koe.${t}`)
          .sort()
      );
    });
  });

  // Kilde: #1106 og regelen «Oppslagene i SQL Server» i `.claude/rules/tilgang.md`: de to
  // prosedyrene leser uavhengig av siden for prosjektet og aktøren i konteksten, når aktøren
  // er et aktivt medlem av et aktivt prosjekt. Over HTTP stopper serveren et ikke-medlem før
  // basen, så predikatet `koe_sikkerhet.grenseoppslag` prøves her (#1178).
  describe('grenseoppslaget uten kontraktsside (#1106)', () => {
    const GP = 'tilgang-p4';
    const TE_GP = team();
    const g: Record<'deaktiveres' | 'gp', string> = { deaktiveres: '', gp: '' };
    const UTEN_SIDE = { side: null, team: null };

    beforeAll(async () => {
      g.deaktiveres = await catendaBruker(base.pool);
      g.gp = await catendaBruker(base.pool);
      await base.pool.request().batch(`
        INSERT koe.projects (id, name, organisasjon_id, is_active) VALUES (N'${GP}', N'P4', N'org', 1);
        INSERT koe.app_project_memberships
          (project_id, user_id, catenda_subject, display_name, role, viewer_override, active)
        VALUES (N'${P1}', '${g.deaktiveres}', N'${team()}', N'', N'member', 0, 1),
               (N'${GP}', '${g.gp}', N'${team()}', N'', N'member', 0, 1),
               (N'${GP}', '${b.te}', N'${team()}', N'', N'member', 0, 1);
        INSERT koe.catenda_contract_teams (internal_project_id, team_id, contract_role)
        VALUES (N'${GP}', N'${TE_GP}', N'TE');
        INSERT koe.catenda_project_configs (internal_project_id, catenda_project_id, library_id, topic_board_id, is_active) VALUES (N'${GP}', NEWID(), NEWID(), NEWID(), 1);`);
    });

    /** En sak med det første brevet og kvitteringen for kommandoen som skrev det. */
    async function kvittertBrev(aktor: string, prosjekt = P1, teamet = TE1) {
      const s = sak(prosjekt, aktor);
      const e = brev(s, { aktor_team_id: teamet });
      const kommando = { id: randomUUID(), sum: randomBytes(32).toString('hex') };
      await iKontekst({ aktor, prosjekt, team: teamet }, async (r) => {
        await settInn(r, 'sak_metadata', s);
        await settInn(r, 'hendelse', e);
        await settInn(r, 'kvittering', {
          prosjekt_id: prosjekt,
          aktor_id: aktor,
          kommando_id: kommando.id,
          kommando_sha256: kommando.sum,
          sak_id: s.sak_id,
          event_id: e.event_id,
        });
      });
      return { sakId: s.sak_id as string, kommando };
    }

    const sakerIProsjektet = (r: Foresp, saker: unknown[]) =>
      r()
        .input('saker', sql.NVarChar(sql.MAX), JSON.stringify(saker))
        .execute<{ sak_id: string }>('koe_api.saker_i_prosjektet')
        .then((svar) => svar.recordset.map((rad) => rad.sak_id));

    const kvittertSak = (r: Foresp, kommando: { id: string; sum: string }) =>
      r()
        .input('kommando_id', sql.NVarChar(4000), kommando.id)
        .input('kommando_sha256', sql.NVarChar(4000), kommando.sum)
        .output('sak_id', sql.NVarChar(36))
        .execute('koe_api.kvittert_sak')
        .then((svar) => (svar.output as { sak_id: string | null }).sak_id);

    /** Hva kjøretiden får fra de to prosedyrene og fra en direkte lesing av saken, i konteksten. */
    const oppslag = (k: Kontekstvalg, sakId: string, kommando: { id: string; sum: string }) =>
      iKontekst(
        k,
        async (r) => ({
          saker_i_prosjektet: await sakerIProsjektet(r, [sakId]),
          kvittert_sak: await kvittertSak(r, kommando),
          direkte: (
            await r().input('sak', sql.NVarChar(36), sakId).query<{
              n: number;
            }>('SELECT COUNT(*) AS n FROM koe.sak_metadata WHERE sak_id = @sak')
          ).recordset[0].n,
        }),
        'kjoeretid'
      );

    const funnet = (sakId: string) => ({
      saker_i_prosjektet: [sakId],
      kvittert_sak: sakId,
      direkte: 0,
    });
    const ingenting = { saker_i_prosjektet: [], kvittert_sak: null, direkte: 0 };

    /** Endrer en rad i `koe.projects` eller medlemskapet mens `arbeid` kjører, og setter den tilbake. */
    async function midlertidig<T>(endring: string, tilbake: string, arbeid: () => Promise<T>) {
      await base.pool.request().query(endring);
      try {
        return await arbeid();
      } finally {
        await base.pool.request().query(tilbake);
      }
    }

    it('et aktivt medlem uten side får saken fra begge prosedyrene, men ikke ved å lese den direkte', async () => {
      const { sakId, kommando } = await kvittertBrev(b.te);
      expect(await oppslag({ aktor: b.te, ...UTEN_SIDE }, sakId, kommando)).toEqual(funnet(sakId));
    });

    it('et medlem som blir inaktivt, får ingenting fra prosedyrene', async () => {
      const { sakId, kommando } = await kvittertBrev(g.deaktiveres);
      const k = { aktor: g.deaktiveres, ...UTEN_SIDE };
      expect(await oppslag(k, sakId, kommando), 'kontrollsak: medlemskapet er aktivt').toEqual(
        funnet(sakId)
      );
      const hvor = `WHERE project_id = N'${P1}' AND user_id = '${g.deaktiveres}'`;
      expect(
        await midlertidig(
          `UPDATE koe.app_project_memberships SET active = 0 ${hvor}`,
          `UPDATE koe.app_project_memberships SET active = 1 ${hvor}`,
          () => oppslag(k, sakId, kommando)
        )
      ).toEqual(ingenting);
    });

    it('et medlem får det samme fra prosedyrene når kontrakten blir inaktiv (DL-U17 punkt 10)', async () => {
      const { sakId, kommando } = await kvittertBrev(g.gp, GP, TE_GP);
      const k = { aktor: g.gp, prosjekt: GP, ...UTEN_SIDE };
      expect(await oppslag(k, sakId, kommando), 'kontrollsak: prosjektet er aktivt').toEqual(
        funnet(sakId)
      );
      expect(
        await midlertidig(
          `UPDATE koe.projects SET is_active = 0 WHERE id = N'${GP}'`,
          `UPDATE koe.projects SET is_active = 1 WHERE id = N'${GP}'`,
          () => oppslag(k, sakId, kommando)
        )
      ).toEqual(funnet(sakId));
    });

    it.each<[string, () => Kontekstvalg]>([
      ['et inaktivt medlemskap', () => ({ aktor: b.inaktiv, ...UTEN_SIDE })],
      ['medlemmet i P2, med P1 i konteksten', () => ({ aktor: b.p2, ...UTEN_SIDE })],
      ['en ukjent aktør', () => ({ aktor: randomUUID(), ...UTEN_SIDE })],
      [
        'P1 med mellomrom til slutt i konteksten (#581)',
        () => ({ aktor: b.te, prosjekt: `${P1} `, ...UTEN_SIDE }),
      ],
    ])('%s får ikke saken i P1 fra `koe_api.saker_i_prosjektet`', async (_, k) => {
      const { sakId } = await kvittertBrev(b.te);
      expect(await iKontekst(k(), (r) => sakerIProsjektet(r, [sakId]), 'kjoeretid')).toEqual([]);
    });

    it('prosedyrene avviser en kontekst fra en annen transaksjon og et kall uten transaksjon', async () => {
      const { sakId, kommando } = await kvittertBrev(b.te);
      const k = { aktor: b.te, ...UTEN_SIDE };
      const annenTx = (arbeid: (r: Foresp) => Promise<unknown>) =>
        iKontekst(
          k,
          async (r) => {
            await r().query(
              "DECLARE @tx bigint = CURRENT_TRANSACTION_ID() + 1; EXEC sp_set_session_context N'koe_tx', @tx;"
            );
            return arbeid(r);
          },
          'kjoeretid'
        );
      expect(await avvisning(annenTx((r) => sakerIProsjektet(r, [sakId])))).toBe(51000);
      expect(await avvisning(annenTx((r) => kvittertSak(r, kommando)))).toBe(51000);
      const utenTx = () => kjoeretid.pool.request();
      expect(await avvisning(sakerIProsjektet(utenTx, [sakId]))).toBe(51000);
      expect(await avvisning(kvittertSak(utenTx, kommando))).toBe(51000);
    });

    // `koe_api.kvittering` og `koe_api.kvittert_sak` svarer på samme spørsmål, med og uten
    // siden i konteksten (#963), og skal gi samme utfall for samme kommando (#2765).
    it.each<
      [
        string,
        (k: { id: string; sum: string }) => { id: string; sum: string },
        'sak' | null | 51410,
      ]
    >([
      ['samme ID og sum gir saken', (k) => k, 'sak'],
      [
        'samme ID med en annen sum avvises med 51410',
        (k) => ({ ...k, sum: randomBytes(32).toString('hex') }),
        51410,
      ],
      ['en ny ID gir ingen sak', (k) => ({ ...k, id: randomUUID() }), null],
    ])('kvittering og kvittert_sak: %s, likt i begge', async (_, variant, forventet) => {
      const { sakId, kommando } = await kvittertBrev(b.te);
      const spurt = variant(kommando);
      const kvittering = (r: Foresp) =>
        r()
          .input('kommando_id', sql.NVarChar(4000), spurt.id)
          .input('kommando_sha256', sql.NVarChar(4000), spurt.sum)
          .output('sak_id', sql.NVarChar(36))
          .output('event_id', sql.NVarChar(36))
          .output('versjon', sql.Int)
          .execute('koe_api.kvittering')
          .then((svar) => (svar.output as { sak_id: string | null }).sak_id);
      const utfall = (p: Promise<string | null>) =>
        p.then(
          (sak) => (sak === sakId ? 'sak' : sak),
          (feil: unknown) => feilnummer(feil)
        );
      expect(await utfall(iKontekst({ aktor: b.te }, kvittering, 'kjoeretid'))).toBe(forventet);
      expect(
        await utfall(
          iKontekst({ aktor: b.te, ...UTEN_SIDE }, (r) => kvittertSak(r, spurt), 'kjoeretid')
        )
      ).toBe(forventet);
    });

    // Prosedyrene avviser en kontekst fra en annen transaksjon og leser bare prosjektet i
    // konteksten. Kravene i predikatet om `koe_tx`, om prosjektet i konteksten og om prosjektet
    // i raden prøves derfor direkte. Eieren gir brukeren lesing i en transaksjon som rulles
    // tilbake. Aktøren er også medlem av GP, så GP i konteksten gir en rad bare hvis predikatet
    // ikke binder medlemskapet til prosjektet i raden. TRY/CATCH gjør at `REVERT` kjøres også
    // når lesingen feiler (#583).
    it('predikatet slipper grenseoppslaget gjennom bare i transaksjonen og for saker i prosjektet i konteksten', async () => {
      const { sakId } = await kvittertBrev(b.te);
      const tilbakerulling = new Error('tilbakerulling');
      let svar:
        | {
            samme_tx: number;
            annen_tx: number;
            annet_prosjekt: number;
            som_eier: number;
            bruker: string;
          }
        | undefined;
      const feil = await iKontekst({ aktor: b.te, ...UTEN_SIDE }, async (r) => {
        const rad = await r().input('sak', sql.NVarChar(36), sakId).query<
          NonNullable<typeof svar>
        >(`
          DECLARE @samme_tx int, @annen_tx int, @annet_prosjekt int, @som_eier int, @tx bigint = CURRENT_TRANSACTION_ID();
          GRANT SELECT ON koe.sak_metadata TO koe_grenseoppslag;
          SET @som_eier = (SELECT COUNT(*) FROM koe.sak_metadata WHERE sak_id = @sak);
          EXECUTE AS USER = 'koe_grenseoppslag';
          BEGIN TRY
            SET @samme_tx = (SELECT COUNT(*) FROM koe.sak_metadata WHERE sak_id = @sak);
            DECLARE @annen bigint = @tx + 1;
            EXEC sp_set_session_context N'koe_tx', @annen;
            SET @annen_tx = (SELECT COUNT(*) FROM koe.sak_metadata WHERE sak_id = @sak);
            EXEC sp_set_session_context N'koe_tx', @tx;
            EXEC sp_set_session_context N'koe_prosjekt', N'${GP}';
            SET @annet_prosjekt = (SELECT COUNT(*) FROM koe.sak_metadata WHERE sak_id = @sak);
            REVERT;
          END TRY
          BEGIN CATCH
            REVERT;
            THROW;
          END CATCH
          SELECT @samme_tx AS samme_tx, @annen_tx AS annen_tx, @annet_prosjekt AS annet_prosjekt,
                 @som_eier AS som_eier,
                 USER_NAME() AS bruker;`);
        svar = rad.recordset[0];
        throw tilbakerulling;
      }).catch((f: unknown) => f);
      expect(feil).toBe(tilbakerulling);
      expect(svar).toEqual({
        samme_tx: 1,
        annen_tx: 0,
        annet_prosjekt: 0,
        som_eier: 0,
        bruker: 'dbo',
      });
    });

    it('kjøretiden kan ikke bli grenseoppslaget selv', async () => {
      expect(
        await avvisning(kjoeretid.pool.request().query("EXECUTE AS USER = 'koe_grenseoppslag'"))
      ).toBe(KAN_IKKE_BLI);
    });
  });

  describe('kjøretiden i testene (#583)', () => {
    it('en transaksjon som kjøretiden som avbrytes av XACT_ABORT, gir ikke neste transaksjon som eieren kjøretidens identitet', async () => {
      const feil = await avvisning(
        iKontekst({ aktor: b.te }, (r) => r().query('SELECT 1 / 0'), 'kjoeretid')
      );
      expect(feil).toBe(8134);
      for (let i = 0; i < 12; i++) {
        const svar = await iKontekst(null, (r) =>
          r().query<{ bruker: string }>('SELECT USER_NAME() AS bruker')
        );
        expect(svar.recordset[0].bruker).toBe('dbo');
      }
    });
  });
});
