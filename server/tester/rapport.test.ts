/**
 * Rapporten for prosjektet over HTTP (#3099), mot testbasen. Krever `KOE_SQLSERVER_TILKOBLING`.
 *
 * Kildene for forventningene er punktene i #3099 og sikkerhetsinvariantene i CLAUDE.md. Avvisningen
 * uten sesjon, i feil prosjekt og uten kontraktsrolle prøves for hver inngang i `register.test.ts`,
 * og her for rapporten med saker i prosjektet. Arkene prøves i `rapportark.test.ts`.
 */

import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Rapportsvaret } from '../../src/lib/kontroll/rapport.ts';
import {
  PAABEROPELSE,
  kall,
  lagOppsett,
  opprettKjernesak,
  rydd,
  sendKommando,
  startServer,
  type KjorendeServer,
  type Oppsett,
  type Testbruker,
} from './testbase.ts';
import { SQLSERVER_TILKOBLING } from './sqlserver.ts';
import { lesArkene, medOverskrift } from './xlsxleser.ts';

const TITTEL = '=1+1';
const UTDYPNING = 'Kravet gjelder den endrede fundamenteringen.';
const KRAV_VEDERLAG = {
  type: 'krav',
  spor: 'vederlag',
  innhold: {
    kravposter: [{ beskrivelse: 'Kravposten', oppgjoersform: 'tilbud', beloep: 100_000.5 }],
  },
  utdypning: UTDYPNING,
};
const KRAV_FRIST = {
  type: 'krav',
  spor: 'frist',
  innhold: { frister: [{ navn: 'Sluttfristen', dager: 20 }] },
  utdypning: UTDYPNING,
};

describe.skipIf(!SQLSERVER_TILKOBLING)('rapporten for prosjektet (#3099)', () => {
  let o: Oppsett;
  let server: KjorendeServer;
  let medKrav: string;
  let ikkeKjernen: string;
  let iAnnet: string;

  const rapporten = async (leser: Testbruker = o.bh) => {
    const svar = await kall(server.url, `/api/projects/${o.prosjekt.id}/rapport`, {
      bruker: leser,
      prosjektId: o.prosjekt.id,
    });
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(200);
    return svar.kropp as unknown as Rapportsvaret;
  };
  const excel = async (leser: Testbruker = o.bh) => {
    const svar = await fetch(`${server.url}/api/projects/${o.prosjekt.id}/rapport/excel`, {
      headers: {
        Cookie: `__Host-koe_session=${leser.token}`,
        'X-Project-ID': o.prosjekt.id,
      },
    });
    expect(svar.status).toBe(200);
    return { hoder: svar.headers, ark: lesArkene(new Uint8Array(await svar.arrayBuffer())) };
  };

  beforeAll(async () => {
    o = await lagOppsett();
    server = await startServer(o);
    const opprettet = await kall(server.url, '/api/kjerne/saker', {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
      kropp: {
        kommando_id: randomUUID(),
        kommando: { type: 'opprett_sak', sakstittel: TITTEL },
      },
    });
    expect(opprettet.status, JSON.stringify(opprettet.kropp)).toBe(201);
    medKrav = opprettet.kropp.sak_id as string;
    for (const [versjon, kommando] of [PAABEROPELSE, KRAV_VEDERLAG, KRAV_FRIST].entries()) {
      const svar = await sendKommando(server.url, o, medKrav, { versjon: versjon + 1, kommando });
      expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
    }
    ikkeKjernen = await opprettKjernesak(o, o.prosjekt, null);
    iAnnet = await opprettKjernesak(o, o.annetProsjekt);
  });
  afterAll(async () => {
    await server?.stopp();
    if (o) await rydd(o);
  });

  it('svaret har summene, radene med sakskoden og tidspunktet, og bare sakene i prosjektet', async () => {
    const foer = Date.now();
    const r = await rapporten();
    expect(r.saker).toEqual([
      { sak_id: medKrav, kode: 'koe', loepenummer: 1, opprettet: expect.any(String) },
    ]);
    expect(r.koene.map((k) => k.sak_id)).toEqual([medKrav]);
    expect(r.hele_prosjektet).toMatchObject({
      krevd: { sum: 100_000.5, krav: 1 },
      frist: { krav: 1 },
    });
    expect(Date.parse(r.regnet_ut)).toBeGreaterThanOrEqual(foer);
    expect(JSON.stringify(r)).not.toContain(ikkeKjernen);
    expect(JSON.stringify(r)).not.toContain(iAnnet);
  });

  it('begge partene og et medlem med leserolle får samme svar (punkt 4)', async () => {
    const utenTidspunkt = async (leser: Testbruker) => {
      const { regnet_ut, ...resten } = await rapporten(leser);
      expect(Date.parse(regnet_ut)).not.toBeNaN();
      return resten;
    };
    const te = await utenTidspunkt(o.te);
    expect(await utenTidspunkt(o.bh)).toEqual(te);
    expect(await utenTidspunkt(o.leser)).toEqual(te);
    const uten = async (leser: Testbruker) => {
      const { ark } = await excel(leser);
      return Object.fromEntries(
        Object.entries(ark).map(([navn, rader]) => [
          navn,
          rader.filter((r) => r[0] !== 'Regnet ut'),
        ])
      );
    };
    expect(await uten(o.bh)).toEqual(await uten(o.te));
  });

  it('Excel-fila har de samme tallene som JSON, og tittelen som begynner med «=», står som tekst', async () => {
    const r = await rapporten();
    const { hoder, ark } = await excel();
    expect(hoder.get('content-type')).toBe(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    expect(hoder.get('content-disposition')).toContain(
      `filename*=UTF-8''Rapport%20Testmilj%C3%B8et%20${r.dato}.xlsx`
    );
    expect(ark.Summer!.find(([navn]) => navn === 'Vederlag krevd utenfor EO')![2]).toBe(
      r.hele_prosjektet.krevd.sum
    );
    const [sak] = medOverskrift(ark.Saker!);
    expect(sak).toMatchObject({ Sak: 'KOE-1', Tittel: TITTEL });
    const [vederlag, frist] = medOverskrift(ark.Krav!);
    expect(vederlag).toMatchObject({ 'Krevd (kr eks. mva.)': 100_000.5 });
    expect(frist).toMatchObject({ Frist: 'Sluttfristen', 'Krevd (dager)': 20 });
    expect(ark.Summer![0]).toEqual(['Prosjekt', 'Testmiljøet']);
  });

  it.each(['rapport', 'rapport/excel'])(
    '%s avvises uten sesjon, uten kontraktsteam og fra et annet prosjekt',
    async (sti) => {
      const status = async (
        bruker: Testbruker | null,
        prosjektId = o.prosjekt.id,
        iStien = o.prosjekt.id
      ) =>
        (await kall(server.url, `/api/projects/${iStien}/${sti}`, { bruker, prosjektId })).status;
      expect(await status(null)).toBe(401);
      expect(await status(o.utenTeam)).toBe(403);
      expect(await status(o.utenfor)).toBe(403);
      expect(await status(o.utenfor, o.annetProsjekt.id)).toBe(403);
      expect(await status(o.te, o.prosjekt.id, o.annetProsjekt.id)).toBe(403);
    }
  );
});
