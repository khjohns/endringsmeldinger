/**
 * Bare en endringsordre sperrer saken (OV-U144, OV-U146, #3324). ID-ene er radene i tabellen SL i
 * `docs/vedtaksregister/vurdering-tabeller-til-vedtakene-2026-12-23.md`.
 */

import { describe, expect, it } from 'vitest';
import { regnUtSvar } from '../frosset/utregning.ts';
import { paaberopelsenErTrukket } from '../utledning/bortfallet.ts';
import { avsluttetAvTe, kanInngaaIEo, venterPaaSvar } from '../utledning/predikater.ts';
import { KJERNE } from '../versjon.ts';
import { type Data, PAABEROPELSE, sak, sakMedKrav, svar, tilbud } from './brevsak.ts';

type Sak = ReturnType<typeof sak>;

const vederlagskravet = (beloep: number): Data => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: tilbud(beloep),
});

const svaretPaaForholdet = (s: Sak, resultat: 'avslaatt' | 'godkjent') => {
  const { gjeldendeKrav: krav } = s.u().spor.forhold;
  const v = { resultat, grunnlag_varslet_i_tide: true };
  return svar(
    'forhold',
    krav!.id,
    v,
    regnUtSvar('forhold', v, { krav: krav!, paaberopelse: krav }, KJERNE.regler)
  );
};

/** Vederlagskravet på 125 000 kr og fristkravet er sendt, og avslaget på forholdet er godtatt. */
function medGodtattAvslag(): Sak {
  const s = sakMedKrav();
  s.send('BH', { type: 'brev', svar: [svaretPaaForholdet(s, 'avslaatt')] });
  s.send('TE', {
    type: 'aksept',
    spor: 'forhold',
    svar: s.u().spor.forhold.gjeldendeSvar!.id,
    regelversjon: KJERNE.regler.versjon,
  });
  expect(avsluttetAvTe(s.u()), 'forutsetning: saken er avsluttet').toBe(true);
  return s;
}

describe('saken tas opp igjen etter et godtatt avslag eller et trekk (OV-U144)', () => {
  it('SL-01, SL-05: forholdet påberopes på nytt i samme sak, og bare det nye kravet gjelder', () => {
    const s = medGodtattAvslag();
    expect(s.avvist('TE', vederlagskravet(300000)), 'før påberopelsen').toBe('FORHOLD_AVVIST');
    s.send('TE', PAABEROPELSE);
    expect(s.u().spor.vederlag.gjeldendeKrav, 'kravet på 125 000 kr gjelder ikke igjen').toBeNull();
    s.send('TE', vederlagskravet(300000));
    const u = s.u();
    expect(u.forstaatt, JSON.stringify(u.begrensninger)).toBe(true);
    expect(avsluttetAvTe(u)).toBe(false);
    expect(u.spor.forhold.krav).toHaveLength(1);
    expect(u.spor.vederlag.krav).toHaveLength(1);
    expect([venterPaaSvar(u, 'forhold'), venterPaaSvar(u, 'vederlag')]).toEqual([true, true]);
  });

  it('SL-04: en trukket påberopelse kan påberopes på nytt i saken', () => {
    const s = sakMedKrav();
    s.send('TE', { type: 'trekk', spor: 'forhold' });
    expect(paaberopelsenErTrukket(s.u())).toBe(true);
    s.send('TE', PAABEROPELSE);
    const u = s.u();
    expect(u.forstaatt, JSON.stringify(u.begrensninger)).toBe(true);
    expect([paaberopelsenErTrukket(u), venterPaaSvar(u, 'forhold')]).toEqual([false, true]);
  });

  it('SL-13, SL-14: byggherren godkjenner forholdet, så saken er åpen og kan tas med i en endringsordre, og kravene gjelder ikke igjen', () => {
    const s = medGodtattAvslag();
    expect(kanInngaaIEo(s.u()), 'SL-14: mens saken er avsluttet').toBe(false);
    const { gjeldendeSvar } = s.u().spor.forhold;
    s.send('BH', {
      type: 'revisjon',
      erstatter: gjeldendeSvar!.id,
      svar: svaretPaaForholdet(s, 'godkjent'),
    });
    const u = s.u();
    expect([avsluttetAvTe(u), kanInngaaIEo(u)]).toEqual([false, true]);
    expect([u.spor.vederlag.gjeldendeKrav, u.spor.frist.gjeldendeKrav]).toEqual([null, null]);
    expect(s.avvist('TE', vederlagskravet(300000))).toBeNull();
  });

  it('SL-19: etter trekket av hele vederlagskravet sendes et nytt krav uten at forholdet påberopes på nytt', () => {
    const s = sakMedKrav();
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    expect(s.u().spor.vederlag.gjeldendeKrav).toBeNull();
    s.send('TE', vederlagskravet(250000));
    const u = s.u();
    expect(u.forstaatt, JSON.stringify(u.begrensninger)).toBe(true);
    expect(u.spor.vederlag.krav).toHaveLength(1);
    expect(u.spor.frist.krav, 'fristkravet står').toHaveLength(1);
  });

  it('SL-26: en trukket påberopelse er ikke noe å svare på', () => {
    const s = sakMedKrav();
    const brevet = { type: 'brev', svar: [svaretPaaForholdet(s, 'godkjent')] };
    expect(s.avvist('BH', brevet), 'kontrollsak: før trekket').toBeNull();
    s.send('TE', { type: 'trekk', spor: 'forhold' });
    expect(s.avvist('BH', brevet)).toBe('KRAV_TRUKKET');
  });
});
