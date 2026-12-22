/**
 * Påberopelsen og vederlagskravet med kravposter mot dagens TS-server (#667, #1663).
 * Påberopelsen er den Varden sender, bygget av `kommandoene` i
 * `src/lib/components/varden/nysak.ts` (#1678). Vederlagskravet bygges direkte i kjernens
 * format (OV-U115 punkt 19), og den låste teksten er den `brevFor` gir. Saken er en prøvesak
 * fra testverktøyet. Kildene til forventningene er formatet i kjernen, avgjørelsen om
 * valgfri utdypning (oppdragsgiver 17.10, #667) og LV-U2.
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
import { kommandoene } from '#lib/components/varden/nysak.ts';
import {
  brevFor,
  brevfeltene,
  harTekst,
  type Saksmerking,
} from '../../src/lib/kjernesak/brevtekst.ts';
import { somJournal } from '../../src/lib/kjernesak/journal.ts';
import type { Kjernesak } from '../../src/lib/api/kjerne.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { partensTekster } from '../../kjerne/format/blanketten.ts';
import type { Avsnitt, Brevhode } from '../../kjerne/typer.ts';

/** Partens tekster i brevet, med punktet hver av dem står i. */
const partstekstene = (avsnitt: Avsnitt[]) =>
  avsnitt.flatMap((a) => partensTekster(a).map((x) => [a.punkt, x.tekst]));

const { paaberopelse: PAABEROPELSE } = kommandoene(
  {
    forhold: { gruppe: 'ENDRING', kode: 'IRREG' },
    tittel: 'Annen fundamentering',
    beskrivelse: 'Byggherren har pålagt en annen fundamentering.',
    dato: '2026-10-01',
    endringsordre: '',
    vedlegg: [],
  },
  KJERNE
);

/** Kravet med én kravpost med tilbud, i formatet i kjernen (OV-U115 punkt 19). */
const vederlagskrav = (beloep: number, utdypning = '') => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: {
    kravposter: [{ beskrivelse: 'Ny fundamentering', oppgjoersform: 'tilbud', beloep }],
  },
  ...(utdypning ? { utdypning } : {}),
});

describe.skipIf(!SQLSERVER_TILKOBLING)('vederlagskravet med kravposter mot TS-serveren', () => {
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
    const brev = brevFor(
      kommando,
      sakId,
      'TE',
      await merking(sakId),
      somJournal(sakId, sak.journal),
      KJERNE
    );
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

  async function medPaaberopelse() {
    const sakId = await opprettKjernesak(o);
    const { svar } = await send(sakId, PAABEROPELSE);
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
    return sakId;
  }

  it.each([
    ['med begrunnelse', 'Tilbudet gjelder ny fundamentering.'],
    ['uten begrunnelse', ''],
  ])('%s: serveren lagrer tilbudet med teksten TE så (LV-U2)', async (_navn, utdypning) => {
    const sakId = await medPaaberopelse();
    const kommando = vederlagskrav(250000, utdypning);
    const { svar, tekst } = await send(sakId, kommando);
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);
    expect(svar.kropp.versjon).toBe(3);
    expect(tekst).not.toBeNull();

    const lagret = (await hent(sakId)).journal.at(-1)!;
    const avsnitt = lagret.data.brevtekst as Avsnitt[];
    expect(avsnitt.map((a) => a.laast)).toEqual(tekst);
    // Utdypningen for hele vederlagskravet er begrunnelsen (LV-U74).
    expect(partstekstene(avsnitt)).toEqual(utdypning ? [['begrunnelse', utdypning]] : []);
  });

  it('serveren lagrer forbeholdet i feltet `forbehold` etter begrunnelsen (KA-U82, LV-U74)', async () => {
    const sakId = await medPaaberopelse();
    const forbehold = 'Kravet forutsetter at fundamenteringen kan gjøres på dagtid.';
    const utdypning = 'Tilbudet gjelder ny fundamentering.';
    const { svar, tekst } = await send(sakId, { ...vederlagskrav(250000, utdypning), forbehold });
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(201);

    const avsnitt = (await hent(sakId)).journal.at(-1)!.data.brevtekst as Avsnitt[];
    expect(avsnitt.map((a) => a.laast)).toEqual(tekst);
    expect(partstekstene(avsnitt)).toEqual([
      ['begrunnelse', utdypning],
      ['forbehold', forbehold],
    ]);
  });

  it('en kravpost med beløp som ikke er over null, avvises med UGYLDIG_FORM og ingen brevkontroll', async () => {
    const sakId = await medPaaberopelse();
    const { svar, tekst } = await send(sakId, vederlagskrav(0));
    expect(tekst).toBeNull();
    expect(svar.status).toBe(400);
    expect(svar.kropp.error).toBe('UGYLDIG_FORM');
  });
});
