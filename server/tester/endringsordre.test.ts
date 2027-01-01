/**
 * Byggherrens utstedelse av en endringsordre over `POST /api/kjerne/endringsordrer`, mot
 * testbasen i SQL Server (#2999, del 1b). Tilgangen for inngangen prøves i `register.test.ts`;
 * her står det handlingen selv avgjør.
 *
 * Kildene: EO-saken, brevet, henvisningsradene og relasjonen skrives samlet eller ikke i det hele
 * tatt (EO-U49 punkt 1, 5 og 6, punkt 3 i forventede resultater i #2999); en KOE-sak inngår i
 * høyst én endringsordre, også ved samtidige sendinger (EO-U49 punkt 7); en sak i et annet
 * prosjekt avvises (sikkerhetsinvariantene, RV-07); en sak endret etter versjonen klienten leste,
 * avvises (EO-U25); saken, sakslisten og brevet for EO-saken svarer (K1 AK5, MM-U2).
 */

import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { utstedelse } from '../../kjerne/kommandoer/endringsordre.ts';
import { forhaandsvistBrev } from '../../kjerne/kommandoer/skriving.ts';
import { utledJournal } from '../../kjerne/sakstyper/register.ts';
import { kravposterI } from '../../kjerne/spor/vederlag/format.ts';
import { fastSum, svar } from '../../kjerne/tester/brevsak.ts';
import { ENDRINGSORDRE } from '../../kjerne/typer.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { catendaId } from '../autorisasjon.ts';
import type { Dokumentleverandoer, Innboksoppslag } from '../catenda.ts';
import { kjoerEnJobb } from '../jobber.ts';
import { lesNesteSakskode } from '../kommandoer.ts';
import { lesSaken } from '../lager.ts';
import { sql, SQLSERVER_TILKOBLING } from './sqlserver.ts';
import { iTransaksjon, settInn } from './sqlserver_migrert.ts';
import {
  byggherrensBrev,
  godkjenningskroppen,
  kall,
  type KjorendeServer,
  lagOppsett,
  leggFramSvaret,
  medByttetTeam,
  opprettKjernesak,
  type Oppsett,
  rydd,
  sendKommando,
  startServer,
  varmOpp,
} from './testbase.ts';

const STI = '/api/kjerne/endringsordrer';
const BESKRIVELSE = 'Teknisk rom flyttes fra plan U1 til plan 2.';

describe.skipIf(!SQLSERVER_TILKOBLING)('utstedelsen av en endringsordre (#2999, del 1b)', () => {
  let o: Oppsett;
  let server: KjorendeServer;

  beforeAll(async () => {
    o = await lagOppsett();
    o.teammedlemmer[o.prosjekt.bhTeam]!.push(o.utenTeam.subjekt);
    server = await startServer(o);
  });
  beforeAll(async () => {
    await varmOpp(o, server.url);
  });
  afterAll(async () => {
    await server?.stopp();
    if (o) await rydd(o);
  });

  const bh = () => ({
    aktor: o.bh.id,
    prosjekt: o.prosjekt.id,
    side: 'BH' as const,
    team: catendaId(o.prosjekt.bhTeam)!,
  });

  /** En KOE-sak med påberopelsen fra TE, som en endringsordre kan omfatte. */
  async function koeSak(): Promise<string> {
    const sakId = await opprettKjernesak(o);
    const svar = await sendKommando(server.url, o, sakId, { versjon: 1 });
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
    return sakId;
  }

  const rader = async (sakId: string) =>
    (await lesSaken(o.datalag.kjoeretid.pool, bh(), sakId)).journal;
  const utledet = async (sakId: string) => utledJournal(await rader(sakId), KJERNE);

  /** Kroppen med brevet byggherren har sett, regnet av kjernen som i nettleseren (MM-U58). */
  async function kropp(
    sakene: string[],
    sakId = randomUUID(),
    mer: Record<string, unknown> = {},
    kontraktsfrister: { fristId: number; nummer: string | null; navn: string }[] = []
  ) {
    const omfattet = new Map();
    const versjoner = [];
    for (const id of sakene) {
      const { journal } = await lesSaken(o.datalag.kjoeretid.pool, bh(), id);
      const { kode, loepenummer } = await lesNesteSakskode(
        o.datalag.kjoeretid.pool,
        bh(),
        id,
        null
      );
      omfattet.set(id, { journal, sakskode: { kode, loepenummer } });
      versjoner.push({ sak_id: id, versjon: journal.at(-1)!.versjon });
    }
    const neste = await lesNesteSakskode(o.datalag.kjoeretid.pool, bh(), sakId, ENDRINGSORDRE);
    const kommando = {
      type: 'utstede_endringsordre',
      sakstittel: 'Flytting av teknisk rom',
      omfatter: sakene,
      beskrivelse: BESKRIVELSE,
      ...mer,
    };
    const vist = utstedelse(
      kommando,
      {
        sakId,
        aktoerId: o.bh.id,
        part: 'BH',
        teamId: null,
        sakskode: { kode: neste.kode, loepenummer: neste.loepenummer },
        kontraktsforkortelse: neste.kontraktsforkortelse,
        brevhode: neste.brevhode,
        kontraktsfrister,
        endringsordren: undefined,
        tidspunkt: () => new Date(),
        nyId: randomUUID,
      },
      omfattet,
      KJERNE,
      { sendes: false }
    );
    if (!vist.godtatt) throw new Error(vist.avvisning.melding);
    return {
      kommando_id: randomUUID(),
      ny_sak_id: sakId,
      kommando: { ...kommando, ...forhaandsvistBrev(vist.brev) },
      versjoner,
    };
  }

  const send = (k: unknown, bruker = o.bh) =>
    kall(server.url, STI, { bruker, prosjektId: o.prosjekt.id, kropp: k });

  /** Hendelsene og relasjonene for sakene, lest av eieren med konteksten satt. */
  const lagret = (sakene: string[]) =>
    iTransaksjon(o.datalag.base.pool, bh(), async (r) => {
      const ider = JSON.stringify(sakene);
      const les = (tekst: string) => r().input('ider', sql.NVarChar(sql.MAX), ider).query(tekst);
      return {
        hendelser: (
          await les(
            `SELECT sak_id, event_type, versjon FROM koe.hendelse
             WHERE sak_id IN (SELECT value FROM OPENJSON(@ider)) ORDER BY sak_id, versjon`
          )
        ).recordset,
        relasjoner: (
          await les(
            `SELECT sak_id, fra_sak_id, art FROM koe.sakrelasjon
             WHERE sak_id IN (SELECT value FROM OPENJSON(@ider)) ORDER BY sak_id`
          )
        ).recordset,
      };
    });

  it('A1: byggherren utsteder en endringsordre for to KOE-saker, med saken, brevet, henvisningene og relasjonene samlet', async () => {
    const [a, b] = [await koeSak(), await koeSak()];
    const k = await kropp([a, b]);
    const svar = await send(k);
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
    const eo = k.ny_sak_id;
    const { hendelser, relasjoner } = await lagret([eo, a, b]);
    expect(hendelser.filter((h) => h.sak_id === eo).map((h) => h.event_type)).toEqual([
      'sak_opprettet',
      'dokument_registrert',
    ]);
    for (const koe of [a, b])
      expect(hendelser.filter((h) => h.sak_id === koe).map((h) => h.event_type)).toEqual([
        'sak_opprettet',
        'dokument_registrert',
        'henvisning_fra_sak',
      ]);
    expect(relasjoner).toEqual(
      expect.arrayContaining([
        { sak_id: a, fra_sak_id: eo, art: 'inngaar_i_endringsordre' },
        { sak_id: b, fra_sak_id: eo, art: 'inngaar_i_endringsordre' },
      ])
    );
    const kode = await lesNesteSakskode(o.datalag.kjoeretid.pool, bh(), eo, null);
    expect(kode).toMatchObject({ kode: 'eo', tildelt: true });

    // Et gjentak med samme kommando-ID gir kvitteringen og skriver ingenting nytt (#418).
    const igjen = await send(k);
    expect(igjen.status).toBe(201);
    expect((await lagret([eo, a, b])).hendelser).toHaveLength(hendelser.length);
  });

  it('A2: totalentreprenøren avvises med FEIL_PART, og ingenting skrives (EO-U49 punkt 1)', async () => {
    const k = await kropp([]);
    const svar = await send(k, o.te);
    expect(svar.status).toBe(400);
    expect(svar.kropp).toMatchObject({ rule: 'FEIL_PART' });
    expect((await lagret([k.ny_sak_id])).hendelser).toEqual([]);
  });

  // Kilde: forventet resultat 2 i #3380.
  it('er brukeren flyttet til totalentreprenørens team etter at endringsordren er lagret, gir et nytt forsøk samme svar (#3380)', async () => {
    const sak = await koeSak();
    const k = await kropp([sak]);
    const foerste = await send(k);
    expect(foerste.status, JSON.stringify(foerste.kropp)).toBe(201);
    const foer = await lagret([k.ny_sak_id, sak]);
    const { teTeam, bhTeam } = o.prosjekt;
    const igjen = await medByttetTeam(o, o.bh.subjekt, [bhTeam, teTeam], () => send(k));
    expect([igjen.status, igjen.kropp]).toEqual([201, foerste.kropp]);
    expect((await lagret([k.ny_sak_id, sak])).hendelser).toHaveLength(foer.hendelser.length);
  });

  it('A3: en KOE-sak i et annet prosjekt avvises med 403 før kjernen, og ingenting skrives', async () => {
    const annen = await opprettKjernesak(o, o.annetProsjekt);
    const k = await kropp([]);
    const eo = k.ny_sak_id;
    const svar = await send({
      ...k,
      kommando: { ...k.kommando, omfatter: [annen] },
      versjoner: [{ sak_id: annen, versjon: 1 }],
    });
    expect(svar.status).toBe(403);
    expect((await lagret([eo])).hendelser).toEqual([]);
  });

  it('A3: en KOE-sak i et annet prosjekt bare i kommando.omfatter avvises med 403 før behandleren', async () => {
    const annen = await opprettKjernesak(o, o.annetProsjekt);
    const k = await kropp([]);
    const svar = await send({
      ...k,
      kommando: { ...k.kommando, omfatter: [annen] },
      versjoner: [],
    });
    expect(svar.status).toBe(403);
    expect((await lagret([k.ny_sak_id])).hendelser).toEqual([]);
  });

  it('A4: en sak som alt inngår i en endringsordre, avvises med koden og endringsordren, og ingenting skrives', async () => {
    const a = await koeSak();
    const foerste = await kropp([a]);
    expect((await send(foerste)).status).toBe(201);
    const andre = await kropp([a]).catch(() => null);
    // Kjernen avviser alt forhåndsvisningen; kroppen lages da med versjonen etter henvisningen.
    expect(andre).toBeNull();
    const { journal } = await lesSaken(o.datalag.kjoeretid.pool, bh(), a);
    const k = await kropp([]);
    const svar = await send({
      ...k,
      kommando: { ...k.kommando, omfatter: [a] },
      versjoner: [{ sak_id: a, versjon: journal.at(-1)!.versjon }],
    });
    expect(svar.status).toBe(400);
    expect(svar.kropp).toMatchObject({
      rule: 'INNGAAR_ALLEREDE_I_ENDRINGSORDRE',
      message: expect.stringMatching(/inngår alt i endringsordre EO-\d+/),
    });
    expect((await lagret([k.ny_sak_id])).hendelser).toEqual([]);
  });

  it('A4: to samtidige utstedelser med samme sak gir én endringsordre, og den andre skriver ingenting', async () => {
    const a = await koeSak();
    const [k1, k2] = [await kropp([a]), await kropp([a])];
    const svar = await Promise.all([send(k1), send(k2)]);
    const statuser = svar.map((s) => s.status).sort();
    expect(statuser[0]).toBe(201);
    // Den andre venter på låsen på saken og ser versjonen etter henvisningen (409), eller
    // avvises av løpenummeret eller skranken; ingen av dem skriver.
    expect(statuser[1]).toBe(409);
    const tapte = svar[0].status === 201 ? k2 : k1;
    expect((await lagret([tapte.ny_sak_id])).hendelser).toEqual([]);
    expect((await lagret([a])).relasjoner).toHaveLength(1);
  });

  it('A5: en sak endret etter versjonen klienten leste, gir 409, og ingenting skrives', async () => {
    const a = await koeSak();
    const k = await kropp([a]);
    const svar = await send({ ...k, versjoner: [{ sak_id: a, versjon: 1 }] });
    expect(svar.status).toBe(409);
    expect((await lagret([k.ny_sak_id])).hendelser).toEqual([]);
  });

  // Kilde: EO-U13 (merket «Inngår i EO-‹kode›» på KOE-saken) og svaret 17.12 i #3000 (feltet
  // `inngaar_i_endringsordre` i linja). Kontrollsak: KOE-saken som ikke er omfattet, har `null`.
  it('sakslisten sier hvilken EO-sak KOE-saken inngår i, og EO-linja har koden (EO-U13, #3000)', async () => {
    const omfattet = await koeSak();
    const utenfor = await koeSak();
    const k = await kropp([omfattet]);
    expect((await send(k)).status).toBe(201);
    const liste = await kall(server.url, `/api/projects/${o.prosjekt.id}/saker`, {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
    });
    const saker = (
      liste.kropp as {
        saker: { sak_id: string; kode: string | null; inngaar_i_endringsordre: string | null }[];
      }
    ).saker;
    const linja = (id: string) => saker.find((s) => s.sak_id === id);
    expect(linja(omfattet)?.inngaar_i_endringsordre).toBe(k.ny_sak_id);
    expect(linja(utenfor)?.inngaar_i_endringsordre).toBeNull();
    expect(linja(k.ny_sak_id)).toMatchObject({ kode: 'eo', inngaar_i_endringsordre: null });
  });

  it('enigheten om 100 000 kr er betinget av innsigelsen etter punkt 32.2, og virksom når endringsordren er sendt (EO-U80, EO-U86, #3639)', async () => {
    const sakId = await koeSak();
    const krevd = await sendKommando(server.url, o, sakId, {
      versjon: 2,
      kommando: {
        type: 'krav',
        spor: 'vederlag',
        innhold: { kravposter: [fastSum('Ny fundamentering', 100_000)] },
        utdypning: 'Arbeidet.',
      },
    });
    expect(krevd.status, JSON.stringify(krevd.kropp)).toBe(201);
    const { forhold, vederlag } = (await utledet(sakId)).spor;
    const post = kravposterI(vederlag.gjeldendeKrav!)[0]!.id;
    const svaret = {
      type: 'brev',
      svar: [
        svar('forhold', forhold.gjeldendeKrav!.id, {
          resultat: 'godkjent',
          grunnlag_varslet_i_tide: false,
        }),
        svar(
          'vederlag',
          vederlag.gjeldendeKrav!.id,
          {
            kravposter: [{ gjelder: post, vurdering: 'godkjent', aksepterer: true }],
          },
          { resultat: 'godkjent', godkjent_beloep: 100_000 }
        ),
      ],
    };
    const godkjenner = o.utenTeam;
    const lagt = await leggFramSvaret(server.url, o, sakId, {
      versjon: 3,
      kommando: { ...svaret, ...(await byggherrensBrev(o, o.bh, sakId, svaret)) },
      godkjenner,
      tillegg: { stilling: 'Prosjektleder' },
    });
    expect(lagt.svar.status, JSON.stringify(lagt.svar.kropp)).toBe(201);
    const godkjent = await kall(server.url, `${lagt.sti}/godkjenn`, {
      bruker: godkjenner,
      prosjektId: o.prosjekt.id,
      kropp: await godkjenningskroppen(server.url, o, godkjenner, lagt, {
        stilling: 'Seksjonsleder',
      }),
    });
    expect(godkjent.status, JSON.stringify(godkjent.kropp)).toBe(201);
    const virkningen = async () => {
      const liste = await kall(server.url, `/api/projects/${o.prosjekt.id}/saker`, {
        bruker: o.te,
        prosjektId: o.prosjekt.id,
      });
      const { saker } = liste.kropp as {
        saker: { sak_id: string; vederlag: { enighet: { virkning: string } | null } }[];
      };
      return saker.find((s) => s.sak_id === sakId)?.vederlag.enighet?.virkning;
    };
    expect(await virkningen()).toBe('betinget');
    const k = await kropp([sakId], undefined, {
      poster: [{ spor: 'vederlag', gjelder: [post], oppgjoersform: 'tilbud', beloep: 100_000 }],
    });
    expect((await send(k)).status).toBe(201);
    expect(await virkningen()).toBe('virksom');
    expect(JSON.stringify((await rader(k.ny_sak_id)).at(-1)!.data)).toContain(
      'Byggherren er enig i forholdet i sak'
    );
  });

  it('EO-U77 punkt 1: dagene i en post om fristen i en sendt endringsordre flytter datoen i fristtabellen, også uten en enighet', async () => {
    await iTransaksjon(o.datalag.base.pool, null, (r) =>
      settInn(r, 'kontraktsfrist', {
        prosjekt_id: o.prosjekt.id,
        frist_id: 7,
        navn: 'Tett bygg',
        dato: '2027-03-01',
        fristtype: 'delfrist',
        dagmulktbelagt: false,
      })
    );
    const k = await kropp(
      [],
      undefined,
      {
        poster: [
          {
            spor: 'frist',
            gjelder: [],
            omtale: 'Tillegg i taket.',
            frister: [{ frist_id: 7, dager: 5 }],
          },
        ],
      },
      [{ fristId: 7, nummer: null, navn: 'Tett bygg' }]
    );
    const svar = await send(k);
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
    const tabell = await kall(server.url, `/api/projects/${o.prosjekt.id}/kontraktsfrister`, {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
    });
    expect(tabell.status, JSON.stringify(tabell.kropp)).toBe(200);
    const frist = (
      tabell.kropp as {
        frister: { frist_id: number; dato_etter_forlengelsene: string; forlengelser: unknown[] }[];
      }
    ).frister.find((f) => f.frist_id === 7)!;
    expect(frist.dato_etter_forlengelsene).toBe('2027-03-06');
    expect(frist.forlengelser).toEqual([
      expect.objectContaining({ sak_id: k.ny_sak_id, dager: 5, erstattes_av: [], bestridt_av: [] }),
    ]);
  });

  it('A12: saken, sakslisten og brevet som PDF for EO-saken svarer', async () => {
    const k = await kropp([await koeSak()]);
    expect((await send(k)).status).toBe(201);
    const eo = k.ny_sak_id;
    const saken = await kall(server.url, `/api/kjerne/saker/${eo}`, {
      bruker: o.bh,
      prosjektId: o.prosjekt.id,
    });
    expect(saken.status, JSON.stringify(saken.kropp)).toBe(200);
    const liste = await kall(server.url, `/api/projects/${o.prosjekt.id}/saker`, {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
    });
    expect(liste.status).toBe(200);
    expect(
      (liste.kropp as { saker: { sak_id: string; sakstype: string }[] }).saker.find(
        (s) => s.sak_id === eo
      )
    ).toMatchObject({ sakstype: 'endringsordre' });
    const brev = (saken.kropp as { journal: { event_id: string; versjon: number }[] }).journal.find(
      (r) => r.versjon === 2
    )!;
    const pdf = await fetch(`${server.url}/api/kjerne/saker/${eo}/brev/${brev.event_id}`, {
      headers: { Cookie: `__Host-koe_session=${o.te.token}`, 'X-Project-ID': o.prosjekt.id },
    });
    expect(pdf.status).toBe(200);
    expect(pdf.headers.get('content-type')).toBe('application/pdf');
  });

  it('topicen for EO-saken får typen Endringsordre, og topicen for KOE-saken Krav om endringsordre (KT-U12, #3512)', async () => {
    const koe = await koeSak();
    const k = await kropp([koe]);
    expect((await send(k)).status).toBe(201);
    const typer = new Map<string, string>();
    const typeFor = (sakId: string) =>
      [...typer].find(([beskrivelse]) => beskrivelse.includes(sakId))?.[1];
    for (let i = 0; i < 100 && !(typeFor(koe) && typeFor(k.ny_sak_id)); i++)
      await kjoerEnJobb({
        datalag: o.datalag.kjoeretid.pool,
        catenda: {
          finnTopic: async () => null,
          opprettTopic: async (_board, topic) => {
            typer.set(topic.beskrivelse, topic.type);
            return { guid: randomUUID(), nummer: null };
          },
        },
        dokumenter: {} as Dokumentleverandoer,
        innboks: {} as Innboksoppslag,
        saksadresse: (p, s) => `https://app.example.no/${p}/${s}/kjerne`,
        logg: { info: () => {}, warn: () => {}, error: () => {} },
      });
    expect(typeFor(koe)).toBe('Krav om endringsordre');
    expect(typeFor(k.ny_sak_id)).toBe('Endringsordre');
  });
});
