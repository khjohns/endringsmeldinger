/**
 * Valgene fra Catenda og webhookene (#3249), med Catenda-klienten mot en falsk Catenda på en
 * lokal HTTP-server. Forventningene er resultatene i #3249 og U-3, U-10, U-11, D-5, T-3, T-8, G-8
 * og G-9 i BF-54 (`docs/domenetabell/brukerforlop/BF-54.md`), og INT-01 for den hemmelige stien.
 * Formen på svarene er `docs/tredjepart-api/`. At integrasjonen har rettighetene, prøves ikke her.
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { inspect } from 'node:util';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { catendaId } from '../autorisasjon.ts';
import { CatendaOAuth, CatendaUtilgjengelig } from '../catenda.ts';
import { hentCatendaprosjekter, hentCatendavalg, hentMapper } from '../catendavalg.ts';
import { feilnummer, type Pool } from '../datalag.ts';
import { kjoer } from '../driftsskript.ts';
import { lesKontraktsoversikt } from '../kontraktsoversikt.ts';
import {
  kontrollerWebhooker,
  registrerKontrakt,
  registrerNyKontrakt,
  registrerWebhooker,
  STANDARDVALG,
  type Avhengigheter,
  type NyKontrakt,
} from '../registrering.ts';
import { webhookadresseFraMiljoe, WEBHOOKRUTER } from '../webhook.ts';
import { opprettKjoeretid, slettAlle, SQLSERVER_TILKOBLING, type Testbase } from './sqlserver.ts';
import { opprettMigrertTestbase } from './sqlserver_migrert.ts';

const STI = 'hemmelig-sti-som-aldri-skal-vises-0123456789';
const MILJOE = { AUTH_FRONTEND_URL: 'https://termino.example', WEBHOOK_SECRET_PATH: STI };
const ADRESSE = `https://termino.example/webhook/catenda/${STI}`;

const hex = () => randomBytes(16).toString('hex');
const medBindestreker = (id: string) =>
  id.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');

interface Webhook {
  id: string;
  event: string;
  target_url: string;
  state: string;
}

/** Et Catenda-prosjekt med det drift velger fra. */
interface Falskt {
  id: string;
  name: string;
  biblioteker: { id: string; name: string; type: string }[];
  /** Elementene i bibliotekene. `parentId` mangler på dem i roten. */
  elementer: {
    id: string;
    libraryId: string;
    parentId?: string;
    name: string;
    document: { type: string };
    deleted?: boolean;
  }[];
  boards: { id: string; name: string }[];
  team: { id: string; name: string }[];
  webhooker: Webhook[];
}

type Feil = { status?: number; vent?: boolean; raa?: string; bryt?: boolean };

let server: Server;
let grunnadresse: string;
let prosjekter: Falskt[];
let kall: string[];
/** Svaret i stedet for det vanlige, for kallene den gir et svar for. */
let feilFor: (kall: string) => Feil | null;

function svarFor(metode: string, adresse: URL, kropp: string): { status: number; json: unknown } {
  const ok = (json: unknown) => ({ status: 200, json });
  const ukjent = { status: 404, json: { error: 'Not found' } };
  const side = <T>(rader: T[]) =>
    ok(rader.slice((Number(adresse.searchParams.get('page') ?? 1) - 1) * 100).slice(0, 100));
  const deler = adresse.pathname.slice(1).split('/');
  if (adresse.pathname === '/v2/projects')
    return side(prosjekter.map(({ id, name }) => ({ id, name })));
  if (adresse.pathname === '/opencde/bcf/3.0/projects') {
    const { name, bimsync_project_id } = kropp
      ? (JSON.parse(kropp) as { name: string; bimsync_project_id: string })
      : { name: '', bimsync_project_id: adresse.searchParams.get('bimsync_project_id') };
    const p = prosjekter.find((x) => x.id === catendaId(bimsync_project_id));
    if (!p) return ukjent;
    if (metode === 'POST') {
      p.boards.push({ id: hex(), name });
      return ok({ project_id: p.boards.at(-1)!.id, name });
    }
    return ok(p.boards.map((b) => ({ project_id: b.id, name: b.name })));
  }
  if (deler[0] === 'opencde' && deler.length === 5) {
    const eier = prosjekter.find((x) => x.boards.some((b) => b.id === catendaId(deler[4])));
    return eier ? ok({ project_id: deler[4], bimsync_project_id: eier.id }) : ukjent;
  }
  if (deler[0] === 'opencde') return metode === 'GET' ? ok([]) : { status: 201, json: {} };
  const p = prosjekter.find((x) => x.id === catendaId(deler[2]));
  if (!p) return ukjent;
  if (deler[3] === 'teams')
    return side(p.team.map((user) => ({ user: { ...user, type: 'team' } })));
  if (deler[3] === 'libraries' && deler.length === 4) return side(p.biblioteker);
  if (deler[3] === 'libraries') {
    const i = p.elementer.filter((e) => e.libraryId === catendaId(deler[4]));
    if (deler[6]) {
      const e = i.find((x) => x.id === catendaId(deler[6]));
      return e ? ok(e) : ukjent;
    }
    const forelder = adresse.searchParams.get('parentId')!;
    return side(
      i.filter((e) => (forelder === 'root' ? !e.parentId : e.parentId === catendaId(forelder)))
    );
  }
  if (metode === 'POST') {
    p.webhooker.push({ ...(JSON.parse(kropp) as Webhook), id: hex(), state: 'ENABLED' });
    return ok(p.webhooker.at(-1));
  }
  if (metode === 'PUT') {
    const w = p.webhooker.find((x) => x.id === deler[5])!;
    return ok(Object.assign(w, JSON.parse(kropp)));
  }
  return ok(p.webhooker);
}

beforeAll(async () => {
  server = createServer(async (req, res) => {
    let kropp = '';
    for await (const del of req) kropp += del;
    const adresse = new URL(req.url!, 'http://x');
    const linje = `${req.method} ${adresse.pathname}`;
    kall.push(linje);
    const feil = feilFor(linje);
    if (feil?.bryt) return void req.socket.destroy();
    if (feil?.vent) await new Promise((r) => setTimeout(r, 600));
    const svar = feil ? null : svarFor(req.method!, adresse, kropp);
    res.writeHead(feil?.status ?? svar?.status ?? 200, {
      'Content-Type': 'application/json',
      Location: ADRESSE,
    });
    // En feil fra Catenda kan gjenta det den fikk, også adressen med den hemmelige stien.
    res.end(
      feil ? (feil.raa ?? JSON.stringify({ error: ADRESSE, kropp })) : JSON.stringify(svar!.json)
    );
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  grunnadresse = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

function falskt(endring: Partial<Falskt> = {}): Falskt {
  const [dokumenter, id] = [hex(), hex()];
  const p: Falskt = {
    id,
    name: `Prosjekt ${id.slice(0, 6)}`,
    biblioteker: [
      { id: hex(), name: 'Modeller', type: 'document' },
      { id: dokumenter, name: 'Dokumenter', type: 'document' },
      { id: hex(), name: 'Dokumenter', type: 'classification' },
    ],
    elementer: [
      { id: hex(), libraryId: dokumenter, name: 'Tegninger', document: { type: 'folder' } },
      { id: hex(), libraryId: dokumenter, name: 'Endringsmeldinger', document: { type: 'folder' } },
      { id: hex(), libraryId: dokumenter, name: 'Endringsmeldinger', document: { type: 'file' } },
      {
        id: hex(),
        libraryId: dokumenter,
        name: 'Endringsmeldinger',
        document: { type: 'folder' },
        deleted: true,
      },
    ],
    boards: [
      { id: hex(), name: 'Saker' },
      { id: hex(), name: 'Endringsmeldinger' },
    ],
    team: [
      { id: hex(), name: 'Arkitekt' },
      { id: hex(), name: '@BYGGHERRE' },
      { id: hex(), name: '@TE-(PL og PGL)' },
    ],
    webhooker: [],
    ...endring,
  };
  prosjekter.push(p);
  return p;
}

const linjer: string[] = [];
const loggen: string[] = [];
let pool: Pool | null;

const avhengigheter = (miljoe: NodeJS.ProcessEnv = MILJOE): Avhengigheter => ({
  pool: () => (pool ? Promise.resolve(pool) : Promise.reject(new Error('basen ble brukt'))),
  catenda: () => ({
    oauth: new CatendaOAuth({
      klientId: 'klient',
      klienthemmelighet: 'klienthemmelighet',
      tilbakekallsadresse: 'https://termino.example/api/auth/catenda/callback',
      grunnadresse,
      tidsavbruddMs: 300,
    }),
    token: async () => 'token',
  }),
  webhookadresse: () => webhookadresseFraMiljoe(miljoe),
  skriv: (linje) => linjer.push(linje),
});

beforeEach(() => {
  prosjekter = [];
  kall = [];
  linjer.length = 0;
  loggen.length = 0;
  feilFor = () => null;
  for (const nivaa of ['info', 'warn', 'error', 'log'] as const)
    vi.spyOn(console, nivaa).mockImplementation((...arg) => void loggen.push(inspect(arg)));
});
afterEach(() => vi.restoreAllMocks());

describe('adressen til webhooken', () => {
  it('er adressen mottaket svarer på', () => {
    const adresse = webhookadresseFraMiljoe(MILJOE);
    expect(adresse).toBe(ADRESSE);
    expect(WEBHOOKRUTER[0].sti.exec(new URL(adresse).pathname)?.[1]).toBe(STI);
  });

  it.each<[string, NodeJS.ProcessEnv]>([
    ['uten hemmeligheten', { WEBHOOK_SECRET_PATH: undefined }],
    ['med en hemmelighet med ugyldige tegn', { WEBHOOK_SECRET_PATH: `${STI}/x` }],
    ['uten adressen til appen', { AUTH_FRONTEND_URL: undefined }],
    ['med en adresse uten https', { AUTH_FRONTEND_URL: 'http://termino.example' }],
    ['med en adresse med sti', { AUTH_FRONTEND_URL: `https://termino.example/${STI}` }],
  ])('kaster %s, uten hemmeligheten i feilen (INT-01)', (_, endring) => {
    let feil: unknown;
    try {
      webhookadresseFraMiljoe({ ...MILJOE, ...endring });
    } catch (f) {
      feil = f;
    }
    expect(feil).toBeInstanceOf(Error);
    expect(inspect(feil)).not.toContain(STI);
  });
});

describe('valgene fra Catenda (G-8)', () => {
  beforeEach(() => {
    pool = null;
  });
  const idTil = (rader: { id: string; name: string }[], navn: string) =>
    medBindestreker(rader.find((x) => x.name === navn)!.id);

  it('gir bibliotekene, mappene, boardene og teamene med navn og ID, og standardverdiene forhåndsvalgt (resultat 1 og 2)', async () => {
    const p = falskt();
    const valg = await hentCatendavalg(avhengigheter(), p.id);
    expect(valg).toEqual({
      biblioteker: [
        { id: idTil(p.biblioteker, 'Dokumenter'), navn: 'Dokumenter' },
        { id: idTil(p.biblioteker, 'Modeller'), navn: 'Modeller' },
      ],
      mapper: [
        { id: idTil(p.elementer, 'Endringsmeldinger'), navn: 'Endringsmeldinger' },
        { id: idTil(p.elementer, 'Tegninger'), navn: 'Tegninger' },
      ],
      boards: [
        { id: idTil(p.boards, 'Endringsmeldinger'), navn: 'Endringsmeldinger' },
        { id: idTil(p.boards, 'Saker'), navn: 'Saker' },
      ],
      team: expect.arrayContaining(p.team.map((t) => ({ id: t.id, navn: t.name }))),
      forslag: {
        bibliotek: idTil(p.biblioteker, 'Dokumenter'),
        mappe: idTil(p.elementer, 'Endringsmeldinger'),
        board: { id: idTil(p.boards, 'Endringsmeldinger') },
        bh: [p.team[1].id],
        te: [p.team[2].id],
      },
      mangler: [],
    });
    expect(valg.team).toHaveLength(3);
  });

  it('sier hvilke standardverdier som mangler, og foreslår å opprette boardet (resultat 2, U-10 og U-11)', async () => {
    const p = falskt();
    Object.assign(p, {
      elementer: [],
      boards: [],
      team: p.team.filter((t) => t.name !== '@TE-(PL og PGL)'),
    });
    const { forslag, mangler } = await hentCatendavalg(avhengigheter(), p.id);
    expect(forslag).toMatchObject({
      bibliotek: idTil(p.biblioteker, 'Dokumenter'),
      mappe: null,
      board: { opprett: 'Endringsmeldinger' },
      te: [],
    });
    expect(forslag.bh).toHaveLength(1);
    expect(mangler).toEqual([
      { valg: 'mappe', navn: 'Endringsmeldinger', grunn: 'finnes_ikke' },
      { valg: 'board', navn: 'Endringsmeldinger', grunn: 'finnes_ikke' },
      { valg: 'te', navn: '@TE-(PL og PGL)', grunn: 'finnes_ikke' },
    ]);
  });

  it('uten biblioteket «Dokumenter» er verken biblioteket eller mappen forhåndsvalgt', async () => {
    const p = falskt();
    p.biblioteker = p.biblioteker.filter((b) => b.name === 'Modeller');
    const { forslag, mapper, mangler } = await hentCatendavalg(avhengigheter(), p.id);
    expect(forslag).toMatchObject({ bibliotek: null, mappe: null });
    expect(mapper).toEqual([]);
    expect(mangler.map((m) => m.valg)).toEqual(['bibliotek', 'mappe']);
  });

  it('forhåndsvelger ikke et navn flere har, og foreslår da ikke et nytt board', async () => {
    const p = falskt();
    p.boards.push({ id: hex(), name: 'Endringsmeldinger' });
    p.team.push({ id: hex(), name: '@BYGGHERRE' });
    const { forslag, mangler } = await hentCatendavalg(avhengigheter(), p.id);
    expect(forslag).toMatchObject({ board: null, bh: [] });
    expect(mangler.map(({ valg, grunn }) => [valg, grunn])).toEqual([
      ['board', 'flere_med_navnet'],
      ['bh', 'flere_med_navnet'],
    ]);
  });

  it('forhåndsvelger et standardteam med eller uten «@» i navnet, men ikke når begge finnes (U-11)', async () => {
    const p = falskt();
    const [bh, te] = [hex(), hex()];
    p.team = [
      { id: bh, name: 'BYGGHERRE' },
      { id: te, name: 'TE-(PL og PGL)' },
    ];
    const uten = await hentCatendavalg(avhengigheter(), p.id);
    expect(uten.forslag).toMatchObject({ bh: [bh], te: [te] });
    expect(uten.mangler).toEqual([]);

    p.team.push({ id: hex(), name: '@TE-(PL og PGL)' }, { id: hex(), name: 'BYGGHERRE 2' });
    const begge = await hentCatendavalg(avhengigheter(), p.id);
    expect(begge.forslag).toMatchObject({ bh: [bh], te: [] });
    expect(begge.mangler).toEqual([
      { valg: 'te', navn: '@TE-(PL og PGL)', grunn: 'flere_med_navnet' },
    ]);
  });

  it('gir mappene i et annet bibliotek og under en mappe når drift endrer valget', async () => {
    const p = falskt();
    const [modeller, kontrakt, under] = [p.biblioteker[0].id, hex(), hex()];
    const mappe = { libraryId: modeller, document: { type: 'folder' } };
    p.elementer.push(
      { ...mappe, id: kontrakt, name: 'Kontrakt' },
      { ...mappe, id: under, name: 'Under', parentId: kontrakt }
    );
    const a = avhengigheter();
    expect(await hentMapper(a, p.id, modeller)).toEqual([
      { id: medBindestreker(kontrakt), navn: 'Kontrakt' },
    ]);
    expect(await hentMapper(a, p.id, modeller, kontrakt)).toEqual([
      { id: medBindestreker(under), navn: 'Under' },
    ]);
  });

  it('en mappe Catenda svarer med fra et annet bibliotek, finnes ikke i biblioteket', async () => {
    const [mappe, bibliotek, annet] = [hex(), hex(), hex()];
    const svarMed = (libraryId: string) => {
      feilFor = () => ({
        raa: JSON.stringify({ id: mappe, libraryId, document: { type: 'folder' } }),
      });
      const maal = {
        catenda_project_id: randomUUID(),
        library_id: medBindestreker(bibliotek),
        folder_id: medBindestreker(mappe),
      };
      return avhengigheter().catenda().oauth.mappenFinnes(maal, 'token');
    };
    expect(await svarMed(bibliotek)).toBe(true);
    expect(await svarMed(annet)).toBe(false);
  });

  it('gir hele listen når Catenda deler den i sider', async () => {
    const p = falskt();
    const libraryId = p.biblioteker[1].id;
    for (let i = 0; i < 150; i++)
      p.elementer.unshift({ id: hex(), libraryId, name: `${i}`, document: { type: 'folder' } });
    expect((await hentCatendavalg(avhengigheter(), p.id)).mapper).toHaveLength(152);
  });

  it('kaster når Catenda avviser eller ikke svarer, og gir ikke en tom liste (T-3)', async () => {
    const p = falskt();
    for (const feil of [{ status: 403 }, { status: 503 }, { vent: true }]) {
      feilFor = (k) => (k.endsWith('/libraries') ? feil : null);
      await expect(hentCatendavalg(avhengigheter(), p.id)).rejects.toBeInstanceOf(
        CatendaUtilgjengelig
      );
    }
  });
});

describe('den hemmelige stien når Catenda feiler (INT-01, resultat 6)', () => {
  const klient = () => avhengigheter().catenda().oauth;
  const [prosjekt, id] = [hex(), hex()];
  const KALLENE: [string, () => Promise<unknown>][] = [
    ['lesingen', () => klient().webhookene(prosjekt, ADRESSE, 'token')],
    ['opprettelsen', () => klient().opprettWebhook(prosjekt, 'issue.created', ADRESSE, 'token')],
    ['aktiveringen', () => klient().aktiverWebhook(prosjekt, id, 'token')],
  ];
  const FEILENE: [string, Feil][] = [
    ['400', { status: 400 }],
    ['401', { status: 401 }],
    ['403', { status: 403 }],
    ['500', { status: 500 }],
    ['302', { status: 302 }],
    ['et svar som ikke er JSON', { raa: `<a href="${ADRESSE}">` }],
    ['tidsavbrudd', { vent: true }],
    ['brutt forbindelse', { bryt: true }],
  ];
  it.each(
    KALLENE.flatMap(([hva, gjoer]) => FEILENE.map(([navn, f]) => [hva, navn, f, gjoer] as const))
  )('%s som feiler med %s, gir en feil uten stien', async (_hva, _navn, f, gjoer) => {
    feilFor = () => f;
    const feil = await gjoer().then(
      () => null,
      (x: unknown) => x
    );
    expect(feil).toBeInstanceOf(CatendaUtilgjengelig);
    expect(inspect(feil, { depth: null, showHidden: true })).not.toContain(STI);
  });

  it.each<[string, unknown]>([
    ['ikke er en liste', { target_url: ADRESSE }],
    ['har en rad som ikke er et objekt', [ADRESSE]],
    [
      'har en webhook uten gyldig ID',
      [{ id: ADRESSE, target_url: ADRESSE, event: 'issue.created' }],
    ],
  ])('en liste som %s, gir en feil uten stien', async (_, json) => {
    feilFor = () => ({ raa: JSON.stringify(json) });
    const feil = await klient()
      .webhookene(prosjekt, ADRESSE, 'token')
      .catch((x: unknown) => x);
    expect(feil).toBeInstanceOf(CatendaUtilgjengelig);
    expect(inspect(feil, { depth: null, showHidden: true })).not.toContain(STI);
  });

  it('lesingen gir bare webhookene som kaller løsningen, uten adressen', async () => {
    const p = falskt();
    p.webhooker = [
      { id: 'a', event: 'issue.created', target_url: ADRESSE, state: 'ENABLED' },
      {
        id: 'b',
        event: 'issue.modified',
        target_url: ADRESSE,
        state: 'DISABLED_TOO_MANY_FAILURES',
      },
      { id: 'c', event: 'issue.created', target_url: 'https://annen.example/x', state: 'ENABLED' },
      { id: 'd', event: 'issue.created', target_url: `${ADRESSE}x`, state: 'ENABLED' },
    ];
    expect(await klient().webhookene(p.id, ADRESSE, 'token')).toEqual([
      { id: 'a', hendelse: 'issue.created', aktiv: true },
      { id: 'b', hendelse: 'issue.modified', aktiv: false },
    ]);
  });
});

describe.skipIf(!SQLSERVER_TILKOBLING)('registreringen med mappen og webhookene', () => {
  let base: Testbase;
  let drift: { pool: Pool; slett(): Promise<void> };
  let kjoeretid: { pool: Pool; slett(): Promise<void> };

  beforeAll(async () => {
    base = await opprettMigrertTestbase('catendavalg', { maks: 4 });
    drift = await opprettKjoeretid(base, { maks: 4, rolle: 'koe_driftsrolle' });
    kjoeretid = await opprettKjoeretid(base, { maks: 1 });
  }, 240_000);
  afterAll(() => slettAlle(drift, kjoeretid, base), 60_000);
  beforeEach(() => {
    pool = drift.pool;
  });

  /** To kontrakter kan ikke ha samme forkortelse (#3247). */
  let kontrakter = 0;
  async function kontrakten(p: Falskt, endring: Partial<NyKontrakt> = {}): Promise<NyKontrakt> {
    const { forslag } = await hentCatendavalg(avhengigheter(), p.id);
    kall = [];
    return {
      navn: 'Kvernhaugen brannstasjon',
      beskrivelse: null,
      catendaProsjekt: p.id,
      bibliotek: forslag.bibliotek!,
      mappe: forslag.mappe,
      board: forslag.board,
      team: { bh: forslag.bh, te: forslag.te, enTotalentreprenoer: true },
      samleprosjekt: {
        navn: 'Kvernhaugen',
        nummer: randomUUID().slice(0, 8),
        prosjekttype: null,
        adresse: null,
        websakSaksnummer: null,
      },
      parter: {
        byggherre_navn: 'Byggherren KF',
        totalentreprenor_navn: 'Entreprenøren AS',
        kontraktsforkortelse: `KB${++kontrakter}`,
        kontraktsnavn: 'K201 Totalentreprise',
        websak_saksnummer: null,
        byggherre_representant_navn: null,
        byggherre_representant_stilling: null,
        totalentreprenor_representant_navn: null,
        totalentreprenor_representant_stilling: null,
        bh_kopiliste: null,
        te_kopiliste: null,
        bh_opplysninger: null,
        te_opplysninger: null,
      },
      kontraktssum: null,
      satser: null,
      frister: [],
      ...endring,
    };
  }
  const registrer = (k: NyKontrakt, miljoe?: NodeJS.ProcessEnv) =>
    registrerNyKontrakt(avhengigheter(miljoe), 'org-1', k);
  const oversikten = async (prosjekt: string) =>
    (await lesKontraktsoversikt(drift.pool)).find((k) => k.prosjekt === prosjekt)!;
  const hendelsene = (p: Falskt) => p.webhooker.map((w) => w.event).sort();
  const skrivinger = () => kall.filter((k) => !k.startsWith('GET'));
  const ingenSti = (...svar: unknown[]) =>
    expect(inspect([svar, linjer, loggen], { depth: null, showHidden: true })).not.toContain(STI);
  const BEGGE = ['issue.created', 'issue.modified'];

  it('standardverdiene gir en kontrakt som er klar til bruk, med begge webhookene (resultat 4, U-6)', async () => {
    const p = falskt();
    const svar = await registrer(await kontrakten(p));
    expect(svar.webhookfeil).toBeNull();
    expect(hendelsene(p)).toEqual(BEGGE);
    expect(p.webhooker.every((w) => w.target_url === ADRESSE)).toBe(true);
    const k = await oversikten(svar.prosjekt);
    expect(k).toMatchObject({ mangler: [], webhookerKontrollert: expect.any(Date) });
    ingenSti(svar, k);
  });

  it('listen over Catenda-prosjektene har navnet, og kontrakten som har dem, etter de ledige (resultat 1, U-10)', async () => {
    const p = falskt({ name: 'A i bruk' });
    const { prosjekt } = await registrer(await kontrakten(p));
    const [c, b] = [falskt({ name: 'C ledig' }), falskt({ name: 'B ledig' })];
    expect(await hentCatendaprosjekter(avhengigheter())).toEqual([
      { id: medBindestreker(b.id), navn: 'B ledig', iBrukAv: null },
      { id: medBindestreker(c.id), navn: 'C ledig', iBrukAv: null },
      {
        id: medBindestreker(p.id),
        navn: 'A i bruk',
        iBrukAv: { prosjekt, navn: 'K201 Totalentreprise' },
      },
    ]);
  });

  describe('biblioteket og mappen må finnes i det valgte Catenda-prosjektet (resultat 3, D-5)', () => {
    it.each<[string, (p: Falskt, annet: Falskt) => Partial<NyKontrakt>, RegExp]>([
      ['et bibliotek som ikke finnes', () => ({ bibliotek: randomUUID() }), /^Biblioteket finnes/],
      [
        'et bibliotek i et annet prosjekt',
        (_, annet) => ({ bibliotek: annet.biblioteker[1].id }),
        /^Biblioteket finnes/,
      ],
      [
        'et bibliotek som ikke er for dokumenter',
        (p) => ({ bibliotek: p.biblioteker[2].id }),
        /^Biblioteket finnes/,
      ],
      ['en mappe som ikke finnes', () => ({ mappe: randomUUID() }), /^Mappen finnes ikke/],
      [
        'en mappe i et annet bibliotek',
        (p) => ({ bibliotek: p.biblioteker[0].id }),
        /^Mappen finnes ikke/,
      ],
      ['et dokument', (p) => ({ mappe: p.elementer[2].id }), /^Mappen finnes ikke/],
      ['en slettet mappe', (p) => ({ mappe: p.elementer[3].id }), /^Mappen finnes ikke/],
    ])('%s avvises, og ingenting endres i Catenda eller basen', async (_, endring, melding) => {
      const [p, annet] = [falskt({ boards: [] }), falskt()];
      const k = await kontrakten(p, endring(p, annet));
      const foer = (await lesKontraktsoversikt(drift.pool)).length;
      await expect(registrer(k)).rejects.toThrow(melding);
      expect(skrivinger()).toEqual([]);
      expect(await lesKontraktsoversikt(drift.pool)).toHaveLength(foer);
    });

    it('en ny registrering uten mappen avvises når mappen som er registrert, er slettet i Catenda', async () => {
      const p = falskt();
      const k = await kontrakten(p);
      const { prosjekt } = await registrer(k);
      const igjen = {
        ...k,
        prosjekt,
        organisasjon: 'org-1',
        samleprosjekt: null,
        parter: null,
        mappe: null,
      };
      await registrerKontrakt(avhengigheter(), igjen);
      p.elementer[1].deleted = true;
      await expect(registrerKontrakt(avhengigheter(), igjen)).rejects.toThrow(
        /^Mappen finnes ikke/
      );
    });

    it('kontrolleres også uten board og team', async () => {
      const k = await kontrakten(falskt(), { board: null, team: null, mappe: randomUUID() });
      await expect(registrer(k)).rejects.toThrow(/^Mappen finnes ikke/);
    });
  });

  it('et nytt board med et annet navn enn standarden avvises (T-8)', async () => {
    const k = await kontrakten(falskt(), { board: { opprett: 'Saker' } });
    await expect(registrer(k)).rejects.toThrow(`må hete «${STANDARDVALG.board}»`);
    expect(kall).toEqual([]);
  });

  describe('webhookene (G-9)', () => {
    it('en ny kjøring oppretter ingen ekstra (resultat 4)', async () => {
      const p = falskt();
      const k = await kontrakten(p);
      const { prosjekt } = await registrer(k);
      kall = [];
      await registrerWebhooker(avhengigheter(), prosjekt);
      expect(skrivinger()).toEqual([]);
      const igjen = await registrerKontrakt(avhengigheter(), {
        ...k,
        prosjekt,
        organisasjon: 'org-1',
        samleprosjekt: null,
        parter: null,
      });
      expect(igjen.webhookfeil).toBeNull();
      expect(hendelsene(p)).toEqual(BEGGE);
    });

    it('bare den som mangler, opprettes, og en webhook til en annen adresse teller ikke', async () => {
      const p = falskt();
      p.webhooker = [
        { id: hex(), event: 'issue.created', target_url: ADRESSE, state: 'ENABLED' },
        {
          id: hex(),
          event: 'issue.modified',
          target_url: 'https://annen.example/x',
          state: 'ENABLED',
        },
      ];
      await registrer(await kontrakten(p));
      expect(p.webhooker).toHaveLength(3);
      expect(p.webhooker[2]).toMatchObject({ event: 'issue.modified', target_url: ADRESSE });
    });

    it('en webhook Catenda har slått av, gjør at kontrakten ikke er klar, og slås på igjen uten en ekstra (U-3)', async () => {
      const p = falskt();
      const { prosjekt } = await registrer(await kontrakten(p));
      p.webhooker[0].state = 'DISABLED_TOO_MANY_FAILURES';
      expect(await kontrollerWebhooker(avhengigheter(), prosjekt)).toBe(false);
      expect((await oversikten(prosjekt)).mangler).toEqual(['webhooker']);
      expect(p.webhooker[0].state).toBe('DISABLED_TOO_MANY_FAILURES');

      await registrerWebhooker(avhengigheter(), prosjekt);
      expect(p.webhooker.map((w) => w.state)).toEqual(['ENABLED', 'ENABLED']);
      expect((await oversikten(prosjekt)).mangler).toEqual([]);
      expect(await kontrollerWebhooker(avhengigheter(), prosjekt)).toBe(true);
    });

    it('et nytt Catenda-prosjekt får webhookene når kontrakten ikke har saker (resultat 5)', async () => {
      const [gammelt, nytt] = [falskt(), falskt()];
      const { prosjekt } = await registrer(await kontrakten(gammelt));
      const svar = await registrerKontrakt(avhengigheter(), {
        ...(await kontrakten(nytt)),
        prosjekt,
        organisasjon: 'org-1',
        samleprosjekt: null,
        parter: null,
      });
      expect(svar.webhookfeil).toBeNull();
      expect(hendelsene(nytt)).toEqual(BEGGE);
      expect(await oversikten(prosjekt)).toMatchObject({
        catendaProsjekt: medBindestreker(nytt.id),
        mangler: [],
      });
    });

    it.each<[string, Feil]>([
      ['avviser integrasjonen', { status: 403 }],
      ['feiler', { status: 500 }],
      ['ikke svarer', { vent: true }],
    ])(
      'når Catenda %s midt i, er kontrakten lagret og merket, og registreringen av webhookene kan fullføres (T-3)',
      async (_, feil) => {
        const p = falskt();
        const k = await kontrakten(p);
        let poster = 0;
        feilFor = (linje) =>
          linje.startsWith('POST') && linje.endsWith('/webhooks/user') && ++poster === 2
            ? feil
            : null;
        const svar = await registrer(k);
        expect(svar.webhookfeil).toMatch(/^Catenda /);
        expect(hendelsene(p)).toEqual(['issue.created']);
        const foer = await oversikten(svar.prosjekt);
        expect(foer).toMatchObject({
          mangler: ['webhooker'],
          webhookerKontrollert: expect.any(Date),
        });
        ingenSti(svar, foer);

        await registrerWebhooker(avhengigheter(), svar.prosjekt);
        expect(hendelsene(p)).toEqual(BEGGE);
        expect((await oversikten(svar.prosjekt)).mangler).toEqual([]);
      }
    );

    it('en ny registrering som ikke får lest webhookene, lar ikke den forrige statusen stå', async () => {
      const p = falskt();
      const { prosjekt } = await registrer(await kontrakten(p));
      expect((await oversikten(prosjekt)).mangler).toEqual([]);
      feilFor = (linje) => (linje.endsWith('/webhooks/user') ? { status: 403 } : null);
      await expect(registrerWebhooker(avhengigheter(), prosjekt)).rejects.toThrow(/403/);
      expect(await oversikten(prosjekt)).toMatchObject({
        mangler: ['webhooker'],
        webhookerKontrollert: null,
      });

      feilFor = () => null;
      await registrerWebhooker(avhengigheter(), prosjekt);
      expect((await oversikten(prosjekt)).mangler).toEqual([]);
      // En kontroll Catenda ikke svarer på, sier ingenting om webhookene.
      feilFor = (linje) => (linje.endsWith('/webhooks/user') ? { status: 503 } : null);
      await expect(kontrollerWebhooker(avhengigheter(), prosjekt)).rejects.toThrow(/503/);
      expect((await oversikten(prosjekt)).mangler).toEqual([]);
    });

    it('uten hemmeligheten i oppsettet er kontrakten lagret og merket, og webhookene leses ikke', async () => {
      const p = falskt();
      const k = await kontrakten(p);
      const svar = await registrer(k, { ...MILJOE, WEBHOOK_SECRET_PATH: undefined });
      expect(svar.webhookfeil).toContain('WEBHOOK_SECRET_PATH');
      expect(kall.filter((x) => x.includes('webhooks'))).toEqual([]);
      expect((await oversikten(svar.prosjekt)).mangler).toEqual(['webhooker']);
    });

    it('lagres ikke statusen, er kontrakten likevel registrert, og feilen logges uten stien', async () => {
      const p = falskt();
      const k = await kontrakten(p);
      const sett = (hva: 'DENY' | 'GRANT') =>
        base.pool
          .request()
          .query(`${hva} EXECUTE ON koe_drift.sett_webhookstatus TO koe_driftsrolle`);
      await sett('DENY');
      const svar = await registrer(k).finally(() => sett('GRANT'));
      expect(svar.webhookfeil).toBe('Det er ikke bekreftet at webhookene er registrert.');
      expect((await oversikten(svar.prosjekt)).mangler).toEqual(['webhooker']);
      expect(loggen.join()).toContain('Webhookene ble ikke registrert');
      ingenSti(svar);
    });

    it('driftsskriptet sier fra når webhookene ikke er registrert, og fullfører dem med «webhooker»', async () => {
      const p = falskt();
      const k = await kontrakten(p);
      const prosjekt = `p-${randomUUID().slice(0, 8)}`;
      feilFor = (linje) => (linje.endsWith('/webhooks/user') ? { status: 403 } : null);
      await kjoer(
        [
          ...['registrer', '--prosjekt', prosjekt, '--navn', 'Skriptet', '--organisasjon', 'org-1'],
          ...['--catenda-prosjekt', p.id, '--bibliotek', k.bibliotek, '--mappe', k.mappe!],
        ],
        avhengigheter()
      );
      expect(linjer.at(-1)).toBe(
        `Webhookene er ikke registrert. Catenda avviste forespørselen med status 403. Kjør «webhooker ${prosjekt}» når feilen er rettet.`
      );
      feilFor = () => null;
      await kjoer(['webhooker', prosjekt], avhengigheter());
      expect(hendelsene(p)).toEqual(BEGGE);
      expect(linjer.at(-1)).toBe(`Webhookene for ${prosjekt} er registrert i Catenda.`);
      ingenSti();
    });
  });

  it('statusen har ingen kolonne for adressen, og kjøretiden får verken lese eller sette den (INT-01)', async () => {
    const { recordset } = await base.pool.request().query<{
      name: string;
    }>(`SELECT name FROM sys.columns WHERE object_id = OBJECT_ID(N'koe.webhookstatus') ORDER BY column_id`);
    expect(recordset.map((k) => k.name)).toEqual([
      'prosjekt_id',
      'catenda_project_id',
      'i_orden',
      'kontrollert',
    ]);
    for (const proev of [
      () => kjoeretid.pool.request().query('SELECT * FROM koe.webhookstatus'),
      () => kjoeretid.pool.request().execute('koe_drift.sett_webhookstatus'),
      () => drift.pool.request().query('SELECT * FROM koe.webhookstatus'),
    ])
      expect(feilnummer(await proev().catch((x: unknown) => x))).toBe(229);
  });
});
