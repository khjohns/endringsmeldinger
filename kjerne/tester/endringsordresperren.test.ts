/**
 * KOE-saken som inngår i en endringsordre byggherren har sendt i en EO-sak (#2999, del 1a).
 * Kjernen leser henvisningsraden fra EO-saken (#2998) og lukker saken: krav, svar, aksept og
 * trekk avvises, og innlegg og dokumentasjon tas imot (EO-U49 punkt 9 og 12). Sperren leser
 * henvisningen, ikke merket (beslutningsdelen i EO-U49, EO-U13). Kravene teller ikke i
 * nøkkeltallene (MM-U38). Forlengelsene fra endringsordren (EO-U41) kommer med postene i del 2.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { regnUtSvar } from '../frosset/utregning.ts';
import { henvisningsrad } from '../kommandoer/henvisning.ts';
import { kanInngaaIEo } from '../spor/forhold/utledning.ts';
import { sporetErLukket, venterPaaSvar } from '../utledning/predikater.ts';
import { avsluttetAvTe, kravetStaar } from '../utledning/visning.ts';
import type { Journalrad } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import { medKravpostIder } from './klient.ts';
import {
  type Data,
  FRIST_FULLT,
  SAK,
  VEDERLAG_DELVIS,
  medFristen,
  sak,
  sakMedKrav,
  svar,
  tilbud,
} from './brevsak.ts';

type Sak = ReturnType<typeof sak>;
type Sporet = 'forhold' | 'vederlag' | 'frist';

const EO_SAK = '6f0c1b7e-2d4a-4c1e-9b8a-3e5f7a9c1d20';
const EO_BREV = '0a7d3c2b-5e6f-4a1b-8c9d-2e3f4a5b6c7d';
const ANNEN_EO_SAK = '9b2e4d6f-1a3c-4e5b-8d7f-0c2e4a6b8d10';
const GODKJENT = { resultat: 'godkjent', grunnlag_varslet_i_tide: true };

const utregnet = (s: Sak, spor: Sporet, v: Data) => {
  const u = s.u();
  const krav = u.spor[spor].gjeldendeKrav!;
  const paaberopelse = u.spor.forhold.gjeldendeKrav;
  v = medKravpostIder(v, krav);
  return svar(
    spor,
    krav.id,
    v,
    regnUtSvar(spor, medFristen(v), { krav, paaberopelse }, KJERNE.regler)
  );
};

/** Henvisningsraden EO-saken skriver i KOE-saken når endringsordren sendes (#2998). */
function inngaarIEndringsordre(s: Sak, fraSak = EO_SAK): Journalrad {
  const rad = henvisningsrad(
    {
      sakId: SAK,
      versjon: s.journal.at(-1)!.versjon,
      eventId: randomUUID(),
      tidspunkt: new Date('2026-10-20T10:00:00Z'),
      aktoerId: 'bh',
      part: 'BH',
      teamId: null,
    },
    { art: 'inngaar_i_endringsordre', fraSak, fraHendelse: EO_BREV },
    KJERNE
  );
  s.journal.push(rad);
  return rad;
}

/**
 * Saken med krav i alle tre sporene. Byggherren svarer på vederlag og frist og godkjenner fristen
 * fullt, uten å svare på forholdet.
 */
function besvartSak(): Sak {
  const s = sakMedKrav();
  s.send('BH', {
    type: 'brev',
    svar: [utregnet(s, 'vederlag', VEDERLAG_DELVIS[0]), utregnet(s, 'frist', FRIST_FULLT[0])],
  });
  return s;
}

const handlingene = (s: Sak): [string, 'TE' | 'BH', Data][] => {
  const u = s.u();
  return [
    ['et nytt vederlagskrav', 'TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(90000) }],
    ['svaret på forholdet', 'BH', { type: 'brev', svar: [utregnet(s, 'forhold', GODKJENT)] }],
    [
      'aksepten av svaret på vederlaget',
      'TE',
      {
        type: 'aksept',
        spor: 'vederlag',
        svar: u.spor.vederlag.gjeldendeSvar!.id,
        regelversjon: KJERNE.regler.versjon,
      },
    ],
    ['trekket av fristkravet', 'TE', { type: 'trekk', spor: 'frist' }],
  ];
};

describe('KOE-saken som inngår i en sendt endringsordre (EO-U49 punkt 9 og 12, #2999)', () => {
  it('leser henvisningsraden: saken er forstått, inngår i endringsordren og er lukket', () => {
    const s = besvartSak();
    const rad = inngaarIEndringsordre(s);
    const u = s.u();
    expect(u.forstaatt).toBe(true);
    expect(u.inngaarIEndringsordre).toEqual({
      sak: EO_SAK,
      hendelse: EO_BREV,
      henvisning: rad.event_id,
    });
    expect(sporetErLukket(u)).toBe(true);
    // EO-U49 punkt 9: det er byggherrens endringsordre som lukker, ikke totalentreprenøren.
    expect(avsluttetAvTe(u)).toBe(false);
  });

  it('kontrollsak: uten henvisningsraden er saken åpen og kan tas med i en endringsordre', () => {
    const u = besvartSak().u();
    expect(u.inngaarIEndringsordre).toBeNull();
    expect(sporetErLukket(u)).toBe(false);
    expect(kanInngaaIEo(u)).toBe(true);
    expect(venterPaaSvar(u, 'forhold')).toBe(true);
  });

  it('MM-U38: kravene i en sak som inngår i en sendt endringsordre, står ikke og teller ikke i nøkkeltallene', () => {
    const s = besvartSak();
    expect(kravetStaar(s.u(), 'vederlag'), 'kontrollsak: før endringsordren').toBe(true);
    inngaarIEndringsordre(s);
    expect(kravetStaar(s.u(), 'vederlag')).toBe(false);
    expect(kravetStaar(s.u(), 'frist')).toBe(false);
  });

  it('EO-U49 punkt 7 og 8: saken kan ikke tas med i en ny endringsordre, og forholdet venter ikke lenger på svar', () => {
    const s = besvartSak();
    inngaarIEndringsordre(s);
    expect(kanInngaaIEo(s.u())).toBe(false);
    expect(venterPaaSvar(s.u(), 'forhold')).toBe(false);
  });

  it('EO-U49 punkt 12: krav, svar, aksept og trekk avvises med INNGAAR_I_ENDRINGSORDRE', () => {
    const s = besvartSak();
    const handlinger = handlingene(s);
    for (const [hva, part, kommando] of handlinger)
      expect(
        s.avvisning(part, kommando),
        `kontrollsak: ${hva} godtas før endringsordren`
      ).toBeNull();
    inngaarIEndringsordre(s);
    for (const [hva, part, kommando] of handlinger)
      expect(s.avvisning(part, kommando)?.regel, hva).toBe('INNGAAR_I_ENDRINGSORDRE');
  });

  it('EO-U49 punkt 12: innlegg fra begge parter og registrering som dokumentasjon tas imot etter endringsordren', () => {
    const s = besvartSak();
    const brev = s.journal.at(-1)!.event_id;
    inngaarIEndringsordre(s);
    const innlegg = {
      type: 'innlegg',
      gjelder: brev,
      tittel: 'Om endringsordren',
      utdypning: 'Tekst.',
    };
    s.send('TE', innlegg);
    s.send('BH', innlegg);
    expect(s.u().forstaatt).toBe(true);
    expect(sporetErLukket(s.u())).toBe(true);
  });

  it('EO-U49 punkt 12: en aksept lagt til etter endringsordren står uten virkning, og saken er forstått (MM-U43 punkt 9)', () => {
    const s = besvartSak();
    const svaret = s.u().spor.vederlag.gjeldendeSvar!.id;
    const aksept = () => ({
      utsagn: [
        { id: randomUUID(), art: 'aksept', gjelder: svaret, regelversjon: KJERNE.regler.versjon },
      ],
      opplysninger: [{ id: randomUUID(), hva: 'sendt', dato: '2026-10-21' }],
      ...SOM_BREV,
    });
    inngaarIEndringsordre(s);
    s.rad('TE', aksept());
    const u = s.u();
    expect(u.forstaatt).toBe(true);
    expect(u.spor.vederlag.enighet).toBeNull();
    expect(u.utenVirkning.map((x) => x.grunn)).toEqual([
      'aksept etter at saken inngår i en endringsordre byggherren har sendt (EO-U49 punkt 12)',
    ]);
  });

  it('kontrollsak: den samme aksepten lagt til uten endringsordren gir enighet', () => {
    const s = besvartSak();
    const svaret = s.u().spor.vederlag.gjeldendeSvar!.id;
    s.rad('TE', {
      utsagn: [
        { id: randomUUID(), art: 'aksept', gjelder: svaret, regelversjon: KJERNE.regler.versjon },
      ],
      opplysninger: [{ id: randomUUID(), hva: 'sendt', dato: '2026-10-21' }],
      ...SOM_BREV,
    });
    expect(s.u().spor.vederlag.enighet).not.toBeNull();
  });

  it('EO-U49 punkt 7: en andre henvisning til en endringsordre gjør saken ikke forstått (MM-U2)', () => {
    const s = besvartSak();
    inngaarIEndringsordre(s);
    const andre = inngaarIEndringsordre(s, ANNEN_EO_SAK);
    const u = s.u();
    expect(u.forstaatt).toBe(false);
    expect(u.begrensninger).toContainEqual({
      hendelse: andre.event_id,
      grunn: `saken inngår alt i endringsordren i saken ${EO_SAK}`,
    });
  });

  it('EO-U49 punkt 10: godkjenningen av grunnlaget som er en endringsordre etter punkt 32.3 første ledd a, lukker ikke saken', () => {
    const s = sakMedKrav();
    s.send('BH', { type: 'brev', svar: [utregnet(s, 'forhold', GODKJENT)] });
    const u = s.u();
    expect(u.endringsordre, 'forutsetning: godkjenningen er en endringsordre').toBe('ja');
    expect(u.inngaarIEndringsordre).toBeNull();
    expect(sporetErLukket(u)).toBe(false);
    expect(s.avvisning('TE', { type: 'trekk', spor: 'frist' })).toBeNull();
  });
});
