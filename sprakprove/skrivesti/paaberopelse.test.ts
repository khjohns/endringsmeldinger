/**
 * Påberopelsen når en ny sak opprettes, mot dagens TS-server (#666). Kommandoen er den
 * Varden sender, bygget av `kommandoene` i `src/lib/components/varden/nysak.ts` (#1678),
 * og den låste teksten er den `brevFor` gir. Saken er en prøvesak fra testverktøyet;
 * inngangen for opprettelsen bygges i #370 (FK-7). Kilden til forventningene er VS-U26 (datoen
 * etter kategorien, og at den ikke kan være etter brevets dato), GR-U16 og LV-U2.
 */

import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  kall,
  lagOppsett,
  opprettKjernesak,
  rydd,
  startServer,
  type KjorendeServer,
  type Oppsett,
} from '../../server/tester/testbase.ts';
import { SQLSERVER_TILKOBLING } from '../../server/tester/sqlserver.ts';
import { kommandoene, type Utfylling } from '#lib/components/varden/nysak.ts';
import {
  brevFor,
  brevfeltene,
  harTekst,
  type Saksmerking,
} from '../../src/lib/kjernesak/brevtekst.ts';
import type { Kjernesak } from '../../src/lib/api/kjerne.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { partensTekster } from '../../kjerne/format/blanketten.ts';
import type { Avsnitt, Brevhode, Journalrad } from '../../kjerne/typer.ts';

/** Skjemaet slik TE fyller det ut i Varden, med katalogens koder for forholdet. */
const utfylling = (endring: Partial<Utfylling>): Utfylling => ({
  forhold: { gruppe: 'ENDRING', kode: 'IRREG' },
  tittel: 'Annen fundamentering',
  beskrivelse: 'Byggherren har pålagt en annen fundamentering.',
  dato: '',
  endringsordre: '',
  vedlegg: [],
  ...endring,
});

/** Påberopelsen Varden sender med opprettelsen. */
const paaberopelse = (u: Utfylling) => kommandoene(u, KJERNE).paaberopelse;

/** Datoen `dager` etter i dag i norsk tid, på formen ÅÅÅÅ-MM-DD. */
function osloDato(dager: number): string {
  const idag = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Oslo' }).format(new Date());
  const dato = new Date(`${idag}T12:00:00Z`);
  dato.setUTCDate(dato.getUTCDate() + dager);
  return dato.toISOString().slice(0, 10);
}

describe.skipIf(!SQLSERVER_TILKOBLING)('påberopelsen fra skjemaet i Varden mot TS-serveren', () => {
  let o: Oppsett;
  let server: KjorendeServer;

  beforeAll(async () => {
    o = await lagOppsett();
    server = await startServer(o);
  }, 240_000);
  afterAll(async () => {
    await server?.stopp();
    if (o) await rydd(o);
  }, 60_000);

  const hent = async (sakId: string) => {
    const svar = await kall(server.url, `/api/kjerne/saker/${sakId}`, {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
    });
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(200);
    return svar.kropp as unknown as Kjernesak;
  };

  /** Som skjemaet: koden og kontraktsforkortelsen fra leseinngangen (LV-U46, LV-U53). */
  const merking = async (sakId: string): Promise<Saksmerking> => {
    const svar = await kall(server.url, `/api/kjerne/saker/${sakId}/sakskode`, {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
    });
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(200);
    const { kode, loepenummer, kontraktsforkortelse, brevhode } = svar.kropp as {
      kode: 'koe' | 'eo';
      loepenummer: number;
      kontraktsforkortelse: string | null;
      brevhode: Brevhode;
    };
    return { sakskode: { kode, loepenummer }, kontraktsforkortelse, brevhode };
  };

  /** Som skjemaet: teksten kjernen lager for saken slik den er lastet, og kravet med den. */
  async function send(sakId: string, kommando: Record<string, unknown>) {
    const sak = await hent(sakId);
    const journal: Journalrad[] = sak.journal.map((l) => ({
      ...l,
      sak_id: sakId,
      aktor_id: '',
      aktor_team_id: null,
      refererer_til_event_id: null,
    }));
    const brev = brevFor(kommando, sakId, 'TE', await merking(sakId), journal, KJERNE);
    const vist = harTekst(brev) ? brevfeltene(brev) : null;
    const svar = await kall(server.url, `/api/kjerne/saker/${sakId}/kommandoer`, {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
      kropp: {
        expected_version: sak.versjon,
        kommando_id: randomUUID(),
        kommando: { ...kommando, ...vist },
      },
    });
    return { svar, tekst: vist?.brevtekst ?? null };
  }

  it.each([
    ['endring', utfylling({ dato: '2026-10-01' }), 'Pålegget ble mottatt 1. oktober 2026'],
    [
      'svikt',
      utfylling({ forhold: { gruppe: 'SVIKT', kode: 'GRUNN' }, dato: '2026-10-01' }),
      'Totalentreprenøren ble klar over forholdet 1. oktober 2026',
    ],
    [
      'endringsordre',
      utfylling({ forhold: { gruppe: 'ENDRING', kode: 'EO' }, endringsordre: 'EO-12' }),
      'Endringsordren «EO-12»',
    ],
  ])('%s: serveren lagrer kravet med teksten TE så (LV-U2)', async (_navn, u, iTeksten) => {
    const sakId = await opprettKjernesak(o);
    const { svar, tekst } = await send(sakId, paaberopelse(u));
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
    expect(svar.kropp.versjon).toBe(2);
    expect(tekst?.join(' ')).toContain(iTeksten);
    const lagret = (await hent(sakId)).journal.at(-1)!;
    const avsnitt = lagret.data.brevtekst as Avsnitt[];
    expect(avsnitt.map((a) => a.laast)).toEqual(tekst);
    expect(avsnitt.flatMap(partensTekster).map((t) => t.tekst)).toEqual([
      'Byggherren har pålagt en annen fundamentering.',
    ]);
  });

  it('en dato etter brevets dato i norsk tid avvises med DATO_ETTER_BREVET (VS-U26)', async () => {
    const sakId = await opprettKjernesak(o);
    const etter = osloDato(2);
    const { svar, tekst } = await send(sakId, paaberopelse(utfylling({ dato: etter })));
    // Kjernen lager ingen tekst for kravet, så skjemaet viser ingen brevkontroll.
    expect(tekst).toBeNull();
    expect(svar.status).toBe(400);
    expect(svar.kropp.error).toBe('REGELBRUDD');
    expect(svar.kropp.rule).toBe('DATO_ETTER_BREVET');
    expect(svar.kropp.message).toContain('etter brevets dato');
  });

  it('samme dag som brevet godtas (VS-U26)', async () => {
    const sakId = await opprettKjernesak(o);
    const { svar } = await send(sakId, paaberopelse(utfylling({ dato: osloDato(0) })));
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
  });

  it('uten datoen kategorien har, avvises kravet med UGYLDIG_FORM (VS-U26)', async () => {
    const sakId = await opprettKjernesak(o);
    const { svar } = await send(sakId, paaberopelse(utfylling({})));
    expect(svar.status).toBe(400);
    expect(svar.kropp.error).toBe('UGYLDIG_FORM');
    expect(svar.kropp.message).toContain('totalentreprenøren må oppgi datoen pålegget ble mottatt');
  });
});
