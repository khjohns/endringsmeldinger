/**
 * Bevis-sakene i målmodellen over HTTP (#933): hvert forløp i
 * `docs/domenetabell/bevis-saker-maalmodell.json` kjøres med kjøreren i
 * `kjerne/tester/kjoerer.ts`, og hvert steg sendes som kommando til
 * `/api/kjerne/saker/:id/kommandoer` fra parten som handler, med innlogget sesjon og
 * CSRF-token. Serveren vurderer kommandoen på nytt og stempler aktøren, ID-ene og
 * tidspunktet (CLAUDE.md, «Sikkerhetsinvarianter»), og kontrollene i forløpet leses av
 * journalen i basen. Til slutt er visningen serveren gir, lik visningen av det samme
 * forløpet i minnet. Krever `KOE_SQLSERVER_TILKOBLING`.
 *
 * Forløpene i `BARE_I_MINNET` kan ikke sendes over HTTP og prøves fortsatt i minnet av
 * `kjerne/tester/forloep.test.ts`. Et avvist steg vurderes bare av kjøreren og sendes
 * ikke til serveren, så avvisningene i serveren prøves ikke her.
 */

import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { lesSaken } from '../lager.ts';
import { vedleggI, type Kommando } from '../../kjerne/kommandoer/kommando.ts';
import { minnebane, type Bane } from '../../kjerne/tester/bane.ts';
import { kjoer, MAALMODELL, type Forloep } from '../../kjerne/tester/kjoerer.ts';
import { veggklokke } from '../../kjerne/tester/testmiljoe.ts';
import type { Brevhode, Journalrad, Part, Sakskode } from '../../kjerne/typer.ts';
import { utledJournal } from '../../kjerne/utledning/utled.ts';
import { visning } from '../../kjerne/utledning/visning.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { iTransaksjon, settInn } from './sqlserver_migrert.ts';
import {
  kall,
  lagOppsett,
  rydd,
  startServer,
  TESTBASE_URL,
  type KjorendeServer,
  type Oppsett,
  type Testbruker,
} from './testbase.ts';

/**
 * Forløpene som ikke kan sendes over HTTP, med grunnen. Lista er lukket: testen under
 * feiler for et forløp som står her uten grunn, og for et forløp som har grunnen uten å
 * stå her.
 */
const BARE_I_MINNET: Record<string, string> = {};

/** Grunnen til at forløpet ikke kan sendes over HTTP, eller `null`. */
function grunnUtenforHttp(f: Forloep): string | null {
  const steg = [...(f.start ? MAALMODELL.prefikser[f.start] : []), ...f.steg];
  if (steg.some((h) => h.handling === 'rad'))
    return 'rad: en rad fra en annen skriver har ingen kommando';
  if (steg.some((h) => h.handling === 'regelendring'))
    return 'regelendring: serveren har ett regelsett';
  return null;
}

const SAKSTITTEL = 'Målmodellen';

describe.skipIf(!TESTBASE_URL)('bevis-sakene i målmodellen over HTTP (#933)', () => {
  let o: Oppsett;
  let server: KjorendeServer;

  beforeAll(async () => {
    o = await lagOppsett();
    // Fristene i `FRISTTABELLEN` i `kjerne/tester/kjoerer.ts`, som forløpene viser til.
    await iTransaksjon(o.datalag.base.pool, null, async (r) => {
      for (const [frist_id, nummer, navn] of [
        [1, '2', 'Overtakelse'],
        [2, '3', 'Mekanisk ferdigstillelse'],
      ] as const)
        await settInn(r, 'kontraktsfrist', {
          prosjekt_id: o.prosjekt.id,
          frist_id,
          nummer,
          navn,
          dato: '2027-06-30',
          dagmulktbelagt: false,
        });
    });
    server = await startServer(o);
  }, 240_000);
  afterAll(async () => {
    await server?.stopp();
    if (o) await rydd(o);
  }, 60_000);

  const brukerFor = (part: Part): Testbruker => (part === 'BH' ? o.bh : o.te);

  /** Journalen i basen, lest som TE under radsikkerheten, med alle feltene kjernen leser. */
  const lesJournalen = async (sakId: string): Promise<Journalrad[]> =>
    (
      await lesSaken(
        o.datalag.kjoeretid.pool,
        { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' },
        sakId
      )
    ).journal;

  async function lastOpp(bruker: Testbruker, sakId: string, filnavn: string): Promise<string> {
    const svar = await fetch(`${server.url}/api/kjerne/saker/${sakId}/vedlegg`, {
      method: 'POST',
      headers: {
        Cookie: `__Host-koe_session=${bruker.token}`,
        'X-CSRF-Token': bruker.csrf,
        'X-Project-ID': o.prosjekt.id,
        'Content-Type': 'application/octet-stream',
        'X-Filnavn': encodeURIComponent(filnavn),
      },
      body: new TextEncoder().encode('%PDF-1.4\n%%EOF\n'),
    });
    const kropp = (await svar.json()) as { vedlegg?: { vedlegg_id: string } };
    if (svar.status !== 201) throw new Error(`Vedlegget ble ikke lastet opp: ${svar.status}`);
    return kropp.vedlegg!.vedlegg_id;
  }

  /**
   * Kommandoen med vedleggene lastet opp først. Kjøreren lager ID-ene til vedleggene selv,
   * og serveren krever at de finnes i saken, så de byttes med ID-ene serveren ga.
   */
  async function medVedleggene(bruker: Testbruker, sakId: string, k: Kommando) {
    let tekst = JSON.stringify(k);
    for (const [n, id] of vedleggI(k).entries())
      tekst = tekst.replaceAll(
        JSON.stringify(id),
        JSON.stringify(await lastOpp(bruker, sakId, `Vedlegg ${n + 1}.pdf`))
      );
    return JSON.parse(tekst) as Kommando;
  }

  async function sakskoden(sakId: string, part: Part) {
    const svar = await kall(server.url, `/api/kjerne/saker/${sakId}/sakskode`, {
      bruker: brukerFor(part),
      prosjektId: o.prosjekt.id,
    });
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(200);
    return svar.kropp as unknown as Sakskode & { brevhode: Brevhode | null };
  }

  /** En ny sak opprettet av TE over HTTP, og banen som sender stegene til serveren. */
  async function serverbane(): Promise<Bane> {
    const opprettet = await kall(server.url, '/api/kjerne/saker', {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
      kropp: {
        kommando_id: randomUUID(),
        kommando: { type: 'opprett_sak', sakstittel: SAKSTITTEL },
      },
    });
    expect(opprettet.status, JSON.stringify(opprettet.kropp)).toBe(201);
    const sakId = opprettet.kropp.sak_id as string;
    const te = await sakskoden(sakId, 'TE');
    const bh = await sakskoden(sakId, 'BH');
    return {
      sakId,
      sakskode: { kode: te.kode, loepenummer: te.loepenummer },
      brevhode: { TE: te.brevhode, BH: bh.brevhode },
      aktor: (part) => brukerFor(part).id,
      journal: () => lesJournalen(sakId),
      skriv: async () => {
        throw new Error('Banen skriver bare gjennom kommandoene til serveren');
      },
      async kommando(kommando, part, forventet) {
        const bruker = brukerFor(part);
        const svar = await kall(server.url, `/api/kjerne/saker/${sakId}/kommandoer`, {
          bruker,
          prosjektId: o.prosjekt.id,
          kropp: {
            expected_version: forventet,
            kommando_id: randomUUID(),
            kommando: await medVedleggene(bruker, sakId, kommando),
          },
        });
        if (svar.status !== 201)
          throw new Error(
            `Serveren lagret ikke ${kommando.type} fra ${part}: ${svar.status} ${JSON.stringify(svar.kropp)}`
          );
        return (await lesJournalen(sakId)).filter((r) => r.versjon > forventet);
      },
    };
  }

  const forloepene = MAALMODELL.forlop.filter((f) => grunnUtenforHttp(f) === null);

  it('lista over forløpene som bare prøves i minnet, er lukket', () => {
    const ventet = Object.fromEntries(
      MAALMODELL.forlop.flatMap((f) => {
        const grunn = grunnUtenforHttp(f);
        return grunn ? [[f.id, grunn]] : [];
      })
    );
    expect(BARE_I_MINNET).toEqual(ventet);
  });

  it.each(forloepene.map((f) => [f.id, f] as const))('%s', async (_id, f) => {
    const bane = await serverbane();
    await kjoer(f, bane, { valg: { klokke: veggklokke } });

    const lest = await kall(server.url, `/api/kjerne/saker/${bane.sakId}`, {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
    });
    expect(lest.status).toBe(200);

    const minne = {
      ...minnebane({ opprettet: new Date().toISOString(), sakstittel: SAKSTITTEL }),
      sakskode: bane.sakskode,
      brevhode: bane.brevhode,
      aktor: bane.aktor,
    };
    await kjoer(f, minne, { valg: { klokke: veggklokke } });
    const iMinnet = visning(utledJournal(await minne.journal(), KJERNE), KJERNE.regler);
    expect(normalisert(lest.kropp.visning)).toEqual(normalisert(iMinnet));
  });
});

const UUID_MOENSTER = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const TIDSPUNKT = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z/g;

/**
 * Verdien som JSON, med hver ID byttet med nummeret den har i rekkefølgen den først står
 * i, og hvert tidspunkt med samme merke. ID-ene og tidspunktene lages av serveren og
 * av kjøreren hver for seg.
 */
function normalisert(v: unknown): unknown {
  const nummer = new Map<string, string>();
  const tekst = JSON.stringify(v)
    .replace(UUID_MOENSTER, (id) => {
      if (!nummer.has(id)) nummer.set(id, `id-${nummer.size + 1}`);
      return nummer.get(id)!;
    })
    .replace(TIDSPUNKT, 'tidspunkt');
  return JSON.parse(tekst);
}
