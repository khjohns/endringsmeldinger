/**
 * Brevenes del i hvert spor i brevtråden (#2560, system.md «Brevtråden, versjon 2»): tilstanden
 * (gjeldende krav, gjeldende svar, gjeldende varsel og sammenfall med en virksom enighet) og
 * relasjonene «svar på», «besvart i» og «oppdatert i». Forventningene er de forventede
 * resultatene 1–4 og 8 i #2560, med svarene fra oppdragsgiver 30.11 der, og vedtakene i navnet.
 * Enigheten etter aksept er de forventede resultatene i #2582, med arbeidsvalget fra
 * oppdragsgiver 02.12 der: svaret og aksepten er enige, de samme brevene panelet viser.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { KJERNE } from '../versjon.ts';
import { minnebane } from './bane.ts';
import { SOM_BREV } from './brevet.ts';
import { inngaarIEndringsordre, sakMedKrav, svar, VEDERLAG_DELVIS } from './brevsak.ts';
import { finn, kjoerBrukerforloep } from './brukerforloep.ts';
import { kjoer, type Forloep } from './kjoerer.ts';
import type { Handling } from './klient.ts';
import type { Utledning } from '../utledning/typer.ts';
import { betegnelse, brevtraaden, type BrevetISporet } from '../utledning/visning.ts';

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
    godtar: d.godtar,
    godtattI: d.godtattI,
    sammenfall: d.sammenfall,
  };
}

const UTEN = {
  svarPaa: null,
  besvartI: null,
  oppdatertI: null,
  godtar: null,
  godtattI: null,
  sammenfall: false,
};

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

  it('BF-01 ved te-har-godtatt-svaret: en virksom enighet etter aksept gjør svaret og aksepten enige, og kravet har ingen tilstand (KA-U1, MM-U30, #2582)', async () => {
    const { k } = await kjoerBrukerforloep(finn('BF-01'), { til: 'te-har-godtatt-svaret' });
    const u = await k.utledning();
    const s = u.spor.vederlag;
    const krav = s.gjeldendeKrav!.dokument;
    const svar = s.gjeldendeSvar!.dokument;
    const aksept = s.enighet!.holder;
    expect(s.enighet!.grunnlag.kilde).toBe('aksept');
    expect(del(u, krav, 'vederlag')).toEqual({ ...UTEN, tilstand: null, besvartI: svar });
    expect(del(u, svar, 'vederlag')).toEqual({
      ...UTEN,
      tilstand: 'enige',
      svarPaa: krav,
      godtattI: aksept,
    });
    expect(del(u, aksept, 'vederlag')).toEqual({ ...UTEN, tilstand: 'enige', godtar: svar });
    expect(
      brevtraaden(u)
        .get(aksept)!
        .find((d) => d.spor === 'vederlag')!.art
    ).toBe('aksept');
  });

  it('en betinget enighet etter aksept er ikke enige: kravet og svaret er gjeldende, og aksepten har ingen tilstand (GR-U7, #2582)', async () => {
    const u = await utledningen([
      PAABEROPELSE,
      FRISTKRAVET,
      brevet('D3', forholdet('avslaatt'), fristen({ dager: 3 })),
      { handling: 'aksept', spor: 'frist', navn: 'A1' },
    ]);
    const krav = u.spor.frist.gjeldendeKrav!.dokument;
    const svar = u.spor.frist.gjeldendeSvar!.dokument;
    const aksept = u.spor.frist.enighet!.holder;
    expect(del(u, krav, 'frist').tilstand).toBe('gjeldende_krav');
    expect(del(u, svar, 'frist')).toEqual({
      ...UTEN,
      tilstand: 'gjeldende_svar',
      svarPaa: krav,
      godtattI: aksept,
    });
    expect(del(u, aksept, 'frist')).toEqual({ ...UTEN, tilstand: null, godtar: svar });
  });

  it('et nytt krav etter aksepten gjør svaret og aksepten til eldre brev, og relasjonen står (KA-U52, MM-U50, #2582)', async () => {
    const u = await utledningen([
      PAABEROPELSE,
      FRISTKRAVET,
      brevet('D3', forholdet('godkjent'), fristen({ dager: 3 })),
      { handling: 'aksept', spor: 'frist', navn: 'A1' },
      NYTT_FRISTKRAV,
    ]);
    const svar = u.spor.frist.svar[0]!.dokument;
    const aksept = u.spor.frist.enigheterOmEldreSvar[0]!.holder;
    expect(del(u, svar, 'frist').tilstand).toBeNull();
    expect(del(u, svar, 'frist').godtattI).toBe(aksept);
    expect(del(u, aksept, 'frist')).toEqual({ ...UTEN, tilstand: null, godtar: svar });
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
    expect(del(u, u.bortfalt.frist.gjeldendeKrav!.dokument, 'frist').tilstand).toBeNull();
    expect(del(u, u.bortfalt.frist.gjeldendeSvar!.dokument, 'frist').tilstand).toBeNull();
  });

  it('en aksept lagt til som begge sider har registrert, står i raden tråden viser, med relasjonene dit (OV-U132, KA-U1, funn fra Codex i #2636)', () => {
    const s = sakMedKrav();
    const forholdet = svar('forhold', s.krav('forhold'), {
      resultat: 'godkjent',
      grunnlag_varslet_i_tide: true,
    });
    const vederlaget = svar('vederlag', s.krav('vederlag'), VEDERLAG_DELVIS[0], VEDERLAG_DELVIS[1]);
    s.send('BH', { type: 'brev', svar: [forholdet, vederlaget] });
    const svaret = s.u().spor.vederlag.gjeldendeSvar!;
    const lagtTil = { ...SOM_BREV, sendt: '2026-10-05', dokumentasjon: [randomUUID()] };
    const aksept = s.send('TE', {
      type: 'aksept',
      spor: 'vederlag',
      svar: svaret.id,
      regelversjon: KJERNE.regler.versjon,
      ...lagtTil,
    });
    const kopi = (avsender: 'TE' | undefined, samme: string) => ({
      type: 'registrert_brev',
      ...lagtTil,
      ...(avsender ? { avsender } : {}),
      spor: ['vederlag'],
      beskrivelse: 'Aksept av svaret',
      samme_korrespondanse: samme,
    });
    const bh = s.send('BH', kopi('TE', aksept.event_id));
    const te = s.send('TE', kopi(undefined, bh.event_id));
    const u = s.u();
    expect(u.sammeKorrespondanse.map((g) => g.dokument)).toEqual([te.event_id]);
    const deler = brevtraaden(u);
    expect(deler.has(aksept.event_id)).toBe(false);
    expect(del(u, te.event_id, 'vederlag')).toEqual({
      ...UTEN,
      tilstand: 'enige',
      godtar: svaret.dokument,
    });
    expect(del(u, svaret.dokument, 'vederlag').godtattI).toBe(te.event_id);
  });
});

/**
 * Datolinja sier «venter på svar» ved kravet bare når sporets betegnelse sier det samme (MM-U30,
 * #3084). Saken som inngår i en endringsordre, er lukket, og kravene venter ikke lenger på svar
 * (EO-U49 punkt 8), men de er fortsatt gjeldende krav.
 */
describe('brevtråden: kravet som venter på svar, følger sporets betegnelse (#3084)', () => {
  const venter = (u: Utledning) =>
    (['forhold', 'vederlag', 'frist'] as const).map((spor) => {
      const d = brevtraaden(u)
        .get(u.spor[spor].gjeldendeKrav!.dokument)!
        .find((x) => x.spor === spor)!;
      return [spor, betegnelse(u, spor), d.tilstand, d.venterPaaSvar];
    });

  it('kontrollsak: et gjeldende krav uten svar venter på svar i alle tre sporene, som betegnelsen', () => {
    expect(venter(sakMedKrav().u())).toEqual([
      ['forhold', 'venter_paa_svar', 'gjeldende_krav', true],
      ['vederlag', 'venter_paa_svar', 'gjeldende_krav', true],
      ['frist', 'venter_paa_svar', 'gjeldende_krav', true],
    ]);
  });

  it('EO-U49 punkt 8: i en sak som inngår i en endringsordre, er kravet gjeldende, men venter ikke på svar i noe spor', () => {
    const s = sakMedKrav();
    inngaarIEndringsordre(s);
    expect(venter(s.u())).toEqual([
      ['forhold', null, 'gjeldende_krav', false],
      ['vederlag', null, 'gjeldende_krav', false],
      ['frist', null, 'gjeldende_krav', false],
    ]);
  });
});
