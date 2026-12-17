/**
 * Brokeren for Catenda-integrasjonen (#806). Forventningene er «Grepet» og
 * akseptkriteriene i issuet: nøkkelkontroll, tillatelsesliste avgrenset til
 * testprosjektet, og ingen kall til Catenda ved avvisning.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LIVETESTPREFIKS, lagBroker, sammeNokkel, tillatt, Tokenlager, type Miljoe } from './broker.ts';

const PROSJEKT = '0123456789abcdef0123456789abcdef';
const BOARD = 'fedcba9876543210fedcba9876543210';
const ANNET = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const BIBLIOTEK = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';
const MAPPE = 'dddddddddddddddddddddddddddddddd';
const TOPIC = 'cccccccc-cccc-cccc-cccc-cccccccccccc';
const NOKKEL = 'brokernokkel-for-testen';

const miljoe: Miljoe = {
  BROKERNOKKEL: NOKKEL,
  CATENDA_CLIENT_ID: 'klient',
  CATENDA_CLIENT_SECRET: 'catenda-hemmelighet',
  CATENDA_PROSJEKT_ID: PROSJEKT,
  CATENDA_TOPIC_BOARD_ID: BOARD,
  CATENDA_BIBLIOTEK_ID: BIBLIOTEK,
  CATENDA_MAPPE_ID: MAPPE,
};

type Kall = { adresse: string; init: RequestInit };
let kall: Kall[];
let catendasvar: (init: RequestInit, adresse: string) => Response;

const hent = (async (adresse: string | URL | Request, init: RequestInit = {}) => {
  kall.push({ adresse: String(adresse), init });
  if (String(adresse).endsWith('/oauth2/token'))
    return Response.json({ access_token: 'catenda-token', expires_in: 3600 });
  return catendasvar(init, String(adresse));
}) as typeof fetch;

const ut = () => kall.filter((k) => !k.adresse.endsWith('/oauth2/token'));

let behandle: ReturnType<typeof lagBroker>;

beforeEach(() => {
  kall = [];
  catendasvar = () => Response.json({ ok: true });
  behandle = lagBroker(hent, new Tokenlager(hent));
});

function foresp(metode: string, sti: string, hoder: Record<string, string> = {}, kropp?: string) {
  return new Request(`https://broker.example${sti}`, { method: metode, headers: hoder, body: kropp });
}

const medNokkel = (metode: string, sti: string, hoder: Record<string, string> = {}, kropp?: string) =>
  foresp(metode, sti, { Authorization: `Bearer ${NOKKEL}`, ...hoder }, kropp);

describe('tokenkallet', () => {
  const tokenkall = (skjema: Record<string, string>) =>
    behandle(
      foresp('POST', '/oauth2/token', { 'Content-Type': 'application/x-www-form-urlencoded' }, new URLSearchParams(skjema).toString()),
      miljoe
    );

  it('svarer med brokernøkkelen når client_secret er brokernøkkelen', async () => {
    const s = await tokenkall({ grant_type: 'client_credentials', client_id: 'x', client_secret: NOKKEL });
    expect(s.status).toBe(200);
    expect(await s.json()).toMatchObject({ access_token: NOKKEL, token_type: 'Bearer' });
    expect(kall).toEqual([]);
  });

  it.each([
    ['feil nøkkel', { grant_type: 'client_credentials', client_secret: 'feil' }, 401],
    ['Catendas egen hemmelighet', { grant_type: 'client_credentials', client_secret: miljoe.CATENDA_CLIENT_SECRET }, 401],
    ['ingen nøkkel', { grant_type: 'client_credentials' }, 401],
    ['authorization_code', { grant_type: 'authorization_code', client_secret: NOKKEL, code: 'k' }, 400],
  ])('avviser %s uten kall til Catenda', async (_navn, skjema, status) => {
    const s = await tokenkall(skjema as Record<string, string>);
    expect(s.status).toBe(status);
    expect(kall).toEqual([]);
  });
});

describe('videresendingen', () => {
  // `egenId` leser `GET /v2/user`, og `skrivEnKommentar` i `server/jobber.ts` leser også
  // kommentarene på topicen (#972, #1149).
  it.each([
    ['/v2/user'],
    [`/opencde/bcf/3.0/projects/${BOARD}/topics/${TOPIC}/comments`],
  ])('sender GET %s til Catenda', async (sti) => {
    const s = await behandle(medNokkel('GET', sti), miljoe);
    expect(s.status).toBe(200);
    expect(ut().map((k) => [k.init.method, k.adresse])).toEqual([['GET', `https://api.catenda.com${sti}`]]);
  });

  it('sender et tillatt kall til Catenda med Catenda-tokenet, sti og query', async () => {
    const s = await behandle(
      medNokkel('GET', `/v2/projects/${PROSJEKT}/members?userType=user&page=2`, {
        Accept: 'application/json',
        Cookie: 'skal=ikke',
        'X-Annet': 'skal-ikke',
      }),
      miljoe
    );
    expect(s.status).toBe(200);
    expect(ut()).toHaveLength(1);
    const [{ adresse, init }] = ut();
    expect(adresse).toBe(`https://api.catenda.com/v2/projects/${PROSJEKT}/members?userType=user&page=2`);
    expect(init.redirect).toBe('manual');
    const hoder = new Headers(init.headers);
    expect(hoder.get('authorization')).toBe('Bearer catenda-token');
    expect(hoder.get('accept')).toBe('application/json');
    expect(hoder.get('cookie')).toBeNull();
    expect(hoder.get('x-annet')).toBeNull();
  });

  it('sender kroppen og Bimsync-Params ved opplasting', async () => {
    const s = await behandle(
      medNokkel(
        'POST',
        `/v2/projects/${PROSJEKT}/libraries/${ANNET}/items`,
        { 'Content-Type': 'application/octet-stream', 'Bimsync-Params': '{"a":1}' },
        'innhold'
      ),
      miljoe
    );
    expect(s.status).toBe(200);
    const { init } = ut()[0];
    expect(new Headers(init.headers).get('bimsync-params')).toBe('{"a":1}');
    expect(new TextDecoder().decode(init.body as ArrayBuffer)).toBe('innhold');
  });

  it('gir en redirect fra Catenda tilbake uendret', async () => {
    catendasvar = () =>
      new Response(null, { status: 302, headers: { Location: 'https://filer.example/signert', 'Set-Cookie': 'x=y' } });
    const s = await behandle(medNokkel('GET', `/v2/projects/${PROSJEKT}/libraries/${ANNET}/items/${ANNET}`), miljoe);
    expect(s.status).toBe(302);
    expect(s.headers.get('location')).toBe('https://filer.example/signert');
    expect(s.headers.get('set-cookie')).toBeNull();
  });

  it('godtar prosjekt-ID-en med bindestreker og store bokstaver, som catendaId', async () => {
    const medStreker = '01234567-89AB-CDEF-0123-456789ABCDEF';
    const s = await behandle(medNokkel('GET', `/v2/projects/${medStreker}/teams`), miljoe);
    expect(s.status).toBe(200);
  });

  it('henter Catenda-tokenet én gang og på nytt etter en 401', async () => {
    const sti = `/opencde/bcf/3.0/projects/${BOARD}/topics`;
    await behandle(medNokkel('GET', sti), miljoe);
    await behandle(medNokkel('GET', sti), miljoe);
    expect(kall.filter((k) => k.adresse.endsWith('/oauth2/token'))).toHaveLength(1);
    catendasvar = () => new Response(null, { status: 401 });
    expect((await behandle(medNokkel('GET', sti), miljoe)).status).toBe(401);
    catendasvar = () => Response.json([]);
    await behandle(medNokkel('GET', sti), miljoe);
    expect(kall.filter((k) => k.adresse.endsWith('/oauth2/token'))).toHaveLength(2);
  });
});

describe('slettingen live-testene rydder med', () => {
  const P = LIVETESTPREFIKS;
  const ITEM = `/v2/projects/${PROSJEKT}/libraries/${BIBLIOTEK}/items/${ANNET}`;
  const TOPICSTI = `/opencde/bcf/3.0/projects/${BOARD}/topics/${TOPIC}`;
  const DOKREF = `${TOPICSTI}/document_references/${ANNET}`;
  const svarPaa = (oppslag: () => Response, liste: unknown[] = [{ guid: ANNET }]) => (init: RequestInit, adresse: string) =>
    init.method !== 'GET'
      ? new Response(null, { status: 204 })
      : adresse.endsWith('/document_references')
        ? Response.json(liste)
        : oppslag();
  const metoder = () => ut().map((k) => [k.init.method, k.adresse.replace('https://api.catenda.com', '')]);

  it.each([
    ['et item med prefiks i testmappen', ITEM, ITEM, { name: `${P}dokument.pdf`, parentId: MAPPE }],
    ['en topic med prefiks', TOPICSTI, TOPICSTI, { title: `${P}sak` }],
  ])('slår opp og sletter %s, i den rekkefølgen og med Catenda-tokenet', async (_navn, sti, oppslag, ressurs) => {
    catendasvar = svarPaa(() => Response.json(ressurs));
    const s = await behandle(medNokkel('DELETE', sti), miljoe);
    expect(s.status).toBe(204);
    expect(metoder()).toEqual([
      ['GET', oppslag],
      ['DELETE', sti],
    ]);
    for (const { init } of ut()) expect(new Headers(init.headers).get('authorization')).toBe('Bearer catenda-token');
    expect(new Headers(ut()[0].init.headers).get('accept')).toBe('application/json');
  });

  it('slår opp topicen og referanselista før en dokumentreferanse slettes', async () => {
    catendasvar = svarPaa(() => Response.json({ title: `${P}sak` }), [{ guid: 'x' }, { guid: ANNET.toUpperCase() }]);
    const s = await behandle(medNokkel('DELETE', DOKREF), miljoe);
    expect(s.status).toBe(204);
    expect(metoder()).toEqual([
      ['GET', TOPICSTI],
      ['GET', `${TOPICSTI}/document_references`],
      ['DELETE', DOKREF],
    ]);
  });

  it('gir 403 og ingen DELETE når dokumentreferansen ikke hører til topicen med prefiks', async () => {
    catendasvar = svarPaa(() => Response.json({ title: `${P}sak` }), [{ guid: 'en-annen' }]);
    const s = await behandle(medNokkel('DELETE', DOKREF), miljoe);
    expect(s.status).toBe(403);
    expect(await s.json()).toEqual({ feil: 'broker_avviste' });
    expect(ut().map((k) => k.init.method)).toEqual(['GET', 'GET']);
  });

  it.each([
    ['gir 404', () => new Response(null, { status: 404 }), 404],
    ['ikke er en liste', () => Response.json({ guid: ANNET }), 403],
  ])('gir 403 eller Catendas status og ingen DELETE når referanselista %s', async (_navn, liste, status) => {
    catendasvar = (init, adresse) =>
      init.method !== 'GET'
        ? new Response(null, { status: 204 })
        : adresse.endsWith('/document_references')
          ? liste()
          : Response.json({ title: `${P}sak` });
    const s = await behandle(medNokkel('DELETE', DOKREF), miljoe);
    expect(s.status).toBe(status);
    expect(ut().map((k) => k.init.method)).toEqual(['GET', 'GET']);
  });

  it('gir 403 uten kall når slettingen har Bimsync-Params', async () => {
    const s = await behandle(medNokkel('DELETE', ITEM, { 'Bimsync-Params': '{}' }), miljoe);
    expect(s.status).toBe(403);
    expect(kall).toEqual([]);
  });

  it('sletter når parentId og CATENDA_MAPPE_ID står i ulik form', async () => {
    const parentId = MAPPE.toUpperCase().replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-');
    catendasvar = svarPaa(() => Response.json({ name: `${P}a`, parentId }));
    const m = { ...miljoe, CATENDA_MAPPE_ID: `urn:uuid:${MAPPE}` };
    expect((await behandle(medNokkel('DELETE', ITEM), m)).status).toBe(204);
  });

  it.each([
    ['et item med prefiks utenfor testmappen', ITEM, { name: `${P}a`, parentId: ANNET }],
    ['et item med prefiks i roten', ITEM, { name: `${P}a`, parentId: null }],
    ['et item i testmappen uten prefiks', ITEM, { name: 'tegning.pdf', parentId: MAPPE }],
    ['et item med prefiks midt i navnet', ITEM, { name: `x-${P}a`, parentId: MAPPE }],
    ['selve testmappen', ITEM, { id: MAPPE, name: `${P}mappe`, parentId: ANNET, type: 'folder' }],
    ['et item som ikke er JSON', ITEM, 'ikke json'],
    ['en topic uten prefiks', TOPICSTI, { title: 'Ekte sak' }],
    ['en topic uten tittel', TOPICSTI, {}],
    ['en dokumentreferanse på en topic uten prefiks', DOKREF, { title: 'Ekte sak' }],
  ])('gir 403 og ingen DELETE for %s', async (_navn, sti, ressurs) => {
    catendasvar = svarPaa(() => (typeof ressurs === 'string' ? new Response(ressurs) : Response.json(ressurs)));
    const s = await behandle(medNokkel('DELETE', sti), miljoe);
    expect(s.status).toBe(403);
    expect(await s.json()).toEqual({ feil: 'broker_avviste' });
    expect(ut().map((k) => k.init.method)).toEqual(['GET']);
  });

  it.each([
    [404, ITEM],
    [404, TOPICSTI],
    [404, DOKREF],
    [403, ITEM],
    [302, ITEM],
  ])('gir Catendas %i tilbake og ingen DELETE når oppslaget av %s ikke gir 200', async (status, sti) => {
    catendasvar = svarPaa(() => new Response(null, { status }));
    const s = await behandle(medNokkel('DELETE', sti), miljoe);
    expect(s.status).toBe(status);
    expect(ut().map((k) => k.init.method)).toEqual(['GET']);
  });

  it.each([ITEM, TOPICSTI, DOKREF])('gir 403 uten kall når slettingen av %s har en query', async (sti) => {
    catendasvar = svarPaa(() => Response.json({ name: `${P}a`, title: `${P}a`, parentId: MAPPE }));
    const s = await behandle(medNokkel('DELETE', `${sti}?recursive=true`), miljoe);
    expect(s.status).toBe(403);
    expect(kall).toEqual([]);
  });

  it.each(['CATENDA_MAPPE_ID', 'CATENDA_BIBLIOTEK_ID'] as const)(
    'gir 403 uten kall på items når %s mangler eller er tom, og lar resten være',
    async (navn) => {
      const uten: Miljoe = { ...miljoe };
      delete uten[navn];
      for (const m of [uten, { ...miljoe, [navn]: '' }]) {
        catendasvar = svarPaa(() => Response.json({ name: `${P}a`, parentId: MAPPE }));
        const s = await behandle(medNokkel('DELETE', ITEM), m);
        expect(s.status).toBe(403);
        expect(kall).toEqual([]);
        expect(tillatt(m, 'GET', `/v2/projects/${PROSJEKT}/libraries/${ANNET}/items/${ANNET}`)).toBe(true);
        expect(tillatt(m, 'DELETE', TOPICSTI)).toBe(true);
      }
    }
  );

  it('godtar bibliotek-ID-en i stien med streker og store bokstaver', () => {
    const medStreker = 'BBBBBBBB-BBBB-BBBB-BBBB-BBBBBBBBBBBB';
    expect(tillatt(miljoe, 'DELETE', `/v2/projects/${PROSJEKT}/libraries/${medStreker}/items/${ANNET}`)).toBe(true);
  });

  it('tillater sletting når CATENDA_BIBLIOTEK_ID står med store bokstaver og streker', () => {
    const m = { ...miljoe, CATENDA_BIBLIOTEK_ID: 'BBBBBBBB-BBBB-BBBB-BBBB-BBBBBBBBBBBB' };
    expect(tillatt(m, 'DELETE', ITEM)).toBe(true);
  });
});

describe('endringen av en topic', () => {
  const P = LIVETESTPREFIKS;
  const TOPICSTI = `/opencde/bcf/3.0/projects/${BOARD}/topics/${TOPIC}`;
  const metoder = () => ut().map((k) => k.init.method);
  const sendt = (i: number) => {
    const kropp = ut()[i].init.body;
    expect(typeof kropp).toBe('string');
    return kropp as string;
  };
  const put = (kropp: BodyInit, type = 'application/json', hoder: Record<string, string> = {}) =>
    new Request(`https://broker.example${TOPICSTI}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${NOKKEL}`, 'Content-Type': type, ...hoder },
      body: kropp,
    });
  const topicUtenPrefiks = (init: RequestInit) =>
    init.method === 'GET' ? Response.json({ title: 'Ekte sak' }) : Response.json({});

  it.each([
    ['en tittel med prefiks', JSON.stringify({ title: `${P}x` })],
    ['Title med stor forbokstav', JSON.stringify({ Title: `${P}x` })],
    ['mellomrom foran prefikset', JSON.stringify({ title: ` ${P}x` })],
    ['prefikset med store bokstaver', JSON.stringify({ title: `${P.toUpperCase()}x` })],
    ['prefikset i et annet felt', JSON.stringify({ description: `${P}x` })],
    ['prefikset skrevet med escape', '{"title":"\\u006boe-livetest-x"}'],
    ['prefikset delt av NUL', '{"title":"koe-\\u0000livetest-x"}'],
    ['prefikset delt av et ensomt surrogat', '{"title":"koe-\\ud800livetest-x"}'],
    ['prefikset delt av myk bindestrek', '{"title":"koe\\u00ad-livetest-x"}'],
    ['prefikset delt av nullbreddes mellomrom', '{"title":"koe-\\u200blivetest-x"}'],
    ['prefikset med fullbreddes bokstaver', JSON.stringify({ title: 'ｋｏｅ-livetest-x' })],
    ['livetest med fullbreddes bokstaver', JSON.stringify({ title: 'koe-ｌｉｖｅｔｅｓｔ-x' })],
    ['livetest med matematiske bokstaver', JSON.stringify({ title: 'koe-𝐥𝐢𝐯𝐞𝐭𝐞𝐬𝐭-x' })],
    ['prefikset i en nøkkel', JSON.stringify({ [`${P}x`]: 'y' })],
    ['prefikset i en liste', JSON.stringify({ labels: ['a', `${P}x`] })],
    ['prefikset i et nøstet objekt', JSON.stringify({ a: { b: { c: `${P}x` } } })],
    ['prefikset delt av CGJ', '{"title":"koe-li\\u034fvetest-x"}'],
    ['prefikset delt av hangul-fyll', '{"title":"koe\\u3164-livetest-x"}'],
    ['prefikset med variantvelger', '{"title":"koe-livetest\\ufe0f-x"}'],
    ['prefikset med Unicode-bindestrek', '{"title":"koe\\u2010livetest-x"}'],
    ['prefikset med İ', '{"title":"koe-l\\u0130vetest-x"}'],
    ['prefikset som HTML-entitet', JSON.stringify({ title: '&#107;oe-livetest-x' })],
    ['prefikset prosentkodet', JSON.stringify({ title: '%6Boe-%6Civetest-x' })],
    ['prefikset prosentkodet to ganger', JSON.stringify({ title: 'koe-li%2576etest-x' })],
    ['prefikset som entitet rundt prosentkoding', JSON.stringify({ title: 'koe-li&#37;76etest-x' })],
    ['fullbreddes l prosentkodet som UTF-8', JSON.stringify({ title: 'koe-%EF%BD%8Civetest-x' })],
    ['prefikset delt av tagger', JSON.stringify({ title: 'koe-live<b></b>test-x' })],
    ['prefikset delt av en tagg i en tagg', JSON.stringify({ title: 'koe-<a<b>livetest-x' })],
    ['prefikset inni en entitet som blir en tagg', JSON.stringify({ title: '&#60;a koe-livetest-y>' })],
    ['prefikset bare i en mellomform', JSON.stringify({ title: '&#60;a k&#111;e-livetest-y>' })],
    ['prefikset inni en tagg', JSON.stringify({ title: '<koe-livetest-x>' })],
    ['prefikset med fullbreddes prosentkoding', JSON.stringify({ title: 'k％６Ｆe-livetest-x' })],
  ])('slår opp og gir 403 uten PUT for %s når topicen er uten prefiks', async (_navn, kropp) => {
    catendasvar = topicUtenPrefiks;
    const s = await behandle(put(kropp), miljoe);
    expect(s.status).toBe(403);
    expect(await s.json()).toEqual({ feil: 'broker_avviste' });
    expect(metoder()).toEqual(['GET']);
  });

  it('slår opp og sender PUT når topicen har prefikset fra før', async () => {
    catendasvar = (init) => (init.method === 'GET' ? Response.json({ title: `${P}gammel` }) : Response.json({}));
    const kropp = JSON.stringify({ title: `${P}ny` });
    expect((await behandle(put(kropp), miljoe)).status).toBe(200);
    expect(metoder()).toEqual(['GET', 'PUT']);
    expect(sendt(1)).toBe(kropp);
  });

  it.each([
    ['en tittel uten prefiks', JSON.stringify({ title: 'Ny tittel', topic_status: 'Closed' }), '{"title":"Ny tittel","topic_status":"Closed"}'],
    ['æøå skrevet med escape, som Python sender', '{"title": "Grunnforhold p\\u00e5 tomta"}', '{"title":"Grunnforhold på tomta"}'],
    ['æøå i UTF-8', JSON.stringify({ title: 'Grunnforhold på tomta' }), '{"title":"Grunnforhold på tomta"}'],
    ['ingen tittel', JSON.stringify({ topic_status: 'Closed' }), '{"topic_status":"Closed"}'],
    ['live test i beskrivelsen', JSON.stringify({ description: 'Live test av varsling, olivetesting' }), '{"description":"Live test av varsling, olivetesting"}'],
    ['dupliserte titler, der den siste er uten prefiks', `{"title":"${P}x","title":"Ekte sak"}`, '{"title":"Ekte sak"}'],
  ])('sender PUT med %s uten oppslag, i kanonisk form', async (_navn, kropp, kanonisk) => {
    const s = await behandle(put(kropp, 'application/json; charset=utf-7'), miljoe);
    expect(s.status).toBe(200);
    expect(metoder()).toEqual(['PUT']);
    expect(sendt(0)).toBe(kanonisk);
    expect(new Headers(ut()[0].init.headers).get('content-type')).toBe('application/json');
  });

  it.each([
    ['ikke er JSON', 'ikke json', 'application/json'],
    ['er skjemakodet', `title=%6Boe-livetest-x`, 'application/x-www-form-urlencoded'],
    ['har en ugyldig escape', '{"title":"k\\oe-livetest-x"}', 'application/json'],
    ['er en liste', '[]', 'application/json'],
    ['er en streng', '"x"', 'application/json'],
    ['har BOM', '﻿{"title":"Ny"}', 'application/json'],
    ['er ugyldig UTF-8', new Uint8Array([0x7b, 0xff, 0x7d]), 'application/json'],
    ['er UTF-16', new Uint8Array([...'{"title":"x"}'].flatMap((t) => [t.charCodeAt(0), 0])), 'application/json; charset=utf-16'],
  ])('gir 403 uten kall når kroppen %s', async (_navn, kropp, type) => {
    const s = await behandle(put(kropp, type), miljoe);
    expect(s.status).toBe(403);
    expect(kall).toEqual([]);
  });

  it.each([
    ['33 objekter inni hverandre', '{"a":'.repeat(33) + '"x"' + '}'.repeat(33)],
    ['et objekt med 32 lister inni hverandre', '{"a":' + '['.repeat(32) + '"x"' + ']'.repeat(32) + '}'],
    ['større enn 64 KiB', JSON.stringify({ description: 'x'.repeat(64 * 1024) })],
  ])('gir 403 uten kall for en kropp som er %s', async (_navn, kropp) => {
    const s = await behandle(put(kropp), miljoe);
    expect(s.status).toBe(403);
    expect(kall).toEqual([]);
  });

  it('sender en kropp med 32 objekter inni hverandre uten oppslag', async () => {
    const kropp = '{"a":'.repeat(32) + '"x"' + '}'.repeat(32);
    expect((await behandle(put(kropp), miljoe)).status).toBe(200);
    expect(metoder()).toEqual(['PUT']);
  });

  it('slår opp og gir 403 for prefikset i det 32. objektet', async () => {
    catendasvar = topicUtenPrefiks;
    const kropp = '{"a":'.repeat(32) + `"${P}x"` + '}'.repeat(32);
    expect((await behandle(put(kropp), miljoe)).status).toBe(403);
    expect(metoder()).toEqual(['GET']);
  });

  it('slår opp når dekodingen ikke står stille etter ti runder', async () => {
    catendasvar = topicUtenPrefiks;
    const kropp = JSON.stringify({ title: 'koe-li%' + '25'.repeat(11) + '76etest-x' });
    expect((await behandle(put(kropp), miljoe)).status).toBe(403);
    expect(metoder()).toEqual(['GET']);
  });

  it('kontrollerer en kropp nær 64 KiB med mange «<» og «<a>» innen et sekund', async () => {
    const start = performance.now();
    const s = await behandle(put(JSON.stringify({ a: '<a>'.repeat(10_000), b: '<'.repeat(30_000) })), miljoe);
    expect(s.status).toBe(200);
    expect(performance.now() - start).toBeLessThan(1_000);
  });

  it('kontrollerer 60 000 «<» uten «>» innen et sekund', async () => {
    const start = performance.now();
    const s = await behandle(put(JSON.stringify({ title: '<'.repeat(60_000), b: '<a'.repeat(1_000) })), miljoe);
    expect(s.status).toBe(200);
    expect(performance.now() - start).toBeLessThan(1_000);
  });

  it('sender en strømmet kropp på nøyaktig 64 KiB i flere biter', async () => {
    const tekst = JSON.stringify({ description: '' });
    const kropp = new TextEncoder().encode(tekst.slice(0, -2) + 'x'.repeat(64 * 1024 - tekst.length) + '"}');
    expect(kropp.byteLength).toBe(64 * 1024);
    let fra = 0;
    const strom = new ReadableStream<Uint8Array>({
      pull(k) {
        if (fra >= kropp.byteLength) return k.close();
        k.enqueue(kropp.slice(fra, fra + 10_000));
        fra += 10_000;
      },
    });
    const s = await behandle(
      new Request(`https://broker.example${TOPICSTI}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${NOKKEL}`, 'Content-Type': 'application/json' },
        body: strom,
        duplex: 'half',
      } as RequestInit),
      miljoe
    );
    expect(s.status).toBe(200);
    expect(metoder()).toEqual(['PUT']);
  });

  it('sender vanlig tekst med mange nøstede «<…>» uten oppslag', async () => {
    const kropp = JSON.stringify({ description: '<'.repeat(12) + 'x' + '>'.repeat(12) });
    expect((await behandle(put(kropp), miljoe)).status).toBe(200);
    expect(metoder()).toEqual(['PUT']);
  });

  it('slutter å lese en strømmet kropp ved 64 KiB og gir 403 uten kall', async () => {
    let lest = 0;
    const strom = new ReadableStream<Uint8Array>({
      pull(k) {
        if (lest >= 1024 * 1024) return k.close();
        lest += 16 * 1024;
        k.enqueue(new Uint8Array(16 * 1024).fill(0x20));
      },
    });
    const s = await behandle(
      new Request(`https://broker.example${TOPICSTI}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${NOKKEL}`, 'Content-Type': 'application/json' },
        body: strom,
        duplex: 'half',
      } as RequestInit),
      miljoe
    );
    expect(s.status).toBe(403);
    expect(kall).toEqual([]);
    expect(lest).toBeLessThan(200 * 1024);
  });

  it('gir 403 uten kall for PUT med Bimsync-Params', async () => {
    const s = await behandle(put(JSON.stringify({ title: 'Ny' }), 'application/json', { 'Bimsync-Params': '{}' }), miljoe);
    expect(s.status).toBe(403);
    expect(kall).toEqual([]);
  });
});

describe('boardene og typene og statusene for oppsettet av boardet (#3050)', () => {
  const P = LIVETESTPREFIKS;
  const C = 'https://api.catenda.com';
  const BOARDENE = '/opencde/bcf/3.0/projects';
  const hentet = () => ut().map((k) => [k.init.method, k.adresse.replace(C, '')]);
  const medKropp = (metode: string, sti: string, kropp: unknown, hoder: Record<string, string> = {}) =>
    medNokkel(metode, sti, { 'Content-Type': 'application/json', ...hoder }, typeof kropp === 'string' ? kropp : JSON.stringify(kropp));

  it('sender listen over boardene i testprosjektet med query-en uendret', async () => {
    const s = await behandle(medNokkel('GET', `${BOARDENE}?bimsync_project_id=${PROSJEKT}`), miljoe);
    expect(s.status).toBe(200);
    expect(hentet()).toEqual([['GET', `${BOARDENE}?bimsync_project_id=${PROSJEKT}`]]);
  });

  it.each([
    ['et annet prosjekt', `?bimsync_project_id=${ANNET}`, {}],
    ['ingen query', '', {}],
    ['en query til', `?bimsync_project_id=${PROSJEKT}&x=1`, {}],
    ['nøkkelen to ganger', `?bimsync_project_id=${PROSJEKT}&bimsync_project_id=${ANNET}`, {}],
    ['en annen nøkkel', `?project_id=${PROSJEKT}`, {}],
    ['prosentkodet verdi', `?bimsync_project_id=%30${PROSJEKT.slice(1)}`, {}],
    ['Bimsync-Params', `?bimsync_project_id=${PROSJEKT}`, { 'Bimsync-Params': '{}' }],
  ])('gir 403 uten kall for listen over boardene med %s', async (_navn, soek, hoder) => {
    const s = await behandle(medNokkel('GET', `${BOARDENE}${soek}`, hoder), miljoe);
    expect(s.status).toBe(403);
    expect(await s.json()).toEqual({ feil: 'broker_avviste' });
    expect(ut()).toEqual([]);
  });

  it('oppretter et board med prefikset i testprosjektet og sender kroppen i kanonisk form', async () => {
    const s = await behandle(medKropp('POST', BOARDENE, `{ "name" : "${P}board", "bimsync_project_id": "${PROSJEKT}" }`), miljoe);
    expect(s.status).toBe(200);
    expect(hentet()).toEqual([['POST', BOARDENE]]);
    expect(ut()[0].init.body).toBe(JSON.stringify({ name: `${P}board`, bimsync_project_id: PROSJEKT }));
    expect(new Headers(ut()[0].init.headers).get('content-type')).toBe('application/json');
  });

  it.each([
    ['et navn uten prefiks', { name: 'Topics', bimsync_project_id: PROSJEKT }],
    ['prefikset inni navnet', { name: `x${P}board`, bimsync_project_id: PROSJEKT }],
    ['et annet prosjekt', { name: `${P}board`, bimsync_project_id: ANNET }],
    ['prosjektet som urn', { name: `${P}board`, bimsync_project_id: `urn:uuid:${PROSJEKT}` }],
    ['uten prosjekt', { name: `${P}board` }],
    ['et felt til', { name: `${P}board`, bimsync_project_id: PROSJEKT, description: 'x' }],
    ['en liste', [{ name: `${P}board`, bimsync_project_id: PROSJEKT }]],
    ['noe som ikke er JSON', 'name=koe-livetest-board'],
  ])('gir 403 uten kall når et nytt board har %s', async (_navn, kropp) => {
    const s = await behandle(medKropp('POST', BOARDENE, kropp), miljoe);
    expect(s.status).toBe(403);
    expect(ut()).toEqual([]);
  });

  it('gir 403 uten kall for et nytt board med query', async () => {
    const s = await behandle(
      medKropp('POST', `${BOARDENE}?bimsync_project_id=${PROSJEKT}`, { name: `${P}board`, bimsync_project_id: PROSJEKT }),
      miljoe
    );
    expect(s.status).toBe(403);
    expect(ut()).toEqual([]);
  });

  it.each(['types', 'statuses'])('sender GET på extensions/%s på det faste testboardet uten oppslag', async (del) => {
    expect((await behandle(medNokkel('GET', `${BOARDENE}/${BOARD}/extensions/${del}`), miljoe)).status).toBe(200);
    expect(hentet()).toEqual([['GET', `${BOARDENE}/${BOARD}/extensions/${del}`]]);
  });

  const livetestboard = { name: `${P}board`, bimsync_project_id: PROSJEKT };
  const svarMed = (board: unknown, status = 200) => (init: RequestInit) =>
    init.method === 'GET' ? Response.json(board, { status }) : new Response(null, { status: 201 });

  it.each([
    ['POST', 'types', { name: 'Krav', color: '#123456' }],
    ['DELETE', 'types', { name: 'Krav' }],
    ['POST', 'statuses', { name: 'Åpen', color: '#123456', type: 'open' }],
    ['PUT', 'statuses', { existingName: 'Åpen', type: 'closed' }],
    ['DELETE', 'statuses', { name: 'Åpen' }],
  ])('slår opp boardet og sender %s på extensions/%s med kroppen på et board med prefikset i testprosjektet', async (metode, del, kropp) => {
    catendasvar = svarMed(livetestboard);
    const sti = `${BOARDENE}/${ANNET}/extensions/${del}`;
    const s = await behandle(medKropp(metode, sti, kropp), miljoe);
    expect(s.status).toBe(201);
    expect(hentet()).toEqual([
      ['GET', `${BOARDENE}/${ANNET}`],
      [metode, sti],
    ]);
    expect(new TextDecoder().decode(ut()[1].init.body as ArrayBuffer)).toBe(JSON.stringify(kropp));
  });

  it.each([
    ['et navn uten prefiks', { name: 'Topics', bimsync_project_id: PROSJEKT }],
    ['et annet prosjekt', { name: `${P}board`, bimsync_project_id: ANNET }],
    ['uten prosjekt', { name: `${P}board` }],
  ])('slår opp og gir 403 uten skriving når boardet har %s', async (_navn, board) => {
    catendasvar = svarMed(board);
    const s = await behandle(medKropp('POST', `${BOARDENE}/${ANNET}/extensions/types`, { name: 'Krav' }), miljoe);
    expect(s.status).toBe(403);
    expect(hentet()).toEqual([['GET', `${BOARDENE}/${ANNET}`]]);
  });

  it.each(['', '/extensions/types', '/extensions/statuses'])(
    'slår opp boardet og sender GET på «%s» på et board med prefikset i testprosjektet',
    async (del) => {
      catendasvar = svarMed(livetestboard);
      const s = await behandle(medNokkel('GET', `${BOARDENE}/${ANNET}${del}`), miljoe);
      expect(s.status).toBe(200);
      expect(hentet()).toEqual([
        ['GET', `${BOARDENE}/${ANNET}`],
        ['GET', `${BOARDENE}/${ANNET}${del}`],
      ]);
    }
  );

  it.each([
    ['boardet uten prefiks', '', { name: 'Topics', bimsync_project_id: PROSJEKT }],
    ['typene på et board uten prefiks', '/extensions/types', { name: 'Topics', bimsync_project_id: PROSJEKT }],
    ['statusene på et board i et annet prosjekt', '/extensions/statuses', { name: `${P}board`, bimsync_project_id: ANNET }],
  ])('slår opp og gir 403 uten lesing av %s', async (_navn, del, board) => {
    catendasvar = svarMed(board);
    const s = await behandle(medNokkel('GET', `${BOARDENE}/${ANNET}${del}`), miljoe);
    expect(s.status).toBe(403);
    expect(hentet()).toEqual([['GET', `${BOARDENE}/${ANNET}`]]);
  });

  it('gir 403 uten kall for lesing av typene på et board med prefikset med query', async () => {
    catendasvar = svarMed(livetestboard);
    const s = await behandle(medNokkel('GET', `${BOARDENE}/${ANNET}/extensions/types?x=1`), miljoe);
    expect(s.status).toBe(403);
    expect(ut()).toEqual([]);
  });

  it('gir Catendas svar og ingen skriving når oppslaget av boardet ikke gir 200', async () => {
    catendasvar = svarMed({}, 404);
    const s = await behandle(medKropp('DELETE', `${BOARDENE}/${ANNET}/extensions/statuses`, { name: 'Åpen' }), miljoe);
    expect(s.status).toBe(404);
    expect(hentet()).toEqual([['GET', `${BOARDENE}/${ANNET}`]]);
  });

  it.each([
    ['POST på det faste testboardet', 'POST', `${BOARDENE}/${BOARD}/extensions/types`],
    ['DELETE på det faste testboardet', 'DELETE', `${BOARDENE}/${BOARD}/extensions/statuses`],
    ['PUT på det faste testboardet', 'PUT', `${BOARDENE}/${BOARD}/extensions/statuses`],
    ['det faste testboardet med streker og store bokstaver', 'POST', `${BOARDENE}/FEDCBA98-7654-3210-FEDC-BA9876543210/extensions/types`],
    ['PUT på typene', 'PUT', `${BOARDENE}/${ANNET}/extensions/types`],
    ['en query', 'POST', `${BOARDENE}/${ANNET}/extensions/types?x=1`],
    ['en board-ID som ikke er kanonisk', 'POST', `${BOARDENE}/koe-livetest-board/extensions/types`],
  ])('gir 403 uten kall for skriving med %s', async (_navn, metode, sti) => {
    catendasvar = svarMed(livetestboard);
    const s = await behandle(medKropp(metode, sti, { name: 'Krav' }), miljoe);
    expect(s.status).toBe(403);
    expect(ut()).toEqual([]);
  });
});

describe('avvisningen', () => {
  it.each([
    ['uten Authorization', {}],
    ['med feil nøkkel', { Authorization: 'Bearer feil' }],
    ['med Catendas hemmelighet', { Authorization: `Bearer ${miljoe.CATENDA_CLIENT_SECRET}` }],
    ['med nøkkelen uten Bearer', { Authorization: NOKKEL }],
  ])('gir 401 %s, uten kall til Catenda', async (_navn, hoder) => {
    const s = await behandle(foresp('GET', `/v2/projects/${PROSJEKT}/teams`, hoder), miljoe);
    expect(s.status).toBe(401);
    expect(s.headers.get('cache-control')).toBe('no-store');
    expect(await s.json()).toEqual({ feil: 'brokernoekkel' });
    expect(kall).toEqual([]);
  });

  it.each([
    ['GET', '/v2/projects'],
    ['GET', '/v2/user/projects'],
    ['GET', '/v2/users'],
    ['POST', '/v2/user'],
    ['GET', `/opencde/bcf/3.0/projects/${ANNET}/topics/${TOPIC}/comments`],
    ['GET', `/opencde/bcf/3.0/projects/${BOARD}/topics/${TOPIC}/comments/${ANNET}`],
    ['GET', '/oauth2/authorize'],
    ['GET', `/v2/projects/${ANNET}/teams`],
    ['GET', `/opencde/bcf/3.0/projects/${ANNET}/topics`],
    ['GET', `/v2/projects/${PROSJEKT}/teams%2F..%2F${ANNET}`],
    ['GET', `/v2/projects/${PROSJEKT}/teams/`],
    ['DELETE', `/v2/projects/${PROSJEKT}/teams`],
    ['POST', `/v2/projects/${PROSJEKT}`],
    ['GET', `/v2/projects/${PROSJEKT}/webhooks`],
    ['DELETE', `/v2/projects/${PROSJEKT}/libraries/${ANNET}/items/${ANNET}`],
    ['DELETE', `/v2/projects/${PROSJEKT}/libraries/urn:uuid:${BIBLIOTEK}/items/${ANNET}`],
    ['GET', `/v2/projects/urn:uuid:${PROSJEKT}/teams`],
    ['GET', `/v2/projects/${PROSJEKT.replace(/^(.{4})/, '$1-')}/teams`],
    ['GET', `/v2/projects/-${PROSJEKT}/teams`],
    ['GET', `/opencde/bcf/3.0/projects/%7B${BOARD}%7D/topics`],
    ['DELETE', `/v2/projects/${ANNET}/libraries/${BIBLIOTEK}/items/${ANNET}`],
    ['DELETE', `/v2/projects/${PROSJEKT}/libraries/${BIBLIOTEK}/items`],
    ['DELETE', `/v2/projects/${PROSJEKT}/libraries/${BIBLIOTEK}`],
    ['DELETE', `/v2/projects/${PROSJEKT}/libraries`],
    ['DELETE', `/v2/projects/${PROSJEKT}/webhooks/${ANNET}`],
    ['DELETE', `/v2/projects/${PROSJEKT}`],
    ['DELETE', `/opencde/bcf/3.0/projects/${ANNET}/topics/${TOPIC}`],
    ['DELETE', `/opencde/bcf/3.0/projects/${ANNET}/topics/${TOPIC}/document_references/${ANNET}`],
    ['DELETE', `/opencde/bcf/3.0/projects/${BOARD}/topics`],
    ['DELETE', `/opencde/bcf/3.0/projects/${BOARD}/topics/${TOPIC}/document_references`],
    ['DELETE', `/opencde/bcf/3.0/projects/${BOARD}/topics/${TOPIC}/related_topics`],
    ['DELETE', `/opencde/bcf/3.0/projects/${ANNET}/topics/${TOPIC}/related_topics/${ANNET}`],
    ['DELETE', `/opencde/bcf/3.0/projects/${BOARD}`],
  ])('gir 403 for %s %s, uten kall til Catenda', async (metode, sti) => {
    const s = await behandle(medNokkel(metode, sti), miljoe);
    expect(s.status).toBe(403);
    expect(s.headers.get('cache-control')).toBe('no-store');
    expect(await s.json()).toEqual({ feil: 'broker_avviste' });
    expect(kall).toEqual([]);
  });

  it('avviser alt når prosjekt-ID-en mangler i miljøet', () => {
    expect(tillatt({ ...miljoe, CATENDA_PROSJEKT_ID: '' }, 'GET', `/v2/projects/${PROSJEKT}/teams`)).toBe(false);
  });

  it('godtar ingen nøkkel når brokernøkkelen ikke er satt', async () => {
    const s = await behandle(foresp('GET', `/v2/projects/${PROSJEKT}/teams`, { Authorization: 'Bearer ' }), {
      ...miljoe,
      BROKERNOKKEL: '',
    });
    expect(s.status).toBe(401);
  });
});

describe('nøkkelsammenligningen', () => {
  it.each([
    ['lik', NOKKEL, true],
    ['ett tegn feil', NOKKEL.slice(0, -1) + 'x', false],
    ['kortere', NOKKEL.slice(0, -1), false],
    ['lengre', NOKKEL + 'x', false],
    ['tom', '', false],
  ])('%s', async (_navn, oppgitt, forventet) => {
    expect(await sammeNokkel(oppgitt, NOKKEL)).toBe(forventet);
  });
});

describe('feil mot Catenda', () => {
  it('gir 502 med steget når Catenda ikke svarer', async () => {
    catendasvar = () => {
      throw new TypeError('fetch failed');
    };
    const s = await behandle(medNokkel('GET', `/v2/projects/${PROSJEKT}/teams`), miljoe);
    expect(s.status).toBe(502);
    expect(await s.json()).toEqual({ feil: 'catenda_svarte_ikke' });
  });

  it.each([
    ['avvist med 401', () => Response.json({ error: 'invalid_client', hemmelig: 'x' }, { status: 401 }), 401],
    ['uten svar', () => Promise.reject(new TypeError('fetch failed')), 0],
    ['med ugyldig kropp', () => new Response('ikke json'), 0],
  ])('gir 502 med bare Catendas statuskode når tokenkallet blir %s', async (_navn, tokensvar, status) => {
    const h = (async (adresse: string | URL | Request) =>
      String(adresse).endsWith('/oauth2/token') ? tokensvar() : Response.json({})) as typeof fetch;
    const b = lagBroker(h, new Tokenlager(h));
    const s = await b(medNokkel('GET', `/v2/projects/${PROSJEKT}/teams`), miljoe);
    expect(s.status).toBe(502);
    expect(await s.json()).toEqual({ feil: 'tokenkall', status });
  });

  it('kaller fetch uten å binde den til tokenlageret, som Workers krever', async () => {
    const h = function (this: unknown) {
      if (this !== undefined) throw new TypeError('Illegal invocation');
      return Promise.resolve(Response.json({ access_token: 't' }));
    } as unknown as typeof fetch;
    expect(await new Tokenlager(h).token(miljoe)).toBe('t');
  });
});

describe('tokenlageret', () => {
  it('fornyer tokenet når det nærmer seg utløp', async () => {
    let naa = 0;
    const h = vi.fn(async () => Response.json({ access_token: `t${h.mock.calls.length}`, expires_in: 600 }));
    const lager = new Tokenlager(h as unknown as typeof fetch, () => naa);
    expect(await lager.token(miljoe)).toBe('t1');
    naa = 299_000;
    expect(await lager.token(miljoe)).toBe('t1');
    naa = 300_000;
    expect(await lager.token(miljoe)).toBe('t2');
  });
});
