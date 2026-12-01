/**
 * Brevenes del i hvert spor i brevtråden (#2560, system.md «Brevtråden, versjon 2»): tilstanden
 * (gjeldende krav, gjeldende svar, gjeldende varsel og sammenfall med en virksom enighet) og
 * relasjonene «svar på», «besvart i» og «oppdatert i». Forventningene er de forventede
 * resultatene 1–4 og 8 i #2560, med svarene fra oppdragsgiver 30.11 der, og vedtakene i navnet.
 */

import { describe, expect, it } from 'vitest';
import { minnebane } from './bane.ts';
import { kjoer, type Forloep } from './kjoerer.ts';
import type { Handling } from './klient.ts';
import type { Utledning } from '../utledning/utled.ts';
import { brevtraaden, type BrevetISporet } from '../utledning/visning.ts';

async function utledningen(steg: Handling[]): Promise<Utledning> {
  const forloep: Forloep = { id: 'brevtraaden', rader: [], start: null, steg, kontroller: [] };
  const k = await kjoer(forloep, minnebane({ sakstittel: 'Fasaden' }));
  return k.utledning();
}

const PAABEROPELSE: Handling = {
  handling: 'krav',
  spor: 'forhold',
  underkategori: 'irregulaer_endring',
  navn: 'K-g1',
};
const FRISTKRAVET: Handling = {
  handling: 'krav',
  spor: 'frist',
  frister: [{ frist_id: 1, dager: 10 }],
  navn: 'K-f1',
};
const NYTT_FRISTKRAV: Handling = {
  ...FRISTKRAVET,
  frister: [{ frist_id: 1, dager: 12 }],
  navn: 'K-f2',
};
const forholdet = (resultat: string) => ({
  spor: 'forhold',
  navn: 'S-g1',
  resultat,
  varslet_i_tide: true,
});
const fristen = (vurdering: Record<string, unknown> = {}) => ({
  spor: 'frist',
  navn: 'S-f1',
  varsel_i_tide: true,
  spesifisering_i_tide: true,
  hindring: true,
  ...vurdering,
});
const brevet = (navn: string, ...svar: Record<string, unknown>[]): Handling => ({
  handling: 'brev',
  navn,
  svar,
});

/** Brevets del i sporet, uten sporet. */
function del(u: Utledning, dokument: string, spor: BrevetISporet['spor']) {
  const d = brevtraaden(u)
    .get(dokument)
    ?.find((x) => x.spor === spor);
  if (!d) throw new Error(`${dokument} har ingen del i ${spor}.`);
  return {
    tilstand: d.tilstand,
    svarPaa: d.svarPaa,
    besvartI: d.besvartI,
    oppdatertI: d.oppdatertI,
    sammenfall: d.sammenfall,
  };
}

const UTEN = { svarPaa: null, besvartI: null, oppdatertI: null, sammenfall: false };

describe('brevtråden: tilstanden og relasjonene per spor (#2560)', () => {
  it('resultat 1: et eldre krav er oppdatert, det nye kravet og svaret på det er gjeldende', async () => {
    const u = await utledningen([
      PAABEROPELSE,
      FRISTKRAVET,
      NYTT_FRISTKRAV,
      brevet('D3', fristen({ dager: 3 })),
    ]);
    const [k1, k2] = u.spor.frist.krav.map((k) => k.dokument);
    const s = u.spor.frist.gjeldendeSvar!.dokument;
    expect(del(u, k1!, 'frist')).toEqual({ ...UTEN, tilstand: null, oppdatertI: k2 });
    expect(del(u, k2!, 'frist')).toEqual({ ...UTEN, tilstand: 'gjeldende_krav', besvartI: s });
    expect(del(u, s, 'frist')).toEqual({ ...UTEN, tilstand: 'gjeldende_svar', svarPaa: k2 });
  });

  it('et gjeldende krav uten svar har ingen relasjon', async () => {
    const u = await utledningen([PAABEROPELSE, FRISTKRAVET]);
    const k = u.spor.frist.gjeldendeKrav!.dokument;
    expect(del(u, k, 'frist')).toEqual({ ...UTEN, tilstand: 'gjeldende_krav' });
  });

  it('resultat 2: et svar som godkjenner hele kravet, gir sammenfall i begge brevene når enigheten er virksom (GR-U10, GR-U7)', async () => {
    const u = await utledningen([
      PAABEROPELSE,
      FRISTKRAVET,
      brevet('D3', forholdet('godkjent'), fristen()),
    ]);
    const k = u.spor.frist.gjeldendeKrav!.dokument;
    const s = u.spor.frist.gjeldendeSvar!.dokument;
    expect(del(u, k, 'frist')).toEqual({
      ...UTEN,
      tilstand: 'enige',
      besvartI: s,
      sammenfall: true,
    });
    expect(del(u, s, 'frist')).toEqual({
      ...UTEN,
      tilstand: 'enige',
      svarPaa: k,
      sammenfall: true,
    });
  });

  it('resultat 2: er enigheten betinget, er paret gjeldende, ikke enige (GR-U7, oppdragsgiver 30.11)', async () => {
    const u = await utledningen([
      PAABEROPELSE,
      FRISTKRAVET,
      brevet('D3', forholdet('avslaatt'), fristen()),
    ]);
    const k = u.spor.frist.gjeldendeKrav!.dokument;
    const s = u.spor.frist.gjeldendeSvar!.dokument;
    expect(del(u, k, 'frist').tilstand).toBe('gjeldende_krav');
    expect(del(u, s, 'frist')).toEqual({
      ...UTEN,
      tilstand: 'gjeldende_svar',
      svarPaa: k,
      sammenfall: true,
    });
  });

  it('en enighet ved aksept er ikke sammenfall: paret er gjeldende (GR-U7)', async () => {
    const u = await utledningen([
      PAABEROPELSE,
      FRISTKRAVET,
      brevet('D3', forholdet('godkjent'), fristen({ dager: 3 })),
      { handling: 'aksept', spor: 'frist', navn: 'A1' },
    ]);
    expect(del(u, u.spor.frist.gjeldendeSvar!.dokument, 'frist').tilstand).toBe('gjeldende_svar');
  });

  it('resultat 3: et varsel uten krav er gjeldende, og når et krav følger, har det ingen tilstand', async () => {
    const varsel: Handling = { handling: 'varsel', spor: 'frist', navn: 'V-f1' };
    const foer = await utledningen([PAABEROPELSE, varsel]);
    const v = foer.spor.frist.varsler['33.4']!.dokument;
    expect(del(foer, v, 'frist')).toEqual({ ...UTEN, tilstand: 'gjeldende_varsel' });
    const etter = await utledningen([PAABEROPELSE, varsel, FRISTKRAVET]);
    expect(del(etter, etter.spor.frist.varsler['33.4']!.dokument, 'frist').tilstand).toBeNull();
  });

  it('resultat 4: et nytt krav etter enigheten gjør paret til eldre brev, og sammenfallet brevet sa, står (KA-U52, MM-U50)', async () => {
    const u = await utledningen([
      PAABEROPELSE,
      FRISTKRAVET,
      brevet('D3', forholdet('godkjent'), fristen()),
      NYTT_FRISTKRAV,
    ]);
    const [k1, k2] = u.spor.frist.krav.map((k) => k.dokument);
    const s = u.spor.frist.svar[0]!.dokument;
    expect(del(u, k1!, 'frist')).toEqual({
      ...UTEN,
      tilstand: null,
      besvartI: s,
      oppdatertI: k2,
      sammenfall: true,
    });
    expect(del(u, s, 'frist')).toEqual({ ...UTEN, tilstand: null, svarPaa: k1, sammenfall: true });
    expect(del(u, k2!, 'frist').tilstand).toBe('gjeldende_krav');
    expect(del(u, s, 'forhold').tilstand).toBe('enige');
  });

  it('resultat 8: et brev med sammenfall i forholdet og et gjeldende svar på fristen har én del per spor, i rekkefølgen for sporene (MM-U10)', async () => {
    const u = await utledningen([
      PAABEROPELSE,
      FRISTKRAVET,
      brevet('D3', forholdet('godkjent'), fristen({ dager: 3 })),
    ]);
    const s = u.spor.frist.gjeldendeSvar!.dokument;
    expect(
      brevtraaden(u)
        .get(s)!
        .map((d) => [d.spor, d.art, d.tilstand])
    ).toEqual([
      ['forhold', 'svar', 'enige'],
      ['frist', 'svar', 'gjeldende_svar'],
    ]);
  });

  it('et trukket krav og svaret på det har ingen tilstand (KA-U6)', async () => {
    const u = await utledningen([
      PAABEROPELSE,
      FRISTKRAVET,
      brevet('D3', fristen({ dager: 3 })),
      { handling: 'trekk', spor: 'frist' },
    ]);
    expect(del(u, u.spor.frist.gjeldendeKrav!.dokument, 'frist').tilstand).toBeNull();
    expect(del(u, u.spor.frist.gjeldendeSvar!.dokument, 'frist').tilstand).toBeNull();
  });
});
