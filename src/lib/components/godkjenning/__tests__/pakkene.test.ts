/** Kortene og historikken på siden for saken (U-15, U-22 og U-26 i BF-56). */
import { describe, expect, it } from 'vitest';
import type { Handling, Sakspakke } from '#lib/api/godkjenning.ts';
import {
  forrigePakke,
  historikken,
  kortpakkene,
  sporeneSomVenter,
  venterISammeSpor,
} from '../pakkene.ts';

const FORHOLDET = { svar: { spor: 'forhold', gjelder: 'paaberopelsen' } };
const VEDERLAGET = { svar: { spor: 'vederlag', gjelder: 'kravet' } };

const pakke = (nr: number, p: Partial<Sakspakke> = {}): Sakspakke => ({
  pakke_id: `p${nr}`,
  sak_id: 's',
  brevtittel: 'Svar på påberopelse',
  saksbehandler: 'Kari Lund',
  godkjenner: 'Ola Berg',
  lagt_fram: `2026-10-0${nr}T08:00:00.000Z`,
  kommentar: null,
  verdi: { beloep: 0, frister: [], deler: [] },
  beloep_lagt_fram: 0,
  handling: null,
  venter_paa_deg: false,
  kan_trekkes: true,
  kravendring: null,
  brev: null,
  kommando: FORHOLDET,
  ...p,
});
const gjort = (handling: Handling['handling'], h: Partial<Handling> = {}): Handling => ({
  handling,
  av: 'Ola Berg',
  tidspunkt: '2026-10-08T10:00:00.000Z',
  grunn: null,
  kommentar: null,
  fullmakt: null,
  event_id: null,
  ...h,
});
const idene = (pakker: Sakspakke[], kanSendes = () => true) =>
  kortpakkene(pakker, kanSendes).map((p) => p.pakke_id);

describe('kortene', () => {
  it('viser den som venter, og en retur på et annet krav', () => {
    const retur = pakke(1, { handling: gjort('returnert'), kommando: VEDERLAGET });
    expect(idene([pakke(2), retur])).toEqual(['p2', 'p1']);
  });

  it('en retur forsvinner når svaret på det samme er lagt fram på nytt', () => {
    expect(idene([pakke(2), pakke(1, { handling: gjort('returnert') })])).toEqual(['p2']);
  });

  it('en retur forsvinner når kjernen ikke lenger godtar brevet, men ikke et brev som venter', () => {
    const retur = pakke(1, { handling: gjort('returnert'), kommando: VEDERLAGET });
    expect(idene([pakke(2), retur], () => false)).toEqual(['p2']);
  });

  it('et eget varselsvar erstatter ikke det returnerte svaret på hele kravet (VS-U146 punkt 16)', () => {
    const retur = pakke(1, { handling: gjort('returnert'), kommando: VEDERLAGET });
    const varselet = { svar: { ...VEDERLAGET.svar, vurderinger: { varslet_i_tide: false } } };
    expect(idene([pakke(2, { kommando: varselet }), retur])).toEqual(['p2', 'p1']);
  });

  it('skiller varsler etter 33.4 og 33.6.1 i samme trukne krav (VS-U146 punkt 8 og 16)', () => {
    const om = (vurderinger: object) => ({
      svar: { spor: 'frist', gjelder: 'kravet', vurderinger },
    });
    const retur = pakke(1, { kommando: om({ varslet_i_tide: false }) });
    expect(forrigePakke([retur], om({ spesifisert_krav_ok: false }))).toBeNull();
    expect(forrigePakke([retur], om({ varslet_i_tide: true }))).toBe(retur);
  });

  it('et godkjent brev har ikke noe kort', () => {
    expect(idene([pakke(1, { handling: gjort('godkjent') })])).toEqual([]);
  });
});

it('forrige pakke er den nyeste som svarer på det samme', () => {
  const pakker = [pakke(3, { kommando: VEDERLAGET }), pakke(2), pakke(1)];
  expect(forrigePakke(pakker, FORHOLDET)?.pakke_id).toBe('p2');
  expect(forrigePakke(pakker, { svar: { spor: 'forhold', gjelder: 'en annen' } })).toBeNull();
});

it('svaret som venter, tilbys ikke, men et returnert gjør det', () => {
  const retur = pakke(1, { handling: gjort('returnert'), kommando: VEDERLAGET });
  expect(sporeneSomVenter([pakke(2), retur])).toEqual(['forhold']);
});

it('en revisjon av svaret på et varsel for seg sperrer fristen, og ikke de andre sporene (GFK-U40)', () => {
  const varselet = { type: 'revisjon', erstatter: 's', svar: { spor: 'frist', gjelder: 'v' } };
  const venter = pakke(1, { kommando: varselet });
  expect(sporeneSomVenter([venter])).toEqual(['frist']);
  const nytt = (...spor: string[]) => ({ svar: spor.map((s) => ({ spor: s, gjelder: s })) });
  expect(venterISammeSpor([venter], nytt('forhold', 'frist'))).toBe(venter);
  expect(venterISammeSpor([venter], nytt('forhold', 'vederlag'))).toBeUndefined();
});

describe('historikken', () => {
  it('har returen, den nye framleggingen og godkjenningen med fullmakten i rekkefølge', () => {
    const [brev] = historikken([
      pakke(2, {
        handling: gjort('godkjent', { fullmakt: { art: 'beloep', beloep: 185000 } }),
      }),
      pakke(1, {
        kommentar: 'Se på begrunnelsen.',
        handling: gjort('returnert', { grunn: 'endres', kommentar: 'Skriv prisen.' }),
      }),
    ]);
    expect(brev!.rader.map((r) => [r.tekst.replace(/\s/g, ' '), r.kommentar])).toEqual([
      ['Kari Lund la fram brevet for Ola Berg', 'Se på begrunnelsen.'],
      ['Ola Berg returnerte brevet', 'Skriv prisen.'],
      ['Kari Lund la fram brevet på nytt for Ola Berg', null],
      ['Ola Berg bekreftet fullmakt til 185 000 kr og godkjente brevet. Brevet ble sendt.', null],
    ]);
  });

  it('er tom når det bare er en framlegging', () => {
    expect(historikken([pakke(1)])).toEqual([]);
  });

  it('et nytt svar etter et godkjent brev står for seg og er ikke lagt fram på nytt', () => {
    const brev = historikken([
      pakke(2, { handling: gjort('trukket', { av: 'Kari Lund' }) }),
      pakke(1, { handling: gjort('godkjent', { fullmakt: { art: 'ubegrenset' } }) }),
    ]);
    expect(brev.map((b) => b.rader.map((r) => r.tekst))).toEqual([
      [
        'Kari Lund la fram brevet for Ola Berg',
        'Ola Berg bekreftet ubegrenset fullmakt og godkjente brevet. Brevet ble sendt.',
      ],
      ['Kari Lund la fram brevet for Ola Berg', 'Kari Lund tok brevet tilbake'],
    ]);
  });
});
