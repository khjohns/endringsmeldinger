/**
 * Den særskilte vederlagsjusteringen som vanlige kravposter (OV-U152, OV-U115 punkt 19–21, #3560):
 * flere i samme krav, med hver sin oppgjørsform og hvert sitt svar.
 */

import { describe, expect, it } from 'vitest';
import { beloepeneILeddene, kravposterI } from '../spor/vederlag/format.ts';
import { type Data, PAABEROPELSE, sak, vederlagskrav, vederlagssvar } from './brevsak.ts';
import type { Kravpost } from '../typer.ts';
import { KJERNE } from '../versjon.ts';

const saerskilt = (beskrivelse: string, form: Data): Data => ({
  beskrivelse,
  saerskilt: 'produktivitet',
  ...form,
});
const fast = (beloep: number) => ({ oppgjoersform: 'tilbud', beloep });
const BETONG = saerskilt('Betongarbeid', fast(120000));
const ARMERING = saerskilt('Armeringsarbeid', fast(80000));
const JUSTERTE = { oppgjoersform: 'enhetspriser', justert: true, enhetspris: '100 kr per enhet' };

const medKrav = (...kravposter: Data[]) => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', vederlagskrav(kravposter));
  return s;
};
type Sak = ReturnType<typeof medKrav>;
const svarer = (s: Sak, poster: Record<string, Data>): Data => ({
  type: 'brev',
  svar: [vederlagssvar(s, poster)],
});
const GODKJENT = { aksepterer: true, vurdering: 'godkjent', saerskilt_varslet_i_tide: true };
const AVSLAATT = { ...GODKJENT, vurdering: 'avslaatt' };
const lagene = (s: Sak) => {
  const { gjeldendeKrav, gjeldendeSvar } = s.u().spor.vederlag;
  const alle = beloepeneILeddene(gjeldendeSvar!.utregning);
  return kravposterI(gjeldendeKrav!).map((p) => alle.get(p.id));
};

describe('flere særskilte kravposter (OV-U152)', () => {
  it('byggherren godkjenner armeringen og avslår betongen', () => {
    const s = medKrav(BETONG, ARMERING);
    s.send('BH', svarer(s, { P1: AVSLAATT, P2: GODKJENT }));
    expect(lagene(s)).toEqual([[0], [80000]]);
  });

  it('innsigelsen etter punkt 34.1.3 begrenser bare kravposten den gjelder', () => {
    const s = medKrav(BETONG, ARMERING);
    const forSent = { ...GODKJENT, saerskilt_varslet_i_tide: false, begrenset_beloep: 30000 };
    s.send('BH', svarer(s, { P1: forSent, P2: GODKJENT }));
    expect(lagene(s)).toEqual([[30000, 120000], [80000]]);
    const { gjeldendeSvar, enighet } = s.u().spor.vederlag;
    expect(enighet).toBeNull();
    s.send('TE', {
      type: 'aksept',
      spor: 'vederlag',
      svar: gjeldendeSvar!.id,
      regelversjon: KJERNE.regler.versjon,
    });
    expect(s.u().spor.vederlag.enighet!.grunnlag.utfall.beloep).toBe(110000);
  });

  it('innsigelsen kan ha hvert sitt beløp for hver kravpost', () => {
    const s = medKrav(BETONG, ARMERING);
    const forSent = (beloep: number) => ({
      ...GODKJENT,
      saerskilt_varslet_i_tide: false,
      begrenset_beloep: beloep,
    });
    s.send('BH', svarer(s, { P1: forSent(30000), P2: forSent(0) }));
    expect(lagene(s)).toEqual([
      [30000, 120000],
      [0, 80000],
    ]);
  });

  it('innsigelsen kan også gjøres mot en kravpost som ikke er krevd særskilt (VS-U167)', () => {
    const forSent = { ...GODKJENT, saerskilt_varslet_i_tide: false, begrenset_beloep: 0 };
    const vanlig = medKrav({ beskrivelse: 'Betongarbeid', ...fast(120000) });
    vanlig.send('BH', svarer(vanlig, { P1: forSent }));
    expect(lagene(vanlig)).toEqual([[0, 120000]]);
    expect(vanlig.u().spor.vederlag.enighet).toBeNull();
    const s = medKrav(BETONG);
    expect(s.avvist('BH', svarer(s, { P1: forSent }))).toBeNull();
  });
});

describe('oppgjørsformen for en særskilt kravpost (OV-U115 punkt 19 og 20)', () => {
  it('justerte enhetspriser godtas, med justeringen som for andre kravposter', () => {
    const s = medKrav(saerskilt('Betongarbeid', JUSTERTE), ARMERING);
    const post = {
      aksepterer: true,
      godtar_justering: true,
      saerskilt_varslet_i_tide: true,
      varslet_i_tide: true,
    };
    s.send('BH', svarer(s, { P1: post, P2: GODKJENT }));
    expect(s.u().spor.vederlag.enighet).not.toBeNull();
  });

  it('fast sum kan ikke være justert, og enhetspriser kan', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const krav = (form: Data) => vederlagskrav([saerskilt('Betongarbeid', form)]);
    expect(s.avvist('TE', krav({ ...fast(120000), justert: true }))).toBe('UGYLDIG_FORM');
    expect(s.avvist('TE', krav(JUSTERTE))).toBeNull();
  });
});

describe('en ny versjon av kravet (OV-U115 punkt 21)', () => {
  const sammeVarsel = (post: Data, { id, varsler }: Kravpost) => ({
    ...post,
    id,
    varsler: varsler!.map((v) => ({ hjemmel: v.hjemmel, varsel: v.id })),
  });
  const ny = (s: Sak, trekk: boolean) => {
    const [p1, p2] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    return vederlagskrav([sammeVarsel(BETONG, p1!)], trekk ? { trekker: [p2!.id] } : {});
  };

  it('trekker en særskilt kravpost uttrykkelig, og kan ta den med igjen', () => {
    const s = medKrav(BETONG, ARMERING);
    const [, p2] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    expect(s.avvist('TE', ny(s, false))).toBe('KRAVPOSTENE');
    s.send('TE', ny(s, true));
    const [p1] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    s.send('TE', vederlagskrav([sammeVarsel(BETONG, p1!), sammeVarsel(ARMERING, p2!)]));
    const naa = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    expect(naa.map((p) => p.betegnelse)).toEqual(['P1', 'P2']);
  });
});
