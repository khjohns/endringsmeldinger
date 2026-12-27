/** Klienten mot TS-serveren (#663). */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { opprettSak, sendKommando, sendNySak } from '#lib/api/kjerne.ts';

import { setActiveProjectId } from '#lib/api/client.ts';

const ID = '0b9c4c64-3f0e-4a8e-9a43-2a4b8f7f6a10';

const json = (kropp: unknown, status = 200) =>
  new Response(JSON.stringify(kropp), { status, headers: { 'content-type': 'application/json' } });

describe('klienten mot TS-serveren', () => {
  const kall: [string, RequestInit][] = [];

  beforeEach(() => {
    kall.length = 0;
    setActiveProjectId('prosjekt-1');
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init: RequestInit = {}) => {
        if (url.endsWith('/api/csrf-token')) return json({ csrfToken: 'token' });
        kall.push([url, init]);
        return json({ sak_id: 's', versjon: 1 }, 201);
      })
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('oppretter saken med kommandoen alene, med prosjektet og CSRF-tokenet', async () => {
    await opprettSak(ID, { type: 'opprett' }, 'prosjekt-1');
    const [[url, init]] = kall;
    expect(url).toBe('/api/kjerne/saker');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({
      kommando_id: ID,
      kommando: { type: 'opprett' },
    });
    const headers = new Headers(init.headers);
    expect(headers.get('X-Project-ID')).toBe('prosjekt-1');
    expect(headers.get('X-CSRF-Token')).toBe('token');
  });

  // Kilde: #1487 og kravene i kommentarene der (sak-ID-en over grensen, LV-U4; tittelen, LV-U43).
  it('sender saken og påberopelsen i én kropp, med saks-ID-en fra skjemaet og samme kommando-ID ved et nytt forsøk', async () => {
    const nySak = {
      sakId: 'ny-sak',
      opprettelse: { type: 'opprett_sak', sakstittel: 'Endret fundamentering' },
      paaberopelse: { type: 'krav' as const, spor: 'forhold' as const, innhold: { a: 1 } },
      brev: {
        brevtittel: 'Påberopelse',
        merking: 'K201-KOE-017-01',
        deres_ref: [],
        brevtekst: ['brev'],
        inndeling: [{ gjelder: '#1' }],
      },
    };
    const send = sendNySak('prosjekt-2', ID);
    expect(await send(nySak)).toEqual({ sakId: 's' });
    await send(nySak);
    expect(kall.map(([url]) => url)).toEqual(['/api/kjerne/saker', '/api/kjerne/saker']);
    for (const [, init] of kall)
      expect(JSON.parse(init.body as string)).toEqual({
        kommando_id: ID,
        ny_sak_id: 'ny-sak',
        tittel: 'Endret fundamentering',
        paaberopelse: nySak.paaberopelse,
        ...nySak.brev,
      });
    expect(new Headers(kall[0][1].headers).get('X-Project-ID')).toBe('prosjekt-2');
  });

  // Kilde: svar 2 i #1487 og VS-U38. Varselet står i kroppen som skjemaet ga det.
  it('sender varselet etter punkt 32.2 med påberopelsen når skjemaet har det', async () => {
    const paaberopelse = {
      type: 'krav' as const,
      spor: 'forhold' as const,
      innhold: { a: 1 },
      dokumentasjon: ['v1'],
    };
    const varsel = {
      sendt: '2026-10-01',
      korrespondansetype: 'brev' as const,
      beskrivelse: 'Brev om pålegget',
      dokumentasjon: ['v1'],
    };
    await sendNySak(
      'prosjekt-2',
      ID
    )({
      sakId: 'ny-sak',
      opprettelse: { sakstittel: 'T' },
      paaberopelse,
      brev: {
        brevtittel: 'Påberopelse',
        merking: 'K201-KOE-017-01',
        deres_ref: [],
        brevtekst: ['brev'],
        inndeling: [{ gjelder: '#1' }],
      },
      varsel,
    });
    expect(JSON.parse(kall[0][1].body as string)).toMatchObject({ paaberopelse, varsel });
  });

  it('oppretter saken i prosjektet fra ruta, ikke i det aktive', async () => {
    await opprettSak(ID, { type: 'opprett' }, 'prosjekt-2');
    expect(new Headers(kall[0][1].headers).get('X-Project-ID')).toBe('prosjekt-2');
  });

  it('sender kommandoen til prosjektet fra ruta, ikke til det aktive', async () => {
    await sendKommando('a', 1, ID, { type: 'krav' }, 'prosjekt-2');
    expect(new Headers(kall[0][1].headers).get('X-Project-ID')).toBe('prosjekt-2');
  });

  // Kilde: #743 p4. Uten prosjekt fra ruta avviser serveren, i stedet for å bruke det aktive.
  it('en tom prosjekt-ID sendes som den er og gir ikke det aktive prosjektet', async () => {
    await sendKommando('a', 1, ID, { type: 'krav' }, '');
    expect(new Headers(kall[0][1].headers).get('X-Project-ID')).toBe('');
  });

  it('sender kommandoen med versjonen skjemaet så, til saken', async () => {
    await sendKommando('a/b', 3, ID, { type: 'krav' }, 'prosjekt-1');
    const [[url, init]] = kall;
    expect(url).toBe('/api/kjerne/saker/a%2Fb/kommandoer');
    expect(JSON.parse(init.body as string)).toEqual({
      expected_version: 3,
      kommando_id: ID,
      kommando: { type: 'krav' },
    });
  });
});
