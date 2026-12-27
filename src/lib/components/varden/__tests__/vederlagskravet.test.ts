/**
 * Kommandoen for TEs krav om vederlagsjustering (BF-14), uten visningen. Kilden for hver
 * forventning står i testnavnet.
 */

import { describe, expect, it } from 'vitest';
import type { Kravpost } from '#kjerne/typer.ts';
import type { ValgbartIVederlaget, VarselvalgForKravposten } from '#lib/kjernesak/vederlagskrav.ts';
import {
  DETTE_KRAVET,
  fordelingenPaaPns,
  manglerIKravet,
  nyKravpost,
  startvalg,
  summene,
  vederlagskravet,
  type Kravpostvalg,
  type Kravvalg,
} from '../vederlagskrav';

function valg(): Kravvalg {
  const v: Kravvalg = { bygger: null, poster: [], forbehold: '', nye: 0 };
  const p1 = nyKravpost(v);
  Object.assign(p1, { beskrivelse: ' Omlegging ', form: 'tilbud', beloep: '210 000', pns: '31' });
  const p2 = nyKravpost(v);
  Object.assign(p2, {
    beskrivelse: 'Graving',
    form: 'regningsarbeid',
    overslag: '150 000',
    beloep: '999',
    pns: '21',
  });
  v.poster = [p1, p2];
  return v;
}

/** Varselvalget etter punkt 34.4 når saken har varslene `ider`, der `bruktAv` er postene som bygger på dem. */
const valget = (ider: string[] = [], bruktAv: string[] = []): VarselvalgForKravposten => ({
  hjemmel: '34.4',
  maaVelges: ider.length > 0,
  varslene: ider.map((varsel) => ({ valg: { varsel }, bruktAv }) as unknown as ValgbartIVederlaget),
});
const SENDES = '2026-10-16';

describe('vederlagskravet', () => {
  it('sender bare feltene oppgjørsformen har: beløp ved fast sum, overslag ved regningsarbeid (KA-U66, OV-U115 punkt 19)', () => {
    const k = vederlagskravet(valg(), [[], [valget()]]);
    expect(k.innhold.kravposter).toEqual([
      { beskrivelse: 'Omlegging', oppgjoersform: 'tilbud', beloep: 210000, pns: '31' },
      {
        beskrivelse: 'Graving',
        oppgjoersform: 'regningsarbeid',
        kostnadsoverslag: 150000,
        pns: '21',
        varsler: [{ hjemmel: '34.4', kravet: true }],
      },
    ]);
  });

  it('sender forbeholdet i feltet «forbehold», ikke som utdypningen for hele kravet (LV-U74)', () => {
    const v = { ...valg(), forbehold: ' Forutsetter dagtid. ' };
    const k = vederlagskravet(v, []) as Record<string, unknown>;
    expect(k.forbehold).toBe('Forutsetter dagtid.');
    expect(k).not.toHaveProperty('utdypning');
    expect(vederlagskravet(valg(), []), 'kontrollsak').not.toHaveProperty('forbehold');
  });

  describe('varslene kravposten bygger på (VS-U146 punkt 9)', () => {
    const sendt = (v: Kravvalg, x?: VarselvalgForKravposten) =>
      vederlagskravet(v, [[], x ? [x] : []]).innhold.kravposter[1].varsler;
    const mangler = (v: Kravvalg, x: VarselvalgForKravposten) =>
      manglerIKravet(v, [[], [x]], 'k', () => 'P2', SENDES).map((m) => m.felt);
    const feltet = (v: Kravvalg) => `k-varsel-${v.poster[1].noekkel}-34.4`;

    it('sender varslene bare for en post som trenger et varsel, også når posten har et valg fra før', () => {
      const v = valg();
      v.poster[1].varsler = { '34.4': ['v1'] };
      expect(sendt(v, valget(['v1']))).toEqual([{ hjemmel: '34.4', varsel: 'v1' }]);
      expect(sendt(v)).toBeUndefined();
    });

    it('en post fra forrige krav har varselet den bygger på, krysset av', () => {
      const v = valg();
      v.poster[1].id = 'k2';
      expect(sendt(v, valget(['v1'], ['k2']))).toEqual([{ hjemmel: '34.4', varsel: 'v1' }]);
      expect(mangler(v, valget(['v1'], ['k2']))).toEqual([]);
    });

    it('for en ny post er ingenting forhåndsvalgt når saken har ett varsel, og valget mangler', () => {
      const v = valg();
      expect(sendt(v, valget(['v1']))).toBeUndefined();
      expect(mangler(v, valget(['v1']))).toEqual([feltet(v)]);
    });

    it('med to varsler er ingen forhåndsvalgt, og valget mangler', () => {
      const v = valg();
      expect(sendt(v, valget(['v1', 'v2']))).toBeUndefined();
      expect(mangler(v, valget(['v1', 'v2']))).toEqual([feltet(v)]);
      v.poster[1].varsler = { '34.4': ['v2'] };
      expect(sendt(v, valget(['v1', 'v2']))).toEqual([{ hjemmel: '34.4', varsel: 'v2' }]);
      expect(mangler(v, valget(['v1', 'v2']))).toEqual([]);
    });

    it('«Dette brevet» sender at kravet er varselet for posten, alene eller sammen med et varsel i saken', () => {
      const v = valg();
      v.poster[1].varsler = { '34.4': [DETTE_KRAVET] };
      expect(sendt(v, valget(['v1']))).toEqual([{ hjemmel: '34.4', kravet: true }]);
      v.poster[1].varsler = { '34.4': ['v1', DETTE_KRAVET] };
      expect(sendt(v, valget(['v1']))).toEqual([
        { hjemmel: '34.4', varsel: 'v1' },
        { hjemmel: '34.4', kravet: true },
      ]);
    });

    it('et varsel valgt før som ikke lenger kan velges, gjelder ikke, og valget mangler', () => {
      const v = valg();
      v.poster[1].varsler = { '34.4': ['borte'] };
      expect(sendt(v, valget(['v1']))).toBeUndefined();
      expect(mangler(v, valget(['v1']))).toEqual([feltet(v)]);
    });

    it('uten varsler i saken er kravet selv varselet, uten at noe velges (kontrollsak)', () => {
      expect(sendt(valg(), valget())).toEqual([{ hjemmel: '34.4', kravet: true }]);
      expect(mangler(valg(), valget())).toEqual([]);
    });
  });

  it('summerer de faste beløpene for seg og anslagene for seg, også per PNS (U-3, U-5)', () => {
    const v = medSaerskilt({ form: 'tilbud', beloep: '40 000' });
    expect(summene(v)).toEqual({ faste: 250000, anslag: 150000 });
    // OV-U106: posten etter en beregningsregel har anslaget som opplysning, ikke et krevd beløp.
    const etterRegel = medSaerskilt({ form: 'enhetspriser', beloep: '40 000', anslag: '30 000' });
    expect(summene(etterRegel)).toEqual({ faste: 210000, anslag: 180000 });
    expect(fordelingenPaaPns(etterRegel)).toEqual([
      { pns: '21', faste: 0, anslag: 150000 },
      { pns: '31', faste: 210000, anslag: 0 },
    ]);
  });

  it('en trukket post sendes som trekk og ikke som kravpost (KA-U56)', () => {
    const v = valg();
    Object.assign(v.poster[0], { id: 'k1', betegnelse: 'P1', trukket: true });
    const k = vederlagskravet(v, [[valget()]]);
    expect(k.innhold.trekker).toEqual(['k1']);
    expect(k.innhold.kravposter.map((p) => p.beskrivelse)).toEqual(['Graving']);
  });
});

/** Utkastet med de to kravpostene og en særskilt vederlagsjustering (OV-U152). */
function medSaerskilt(post: Partial<Kravpostvalg>): Kravvalg {
  const v = valg();
  v.poster.push(
    Object.assign(nyKravpost(v, 'produktivitet'), { beskrivelse: 'Nedsatt produktivitet', ...post })
  );
  return v;
}

describe('trekket av den særskilte vederlagsjusteringen (KA-U83, OV-U152)', () => {
  const fraForrige = { id: 'k3', form: 'tilbud' as const, beloep: '40 000' };

  it('kravet trekker posten når TE har trukket den, og ellers ikke (kontrollsak)', () => {
    const { innhold } = vederlagskravet(medSaerskilt({ ...fraForrige, trukket: true }), []);
    expect(innhold.trekker).toEqual(['k3']);
    expect(innhold.kravposter).toHaveLength(2);
    expect(vederlagskravet(medSaerskilt(fraForrige), []).innhold).not.toHaveProperty('trekker');
  });

  it('tar TE med posten igjen, trekkes den ikke', () => {
    const v = medSaerskilt({ ...fraForrige, trukket: true });
    v.poster[2].trukket = false;
    const { innhold } = vederlagskravet(v, []);
    expect(innhold).not.toHaveProperty('trekker');
    expect(innhold.kravposter[2]).toMatchObject({ id: 'k3', saerskilt: 'produktivitet' });
  });
});

describe('oppgjørsformen for den særskilte vederlagsjusteringen (OV-U106, OV-U107, OV-U152)', () => {
  const posten = (v: Kravvalg) => vederlagskravet(v, []).innhold.kravposter.at(-1);
  const FELLES = { beskrivelse: 'Nedsatt produktivitet', saerskilt: 'produktivitet' };

  it('sender bare feltet oppgjørsformen har: beløp ved fast sum, anslag ved enhetspriser, overslag ved regningsarbeid', () => {
    const tekstene = { beloep: '40 000', anslag: '30 000', overslag: '20 000' };
    expect(posten(medSaerskilt({ ...tekstene, form: 'tilbud' }))).toEqual({
      ...FELLES,
      oppgjoersform: 'tilbud',
      beloep: 40000,
    });
    expect(posten(medSaerskilt({ ...tekstene, form: 'enhetspriser' }))).toEqual({
      ...FELLES,
      oppgjoersform: 'enhetspriser',
      anslag: 30000,
    });
    expect(posten(medSaerskilt({ ...tekstene, form: 'regningsarbeid' }))).toEqual({
      ...FELLES,
      oppgjoersform: 'regningsarbeid',
      kostnadsoverslag: 20000,
    });
  });

  it('oppgjørsformen er påkrevd, beløpet bare ved fast sum, og enhetsprisen bare når prisene er justert (OV-U106, KA-U72, VS-U136)', () => {
    const felt = (post: Partial<Kravpostvalg>) =>
      manglerIKravet(medSaerskilt(post), [], 'k', () => 'P', SENDES).map((m) => m.felt);
    expect(felt({})).toEqual(['k-form-ny-3']);
    expect(felt({ form: 'tilbud' })).toEqual(['k-beloep-ny-3']);
    expect(felt({ form: 'enhetspriser', justert: false })).toEqual([]);
    expect(felt({ form: 'enhetspriser', justert: true })).toEqual(['k-enhetspris-ny-3']);
    expect(felt({ form: 'regningsarbeid', overslag: '0' })).toEqual(['k-overslag-ny-3']);
  });

  it('skjemaet åpner posten fra forrige versjon med oppgjørsformen den hadde, så en post etter en beregningsregel ikke blir et tilbud (funn 2 i #2667)', () => {
    const post = {
      ...FELLES,
      id: 'k1',
      betegnelse: 'P1',
      oppgjoersform: 'regningsarbeid',
      kostnadsoverslag: 20000,
    } as Kravpost;
    const krav = { innhold: { kravposter: [post] } };
    const u = { spor: { vederlag: { gjeldendeKrav: krav } } } as unknown as Parameters<
      typeof startvalg
    >[0];
    const v = startvalg(u);
    expect(v.poster).toMatchObject([{ form: 'regningsarbeid', beloep: '', anslag: '' }]);
    expect(v.poster[0].overslag.replace(/\s/g, '')).toBe('20000');
    expect(posten(v)).toEqual({
      ...FELLES,
      id: 'k1',
      oppgjoersform: 'regningsarbeid',
      kostnadsoverslag: 20000,
    });
  });
});
