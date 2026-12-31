/**
 * Kommandoene kjernen avviser: en vurdering uten standpunkt, et ukjent felt i vurderingene,
 * svaret på kravpostene i kommandoen, påberopelsene som ikke er bygget, og et svar eller et
 * trekk i et spor uten krav.
 * Saken i minnet er `sak()` i `brevsak.ts`.
 */

import { describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { lesJournal } from '../format/leser.ts';
import { KJERNE } from '../versjon.ts';
import { medP1 } from './klient.ts';
import {
  type Data,
  FRIST_FULLT,
  PAABEROPELSE,
  VEDERLAG_DELVIS,
  sak,
  sakMedKrav,
  svar,
  vederlagskrav,
  vederlagssvar,
} from './brevsak.ts';

/**
 * #304, MM-U2: en vurdering kjernen ennå ikke har et standpunkt for, avvises og forenkles
 * ikke. Kontrollsaken er samme svar uten vurderingen.
 */
describe('en vurdering kjernen ikke har et standpunkt for, avvises', () => {
  const brev = (...svar: Data[]) => ({ type: 'brev', svar });

  it.each([
    [
      'vederlag',
      'tilbakeholdelse etter § 30.2',
      { ...VEDERLAG_DELVIS[0], hold_tilbake: true },
      VEDERLAG_DELVIS[1],
    ],
    [
      'vederlag',
      'tilbakeholdelse etter § 30.2 med en verdi som ikke er boolsk',
      { ...VEDERLAG_DELVIS[0], hold_tilbake: 'ja' },
      VEDERLAG_DELVIS[1],
    ],
  ] as [string, string, Data, Data][])('%s: %s', (spor, _n, vurderinger, resultat) => {
    const s = sakMedKrav();
    expect(s.avvist('BH', brev(svar(spor, s.krav(spor as 'frist'), vurderinger, resultat)))).toBe(
      'VURDERING_UTENFOR_KJERNEN'
    );
    const uten = Object.fromEntries(
      Object.entries(vurderinger).filter(([k]) => k !== 'hold_tilbake')
    );
    expect(s.avvist('BH', brev(svar(spor, s.krav(spor as 'frist'), uten, resultat)))).toBeNull();
  });
});

const rigg = { beskrivelse: 'Forlenget byggetid', saerskilt: 'rigg_og_drift', beloep: 20000 };

describe('svaret på rigg og drift etter punkt 34.1.3 (VS-U146 V6, VS-U165, MM-U43)', () => {
  it.each([true, false, null])('avviser det gamle feltet rigg_varslet_i_tide med %s', (verdi) => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', vederlagskrav([rigg]));
    const gyldig = vederlagssvar(s, {
      P1: {
        vurdering: 'godkjent',
        saerskilt_varslet_i_tide: verdi ?? true,
        ...(verdi === false ? { begrenset_beloep: 12000 } : {}),
      },
    });
    const brev = (vurderinger: Data) => ({ type: 'brev', svar: [{ ...gyldig, vurderinger }] });
    expect(s.avvisning('BH', brev(gyldig.vurderinger))).toBeNull();
    const avvist = s.avvisning('BH', brev({ ...gyldig.vurderinger, rigg_varslet_i_tide: verdi }));
    expect(avvist?.regel).toBe('UGYLDIG_VURDERING');
    expect(avvist?.melding).toContain('rigg_varslet_i_tide');
  });
});

/**
 * MM-U2 (kravet i #1663): et felt i vurderingene som kjernen ikke leser, avvises og godtas ikke
 * uten virkning. Kontrollsaken er samme svar uten feltet.
 */
describe('et ukjent felt i vurderingene i svaret på vederlaget avvises (MM-U2)', () => {
  it.each([
    ['rigg_godkjent_beloep', 100],
    ['hovedkrav_varslet_i_tid', true],
    ['varsel_justert_ep_ok', false],
  ])('%s', (felt, verdi) => {
    const s = sakMedKrav();
    const brev = (v: Data) => ({
      type: 'brev',
      svar: [svar('vederlag', s.krav('vederlag'), v, VEDERLAG_DELVIS[1])],
    });
    expect(s.avvist('BH', brev({ ...VEDERLAG_DELVIS[0], [felt]: verdi }))).toBe(
      'UGYLDIG_VURDERING'
    );
    expect(s.avvist('BH', brev(VEDERLAG_DELVIS[0]))).toBeNull();
  });
});

/**
 * MM-U2 (#1732): et felt kjernen ikke leser i vurderingene i svaret på forholdet og fristen, ville
 * blitt godtatt uten virkning, så det avvises som i svaret på vederlaget. Kontrollsaken er det
 * samme svaret uten feltet.
 */
describe('et ukjent felt i vurderingene i svaret på forholdet og fristen avvises (MM-U2)', () => {
  const forholdGodkjent = { resultat: 'godkjent', grunnlag_varslet_i_tide: true };
  const brev = (...svar: Data[]) => ({ type: 'brev', svar });
  it.each([
    ['forholdet', 'grunnlag_varslet_i_tid', true],
    ['forholdet', 'hold_tilbake', false],
    ['forholdet', 'frist_varsel_ok', true],
  ])('%s: %s', (_, felt, verdi) => {
    const s = sakMedKrav();
    const brevet = (v: Data) => brev(svar('forhold', s.krav('forhold'), v));
    expect(s.avvisning('BH', brevet({ ...forholdGodkjent, [felt]: verdi }))).toMatchObject({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringContaining(`${felt}: kjernen leser ikke feltet i svaret på forholdet`),
    });
    expect(s.avvist('BH', brevet(forholdGodkjent))).toBeNull();
  });

  it.each([
    ['fristen', 'frist_varsel_ok_', true],
    ['fristen', 'godkjent_dager', 20],
    ['fristen', 'grunnlag_varslet_i_tide', true],
  ])('%s: %s', (_, felt, verdi) => {
    const s = sakMedKrav();
    const brevet = (v: Data) =>
      brev(svar('frist', s.krav('frist'), v, FRIST_FULLT[1] as unknown as Data));
    expect(s.avvisning('BH', brevet({ ...FRIST_FULLT[0], [felt]: verdi }))).toMatchObject({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringContaining(`${felt}: kjernen leser ikke feltet i svaret på fristen`),
    });
    expect(s.avvist('BH', brevet(FRIST_FULLT[0]))).toBeNull();
  });
});

/**
 * KA-U57 (c) og (d), KA-U59, OV-U23: byggherren svarer på kravpostene kravet har, hver for seg
 * og høyst én gang, og et felt kjernen ikke leser i svaret på en kravpost, avvises (MM-U2).
 */
describe('svaret på kravpostene i kommandoen (KA-U57 (c) og (d), OV-U23, MM-U2)', () => {
  const melding = (v: Data) => {
    const s = sakMedKrav();
    return s.avvisning('BH', {
      type: 'brev',
      svar: [svar('vederlag', s.krav('vederlag'), v, VEDERLAG_DELVIS[1])],
    });
  };

  it('kontrollsak: svaret på P1 godtas', () => {
    expect(melding(VEDERLAG_DELVIS[0])).toBeNull();
  });

  it.each([
    [
      'en kravpost kravet ikke har',
      { kravposter: [{ gjelder: 'P2', vurdering: 'godkjent', aksepterer: true }] },
      'kravposter: kravet har ikke kravposten «P2»',
    ],
    [
      'samme kravpost to ganger',
      {
        kravposter: [
          { gjelder: 'P1', vurdering: 'delvis', godkjent_beloep: 100000, aksepterer: true },
          { gjelder: 'P1', vurdering: 'delvis', godkjent_beloep: 100000, aksepterer: true },
        ],
      },
      'P1: er besvart mer enn én gang',
    ],
    [
      'et felt kjernen ikke leser i svaret på kravposten',
      medP1(VEDERLAG_DELVIS[0], { hold_tilbake: false }),
      'P1.hold_tilbake: kjernen leser ikke feltet i svaret på kravposten',
    ],
    [
      'kravpostene som ikke er en liste',
      { kravposter: { gjelder: 'P1', vurdering: 'godkjent' } },
      'kravposter: er ikke en liste med svar på kravpostene',
    ],
    ['ingen vurdering av kravposten', { kravposter: [] }, 'P1.vurdering: mangler'],
  ] as const)('%s avvises med UGYLDIG_VURDERING', (_, v, feil) => {
    const a = melding(v as Data);
    expect(a?.regel).toBe('UGYLDIG_VURDERING');
    expect(a?.melding).toContain(feil);
  });
});

describe('rigg og drift som kravpost (OV-U89 punkt 6 og 17, VS-U146 V6, MM-U43)', () => {
  const produktivitet = {
    beskrivelse: 'Nedsatt produktivitet',
    saerskilt: 'produktivitet',
    oppgjoersform: 'tilbud',
    beloep: 40000,
  };
  const gammelRigg = { rigg_og_drift: { beloep: 20000 } };
  const gammelProduktivitet = { produktivitet: { oppgjoersform: 'tilbud', beloep: 40000 } };

  it.each([
    ['alene', [rigg], gammelRigg],
    ['med nedsatt produktivitet', [rigg, produktivitet], { ...gammelProduktivitet, ...gammelRigg }],
    ['bare nedsatt produktivitet', [produktivitet], gammelProduktivitet],
  ] as [string, Data[], Data][])(
    'godtar kravpostene og avviser det gamle feltet saerskilt (%s)',
    (_navn, poster, saerskilt) => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      expect(s.avvisning('TE', vederlagskrav(poster, { saerskilt }))).toMatchObject({
        regel: 'UGYLDIG_FORM',
        melding: '$.innhold.saerskilt: ukjent felt',
      });
      const rad = s.send('TE', vederlagskrav(poster));
      expect(rad.data.krav).toMatchObject([{ spor: 'vederlag', kravposter: poster }]);
      expect(s.u().forstaatt).toBe(true);
    }
  );

  it('en lagret rad med det gamle feltet saerskilt er ikke forstått', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', vederlagskrav([rigg, produktivitet]));
    expect(s.u().forstaatt, 'kontrollsaken').toBe(true);
    const kravet = (s.journal.at(-1)!.data.krav as Data[])[0];
    expect(kravet).toMatchObject({ spor: 'vederlag', kravposter: [rigg, produktivitet] });
    kravet.saerskilt = { ...gammelProduktivitet, ...gammelRigg };
    expect(lesJournal(s.journal, KJERNE.leserformat).at(-1)).toMatchObject({
      art: 'ukjent',
      grunn: '$.krav[0].saerskilt: ukjent felt',
    });
    expect(s.u().forstaatt).toBe(false);
  });
});

/**
 * #2325: et svar eller et trekk i et spor der totalentreprenøren ikke har sendt et krav, avvises
 * med `INGEN_KRAV`. Kilden er raden for koden i `docs/domenetabell/regler.json`; testen
 * fastholder kjernens avvisning. Kontrollsaken er samme kommando når kravet er sendt.
 */
describe('et svar eller et trekk i et spor uten krav avvises (INGEN_KRAV)', () => {
  const meldingI = {
    forhold: 'Totalentreprenøren har ikke sendt påberopelsen av forholdet.',
    vederlag: 'Totalentreprenøren har ikke sendt kravet om vederlagsjustering.',
    frist: 'Totalentreprenøren har ikke sendt kravet om fristforlengelse.',
  };

  it('trekk av påberopelsen før den er sendt', () => {
    expect(sak().avvisning('TE', { type: 'trekk', spor: 'forhold' })).toEqual({
      regel: 'INGEN_KRAV',
      melding: meldingI.forhold,
    });
    expect(sakMedKrav().avvist('TE', { type: 'trekk', spor: 'forhold' })).toBeNull();
  });

  it.each(['vederlag', 'frist'] as const)('trekk av %s uten krav', (spor) => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    expect(s.avvisning('TE', { type: 'trekk', spor })).toEqual({
      regel: 'INGEN_KRAV',
      melding: meldingI[spor],
    });
    expect(sakMedKrav().avvist('TE', { type: 'trekk', spor })).toBeNull();
  });

  it.each([
    ['vederlag', VEDERLAG_DELVIS],
    ['frist', FRIST_FULLT],
  ] as const)('svar på %s uten krav', (spor, [vurderinger, resultat]) => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const brev = (gjelder: string) => ({
      type: 'brev',
      svar: [svar(spor, gjelder, vurderinger, resultat)],
    });
    expect(s.avvisning('BH', brev(randomUUID()))).toEqual({
      regel: 'INGEN_KRAV',
      melding: meldingI[spor],
    });
    const medKrav = sakMedKrav();
    expect(medKrav.avvist('BH', brev(medKrav.krav(spor)))).toBeNull();
  });
});
