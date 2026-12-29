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
 * `kjerne/tester/forloep.test.ts`. Kjøreren sender ikke et steg den selv avviser, så hvert
 * steg forløpet venter avvist, sendes til serveren i en egen test, som skal avvise det med
 * samme regel og la journalen stå. Kontrollene med `prov` vurderes bare av kjøreren, mot
 * journalen i basen.
 *
 * Kjøreren lager vedleggene selv, med filnavnet `<ID>.pdf` og summen av ID-en
 * (`mellomlager` i `kjerne/tester/klient.ts`). Banen laster dem opp med samme navn og
 * ID-en i innholdet, så brevteksten er den samme, og serveren gir dem nye ID-er.
 */

import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { lesSaken } from '../lager.ts';
import { vedleggI, type Kommando } from '../../kjerne/kommandoer/kommando.ts';
import { FRISTVARSLER, proevFristvarselet } from '../../kjerne/tester/fristvarsel334.ts';
import { minnebane, type Bane } from '../../kjerne/tester/bane.ts';
import { FRISTTABELLEN, kjoer, MAALMODELL, type Forloep } from '../../kjerne/tester/kjoerer.ts';
import { partFor } from '../../kjerne/tester/klient.ts';
import { dagklokke, veggklokke, type Klokke } from '../../kjerne/tester/testmiljoe.ts';
import type { Brevhode, Journalrad, Part, Sakskode, Vedlegg } from '../../kjerne/typer.ts';
import { utledJournal } from '../../kjerne/sakstyper/register.ts';
import { visning } from '../../kjerne/utledning/visning.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { iTransaksjon, settInn } from './sqlserver_migrert.ts';
import {
  godkjenningskroppen,
  kall,
  lagOppsett,
  leggFramSvaret,
  rydd,
  startServer,
  type KjorendeServer,
  type Oppsett,
  type Testbruker,
} from './testbase.ts';
import { SQLSERVER_TILKOBLING } from './sqlserver.ts';

/**
 * Forløpene som bare prøves i minnet, etter grunnen. Lista er lukket: et forløp med en
 * `rad`, en `regelendring` eller en `henvisning` står under den, og et forløp som står her, sendes ikke.
 */
const BARE_I_MINNET = {
  rad: {
    grunn:
      'Et steg er en rad fra en annen skriver, som registrert korrespondanse. Raden har ingen kommando, og kjøreren skriver den rett i journalen.',
    forloep: [
      'F-MM-A5b',
      'F-MM-E1',
      'F-MM-E3',
      'F-MM-E4',
      'F-MM-E5',
      'F-MM-E6',
      'F-MM-E7',
      'F-MM-G21',
      'F-MM-E9',
      'F-MM-G19',
      'F-MM-E8',
      'F-MM-U326a',
      'F-MM-U326a-kontroll',
      'F-MM-U326b',
      'F-MM-U326c',
      'F-MM-U326d',
      'F-MM-U326h',
      'F-MM-U326h-kontroll',
      'F-MM-IK6b',
      'F-MM-IK6-kontroll',
      'F-MM-U326b-kontroll',
      'F-MM-U326c-kontroll',
      'F-MM-U326d-kontroll',
      'F-MM-U20a',
      'F-MM-U20a-kontroll',
      'F-MM-U20b',
      'F-MM-U20b-kontroll',
      'F-MM-U20c',
      'F-MM-U20d',
      'F-MM-U20c-kontroll',
      'F-MM-U20d-kontroll',
      'F-MM-G28',
      'F-MM-G34',
      'F-MM-G37x',
      'F-MM-G41x',
      'F-MM-GR-U14-uten-beskrivelse',
      'F-VS-U89a',
      'F-1377d',
    ],
  },
  regelendring: {
    grunn: 'Regelsettet byttes midt i forløpet. Serveren vurderer med ett regelsett, kjernens.',
    forloep: [
      'F-MM-C3b',
      'F-MM-C3c',
      'F-MM-C3d',
      'F-MM-C3e',
      'F-MM-C3d-kontroll',
      'F-MM-AC',
      'F-MM-R1-kontroll',
      'F-MM-LV-U2-annen-tekst',
    ],
  },
  henvisning: {
    grunn:
      'Et steg er henvisningsraden fra en handling i en annen sak. Inngangen som skriver den, utstedelsen av endringsordren, bygges i del 1b av #2999.',
    forloep: ['F-EO-27'],
  },
  klokka: {
    grunn:
      'Forløpet regner med testklokka fra 20. september 2026 og faste datoer, og feiler også i minnet med klokka nå. Serveren stempler tidspunktet med klokka i basen. Testen under prøver begge deler.',
    forloep: ['F-MM-HF-U23-akseptfrist'],
  },
} satisfies Record<string, { grunn: string; forloep: string[] }>;

/** Slagene av steg som ikke kan sendes over HTTP, som forløpet har. */
function stegUtenforHttp(f: Forloep): string[] {
  const steg = [...(f.start ? MAALMODELL.prefikser[f.start] : []), ...f.steg];
  return (['rad', 'regelendring', 'henvisning'] as const).filter((slag) =>
    steg.some((h) => h.handling === slag)
  );
}

const SAKSTITTEL = 'Målmodellen';

/**
 * En bane i minnet og klokka for den: hver rad får tidspunktet raden med samme plass har i
 * `journal`, så brevene får samme dato selv om dagen skifter underveis (#3202).
 */
function gjentakAv(
  journal: readonly Journalrad[],
  felter: Partial<Bane> = {}
): { bane: Bane; klokke: Klokke } {
  const minne = minnebane({ opprettet: journal[0].tidsstempel, sakstittel: SAKSTITTEL });
  let skrevet = 1;
  const naa = () => new Date((journal[skrevet] ?? journal.at(-1)!).tidsstempel);
  return {
    bane: {
      ...minne,
      ...felter,
      async skriv(hendelser, forventet) {
        await minne.skriv(hendelser, forventet);
        skrevet += hendelser.length;
      },
    },
    klokke: { naa, neste: naa },
  };
}

it('gjentaket i minnet får de samme brevene når dagen skifter mellom stegene (#3202)', async () => {
  const f = MAALMODELL.forlop.find((x) => x.id === 'F-MM-K7')!;
  const foerste = minnebane({ sakstittel: SAKSTITTEL });
  await kjoer(f, foerste, { valg: { klokke: dagklokke() } });
  const journal = await foerste.journal();
  expect(new Set(journal.map((r) => r.tidsstempel.slice(0, 10))).size).toBe(journal.length);

  const { bane, klokke } = gjentakAv(journal);
  await kjoer(f, bane, { valg: { klokke } });
  const innholdet = (rader: Journalrad[]) =>
    rader.map(({ event_type, versjon, data }) => ({ event_type, versjon, data }));
  expect(normalisert(innholdet(await bane.journal()))).toEqual(normalisert(innholdet(journal)));
});

/** Et helt forløp går over HTTP, og hvert byggherresvar også gjennom godkjenningen (#3551). */
const FORLOEPSGRENSE = { timeout: 60_000 };

describe.skipIf(!SQLSERVER_TILKOBLING)('bevis-sakene i målmodellen over HTTP (#933)', () => {
  let o: Oppsett;
  let server: KjorendeServer;
  /** Et medlem til i byggherrens team, som godkjenner svarene (GFK-U34). */
  let godkjenner: Testbruker;
  const STILLINGEN = 'Seksjonsleder';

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
          fristtype: 'overtakelsesfrist',
          dagmulktbelagt: false,
        });
    });
    godkjenner = o.utenTeam;
    o.teammedlemmer[o.prosjekt.bhTeam]!.push(godkjenner.subjekt);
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

  /** Vedlegget med ID-en kjøreren ga det, i filnavnet og innholdet, og ID-en serveren ga. */
  async function lastOpp(bruker: Testbruker, sakId: string, id: string): Promise<string> {
    const svar = await fetch(`${server.url}/api/kjerne/saker/${sakId}/vedlegg`, {
      method: 'POST',
      headers: {
        Cookie: `__Host-koe_session=${bruker.token}`,
        'X-CSRF-Token': bruker.csrf,
        'X-Project-ID': o.prosjekt.id,
        'Content-Type': 'application/octet-stream',
        'X-Filnavn': encodeURIComponent(`${id}.pdf`),
      },
      body: new TextEncoder().encode(`%PDF-1.4\n% ${id}\n%%EOF\n`),
    });
    const kropp = (await svar.json()) as { vedlegg?: { vedlegg_id: string } };
    if (svar.status !== 201)
      throw new Error(`Vedlegget ble ikke lastet opp: ${svar.status} ${JSON.stringify(kropp)}`);
    return kropp.vedlegg!.vedlegg_id;
  }

  /**
   * Kommandoen med vedleggene lastet opp først. Serveren krever at de finnes i saken, så
   * ID-ene kjøreren ga dem, byttes med ID-ene serveren ga, og `kjoererensId` får paret.
   */
  async function medVedleggene(
    bruker: Testbruker,
    sakId: string,
    k: Kommando,
    kjoererensId: Map<string, string>
  ) {
    let tekst = JSON.stringify(k);
    for (const id of vedleggI(k)) {
      const fraServeren = await lastOpp(bruker, sakId, id.toLowerCase());
      kjoererensId.set(fraServeren, id.toLowerCase());
      tekst = tekst.replaceAll(JSON.stringify(id), JSON.stringify(fraServeren));
    }
    return JSON.parse(tekst) as Kommando;
  }

  async function sakskoden(sakId: string, bruker: Testbruker) {
    const svar = await kall(server.url, `/api/kjerne/saker/${sakId}/sakskode`, {
      bruker,
      prosjektId: o.prosjekt.id,
    });
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(200);
    return svar.kropp as unknown as Sakskode & { brevhode: Brevhode | null };
  }

  /** Kommandoen sendt til saken over HTTP fra parten, med vedleggene alt lastet opp. */
  const send = (sakId: string, kommando: Kommando, part: Part, forventet: number) =>
    kall(server.url, `/api/kjerne/saker/${sakId}/kommandoer`, {
      bruker: brukerFor(part),
      prosjektId: o.prosjekt.id,
      kropp: { expected_version: forventet, kommando_id: randomUUID(), kommando },
    });

  /** Svaret lagt fram av saksbehandleren og godkjent, som når byggherren svarer (GFK-U34). */
  async function sendGjennomGodkjenningen(sakId: string, kommando: Kommando, forventet: number) {
    const lagt = await leggFramSvaret(server.url, o, sakId, {
      versjon: forventet,
      kommando: kommando as unknown as Record<string, unknown>,
      godkjenner,
    });
    if (lagt.svar.status !== 201) return lagt.svar;
    const lest = await kall(server.url, `/api/kjerne/saker/${sakId}/vedlegg`, {
      bruker: godkjenner,
      prosjektId: o.prosjekt.id,
    });
    const vedlegg = new Map((lest.kropp.vedlegg as Vedlegg[]).map((v) => [v.vedlegg_id, v]));
    return kall(server.url, `${lagt.sti}/godkjenn`, {
      bruker: godkjenner,
      prosjektId: o.prosjekt.id,
      kropp: await godkjenningskroppen(server.url, o, godkjenner, lagt, {
        stilling: STILLINGEN,
        fristene: FRISTTABELLEN,
        vedlegg,
      }),
    });
  }

  /** En ny sak opprettet av TE over HTTP, og banen som sender stegene til serveren. */
  async function serverbane(): Promise<Bane & { kjoererensId: Map<string, string> }> {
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
    const te = await sakskoden(sakId, o.te);
    const bh = await sakskoden(sakId, o.bh);
    const kjoererensId = new Map<string, string>();
    return {
      sakId,
      kjoererensId,
      sakskode: { kode: te.kode, loepenummer: te.loepenummer },
      brevhode: { TE: te.brevhode, BH: bh.brevhode },
      aktor: (part) => brukerFor(part).id,
      journal: () => lesJournalen(sakId),
      skriv: async () => {
        throw new Error('Banen skriver bare gjennom kommandoene til serveren');
      },
      // Kjøreren lager svaret i gjentaket med begge underskriverne når `maaGodkjennes` sier det,
      // så et svar serveren godtar direkte, gir et annet brev enn gjentaket.
      async kommando(k, part, forventet) {
        const kommando = await medVedleggene(brukerFor(part), sakId, k, kjoererensId);
        let svar = await send(sakId, kommando, part, forventet);
        if (part === 'BH' && svar.kropp.error === 'SVARET_MAA_GODKJENNES')
          svar = await sendGjennomGodkjenningen(sakId, kommando, forventet);
        if (svar.status !== 201)
          throw new Error(
            `Serveren lagret ikke ${kommando.type} fra ${part}: ${svar.status} ${JSON.stringify(svar.kropp)}`
          );
        return (await lesJournalen(sakId)).filter((r) => r.versjon > forventet);
      },
    };
  }

  it.each(FRISTVARSLER)('33.4 – $navn', FORLOEPSGRENSE, async (tilfelle) => {
    const bane = await serverbane();
    const brev = await proevFristvarselet(bane, tilfelle, async (kommando, versjon) => {
      const svar = await send(bane.sakId, kommando, 'TE', versjon);
      expect(svar.status, JSON.stringify(svar.kropp)).toBe(400);
      expect.soft(svar.kropp.rule).toBe('UKJENT_VARSEL');
    });
    if (!brev) return;
    for (const bruker of [o.te, o.bh]) {
      const lest = await kall(server.url, `/api/kjerne/saker/${bane.sakId}`, {
        bruker,
        prosjektId: o.prosjekt.id,
      });
      expect(lest.status).toBe(200);
      const rad = (lest.kropp.journal as Journalrad[]).find((r) => r.event_id === brev.event_id);
      expect(rad?.data).toEqual(brev.data);
    }
  });

  const utenfor = new Set(Object.values(BARE_I_MINNET).flatMap((g) => g.forloep));
  // Et forløp med flere saker kjøres bare i minnet (#3057, #3175).
  const forloepene = MAALMODELL.forlop.filter((f) => !utenfor.has(f.id) && !f.saker?.length);

  it('lista over forløpene som bare prøves i minnet, er lukket', () => {
    const ider = MAALMODELL.forlop.map((f) => f.id);
    expect(
      Object.values(BARE_I_MINNET).flatMap((g) => g.forloep.filter((id) => !ider.includes(id)))
    ).toEqual([]);
    for (const slag of ['rad', 'regelendring', 'henvisning'] as const)
      expect(BARE_I_MINNET[slag].forloep, slag).toEqual(
        MAALMODELL.forlop.filter((f) => stegUtenforHttp(f)[0] === slag).map((f) => f.id)
      );
    expect(forloepene.flatMap(stegUtenforHttp)).toEqual([]);
  });

  it.each(BARE_I_MINNET.klokka.forloep)(
    '%s holder med testklokka og feiler med klokka nå, i minnet',
    async (id) => {
      const f = MAALMODELL.forlop.find((x) => x.id === id)!;
      expect(stegUtenforHttp(f)).toEqual([]);
      await kjoer(f, minnebane());
      await expect(kjoer(f, minnebane(), { valg: { klokke: veggklokke } })).rejects.toThrow();
    }
  );

  /** Stegene forløpet venter avvist, med regelen når kontrollen oppgir den. */
  const avvisteSteg = forloepene.flatMap((f) =>
    f.kontroller
      .filter((k) => !k.prov && k.forventet.avvist === true)
      .map((k) => [`${f.id} steg ${k.etter}`, f, k.etter, k.forventet.regel] as const)
  );

  it('forløpene over HTTP har steg som ventes avvist', () => {
    expect(avvisteSteg.length).toBeGreaterThan(0);
  });

  it.each(avvisteSteg)(
    '%s avvises av serveren med samme regel, og journalen står',
    async (_navn, f, etter, regel) => {
      const bane = await serverbane();
      const k = await kjoer(f, bane, { valg: { klokke: veggklokke }, til: etter - 1 });
      const h = f.steg[etter - 1];
      let kommando: Record<string, unknown> | undefined;
      const lokalt = await k.prov(h, (x) => (kommando = x));
      expect(lokalt.godtatt).toBe(false);
      const foer = await bane.journal();
      const svar = await send(
        bane.sakId,
        await medVedleggene(
          brukerFor(partFor(h)),
          bane.sakId,
          kommando as unknown as Kommando,
          new Map()
        ),
        partFor(h),
        foer.at(-1)!.versjon
      );
      expect(svar.status, JSON.stringify(svar.kropp)).toBe(400);
      if (!lokalt.godtatt) expect(svar.kropp.rule).toBe(lokalt.avvisning.regel);
      if (typeof regel === 'string') expect(svar.kropp.rule).toBe(regel);
      expect(await bane.journal()).toEqual(foer);
    }
  );

  it.each(forloepene.map((f) => [f.id, f] as const))('%s', FORLOEPSGRENSE, async (_id, f) => {
    const bane = await serverbane();
    await kjoer(f, bane, { valg: { klokke: veggklokke } });

    const lest = await kall(server.url, `/api/kjerne/saker/${bane.sakId}`, {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
    });
    expect(lest.status).toBe(200);
    // Journalen er med, så ID-ene i visningen nummereres etter radene de viser til.
    const radene = (rader: Journalrad[] | Record<string, unknown>[]) =>
      rader.map(({ event_id, event_type, versjon, data }) => ({
        event_id,
        event_type,
        versjon,
        data,
      }));
    // Vedleggene får ID-en kjøreren ga dem, som filnavnet og brevteksten har.
    let fraServeren = JSON.stringify({
      journal: radene(lest.kropp.journal as Record<string, unknown>[]),
      visning: lest.kropp.visning,
    });
    for (const [id, kjoererens] of bane.kjoererensId)
      fraServeren = fraServeren.replaceAll(id, kjoererens);

    const { sakskode, brevhode, aktor } = bane;
    const gjentak = gjentakAv(await bane.journal(), {
      sakskode,
      brevhode,
      aktor,
      godkjent: {
        brevhode: (await sakskoden(bane.sakId, godkjenner)).brevhode ?? undefined,
        godkjenning: {
          utarbeidetAv: { navn: 'Testbruker', stilling: null },
          godkjentAv: { navn: 'Testbruker', stilling: STILLINGEN },
        },
      },
    });
    await kjoer(f, gjentak.bane, { valg: { klokke: gjentak.klokke } });
    const journal = await gjentak.bane.journal();
    const iMinnet = {
      journal: radene(journal),
      visning: visning(utledJournal(journal, KJERNE), KJERNE.regler),
    };
    expect(normalisert(JSON.parse(fraServeren))).toEqual(normalisert(iMinnet));
  });
});

const UUID_MOENSTER = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const SUM_MOENSTER = /\b[0-9a-f]{64}\b/g;
const TIDSPUNKT = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z/g;

/**
 * Verdien som JSON, med hver ID og hver innholdssum byttet med nummeret den har i
 * rekkefølgen den først står i, og hvert tidspunkt med samme merke. ID-ene, summene av
 * vedleggene og tidspunktene lages av serveren og av kjøreren hver for seg.
 */
function normalisert(v: unknown): unknown {
  const nummerert = (merke: string) => {
    const nummer = new Map<string, string>();
    return (verdi: string) => {
      const n = verdi.toLowerCase();
      if (!nummer.has(n)) nummer.set(n, `${merke}-${nummer.size + 1}`);
      return nummer.get(n)!;
    };
  };
  const tekst = JSON.stringify(v)
    .replace(UUID_MOENSTER, nummerert('id'))
    .replace(SUM_MOENSTER, nummerert('sum'))
    .replace(TIDSPUNKT, 'tidspunkt');
  return JSON.parse(tekst);
}
