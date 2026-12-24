/**
 * Kommandoene opprett sak og skriv hendelse (#53, del 3a), som kjøretiden: en
 * innlogging som er medlem av `koe_runtime`, gjennom `transaksjon()` og
 * `server/kommandoer.ts`, i en base bygget fra `database/migrasjoner/`. Kildene er
 * sikkerhetsinvariantene i CLAUDE.md (aktørfeltene fra serveren, prosjektgrensen),
 * DL-U3 med svaret 16.10 i #53 (brevet regnes med basens klokke, og basen avviser
 * et annet tidspunkt), DL-U4 (teamet når det er entydig), DL-U6 (saksnummeret er
 * en tilfeldig ID appen lager), LV-U1 (oppdraget med brevet) og arbeidsvalgene for
 * 3a i #53. `data` i brevene er ikke kjernens; basen leser bare formen.
 * Krever `KOE_SQLSERVER_TILKOBLING`.
 */

import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Journalrad } from '../../kjerne/typer.ts';
import {
  sql,
  transaksjon,
  UgyldigKontekst,
  UsikkertUtfall,
  type Kontekst,
  type Pool,
} from '../datalag.ts';
import { enGang, tidsavbrudd, vedNesteLaan } from './forbindelse.ts';
import {
  IngenTopicBoard,
  KommandoIdBrukt,
  LaasIkkeGitt,
  opprettSak,
  type Kommando,
  type Opprettelseskontekst,
  SakFinnesIkke,
  SkrivingAvvist,
  skrivHendelse,
  TopicHarSak,
  UgyldigKommando,
  Versjonskonflikt,
  type Skriveutfall,
} from '../kommandoer.ts';
import { lesJournal, type Oppdragsrad } from '../lager.ts';
import { sjekksum } from '../sjekksum.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import {
  avvisning,
  avvisningMedMelding,
  catendaBruker,
  opprettMigrertTestbase,
} from './sqlserver_migrert.ts';
import { feilnummer, opprettKjoeretid, SQLSERVER_TILKOBLING, type Testbase } from './sqlserver.ts';

const CATENDA_PROSJEKT = '3f0c1a52-6d1b-4c57-9f0e-2a7d5b8c9e10';

const UGYLDIG = 51422;
const UUID_SMAA = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const P1 = 'kommando-p1';
const P2 = 'kommando-p2';
const heks = () => randomBytes(16).toString('hex');
const TE1 = heks();
const BH1 = heks();
const TE_P2 = heks();
/** En ny kommando: en ID og en sum som ingen annen kommando har. */
const ny = (): Kommando => ({ id: randomUUID(), sha256: heks() + heks() });
/** #3283: hver ny rad har utgaven av kjernen og reglene serveren kjører med. */
const KJERNEUTGAVEN = {
  projeksjonsversjon: KJERNE.projeksjonsversjon,
  regelversjon: KJERNE.regler.versjon,
};
const SAK_OPPRETTET = { sakstittel: 'Kommandoene', sakstype: 'krav_om_endringsordre' };

/** Økta som fikk tidspunktet, og økta som skrev. */
type Oektene = { annen: number; skriving: number };

describe.skipIf(!SQLSERVER_TILKOBLING)('kommandoene i SQL Server', () => {
  let base: Testbase;
  let kjoeretid: { pool: Pool; slett(): Promise<void> };
  /** Kjøretiden med én forbindelse, så to transaksjoner etter hverandre har samme økt. */
  let enForbindelse: { pool: Pool; slett(): Promise<void> };
  const b = { te: '', bh: '', leser: '', p2: '' };
  /** Kontraktsteamene i prosjektet, slik `kontraktsside` leser dem (#877 p30). */
  const teamI = (prosjekt: string) =>
    prosjekt === P1
      ? { TE: new Set([TE1]), BH: new Set([BH1]) }
      : { TE: new Set([TE_P2]), BH: new Set<string>() };
  let te: Opprettelseskontekst;

  beforeAll(async () => {
    base = await opprettMigrertTestbase('kommandoer');
    for (const navn of Object.keys(b) as (keyof typeof b)[])
      b[navn] = await catendaBruker(base.pool);
    const medlem = (p: string, u: string, leser = 0) =>
      `(N'${p}', '${u}', N'${heks()}', N'', N'member', ${leser}, 1)`;
    await base.pool.request().batch(`
      INSERT koe.projects (id, name, organisasjon_id, is_active)
      VALUES (N'${P1}', N'P1', N'org', 1), (N'${P2}', N'P2', N'org', 1);
      INSERT koe.app_project_memberships
        (project_id, user_id, catenda_subject, display_name, role, viewer_override, active)
      VALUES ${[medlem(P1, b.te), medlem(P1, b.bh), medlem(P1, b.leser, 1), medlem(P2, b.p2)].join(', ')};
      INSERT koe.catenda_contract_teams (internal_project_id, team_id, contract_role)
      VALUES (N'${P1}', N'${TE1}', N'TE'), (N'${P1}', N'${BH1}', N'BH'), (N'${P2}', N'${TE_P2}', N'TE');
      INSERT koe.catenda_project_configs (internal_project_id, catenda_project_id, library_id, topic_board_id, is_active)
      VALUES (N'${P1}', NEWID(), NEWID(), NEWID(), 1), (N'${P2}', NEWID(), NEWID(), NEWID(), 1);`);
    kjoeretid = await opprettKjoeretid(base);
    enForbindelse = await opprettKjoeretid(base, { maks: 1 });
    te = { aktor: b.te, prosjekt: P1, side: 'TE', team: TE1, kontraktsteam: teamI(P1) };
  }, 240_000);
  afterAll(async () => {
    try {
      await kjoeretid?.slett();
    } finally {
      try {
        await enForbindelse?.slett();
      } finally {
        await base?.slett();
      }
    }
  }, 60_000);

  const nySak = (k: Kontekst = te) =>
    opprettSak(kjoeretid.pool, { kontraktsteam: teamI(k.prosjekt), ...k }, ny(), {
      format: 1,
      data: SAK_OPPRETTET,
    });

  /** `'ferdig'` når løftet er ferdig innen `ms`, ellers `'venter'`. */
  const innen = (loefte: Promise<unknown>, ms = 3000) =>
    Promise.race([
      loefte.then(
        () => 'ferdig',
        () => 'ferdig'
      ),
      new Promise((ok) => setTimeout(() => ok('venter'), ms)),
    ]);

  /** Basens klokke, lest av eieren. */
  async function klokka(): Promise<number> {
    const svar = await base.pool
      .request()
      .query<{ naa: Date }>('SELECT DATETRUNC(millisecond, SYSUTCDATETIME()) AS naa');
    return svar.recordset[0].naa.getTime();
  }

  /** Økt-ID-en til forbindelsen i `enForbindelse`. */
  async function oektenTilEnForbindelse(): Promise<number> {
    return transaksjon(enForbindelse.pool, te, async (f) => {
      const svar = await f().query<{ spid: number }>('SELECT @@SPID AS spid');
      return svar.recordset[0].spid;
    });
  }

  /**
   * Om `koe.skrivetidspunkt` har en rad for økta med tidspunktet, lest av eieren.
   * Økta skiller raden fra en en annen test lot ligge med samme millisekund (#751).
   */
  async function tidspunktStaar(oekt: number, t: Date): Promise<boolean> {
    const svar = await base.pool
      .request()
      .input('oekt', sql.SmallInt, oekt)
      .input('t', sql.DateTime2(3), t)
      .query<{
        n: number;
      }>('SELECT COUNT(*) AS n FROM koe.skrivetidspunkt WHERE oekt = @oekt AND tidspunkt = @t');
    return svar.recordset[0].n > 0;
  }

  /** Om `koe.skrivetidspunkt` har en rad for transaksjonen, lest av eieren. */
  async function transaksjonStaar(tx: string): Promise<boolean> {
    const svar = await base.pool.request().input('tx', sql.NVarChar(20), tx).query<{
      n: number;
    }>('SELECT COUNT(*) AS n FROM koe.skrivetidspunkt WHERE transaksjon = CAST(@tx AS bigint)');
    return svar.recordset[0].n > 0;
  }

  /** Radene i saken, lest av eieren i konteksten. */
  function lagret(sakId: string, k: Kontekst = te) {
    return transaksjon(base.pool, k, async (f) => {
      const r = () => f().input('sak_id', sql.NVarChar(36), sakId);
      const sak = await r().query(
        'SELECT sak_id, prosjekt_id, sakstype, created_by FROM koe.sak_metadata WHERE sak_id = @sak_id'
      );
      const hendelser = await r().query(
        `SELECT event_id, event_type, versjon, tidsstempel, LOWER(CAST(aktor_id AS nvarchar(36))) AS aktor_id,
                aktor_rolle, aktor_team_id, projeksjonsversjon, regelversjon, data
           FROM koe.hendelse WHERE sak_id = @sak_id ORDER BY versjon`
      );
      const oppdrag = await r().query(
        'SELECT event_id, dokumentnoekkel, innhold, innhold_sha256 FROM koe.leveringsoppdrag WHERE sak_id = @sak_id'
      );
      return { sak: sak.recordset, hendelser: hendelser.recordset, oppdrag: oppdrag.recordset };
    });
  }

  /** Et brev som neste versjon, med det basen stempler fra konteksten og klokka. */
  function brev(
    g: { journal: Journalrad[]; tidspunkt: Date },
    k: Kontekst = te,
    endring: Partial<Journalrad> = {}
  ): Journalrad {
    const forrige = g.journal.at(-1)!;
    return {
      event_id: randomUUID(),
      sak_id: forrige.sak_id,
      event_type: 'dokument_registrert',
      versjon: forrige.versjon + 1,
      tidsstempel: g.tidspunkt.toISOString(),
      aktor_id: k.aktor,
      aktor_rolle: k.side!,
      aktor_team_id: k.team ?? null,
      refererer_til_event_id: null,
      format: 1,
      data: { prove: 'brev' },
      ...endring,
    };
  }

  function oppdragFor(rad: Journalrad): Oppdragsrad {
    // Triggeren legger inn jobben for kommentaren, som krever Catenda-prosjektet i målet.
    const maal = { catenda_project_id: CATENDA_PROSJEKT };
    const innhold = { mottaker: 'BH', event_id: rad.event_id, maal };
    return {
      id: randomUUID(),
      event_id: rad.event_id,
      dokumentnoekkel: `dok-${rad.event_id}`,
      innhold,
      innhold_sha256: sjekksum(innhold),
    };
  }

  const medOppdrag =
    (k: Kontekst = te, endring: Partial<Journalrad> = {}) =>
    (g: { journal: Journalrad[]; tidspunkt: Date }): Skriveutfall<never> => {
      const rad = brev(g, k, endring);
      return { skriv: true, rad, aapen: true, oppdrag: () => oppdragFor(rad) };
    };

  /** Det et gjentak får av raden det første forsøket skrev (#3380). */
  const kvittert = (utfall: unknown) => {
    const { sak_id, event_id, versjon } = (utfall as { rad: Journalrad }).rad;
    return { sak_id, event_id, versjon };
  };

  describe('opprett sak', () => {
    it('kontrollsak: saken og sak_opprettet som versjon 1, med aktøren, siden, teamet og basens klokke', async () => {
      const foer = await klokka();
      const rad = await nySak();
      const etter = await klokka();
      expect(rad.sak_id).toMatch(UUID_SMAA);
      expect(rad.event_id).toMatch(UUID_SMAA);
      const { sak, hendelser } = await lagret(rad.sak_id);
      expect(sak).toEqual([
        {
          sak_id: rad.sak_id,
          prosjekt_id: P1,
          sakstype: 'krav_om_endringsordre',
          created_by: b.te.toUpperCase(),
        },
      ]);
      expect(hendelser).toHaveLength(1);
      expect(hendelser[0]).toMatchObject({
        event_id: rad.event_id,
        event_type: 'sak_opprettet',
        versjon: 1,
        aktor_id: b.te,
        aktor_rolle: 'TE',
        aktor_team_id: TE1,
        ...KJERNEUTGAVEN,
      });
      const tid = hendelser[0].tidsstempel.getTime();
      expect(tid).toBeGreaterThanOrEqual(foer);
      expect(tid).toBeLessThanOrEqual(etter);
      expect(JSON.parse(hendelser[0].data)).toEqual(SAK_OPPRETTET);
    });

    it('saksnummeret er nytt for hver sak (DL-U6)', async () => {
      const [a, c] = [await nySak(), await nySak()];
      expect(a.sak_id).not.toBe(c.sak_id);
    });

    it('uten team i konteksten står saken uten team (DL-U4)', async () => {
      const rad = await nySak({ ...te, team: undefined });
      expect((await lagret(rad.sak_id)).hendelser[0].aktor_team_id).toBeNull();
    });

    it.each<[string, () => Kontekst]>([
      ['en leser', () => ({ aktor: b.leser, prosjekt: P1, side: 'TE', team: TE1 })],
      ['et prosjekt aktøren ikke er medlem av', () => ({ ...te, prosjekt: P2, team: TE_P2 })],
      ['et team på motpartens side', () => ({ ...te, team: BH1 })],
      ['uten side', () => ({ ...te, side: undefined })],
      // Bare TE oppretter, også i skrivelaget (KT-U12 punkt 2, #696); basen godtar BH.
      ['BH med eget team', () => ({ aktor: b.bh, prosjekt: P1, side: 'BH', team: BH1 })],
    ])('avvises for %s', async (_, k) => {
      await expect(nySak(k())).rejects.toBeInstanceOf(SkrivingAvvist);
    });

    it.each<[string, Record<string, unknown>, RegExp]>([
      ['uten sakstype i data', { sakstittel: 'x' }, /Sakstypen mangler/],
      [
        'med en sakstype med mellomrom til slutt',
        { sakstype: 'krav_om_endringsordre ' },
        /andre tegn enn a–z og _/,
      ],
      [
        'med en sakstype med tabulator til slutt',
        { sakstype: 'krav_om_endringsordre\t' },
        /andre tegn enn a–z og _/,
      ],
      ['med en sakstype med NBSP', { sakstype: 'stan\u00a0dard' }, /andre tegn enn a–z og _/],
      ['med en sakstype med store bokstaver', { sakstype: 'Standard' }, /andre tegn enn a–z og _/],
      ['med en tom sakstype', { sakstype: '' }, /Sakstypen er tom/],
      ['med en sakstype av bare mellomrom', { sakstype: '   ' }, /andre tegn enn a–z og _/],
      ['med en sakstype over 40 tegn', { sakstype: 'x'.repeat(41) }, /over 40 tegn/],
      ['med en sakstype over 4000 tegn', { sakstype: 'x'.repeat(4001) }, /over 40 tegn/],
      ['med en sakstype som er et tall (#631)', { sakstype: 123 }, /ikke en tekst/],
      [
        'med en sakstype som er et objekt (#631)',
        { sakstype: { a: 'krav_om_endringsordre' } },
        /ikke en tekst/,
      ],
      [
        'med en sakstype som er en liste (#631)',
        { sakstype: ['krav_om_endringsordre'] },
        /ikke en tekst/,
      ],
      ['med en sakstype som er null (#631)', { sakstype: null }, /ikke en tekst/],
    ])(
      'avvises %s med UgyldigKommando og en melding som sier hva (#596, #607)',
      async (_, data, melding) => {
        const feil = await opprettSak(kjoeretid.pool, te, ny(), { format: 1, data }).catch(
          (e: unknown) => e
        );
        expect(feil).toBeInstanceOf(UgyldigKommando);
        expect((feil as Error).message).toMatch(melding);
        expect(feilnummer((feil as Error).cause)).toBe(UGYLDIG);
      }
    );

    it('avviser en sakstype som står to ganger i data (51422) (#631)', async () => {
      const svar = await avvisningMedMelding(
        transaksjon(kjoeretid.pool, te, (f) =>
          f()
            .input('format', sql.Int, 1)
            .input('projeksjonsversjon', sql.Int, 1)
            .input('regelversjon', sql.Int, 1)
            .input(
              'data',
              sql.NVarChar(sql.MAX),
              '{"sakstype":"krav_om_endringsordre","sakstype":"forsering"}'
            )
            .input('kommando_id', sql.NVarChar(4000), randomUUID())
            .input('kommando_sha256', sql.NVarChar(4000), heks() + heks())
            .input('catenda_board_id', sql.NVarChar(100), null)
            .input('catenda_topic_id', sql.NVarChar(100), null)
            .input('catenda_topic_nummer', sql.Int, null)
            .input('kontraktsteam', sql.NVarChar(sql.MAX), '[]')
            .output('sak_id', sql.NVarChar(36))
            .output('event_id', sql.NVarChar(36))
            .output('tidsstempel', sql.DateTime2(3))
            .execute('koe_api.opprett_sak')
        )
      );
      expect(svar).toEqual({ nummer: UGYLDIG, melding: 'Sakstypen står flere ganger i data' });
    });

    // Kilde: svar A 16.11 i #877 (p30): uten kontraktsteamene serveren avgjorde siden av,
    // avvises saken.
    it.each([
      ['mangler', null],
      ['er et objekt', '{}'],
    ])(
      'avviser en sak der kontraktsteamene serveren leste, %s (51422) (#877 p30)',
      async (_, kontraktsteam) => {
        const svar = await avvisningMedMelding(
          transaksjon(kjoeretid.pool, te, (f) =>
            f()
              .input('format', sql.Int, 1)
              .input('projeksjonsversjon', sql.Int, 1)
              .input('regelversjon', sql.Int, 1)
              .input('data', sql.NVarChar(sql.MAX), JSON.stringify(SAK_OPPRETTET))
              .input('kommando_id', sql.NVarChar(4000), randomUUID())
              .input('kommando_sha256', sql.NVarChar(4000), heks() + heks())
              .input('catenda_board_id', sql.NVarChar(100), null)
              .input('catenda_topic_id', sql.NVarChar(100), null)
              .input('catenda_topic_nummer', sql.Int, null)
              .input('kontraktsteam', sql.NVarChar(sql.MAX), kontraktsteam)
              .output('sak_id', sql.NVarChar(36))
              .output('event_id', sql.NVarChar(36))
              .output('tidsstempel', sql.DateTime2(3))
              .execute('koe_api.opprett_sak')
          )
        );
        expect(svar).toEqual({
          nummer: UGYLDIG,
          melding:
            'Kontraktsteamene serveren avgjorde siden av, mangler eller er ikke en JSON-liste',
        });
      }
    );

    it('avviser topicens nummer uten topicen (51422)', async () => {
      const svar = await avvisningMedMelding(
        transaksjon(kjoeretid.pool, te, (f) =>
          f()
            .input('format', sql.Int, 1)
            .input('projeksjonsversjon', sql.Int, 1)
            .input('regelversjon', sql.Int, 1)
            .input(
              'data',
              sql.NVarChar(sql.MAX),
              '{"sakstype":"krav_om_endringsordre","sakstittel":"Skiva"}'
            )
            .input('kommando_id', sql.NVarChar(4000), randomUUID())
            .input('kommando_sha256', sql.NVarChar(4000), heks() + heks())
            .input('catenda_board_id', sql.NVarChar(100), null)
            .input('catenda_topic_id', sql.NVarChar(100), null)
            .input('catenda_topic_nummer', sql.Int, 726)
            .input('kontraktsteam', sql.NVarChar(sql.MAX), '[]')
            .output('sak_id', sql.NVarChar(36))
            .output('event_id', sql.NVarChar(36))
            .output('tidsstempel', sql.DateTime2(3))
            .execute('koe_api.opprett_sak')
        )
      );
      expect(svar).toEqual({ nummer: UGYLDIG, melding: 'Topicens nummer er gitt uten topicen' });
    });

    // #2858, del A: om topicen står på prosjektets topicboard, avgjøres i
    // `koe_sikkerhet.prosjekt_med_topicboard`, med Catenda-prosjektet fra webhooken. Kilde:
    // KT-U6 (saken kobles til topicen den opprettes fra) og prosjektgrensen i CLAUDE.md.
    describe('topicen saken opprettes fra (#2858)', () => {
      const INGEN_BOARD = 51412;
      const kobling = async (prosjekt: string) =>
        (
          await base.pool
            .request()
            .input('p', prosjekt)
            .query<{ catendaProsjekt: string; board: string }>(
              `SELECT LOWER(CONVERT(nvarchar(36), catenda_project_id)) AS catendaProsjekt,
                      LOWER(CONVERT(nvarchar(36), topic_board_id)) AS board
                 FROM koe.catenda_project_configs WHERE internal_project_id = @p`
            )
        ).recordset[0];
      const fraTopic = (topic: { catendaProsjekt: string; board: string; topic: string }) =>
        opprettSak(
          kjoeretid.pool,
          te,
          ny(),
          { format: 1, data: SAK_OPPRETTET },
          { topic: { ...topic, nummer: 1 } }
        );

      it('kontrollsak: en topic på prosjektets board i prosjektets Catenda-prosjekt gir saken, koblet til topicen', async () => {
        const topic = randomUUID();
        const rad = await fraTopic({ ...(await kobling(P1)), topic });
        expect(rad.sak_id).toMatch(UUID_SMAA);
        await expect(fraTopic({ ...(await kobling(P1)), topic })).rejects.toBeInstanceOf(
          TopicHarSak
        );
      });

      it.each([
        [
          'et annet Catenda-prosjekt',
          async () => ({
            ...(await kobling(P1)),
            catendaProsjekt: (await kobling(P2)).catendaProsjekt,
          }),
        ],
        [
          'et annet prosjekts board',
          async () => ({ ...(await kobling(P1)), board: (await kobling(P2)).board }),
        ],
        [
          'boardet med store bokstaver',
          async () => {
            const k = await kobling(P1);
            return { ...k, board: k.board.toUpperCase() };
          },
        ],
      ])('en topic fra %s gir ingen sak (51412)', async (_n, hent) => {
        const valg = { ...(await hent()), topic: randomUUID() };
        await expect(fraTopic(valg)).rejects.toBeInstanceOf(IngenTopicBoard);
        // Kontrollsak: samme topic på riktig board gir saken.
        expect((await fraTopic({ ...(await kobling(P1)), topic: valg.topic })).sak_id).toMatch(
          UUID_SMAA
        );
      });

      it('koble_topic avviser selv et board som ikke er prosjektets, også uten Catenda-prosjektet', async () => {
        const koble = (board: string, catendaProsjekt: string | null) =>
          avvisningMedMelding(
            base.pool
              .request()
              .input('sak_id', sql.NVarChar(36), randomUUID())
              .input('prosjekt_id', sql.NVarChar(100), P1)
              .input('catenda_board_id', sql.NVarChar(100), board)
              .input('catenda_topic_id', sql.NVarChar(100), randomUUID())
              .input('catenda_topic_nummer', sql.Int, 1)
              .input('catenda_prosjekt', sql.UniqueIdentifier, catendaProsjekt)
              .execute('koe_api.koble_topic')
          );
        const p1 = await kobling(P1);
        const avvist = {
          nummer: INGEN_BOARD,
          melding: 'Topicen står ikke på prosjektets topic-board for nye saker',
        };
        expect(await koble((await kobling(P2)).board, p1.catendaProsjekt)).toEqual(avvist);
        expect(await koble(p1.board, null)).toEqual(avvist);
        // Kontrollsak: riktig board kommer forbi kontrollen og stopper på saken som ikke finnes.
        expect((await koble(p1.board, p1.catendaProsjekt))?.nummer).not.toBe(INGEN_BOARD);
      });

      // Antallet forekomster per modul, så en ny kopi i en modul som alt står her, også gjør
      // testen rød (Codex-reviewet av #2861). Kommentarene i definisjonen telles med.
      it('bare koe_sikkerhet.prosjekt_med_topicboard avgjør om boardet er prosjektets, og modulene som leser topicboardet, står med antallet og en grunn', async () => {
        const LESER_TOPICBOARDET: Record<string, [number, string]> = {
          'koe_sikkerhet.prosjekt_med_topicboard': [1, 'hjemmet'],
          'koe_api.hent_jobb': [1, 'bare som navnet på en kolonne i svaret'],
          'koe_api.opprett_sak': [
            1,
            'avviser et prosjekt uten board og fryser boardet i jobben (KT-U4)',
          ],
          'koe_api.registrer_behandling': [
            1,
            'boardet for kommentaren, som også kan være boardet i topickoblingen (#972 punkt 8)',
          ],
          'koe_drift.registrer_prosjekt': [1, 'gir driften boardet som ble lagret'],
          'koe_drift.rett_kobling': [2, 'sammenligner boardet med det driften leste'],
          'koe_drift.skriv_kobling': [3, 'skriver koblingen'],
          'koe_drift.kontraktsoversikt': [1, 'viser driften boardet på koblingen'],
        };
        const svar = await base.pool.request().query<{ navn: string; definisjon: string }>(
          `SELECT OBJECT_SCHEMA_NAME(object_id) + N'.' + OBJECT_NAME(object_id) AS navn,
                  definition AS definisjon
             FROM sys.sql_modules WHERE definition LIKE N'%topic[_]board[_]id%'`
        );
        expect(
          Object.fromEntries(
            svar.recordset.map((r) => [r.navn, r.definisjon.split('topic_board_id').length - 1])
          )
        ).toEqual(Object.fromEntries(Object.entries(LESER_TOPICBOARDET).map(([n, [a]]) => [n, a])));
      });
    });
  });

  describe('skriv hendelse', () => {
    it('kontrollsak: brevet og oppdraget som versjon 2, med basens klokke for skrivingen', async () => {
      const sak = await nySak();
      const foer = await klokka();
      let sett: Date | undefined;
      const utfall = await skrivHendelse(kjoeretid.pool, te, sak.sak_id, 1, ny(), (g) => {
        sett = g.tidspunkt;
        expect(g.journal.map((r) => r.event_id)).toEqual([sak.event_id]);
        return medOppdrag()(g);
      });
      const etter = await klokka();
      expect(sett!.getTime()).toBeGreaterThanOrEqual(foer);
      expect(sett!.getTime()).toBeLessThanOrEqual(etter);
      if (utfall.skriv !== true) throw new Error('Brevet ble ikke skrevet.');
      const { hendelser, oppdrag } = await lagret(sak.sak_id);
      expect(hendelser).toHaveLength(2);
      expect(hendelser[1]).toMatchObject({
        event_id: utfall.rad.event_id,
        event_type: 'dokument_registrert',
        versjon: 2,
        aktor_id: b.te,
        aktor_rolle: 'TE',
        aktor_team_id: TE1,
        ...KJERNEUTGAVEN,
      });
      expect(hendelser[1].tidsstempel.getTime()).toBe(sett!.getTime());
      expect(oppdrag).toEqual([
        {
          event_id: utfall.rad.event_id,
          dokumentnoekkel: oppdragFor(utfall.rad).dokumentnoekkel,
          innhold: JSON.stringify(oppdragFor(utfall.rad).innhold),
          innhold_sha256: oppdragFor(utfall.rad).innhold_sha256,
        },
      ]);
    });

    it('motparten skriver med sitt team, og uten team når konteksten er uten', async () => {
      const sak = await nySak();
      const bh: Kontekst = { aktor: b.bh, prosjekt: P1, side: 'BH', team: BH1 };
      await skrivHendelse(kjoeretid.pool, bh, sak.sak_id, 1, ny(), medOppdrag(bh));
      const utenTeam = { ...te, team: undefined };
      await skrivHendelse(kjoeretid.pool, utenTeam, sak.sak_id, 2, ny(), medOppdrag(utenTeam));
      const { hendelser } = await lagret(sak.sak_id);
      expect(hendelser.map((h) => [h.aktor_rolle, h.aktor_team_id])).toEqual([
        ['TE', TE1],
        ['BH', BH1],
        ['TE', null],
      ]);
    });

    it('en annen versjon enn journalens gir Versjonskonflikt, og ingenting skrives', async () => {
      const sak = await nySak();
      let kalt = false;
      const feil = await skrivHendelse(kjoeretid.pool, te, sak.sak_id, 2, ny(), (g) => {
        kalt = true;
        return medOppdrag()(g);
      }).catch((e: unknown) => e);
      expect(feil).toBeInstanceOf(Versjonskonflikt);
      expect(feil).toMatchObject({ forventet: 2, faktisk: 1 });
      expect(kalt).toBe(false);
      expect((await lagret(sak.sak_id)).hendelser).toHaveLength(1);
    });

    it('en sak i et annet prosjekt og en ukjent sak gir SakFinnesIkke', async () => {
      const p2 = await nySak({ aktor: b.p2, prosjekt: P2, side: 'TE', team: TE_P2 });
      for (const sakId of [p2.sak_id, randomUUID()])
        await expect(
          skrivHendelse(kjoeretid.pool, te, sakId, 1, ny(), medOppdrag())
        ).rejects.toBeInstanceOf(SakFinnesIkke);
      const k2: Kontekst = { aktor: b.p2, prosjekt: P2, side: 'TE', team: TE_P2 };
      expect((await lagret(p2.sak_id, k2)).hendelser).toHaveLength(1);
    });

    it.each<[string, (sakId: string) => string]>([
      ['med mellomrom til slutt', (id) => `${id} `],
      ['med ett tegn for mye', (id) => `${id}0`],
      ['med store bokstaver', (id) => id.toUpperCase()],
    ])('en saks-ID %s gir SakFinnesIkke, og ingenting skrives (#566)', async (_, form) => {
      const sak = await nySak();
      await expect(
        skrivHendelse(kjoeretid.pool, te, form(sak.sak_id), 1, ny(), medOppdrag())
      ).rejects.toBeInstanceOf(SakFinnesIkke);
      expect((await lagret(sak.sak_id)).hendelser).toHaveLength(1);
    });

    it('en leser avvises av radsikkerheten', async () => {
      const sak = await nySak();
      const leser: Kontekst = { aktor: b.leser, prosjekt: P1, side: 'TE', team: TE1 };
      await expect(
        skrivHendelse(kjoeretid.pool, leser, sak.sak_id, 1, ny(), medOppdrag(leser))
      ).rejects.toBeInstanceOf(SkrivingAvvist);
    });

    it.each<[string, (tidspunkt: Date) => Partial<Journalrad>]>([
      ['en annen aktør', () => ({ aktor_id: randomUUID() })],
      ['en annen side', () => ({ aktor_rolle: 'BH' })],
      ['et annet team', () => ({ aktor_team_id: BH1 })],
      ['et annet tidspunkt', (t) => ({ tidsstempel: new Date(t.getTime() + 1).toISOString() })],
    ])('lageret skriver ikke en rad med %s enn basen stempler', async (_, endring) => {
      const sak = await nySak();
      const lag = (g: { journal: Journalrad[]; tidspunkt: Date }) =>
        medOppdrag(te, endring(g.tidspunkt))(g);
      await expect(skrivHendelse(kjoeretid.pool, te, sak.sak_id, 1, ny(), lag)).rejects.toThrow(
        /skiller seg fra det basen stempler/
      );
      expect((await lagret(sak.sak_id)).hendelser).toHaveLength(1);
    });

    it('en avvisning fra lag skriver ingenting', async () => {
      const sak = await nySak();
      const utfall = await skrivHendelse(kjoeretid.pool, te, sak.sak_id, 1, ny(), () => ({
        skriv: false,
        avvisning: 'nei',
      }));
      expect(utfall).toEqual({ skriv: false, avvisning: 'nei' });
      expect((await lagret(sak.sak_id)).hendelser).toHaveLength(1);
    });

    it('verken en skriving eller en avvisning fra lag etterlater tidspunktet', async () => {
      const sak = await nySak();
      const oekt = await oektenTilEnForbindelse();
      const gitt: Date[] = [];
      await skrivHendelse(enForbindelse.pool, te, sak.sak_id, 1, ny(), (g) => {
        gitt.push(g.tidspunkt);
        return medOppdrag(te)(g);
      });
      await skrivHendelse(enForbindelse.pool, te, sak.sak_id, 2, ny(), (g) => {
        gitt.push(g.tidspunkt);
        return { skriv: false, avvisning: 0 };
      });
      expect(gitt).toHaveLength(2);
      expect(await oektenTilEnForbindelse(), 'skrivingene gikk i samme økt').toBe(oekt);
      for (const t of gitt) expect(await tidspunktStaar(oekt, t), t.toISOString()).toBe(false);
    });

    it('en skriving venter ikke på en annen åpen transaksjon som har ført sitt tidspunkt', async () => {
      const sak = await nySak();
      let skriving: Promise<unknown> | undefined;
      let tidtaker: ReturnType<typeof setTimeout> | undefined;
      try {
        const utfall = await transaksjon(enForbindelse.pool, te, async (f) => {
          await f().output('tidspunkt', sql.DateTime2(3)).execute('koe_api.skrivetidspunkt');
          skriving = skrivHendelse(kjoeretid.pool, te, sak.sak_id, 1, ny(), medOppdrag(te));
          return Promise.race([
            skriving.then(() => 'skrevet'),
            new Promise((ok) => (tidtaker = setTimeout(() => ok('ventet'), 10_000))),
          ]);
        });
        expect(utfall).toBe('skrevet');
      } finally {
        clearTimeout(tidtaker);
        // Ventet skrivingen, fortsetter den når transaksjonen over er avsluttet.
        await Promise.allSettled([skriving]);
      }
    }, 30_000);

    it.each<[string, (rad: Journalrad, o: Oppdragsrad) => [Journalrad, Oppdragsrad], RegExp]>([
      [
        'en event_id på 37 tegn',
        (rad, o) => [{ ...rad, event_id: `${rad.event_id}0` }, o],
        /event_id/,
      ],
      [
        'en event_id med store bokstaver',
        (rad, o) => [{ ...rad, event_id: rad.event_id.toUpperCase() }, o],
        /event_id/,
      ],
      [
        'en hendelsestype over 100 tegn',
        (rad, o) => [{ ...rad, event_type: 'x'.repeat(101) }, o],
        /over 100 tegn/,
      ],
      [
        'en hendelsestype med mellomrom til slutt',
        (rad, o) => [{ ...rad, event_type: 'dokument_registrert ' }, o],
        /andre tegn enn a–z og _/,
      ],
      [
        'en hendelsestype med tabulator til slutt (#629)',
        (rad, o) => [{ ...rad, event_type: 'dokument_registrert\t' }, o],
        /andre tegn enn a–z og _/,
      ],
      [
        'en dokumentnøkkel over 100 tegn',
        (rad, o) => [rad, { ...o, dokumentnoekkel: 'd'.repeat(101) }],
        /over 100 tegn/,
      ],
      [
        'en sum med store bokstaver',
        (rad, o) => [rad, { ...o, innhold_sha256: o.innhold_sha256.toUpperCase() }],
        /Summen/,
      ],
      [
        'en oppdrags-ID som ikke er en UUID (#629)',
        (rad, o) => [rad, { ...o, id: 'oppdrag-1' }],
        /Oppdragets ID er ikke en UUID/,
      ],
      ['format 0 (#629)', (rad, o) => [{ ...rad, format: 0 }, o], /Formatet/],
    ])(
      '%s gir UgyldigKommando med basens 51422 i cause, og ingenting skrives (#629)',
      async (_, endre, melding) => {
        const sak = await nySak();
        const lag = (g: { journal: Journalrad[]; tidspunkt: Date }): Skriveutfall<never> => {
          const rad = brev(g);
          const [r, o] = endre(rad, oppdragFor(rad));
          return {
            skriv: true,
            rad: r,
            aapen: true,
            oppdrag: () => ({ ...o, event_id: r.event_id }),
          };
        };
        const feil = await skrivHendelse(kjoeretid.pool, te, sak.sak_id, 1, ny(), lag).catch(
          (e: unknown) => e
        );
        expect(feil).toBeInstanceOf(UgyldigKommando);
        expect((feil as Error).message).toMatch(melding);
        expect(feilnummer((feil as Error).cause)).toBe(UGYLDIG);
        expect((await lagret(sak.sak_id)).hendelser).toHaveLength(1);
      }
    );

    it('null som kontekst gir UgyldigKontekst, ikke TypeError (#596)', async () => {
      const sak = await nySak();
      await expect(
        skrivHendelse(
          kjoeretid.pool,
          null as unknown as Kontekst,
          sak.sak_id,
          1,
          ny(),
          medOppdrag()
        )
      ).rejects.toBeInstanceOf(UgyldigKontekst);
    });

    it.each<[string, Kontekst['side'], boolean]>([
      ['kontrollsak: med kontraktssiden skrives brevet', 'TE', true],
      ['en kontekst uten kontraktsside gir SkrivingAvvist, og lag kalles ikke', undefined, false],
    ])('%s', async (_, side, skrives) => {
      const sak = await nySak();
      const kontekst: Kontekst = { aktor: b.te, prosjekt: P1, team: TE1, side };
      let kalt = 0;
      const skriving = skrivHendelse(kjoeretid.pool, kontekst, sak.sak_id, 1, ny(), (g) => {
        kalt++;
        return medOppdrag(te)(g);
      });
      if (skrives) await expect(skriving).resolves.toMatchObject({ skriv: true });
      else await expect(skriving).rejects.toBeInstanceOf(SkrivingAvvist);
      expect(kalt).toBe(skrives ? 1 : 0);
      expect((await lagret(sak.sak_id)).hendelser).toHaveLength(skrives ? 2 : 1);
    });

    // Kilde: #3286. En lås på et område av journalen omfatter nabosakene i indeksen, eller hele
    // journalen når optimalisatoren skanner den.
    it('#3286: en sak som er låst for skriving, stopper ikke brev i sakene ved siden av eller en ny sak i samme kontrakt', async () => {
      const [foer, laast, etter] = [await nySak(), await nySak(), await nySak()]
        .map((s) => s.sak_id)
        .sort();
      // Planene er kompilert før låsen, så bare ventingen på låsen teller.
      for (const id of [foer, etter])
        await skrivHendelse(kjoeretid.pool, te, id, 1, ny(), medOppdrag());
      let arbeidet: Promise<unknown> = Promise.resolve();
      let utfall: unknown;
      await transaksjon(kjoeretid.pool, te, async (f) => {
        expect(await lesJournal(f, laast, true)).toHaveLength(1);
        arbeidet = Promise.all([
          skrivHendelse(kjoeretid.pool, te, foer, 2, ny(), medOppdrag()),
          skrivHendelse(kjoeretid.pool, te, etter, 2, ny(), medOppdrag()),
          nySak(),
        ]);
        utfall = await innen(arbeidet, 10_000);
      });
      await arbeidet;
      expect(utfall).toBe('ferdig');
    });

    it('#3286: den som leser journalen med lås, venter på den som holder saken', async () => {
      const { sak_id: sak } = await nySak();
      let lesingen: Promise<Journalrad[]> = Promise.resolve([]);
      let utfall: unknown;
      await transaksjon(kjoeretid.pool, te, async (f) => {
        await lesJournal(f, sak, true);
        lesingen = transaksjon(kjoeretid.pool, te, (g) => lesJournal(g, sak, true));
        utfall = await innen(lesingen, 1000);
      });
      expect(utfall).toBe('venter');
      expect(await lesingen).toHaveLength(1);
    });
  });

  describe('basen avviser det lageret ikke skal kunne sende (koe_api.skriv_hendelse)', () => {
    /**
     * Økta transaksjonen med tidspunktet hadde, og økta som skrev, ved siste kall
     * med `annen_transaksjon`. Testen prøver forutsetningen etter avvisningen, så et
     * brudd ikke vises som feil feilnummer.
     */
    let oektene: Oektene | undefined;

    /** Kaller prosedyren direkte som kjøretiden; `tid` avgjør tidspunktet og nøkkelen. */
    async function direkte(
      sakId: string,
      {
        tid = 'basens' as
          | 'basens'
          | 'senere'
          | 'uten'
          | 'egen_noekkel'
          | 'annen_transaksjon'
          | 'etter_omstart',
        eventType = 'dokument_registrert',
        oppdrag = true,
        forventet = 1,
        felt = {} as Partial<
          Record<
            | 'event_id'
            | 'dokumentnoekkel'
            | 'oppdrag_sha256'
            | 'oppdrag'
            | 'data'
            | 'oppdrag_id'
            | 'kommando_id'
            | 'kommando_sha256',
            string
          >
        > & { format?: number; projeksjonsversjon?: number; regelversjon?: number },
      } = {}
    ): Promise<{ skriving: string | null }> {
      const oekt = async (f: () => sql.Request) =>
        (await f().query<{ spid: number }>('SELECT @@SPID AS spid')).recordset[0].spid;
      const pool = tid === 'annen_transaksjon' ? enForbindelse.pool : kjoeretid.pool;
      const annen =
        tid === 'annen_transaksjon'
          ? await transaksjon(pool, te, async (f) => {
              const svar = await f()
                .output('tidspunkt', sql.DateTime2(3))
                .execute('koe_api.skrivetidspunkt');
              return { tidspunkt: svar.output.tidspunkt as Date, spid: await oekt(f) };
            })
          : undefined;
      return transaksjon(pool, te, async (f) => {
        let tidspunkt: Date;
        if (annen) {
          // Samme økt, så bare transaksjons-ID-en skiller dem.
          oektene = { annen: annen.spid, skriving: await oekt(f) };
          tidspunkt = annen.tidspunkt;
        } else if (tid === 'uten') tidspunkt = new Date(await klokka());
        else if (tid === 'etter_omstart') {
          // Som en rad en tidligere økt etterlot før en omstart: samme transaksjons-ID
          // og økt-ID, men innlogget før denne økta. Økta er primærnøkkelen, så en rad
          // den har fra før, slettes først.
          const denne = await f().query<{ tx: string; spid: number; inn: Date }>(
            `SELECT CAST(CURRENT_TRANSACTION_ID() AS nvarchar(20)) AS tx, @@SPID AS spid,
                    (SELECT CAST(login_time AS datetime2(3)) FROM sys.dm_exec_sessions WHERE session_id = @@SPID) AS inn`
          );
          const { tx, spid, inn } = denne.recordset[0];
          tidspunkt = new Date((await klokka()) - 3_600_000);
          await base.pool
            .request()
            .input('tx', sql.BigInt, tx)
            .input('spid', sql.SmallInt, spid)
            .input('inn', sql.DateTime2(3), new Date(inn.getTime() - 60_000))
            .input('t', sql.DateTime2(3), tidspunkt)
            .query(
              `DELETE koe.skrivetidspunkt WHERE oekt = @spid;
               INSERT koe.skrivetidspunkt (oekt, transaksjon, innlogget, tidspunkt) VALUES (@spid, @tx, @inn, @t)`
            );
        } else if (tid === 'egen_noekkel') {
          tidspunkt = new Date(await klokka());
          await f()
            .input('t', sql.DateTime2(3), tidspunkt)
            .batch(`EXEC sp_set_session_context N'koe_tidspunkt', @t, @read_only = 1;`);
        } else {
          const svar = await f()
            .output('tidspunkt', sql.DateTime2(3))
            .execute('koe_api.skrivetidspunkt');
          tidspunkt = svar.output.tidspunkt as Date;
          if (tid === 'senere') tidspunkt = new Date(tidspunkt.getTime() + 1);
        }
        const eventId = felt.event_id ?? randomUUID();
        const innhold = { event_id: eventId, maal: { catenda_project_id: CATENDA_PROSJEKT } };
        await f()
          .input('sak_id', sql.NVarChar(4000), sakId)
          .input('forventet_versjon', sql.Int, forventet)
          .input('event_id', sql.NVarChar(4000), eventId)
          .input('event_type', sql.NVarChar(4000), eventType)
          .input('tidsstempel', sql.DateTime2(3), tidspunkt)
          .input('format', sql.Int, felt.format ?? 1)
          .input('projeksjonsversjon', sql.Int, felt.projeksjonsversjon ?? 1)
          .input('regelversjon', sql.Int, felt.regelversjon ?? 1)
          .input('data', sql.NVarChar(sql.MAX), felt.data ?? '{}')
          .input(
            'oppdrag_id',
            sql.NVarChar(4000),
            oppdrag ? (felt.oppdrag_id ?? randomUUID()) : null
          )
          .input(
            'dokumentnoekkel',
            sql.NVarChar(4000),
            oppdrag ? (felt.dokumentnoekkel ?? `dok-${eventId}`) : null
          )
          .input(
            'oppdrag',
            sql.NVarChar(sql.MAX),
            oppdrag ? (felt.oppdrag ?? JSON.stringify(innhold)) : null
          )
          .input(
            'oppdrag_sha256',
            sql.NVarChar(4000),
            oppdrag ? (felt.oppdrag_sha256 ?? sjekksum(innhold)) : null
          )
          .input('kommando_id', sql.NVarChar(4000), felt.kommando_id ?? randomUUID())
          .input('kommando_sha256', sql.NVarChar(4000), felt.kommando_sha256 ?? heks() + heks())
          .execute('koe_api.skriv_hendelse');
        const k = await f().query<{ skriving: string | null }>(
          "SELECT CAST(SESSION_CONTEXT(N'koe_skriving') AS nvarchar(36)) AS skriving"
        );
        return k.recordset[0];
      });
    }

    it('kontrollsak: med basens tidspunkt og oppdraget lagres brevet, og koe_skriving er tom etterpå', async () => {
      const sak = await nySak();
      expect(await direkte(sak.sak_id)).toEqual({ skriving: null });
      expect((await lagret(sak.sak_id)).hendelser).toHaveLength(2);
    });

    it('skrivetidspunkt avvises utenfor en transaksjon med konteksten (51000)', async () => {
      const feil = await avvisning(
        kjoeretid.pool
          .request()
          .output('tidspunkt', sql.DateTime2(3))
          .execute('koe_api.skrivetidspunkt')
      );
      expect(feil).toBe(51000);
    });

    it('en rad som ble liggende, slettes når samme økt fører et nytt tidspunkt', async () => {
      const foerOgCommit = () =>
        transaksjon(enForbindelse.pool, te, async (f) => {
          await f().output('tidspunkt', sql.DateTime2(3)).execute('koe_api.skrivetidspunkt');
          const tx = await f().query<{ tx: string }>(
            'SELECT CAST(CURRENT_TRANSACTION_ID() AS nvarchar(20)) AS tx'
          );
          return tx.recordset[0].tx;
        });
      // Raden finnes på transaksjonen, ikke tidspunktet: to føringer kan få samme millisekund (#676).
      const foerste = await foerOgCommit();
      expect(await transaksjonStaar(foerste)).toBe(true);
      const andre = await foerOgCommit();
      expect(await transaksjonStaar(foerste)).toBe(false);
      expect(await transaksjonStaar(andre)).toBe(true);
    });

    it('kjøretiden kan ikke føre eller endre tidspunktet selv', async () => {
      for (const setning of [
        'INSERT koe.skrivetidspunkt (oekt, transaksjon, innlogget, tidspunkt) VALUES (@@SPID, CURRENT_TRANSACTION_ID(), SYSUTCDATETIME(), SYSUTCDATETIME())',
        'UPDATE koe.skrivetidspunkt SET tidspunkt = SYSUTCDATETIME()',
        'DELETE koe.skrivetidspunkt',
      ]) {
        const feil = await avvisning(transaksjon(kjoeretid.pool, te, (f) => f().batch(setning)));
        expect(feil, setning).toBe(229);
      }
    });

    it('avviser en annen versjon enn journalens (51409) med journalens versjon i meldingen, og ingenting skrives', async () => {
      const sak = await nySak();
      // Formen er kontrakten `oversett` i server/kommandoer.ts leser (20261016230000_skranker.sql).
      expect(await avvisningMedMelding(direkte(sak.sak_id, { forventet: 2 }))).toEqual({
        nummer: 51409,
        melding: 'Versjonskonflikt: journalen har versjon 1',
      });
      expect((await lagret(sak.sak_id)).hendelser).toHaveLength(1);
    });

    it('#3286: av to skrivinger rett i basen med samme versjon lagres én, og den som ventet, får versjonen den første skrev (51409)', async () => {
      const { sak_id: sak } = await nySak();
      let begge: Promise<unknown[]> = Promise.resolve([]);
      let utfall: unknown;
      await transaksjon(kjoeretid.pool, te, async (f) => {
        await lesJournal(f, sak, true);
        begge = Promise.all(
          [1, 2].map(() => avvisningMedMelding(direkte(sak)).catch(() => 'lagret'))
        );
        utfall = await innen(begge, 1000);
      });
      expect(utfall).toBe('venter');
      const svar = await begge;
      expect(svar).toContainEqual({
        nummer: 51409,
        melding: 'Versjonskonflikt: journalen har versjon 2',
      });
      expect((await lagret(sak)).hendelser).toHaveLength(2);
    });

    it.each<[string, (id: string) => string]>([
      ['med mellomrom til slutt', (id) => `${id} `],
      ['med ett tegn for mye', (id) => `${id}0`],
      ['med store bokstaver', (id) => id.toUpperCase()],
    ])(
      'avviser en saks-ID %s som en ukjent sak (51403), og ingenting skrives (#605)',
      async (_, form) => {
        const sak = await nySak();
        expect(await avvisning(direkte(form(sak.sak_id)))).toBe(51403);
        expect((await lagret(sak.sak_id)).hendelser).toHaveLength(1);
      }
    );

    it.each<[string, Parameters<typeof direkte>[1], RegExp]>([
      ['en event_id på 37 tegn', { felt: { event_id: `${randomUUID()}0` } }, /event_id/],
      [
        'en event_id med store bokstaver',
        { felt: { event_id: randomUUID().toUpperCase() } },
        /event_id/,
      ],
      ['en event_id som ikke er en UUID', { felt: { event_id: 'x'.repeat(36) } }, /event_id/],
      [
        'en hendelsestype over 100 tegn',
        { eventType: 'x'.repeat(101), oppdrag: false },
        /over 100 tegn/,
      ],
      [
        'en hendelsestype med mellomrom til slutt',
        { eventType: 'annen ', oppdrag: false },
        /andre tegn enn a–z og _/,
      ],
      [
        'en hendelsestype med tabulator til slutt (#609)',
        { eventType: 'sak_opprettet\t', oppdrag: false },
        /andre tegn enn a–z og _/,
      ],
      [
        'en hendelsestype med U+3000 (#609)',
        { eventType: 'annen\u3000', oppdrag: false },
        /andre tegn enn a–z og _/,
      ],
      ['en tom hendelsestype', { eventType: '', oppdrag: false }, /Hendelsestypen mangler/],
      [
        'en hendelsestype av bare mellomrom',
        { eventType: '  ', oppdrag: false },
        /andre tegn enn a–z og _/,
      ],
      ['format 0', { felt: { format: 0 } }, /Formatet/],
      [
        'projeksjonsversjon 0 (#3283)',
        { felt: { projeksjonsversjon: 0 } },
        /Projeksjonsversjonen mangler eller er under 1/,
      ],
      [
        'regelversjon 0 (#3283)',
        { felt: { regelversjon: 0 } },
        /Regelversjonen mangler eller er under 1/,
      ],
      ['en tom dokumentnøkkel', { felt: { dokumentnoekkel: '' } }, /Dokumentnøkkelen er tom/],
      [
        'en dokumentnøkkel av bare mellomrom',
        { felt: { dokumentnoekkel: ' ' } },
        /andre tegn enn a–z, 0–9, _ og -/,
      ],
      ['data som ikke er et JSON-objekt', { felt: { data: '[]' } }, /data/],
      [
        'en dokumentnøkkel over 100 tegn',
        { felt: { dokumentnoekkel: 'd'.repeat(101) } },
        /Dokumentnøkkelen er over 100 tegn/,
      ],
      [
        'en dokumentnøkkel med mellomrom til slutt',
        { felt: { dokumentnoekkel: 'dok ' } },
        /andre tegn enn a–z, 0–9, _ og -/,
      ],
      [
        'en dokumentnøkkel med NBSP (#609)',
        { felt: { dokumentnoekkel: 'dok\u00a0' } },
        /andre tegn enn a–z, 0–9, _ og -/,
      ],
      [
        'en oppdrags-ID som ikke er en UUID (#629)',
        { felt: { oppdrag_id: 'oppdrag-1' } },
        /Oppdragets ID er ikke en UUID/,
      ],
      [
        'en oppdrags-ID med tegn etter UUID-en (#629)',
        { felt: { oppdrag_id: `${randomUUID()}0` } },
        /Oppdragets ID er ikke en UUID/,
      ],
      ['et oppdrag som ikke er et JSON-objekt', { felt: { oppdrag: '"x"' } }, /Oppdraget/],
      ['en sum på 65 tegn', { felt: { oppdrag_sha256: 'a'.repeat(65) } }, /Summen/],
      ['en sum med store bokstaver', { felt: { oppdrag_sha256: 'A'.repeat(64) } }, /Summen/],
      [
        'en kommando-ID med store bokstaver (#418)',
        { felt: { kommando_id: randomUUID().toUpperCase() } },
        /Kommando-ID-en/,
      ],
      [
        'en kommando-ID som ikke er en UUID (#418)',
        { felt: { kommando_id: 'k-1' } },
        /Kommando-ID-en/,
      ],
      [
        'en sum for kommandoen på 63 tegn (#418)',
        { felt: { kommando_sha256: 'a'.repeat(63) } },
        /Summen for kommandoen/,
      ],
    ])(
      'avviser %s (51422) med en melding som sier hva, ikke 547 (#605, #607, #596)',
      async (_, valg, tekst) => {
        const sak = await nySak();
        const svar = await avvisningMedMelding(direkte(sak.sak_id, valg));
        expect(svar?.nummer).toBe(UGYLDIG);
        expect(svar?.melding).toMatch(tekst);
        expect((await lagret(sak.sak_id)).hendelser).toHaveLength(1);
      }
    );

    it.each<[string, Parameters<typeof direkte>[1]]>([
      ['uten tidspunktet fra skrivetidspunkt', { tid: 'uten' }],
      ['et tidspunkt ett millisekund etter basens', { tid: 'senere' }],
      ['et tidspunkt kjøretiden har satt selv i en kontekstnøkkel', { tid: 'egen_noekkel' }],
      [
        'et tidspunkt skrivetidspunkt ga en annen transaksjon i samme økt',
        { tid: 'annen_transaksjon' },
      ],
      [
        'et tidspunkt en tidligere økt etterlot med samme transaksjons-ID, som etter en omstart',
        { tid: 'etter_omstart' },
      ],
      ['dokument_registrert uten oppdrag', { oppdrag: false }],
      ['en annen hendelsestype med oppdrag', { eventType: 'annen' }],
      ['sak_opprettet', { eventType: 'sak_opprettet', oppdrag: false }],
    ])('avviser %s (51422), og ingenting skrives', async (_, valg) => {
      const sak = await nySak();
      oektene = undefined;
      const feil = await avvisning(direkte(sak.sak_id, valg));
      if (valg?.tid === 'annen_transaksjon') {
        const o = oektene as Oektene | undefined;
        expect(o, 'skrivingen gikk i økta som fikk tidspunktet').toEqual({
          annen: expect.any(Number),
          skriving: o?.annen,
        });
      }
      expect(feil).toBe(UGYLDIG);
      expect((await lagret(sak.sak_id)).hendelser).toHaveLength(1);
    });
  });

  // Feilinnføringen K3 i #597: oppslaget i koe.skrivetidspunkt ser bort fra
  // transaksjonen. Gjennom transaksjon() fanges den ikke, for en ny transaksjon får
  // en nullstilt forbindelse med en annen login_time, og koe_tx er skrivebeskyttet.
  // Her går begge transaksjonene i én batch på samme forbindelse, med konteksten
  // satt uten @read_only, så bare transaksjons-ID-en skiller dem.
  describe('tidspunktet er bundet til transaksjonen, også i samme økt uten nullstilling (#597, K3)', () => {
    async function toTransaksjoner(sakId: string, tidspunktFra: 'første' | 'andre') {
      const eventId = randomUUID();
      const innhold = { event_id: eventId, maal: { catenda_project_id: CATENDA_PROSJEKT } };
      return kjoeretid.pool
        .request()
        .input('aktor', sql.UniqueIdentifier, te.aktor)
        .input('prosjekt', sql.NVarChar(100), te.prosjekt)
        .input('side', sql.NVarChar(2), te.side)
        .input('team', sql.NVarChar(32), te.team)
        .input('fra_andre', sql.Bit, tidspunktFra === 'andre')
        .input('sak_id', sql.NVarChar(4000), sakId)
        .input('event_id', sql.NVarChar(4000), eventId)
        .input('oppdrag_id', sql.NVarChar(4000), randomUUID())
        .input('dokumentnoekkel', sql.NVarChar(4000), `dok-${eventId}`)
        .input('oppdrag', sql.NVarChar(sql.MAX), JSON.stringify(innhold))
        .input('oppdrag_sha256', sql.NVarChar(4000), sjekksum(innhold))
        .input('kommando_id', sql.NVarChar(4000), randomUUID())
        .input('kommando_sha256', sql.NVarChar(4000), heks() + heks())
        .batch(
          `SET XACT_ABORT ON;
           DECLARE @tx bigint, @t datetime2(3);
           BEGIN TRANSACTION;
           SET @tx = CURRENT_TRANSACTION_ID();
           EXEC sp_set_session_context N'koe_aktor', @aktor;
           EXEC sp_set_session_context N'koe_prosjekt', @prosjekt;
           EXEC sp_set_session_context N'koe_side', @side;
           EXEC sp_set_session_context N'koe_team', @team;
           EXEC sp_set_session_context N'koe_tx', @tx;
           EXEC koe_api.skrivetidspunkt @tidspunkt = @t OUTPUT;
           COMMIT;
           BEGIN TRANSACTION;
           SET @tx = CURRENT_TRANSACTION_ID();
           EXEC sp_set_session_context N'koe_tx', @tx;
           IF @fra_andre = 1 EXEC koe_api.skrivetidspunkt @tidspunkt = @t OUTPUT;
           EXEC koe_api.skriv_hendelse
             @sak_id = @sak_id, @forventet_versjon = 1, @event_id = @event_id,
             @event_type = N'dokument_registrert', @tidsstempel = @t, @format = 1,
             @projeksjonsversjon = 1, @regelversjon = 1, @data = N'{}',
             @oppdrag_id = @oppdrag_id, @dokumentnoekkel = @dokumentnoekkel, @oppdrag = @oppdrag,
             @oppdrag_sha256 = @oppdrag_sha256, @kommando_id = @kommando_id,
             @kommando_sha256 = @kommando_sha256;
           COMMIT;`
        );
    }

    it('kontrollsak: med tidspunktet den andre transaksjonen fikk selv, lagres brevet', async () => {
      const sak = await nySak();
      await toTransaksjoner(sak.sak_id, 'andre');
      expect((await lagret(sak.sak_id)).hendelser).toHaveLength(2);
    });

    it('med tidspunktet en committet transaksjon fikk i samme økt, avvises skrivingen (51422), og ingenting skrives', async () => {
      const sak = await nySak();
      expect(await avvisning(toTransaksjoner(sak.sak_id, 'første'))).toBe(UGYLDIG);
      expect((await lagret(sak.sak_id)).hendelser).toHaveLength(1);
    });
  });

  // Kilde: invariant 4 i 2.3 i hovedplanen (kvitteringen i samme transaksjon som
  // brevet), merknaden 12.10 i #418 (et usikkert utfall av COMMIT, #419) og kravet
  // fra #742 om opprettelsen.
  describe('kvitteringen per kommando (#418)', () => {
    /** COMMIT lykkes på serveren, men klienten får tidsavbrudd, ved neste lån. */
    const tapSvaretEtterCommit = () =>
      vedNesteLaan(kjoeretid.pool, (f) =>
        enGang(
          f,
          'commitTransaction',
          (ekte) =>
            (cb, ...rest) =>
              ekte(() => cb(tidsavbrudd()), ...rest)
        )
      );

    it('samme kommando to ganger gir ett brev og samme brev i svaret, uten å kalle lag igjen', async () => {
      const sak = await nySak();
      const kommando = ny();
      const foerste = await skrivHendelse(
        kjoeretid.pool,
        te,
        sak.sak_id,
        1,
        kommando,
        medOppdrag()
      );
      let kalt = false;
      const igjen = await skrivHendelse(kjoeretid.pool, te, sak.sak_id, 1, kommando, (g) => {
        kalt = true;
        return medOppdrag()(g);
      });
      expect(foerste.skriv).toBe(true);
      expect(igjen).toEqual({ skriv: 'gjentatt', rad: kvittert(foerste) });
      expect(kalt).toBe(false);
      expect((await lagret(sak.sak_id)).hendelser).toHaveLength(2);
    });

    it('samme kommando-ID med et annet innhold avvises med KommandoIdBrukt, og ingenting skrives', async () => {
      const sak = await nySak();
      const kommando = ny();
      await skrivHendelse(kjoeretid.pool, te, sak.sak_id, 1, kommando, medOppdrag());
      const feil = await skrivHendelse(
        kjoeretid.pool,
        te,
        sak.sak_id,
        2,
        { ...kommando, sha256: heks() + heks() },
        medOppdrag()
      ).catch((e: unknown) => e);
      expect(feil).toBeInstanceOf(KommandoIdBrukt);
      expect(feilnummer((feil as Error).cause)).toBe(51410);
      expect((await lagret(sak.sak_id)).hendelser).toHaveLength(2);
      // Kontrollsak: med en ny ID skrives brevet.
      await skrivHendelse(kjoeretid.pool, te, sak.sak_id, 2, ny(), medOppdrag());
      expect((await lagret(sak.sak_id)).hendelser).toHaveLength(3);
    });

    it('kvitteringen gjelder aktøren: motparten med samme kommando-ID skriver sitt eget brev', async () => {
      const sak = await nySak();
      const kommando = ny();
      await skrivHendelse(kjoeretid.pool, te, sak.sak_id, 1, kommando, medOppdrag());
      const bh: Kontekst = { aktor: b.bh, prosjekt: P1, side: 'BH', team: BH1 };
      const motparten = await skrivHendelse(
        kjoeretid.pool,
        bh,
        sak.sak_id,
        2,
        kommando,
        medOppdrag(bh)
      );
      expect(motparten.skriv).toBe(true);
      expect((await lagret(sak.sak_id)).hendelser).toHaveLength(3);
    });

    it('to samtidige forsøk med samme kommando gir ett brev: det ene skriver, det andre får kvitteringen', async () => {
      const sak = await nySak();
      const kommando = ny();
      // Eieren holder journalen låst til begge forsøkene venter, så de overlapper.
      // Med låsen på kvitteringen venter det andre bak det første og leser den etter
      // commit; uten låsen leser begge «ingen kvittering», og det andre får 409.
      let utfall: unknown[] = [];
      let overlappet = false;
      await transaksjon(base.pool, te, async (f) => {
        await f()
          .input('sak_id', sql.NVarChar(36), sak.sak_id)
          .query(
            'SELECT versjon FROM koe.hendelse WITH (UPDLOCK, HOLDLOCK) WHERE sak_id = @sak_id'
          );
        const begge = Promise.all(
          [1, 2].map(() =>
            skrivHendelse(kjoeretid.pool, te, sak.sak_id, 1, kommando, medOppdrag()).then(
              (u) => u.skriv,
              (e: unknown) => (e as Error).constructor.name
            )
          )
        );
        for (let n = 0; n < 100; n++) {
          const svar = await base.pool.request().query<{
            n: number;
          }>('SELECT COUNT(*) AS n FROM sys.dm_exec_requests WHERE blocking_session_id <> 0 AND database_id = DB_ID()');
          overlappet = svar.recordset[0].n >= 2;
          if (overlappet) break;
          await new Promise((ok) => setTimeout(ok, 50));
        }
        utfall = [begge];
      });
      const resultat = await (utfall[0] as Promise<unknown[]>);
      expect(overlappet).toBe(true);
      expect(resultat.map(String).sort()).toEqual(['gjentatt', 'true']);
      expect((await lagret(sak.sak_id)).hendelser).toHaveLength(2);
    });

    it('en kommando-ID med kvittering og uten sum avvises (51422), og kvitteringen gis ikke ut', async () => {
      const sak = await nySak();
      const kommando = ny();
      await skrivHendelse(kjoeretid.pool, te, sak.sak_id, 1, kommando, medOppdrag());
      const svar = await avvisningMedMelding(
        transaksjon(kjoeretid.pool, te, (f) =>
          f()
            .input('kommando_id', sql.NVarChar(4000), kommando.id)
            .input('kommando_sha256', sql.NVarChar(4000), null)
            .output('sak_id', sql.NVarChar(36))
            .output('event_id', sql.NVarChar(36))
            .output('versjon', sql.Int)
            .execute('koe_api.kvittering')
        )
      );
      expect(svar?.nummer).toBe(UGYLDIG);
      expect(svar?.melding).toMatch(/Summen for kommandoen/);
    });

    it('usikkert utfall av COMMIT for et brev: et nytt forsøk med samme kommando gir kvitteringen og ingen nytt brev', async () => {
      const sak = await nySak();
      const kommando = ny();
      tapSvaretEtterCommit();
      const feil = await skrivHendelse(
        kjoeretid.pool,
        te,
        sak.sak_id,
        1,
        kommando,
        medOppdrag()
      ).catch((e: unknown) => e);
      expect(feil).toBeInstanceOf(UsikkertUtfall);
      const { hendelser } = await lagret(sak.sak_id);
      expect(hendelser).toHaveLength(2);
      const igjen = await skrivHendelse(kjoeretid.pool, te, sak.sak_id, 1, kommando, medOppdrag());
      expect(igjen).toMatchObject({ skriv: 'gjentatt', rad: { event_id: hendelser[1].event_id } });
      expect((await lagret(sak.sak_id)).hendelser).toHaveLength(2);
    });

    it('usikkert utfall av COMMIT for opprettelsen: et nytt forsøk med samme kommando gir samme sak og ingen ny', async () => {
      const kommando = ny();
      const foer = await sakerIP1();
      tapSvaretEtterCommit();
      const feil = await opprettSak(kjoeretid.pool, te, kommando, {
        format: 1,
        data: SAK_OPPRETTET,
      }).catch((e: unknown) => e);
      expect(feil).toBeInstanceOf(UsikkertUtfall);
      expect(await sakerIP1()).toBe(foer + 1);
      const igjen = await opprettSak(kjoeretid.pool, te, kommando, {
        format: 1,
        data: SAK_OPPRETTET,
      });
      const igjen2 = await opprettSak(kjoeretid.pool, te, kommando, {
        format: 1,
        data: SAK_OPPRETTET,
      });
      expect(igjen2).toEqual(igjen);
      expect(igjen.versjon).toBe(1);
      expect(await sakerIP1()).toBe(foer + 1);
    });

    it('opprettelsen med samme kommando-ID og et annet innhold avvises, og ingen sak lagres', async () => {
      const kommando = ny();
      await opprettSak(kjoeretid.pool, te, kommando, { format: 1, data: SAK_OPPRETTET });
      const foer = await sakerIP1();
      const feil = await opprettSak(
        kjoeretid.pool,
        te,
        { ...kommando, sha256: heks() + heks() },
        { format: 1, data: SAK_OPPRETTET }
      ).catch((e: unknown) => e);
      expect(feil).toBeInstanceOf(KommandoIdBrukt);
      expect(await sakerIP1()).toBe(foer);
    });

    const slaaOpp = (f: () => sql.Request, kommandoId: string) =>
      f()
        .input('kommando_id', sql.NVarChar(4000), kommandoId)
        .input('kommando_sha256', sql.NVarChar(4000), heks() + heks())
        .output('sak_id', sql.NVarChar(36))
        .output('event_id', sql.NVarChar(36))
        .output('versjon', sql.Int)
        .execute('koe_api.kvittering');

    // Kilde: #792 punkt 1. Låsen skal gjelde nøkkelen, ikke gapet i indeksen.
    it('oppslaget av en kvittering som ikke finnes, holder ikke igjen et oppslag av en annen nøkkel i samme gap (#792 punkt 1)', async () => {
      // To nøkler etter hverandre i indeksen, uten noen lagret nøkkel mellom seg.
      const [a, b] = [
        'ffffffff-ffff-4fff-bfff-fffffffffffe',
        'ffffffff-ffff-4fff-bfff-ffffffffffff',
      ];
      let andre: Promise<unknown> = Promise.resolve();
      let utfall: unknown;
      await transaksjon(kjoeretid.pool, te, async (f) => {
        await slaaOpp(f, a);
        andre = transaksjon(kjoeretid.pool, te, (g) => slaaOpp(g, b));
        utfall = await innen(andre);
      });
      await andre;
      expect(utfall).toBe('ferdig');
    });

    // Kilde: invariant 4. Det første forsøket holder låsen og kan ennå committe, så et
    // nytt forsøk må beholde kommando-ID-en (#418). Låsen har sin egen klasse (#816).
    it.each([
      [
        'opprettelsen',
        async (kommando: Kommando) =>
          opprettSak(kjoeretid.pool, te, kommando, { format: 1, data: SAK_OPPRETTET }),
      ],
      [
        'brevet',
        async (kommando: Kommando) =>
          skrivHendelse(kjoeretid.pool, te, (await nySak()).sak_id, 1, kommando, medOppdrag()),
      ],
    ] as const)(
      'når låsen på nøkkelen ikke gis innen tidsgrensen for %s, kastes LaasIkkeGitt (#792 punkt 1, #816)',
      async (_, kjoer) => {
        const kommando = ny();
        let feil: unknown;
        await transaksjon(kjoeretid.pool, te, async (f) => {
          await slaaOpp(f, kommando.id);
          feil = await kjoer(kommando).catch((e: unknown) => e);
        });
        expect(feil).toBeInstanceOf(LaasIkkeGitt);
        expect(feil).not.toBeInstanceOf(UsikkertUtfall);
      },
      30_000
    );

    it('et gjentak venter ikke på en annen skriving til saken: journalen låses ikke (#792 punkt 3)', async () => {
      const sak = await nySak();
      const kommando = ny();
      const foerste = await skrivHendelse(
        kjoeretid.pool,
        te,
        sak.sak_id,
        1,
        kommando,
        medOppdrag()
      );
      let gjentak: Promise<unknown> = Promise.resolve();
      let utfall: unknown;
      // Eieren holder journalen låst, som en annen skriving til saken.
      await transaksjon(base.pool, te, async (f) => {
        await f()
          .input('sak_id', sql.NVarChar(36), sak.sak_id)
          .query(
            'SELECT versjon FROM koe.hendelse WITH (UPDLOCK, HOLDLOCK) WHERE sak_id = @sak_id'
          );
        gjentak = skrivHendelse(kjoeretid.pool, te, sak.sak_id, 1, kommando, medOppdrag());
        utfall = await innen(gjentak);
      });
      expect(utfall).toBe('ferdig');
      expect(await gjentak).toEqual({
        skriv: 'gjentatt',
        rad: kvittert(foerste),
      });
    });

    // Kilde: avgjørelse 3 i #764: kvitteringen leses før regelkontrollen.
    it('et nytt forsøk på opprettelsen får saken fra kvitteringen uten at innholdet vurderes igjen (#792 punkt 2)', async () => {
      const kommando = ny();
      const foerste = await opprettSak(kjoeretid.pool, te, kommando, {
        format: 1,
        data: SAK_OPPRETTET,
      });
      const igjen = await opprettSak(kjoeretid.pool, te, kommando, () => {
        throw new Error('Reglene er endret siden det første forsøket.');
      });
      expect(igjen).toEqual(foerste);
    });

    /** Antall saker i P1, lest av eieren i konteksten. */
    async function sakerIP1(): Promise<number> {
      return transaksjon(base.pool, te, async (f) => {
        const svar = await f().query<{ n: number }>('SELECT COUNT(*) AS n FROM koe.sak_metadata');
        return svar.recordset[0].n;
      });
    }
  });
});
