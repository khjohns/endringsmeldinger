/**
 * Innsigelsen mot at et varsel kom for sent (samlevedtaket VS-U137, og VS-U140 for punkt 33.6.2). Hver test er
 * en rad, IM-01 til IM-76, i `docs/vedtaksregister/vurdering-tabeller-innsigelsen-2026-12-23.md`. Teksten i
 * vedtakene gjelder ved motstrid. «Lesning 1» til «lesning 6» i testnavnene er lesningene i #3415 som
 * oppdragsgiver ikke har bekreftet.
 *
 * Radene som mangler her, bygges senere:
 * - bekreftelsen når en e-post legges til (VS-U137 punkt 14 til 21): IM-20 til IM-22, IM-25 til IM-30,
 *   IM-33 til IM-37 og IM-58
 * - svar bare på varselet etter punkt 34.1.2 og 34.1.3 (VS-U138): IM-60 til IM-62
 * - et varsel som var glemt (VS-U139): IM-63 til IM-66
 * - grunnen etter punkt 34.3.3 (#3413): IM-43, IM-44 og IM-74, som bare er prøvd i fasiten her
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { regnUtSvar } from '../frosset/utregning.ts';
import { foresporselForFristsvar } from '../spor/frist/utledning.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import type { Spor } from '../typer.ts';
import {
  innsigelseneFoer,
  innsigelserUtenKravpost,
  standpunkteneTilVarslene,
  tidligereInnsigelser,
  uavklarteInnsigelser,
} from '../utledning/innsigelser.ts';
import { sakenNaa, sakenPaaDagen } from '../utledning/rettingen.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import {
  type Data,
  FRISTKRAV,
  laast,
  medFristen,
  PAABEROPELSE,
  sak,
  svar,
  utenFelt,
} from './brevsak.ts';
import {
  type Hendelse,
  type Hjemmel,
  innsigelseneEtterVedtakene,
  type Innsigelse,
} from './innsigelsesfasit.ts';
import { dagenTil, forloep, IKKE, med, somNyttSvar } from './innsigelsesforloep.ts';
import {
  idene,
  innlegget,
  kravet,
  lagtTil,
  type Sak,
  SVIKT,
  utenUtdypning,
} from './innsigelsessak.ts';

const FRISTKRAVET = utenFelt(FRISTKRAV, 'varsel');
const fristkrav = (dager: number): Data => ({
  ...FRISTKRAVET,
  innhold: { frister: [{ navn: 'Sluttfristen', dager }] },
});
const fastSum = (beloep: number): Data => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: {
    kravposter: [{ betegnelse: 'P1', beskrivelse: 'Peling', oppgjoersform: 'tilbud', beloep }],
  },
});
const produktivitet = (beloep: number): Data => ({
  type: 'krav',
  spor: 'vederlag',
  innhold: { saerskilt: { produktivitet: { oppgjoersform: 'tilbud', beloep } } },
});
const trekk = (spor: Spor): Data => ({ type: 'trekk', spor });
const FORESPORSELEN = { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2' };

/** Svaret på det gjeldende kravet i sporet, fra løsningen eller i en e-post sendt `sendt`. */
function svaret(s: Sak, spor: Spor, vurderinger: Data, sendt: string | null = null): Data {
  const u = s.u();
  const krav = u.spor[spor].gjeldendeKrav!;
  const v = spor === 'frist' ? medFristen(vurderinger) : vurderinger;
  const resultat = regnUtSvar(
    spor,
    v,
    {
      krav,
      paaberopelse: spor === 'forhold' ? krav : u.spor.forhold.gjeldendeKrav,
      staar: innsigelseneFoer(sakenPaaDagen(u, sendt), spor, krav.id),
      lagtTil: sendt !== null,
      ...(spor === 'frist' ? { foresporsel: foresporselForFristsvar(u) } : {}),
    },
    KJERNE.regler
  ) as Data;
  const brev: Data = { type: 'brev', svar: [svar(spor, krav.id, v, resultat)] };
  if (sendt === null) return somNyttSvar(s, brev, spor);
  return lagtTil(utenUtdypning(brev), sendt);
}
const svarer = (s: Sak, spor: Spor, vurderinger: Data) =>
  s.send('BH', svaret(s, spor, vurderinger)).event_id;

const vederlaget = (s: Sak, rest: Data, hoved?: boolean): Data => ({
  ...(hoved === undefined ? {} : { hovedkrav_varslet_i_tide: hoved }),
  kravposter: kravposterI(s.u().spor.vederlag.gjeldendeKrav!).map((p) => ({
    gjelder: p.id,
    vurdering: 'godkjent',
    aksepterer: true,
    ...rest,
  })),
});
const nedsattProduktivitet = (iTide: boolean): Data => ({
  hovedkrav_varslet_i_tide: true,
  produktivitet_vurdering: 'godkjent',
  produktivitet_aksepterer: true,
  produktivitet_varslet_i_tide: iTide,
  ...(iTide ? {} : { produktivitet_begrenset_beloep: 10000 }),
});
const fristen = (rest: Data): Data => ({
  frist_varsel_ok: true,
  spesifisert_krav_ok: true,
  vilkar_oppfylt: true,
  dager: 20,
  ...rest,
});

type Utfall = 'gjelder ikke' | { staar: string } | { maaTaStilling: string };
/** Hva innsigelsen etter `hjemmel` gir for et nytt svar på det gjeldende kravet i sporet. */
function utfallet(s: Sak, spor: Spor, hjemmel: Hjemmel): Utfall {
  const p = sakenNaa(s.u());
  const krav = s.u().spor[spor].gjeldendeKrav!.id;
  const etter = (alle: readonly { hjemmel: string; dokument: string }[]) =>
    alle.filter((i) => i.hjemmel === hjemmel).map((i) => i.dokument);
  const staar = etter(innsigelseneFoer(p, spor, krav));
  const maa = etter(uavklarteInnsigelser(p, spor, krav));
  expect(staar.length + maa.length, 'høyst ett utfall').toBeLessThanOrEqual(1);
  if (staar.length) return { staar: staar[0] };
  return maa.length ? { maaTaStilling: maa[0] } : 'gjelder ikke';
}

const DATOEN = (dag: string) => `${Number(dag.slice(8))}. oktober 2026`;
const teksten = (s: Sak) => laast(s.journal.at(-1)!).join(' ');

/** Bestemmelsene med ett varsel for hele kravet, med kravet, en ny versjon av det og svaret på det. */
const FELLES = {
  '32.2': {
    spor: 'forhold',
    foerst: [],
    krav: PAABEROPELSE,
    nyVersjon: { ...PAABEROPELSE, utdypning: 'Byggherren har også pålagt andre peler.' },
    svar: (_: Sak, iTide: boolean): Data => ({
      resultat: 'godkjent',
      grunnlag_varslet_i_tide: iTide,
    }),
  },
  '33.4': {
    spor: 'frist',
    foerst: [['TE', PAABEROPELSE]],
    krav: fristkrav(20),
    nyVersjon: fristkrav(25),
    svar: (_: Sak, iTide: boolean): Data => fristen({ frist_varsel_ok: iTide }),
  },
  '33.6.2': {
    spor: 'frist',
    foerst: [
      ['TE', PAABEROPELSE],
      ['BH', FORESPORSELEN],
    ],
    krav: fristkrav(20),
    nyVersjon: fristkrav(25),
    svar: (_: Sak, iTide: boolean): Data => ({
      frist_varsel_ok: true,
      foresporsel_svar_ok: iTide,
      vilkar_oppfylt: true,
      dager: 20,
    }),
  },
  '34.1.2': {
    spor: 'vederlag',
    foerst: [['TE', SVIKT]],
    krav: fastSum(80000),
    nyVersjon: fastSum(90000),
    svar: (s: Sak, iTide: boolean): Data => vederlaget(s, {}, iTide),
  },
  '34.1.3': {
    spor: 'vederlag',
    foerst: [['TE', SVIKT]],
    krav: produktivitet(40000),
    nyVersjon: produktivitet(60000),
    svar: (_: Sak, iTide: boolean): Data => nedsattProduktivitet(iTide),
  },
} as const satisfies Record<
  string,
  {
    spor: Spor;
    foerst: readonly (readonly ['TE' | 'BH', Data])[];
    krav: Data;
    nyVersjon: Data;
    svar: (s: Sak, iTide: boolean) => Data;
  }
>;
type Fellesbestemmelse = keyof typeof FELLES;
const FELLESBESTEMMELSENE = Object.keys(FELLES) as Fellesbestemmelse[];

/** Kravet er selv varselet, og byggherren har svart at det kom for sent. */
function forSent(hjemmel: Fellesbestemmelse) {
  const x = FELLES[hjemmel];
  const s = sak();
  for (const [part, kommando] of x.foerst) s.send(part, kommando);
  s.send('TE', x.krav);
  const dokument = svarer(s, x.spor, x.svar(s, false));
  return {
    s,
    dokument,
    dag: dagenTil(s),
    nyVersjon: () => s.send('TE', x.nyVersjon),
    svarer: (iTide: boolean) => svarer(s, x.spor, x.svar(s, iTide)),
    svaret: (iTide: boolean) => svaret(s, x.spor, x.svar(s, iTide)),
    gir: () => utfallet(s, x.spor, hjemmel),
  };
}

describe('regelen (IM-01 til IM-09)', () => {
  it.each(FELLESBESTEMMELSENE)(
    'IM-01: byggherren har gitt opp innsigelsen etter § %s, og den kommer ikke tilbake i en ny versjon',
    (hjemmel) => {
      const f = forSent(hjemmel);
      f.svarer(true);
      expect(f.gir()).toBe('gjelder ikke');
      f.nyVersjon();
      expect(f.gir()).toBe('gjelder ikke');
    }
  );

  it.each(FELLESBESTEMMELSENE)(
    'IM-06, IM-10 og IM-13: innsigelsen etter § %s står når kravet kommer i ny versjon, og beholder datoen når den gjentas',
    (hjemmel) => {
      const f = forSent(hjemmel);
      f.nyVersjon();
      expect(f.gir()).toEqual({ staar: f.dokument });
      f.svarer(false);
      expect(teksten(f.s), 'brevet viser til det første').toContain(DATOEN(f.dag));
      expect(f.gir()).toEqual({ staar: f.dokument });
    }
  );

  it('IM-02: byggherren har svart ja for P3, og innsigelsen står i neste versjon', () => {
    const f = forloep('34.4');
    f.krav(med('P1'));
    const brev = f.svar({ P1: 'for sent' });
    f.krav(med('P1', 'P3'));
    f.svar({ P1: 'for sent', P3: 'for sent' });
    f.krav(med('P1', 'P3'));
    f.gir({ P1: { staar: brev }, P3: { staar: brev } });
  });

  it('IM-03: byggherren har avgrenset innsigelsen til P1, og blir ikke spurt om P2', () => {
    const f = forloep('34.3.3');
    f.krav(med('P1', 'P2'));
    const brev = f.svar({ P1: 'for sent', P2: 'i tide' });
    f.krav(med('P1', 'P2'));
    f.gir({ P1: { staar: brev }, P2: IKKE });
    expect(f.hindrer({ P1: 'for sent' })).toBeNull();
  });

  it('IM-04: etter § 34.4 sto P2 i kravet, og byggherren gjorde bare innsigelse for P1', () => {
    const f = forloep('34.4');
    f.krav(med('P1', 'P2'));
    const brev = f.svar({ P1: 'for sent' });
    f.krav(med('P1', 'P2'));
    f.gir({ P1: { staar: brev }, P2: IKKE });
    expect(f.hindrer({ P1: 'for sent' })).toBeNull();
  });

  it.each(['34.3.3', '34.4'] as const)(
    'IM-76: byggherren svarer ja for det andre varselet etter § %s og gir så opp innsigelsen. Den gjelder ikke når P1 viser til det første igjen, eller til et tredje (VS-U137 punkt 3 og 12)',
    (hjemmel) => {
      for (const siste of ['varselet', 'senere varsel'] as const) {
        const f = forloep(hjemmel);
        f.krav(med('P1'));
        const brev = f.svar({ P1: 'for sent' });
        f.krav({ P1: 'annet varsel' });
        f.gir({ P1: { maaTaStilling: brev } });
        f.svar({ P1: 'for sent' });
        f.svar({ P1: 'i tide' });
        expect(f.vises(), 'den er gitt opp').toBe(false);
        if (siste === 'senere varsel') f.varsle();
        f.krav({ P1: siste });
        f.gir({ P1: IKKE });
      }
    }
  );

  it('byggherren gjorde innsigelse mot to varsler i samme brev, og spørsmålet for P3 viser bare til kravposten med det samme varselet (VS-U137 punkt 1)', () => {
    const f = forloep('34.4');
    f.krav({ P1: 'varselet', P2: 'annet varsel' });
    f.svar({ P1: 'for sent', P2: 'for sent' });
    f.krav({ P1: 'varselet', P2: 'annet varsel', P3: 'varselet' });
    const uavklarte = uavklarteInnsigelser(sakenNaa(f.s.u()), 'vederlag');
    expect(uavklarte.map((x) => x.gjortGjeldendeFor.map(f.navnet))).toEqual([['P1']]);
  });

  it('byggherren sa at innsigelsen for P1 også gjelder et annet varsel, og spørsmålet for P2 med det varselet viser til P1 (VS-U137 punkt 11)', () => {
    const f = forloep('34.4');
    f.krav(med('P1'));
    const brev = f.svar({ P1: 'for sent' });
    f.krav({ P1: 'annet varsel' });
    f.svar({ P1: 'for sent' });
    f.krav({ P1: 'uendret', P2: 'annet varsel' });
    f.gir({ P1: { staar: brev }, P2: { maaTaStilling: brev } });
    const uavklarte = uavklarteInnsigelser(sakenNaa(f.s.u()), 'vederlag');
    expect(uavklarte.map((x) => x.gjortGjeldendeFor.map(f.navnet))).toEqual([['P1']]);
  });

  it('byggherren har sagt i et svar bare på varselet at det kom i tide, og standpunktet vises for kravposten (VS-U96 punkt 8)', () => {
    const f = forloep('34.3.3');
    const dokument = f.svarPaaVarselet('i tide');
    f.krav(med('P1'));
    const gjelder = idene(f.s)[0];
    expect(standpunkteneTilVarslene(sakenNaa(f.s.u()))).toEqual([
      { gjelder, hjemmel: '34.3.3', iTide: true, dokument },
    ]);
  });

  it.each(['34.3.3', '34.4'] as const)(
    'byggherren ga opp innsigelsen mot varselet etter § %s, og gjorde så en ny for P1. Kravet trekkes, og den siste innsigelsen kan gis opp i et svar bare på varselet (VS-U137 punkt 4 og 12)',
    (hjemmel) => {
      const f = forloep(hjemmel);
      f.svarPaaVarselet('for sent');
      f.svarPaaVarselet('i tide', true);
      f.krav(med('P1'));
      const brev = f.svar({ P1: 'for sent' });
      f.gir({ P1: { staar: brev } });
      f.trekk();
      f.svarPaaVarselet('i tide', true);
      f.krav(med('P1'));
      f.gir({ P1: IKKE });
    }
  );

  it('IM-05 og IM-71: etter § 34.3.3 nevner e-posten bare P1, og byggherren må ta stilling til P2 i neste svar fra løsningen', () => {
    const f = forloep('34.3.3');
    f.krav(med('P1', 'P2'));
    const brev = f.svar({ P1: 'for sent' }, true);
    f.gir({ P1: { staar: brev }, P2: { maaTaStilling: brev } });
    expect(f.hindrer({ P1: 'for sent' }), 'fra løsningen').toBe('UGYLDIG_VURDERING');
    expect(f.hindrer({ P1: 'for sent', P2: 'i tide' })).toBeNull();
  });

  it('IM-71: en ny e-post som svarer ja for P2, legges til (VS-U137 punkt 10)', () => {
    const f = forloep('34.3.3');
    f.krav(med('P1', 'P2'));
    f.svar({ P1: 'for sent' }, true);
    f.krav(med('P1', 'P2'));
    expect(f.hindrerEpost({ P1: 'for sent', P2: 'for sent' })).toBeNull();
  });

  it('IM-07: etter § 34.3.3 nevner svaret fra løsningen bare P1, og byggherren må ta stilling til P2 (VS-U137 punkt 5)', () => {
    const f = forloep('34.3.3');
    f.krav(med('P1', 'P2'));
    const brev = f.svar({ P1: 'for sent' });
    f.gir({ P1: { staar: brev }, P2: { maaTaStilling: brev } });
  });

  it('IM-07: etter § 34.4 er P2 en ny kravpost med det samme varselet, og byggherren må ta stilling', () => {
    const f = forloep('34.4');
    f.krav(med('P1'));
    const brev = f.svar({ P1: 'for sent' });
    f.krav(med('P1', 'P2'));
    f.gir({ P1: { staar: brev }, P2: { maaTaStilling: brev } });
    expect(f.hindrer({ P1: 'for sent' })).toBe('UGYLDIG_VURDERING');
  });

  it.each(['34.3.3', '34.4'] as const)(
    'IM-08 og IM-42: P1 viser til et annet varsel etter § %s, og byggherren må ta stilling. Et ja beholder den første datoen',
    (hjemmel) => {
      const f = forloep(hjemmel);
      f.krav(med('P1'));
      const brev = f.svar({ P1: 'for sent' });
      f.krav({ P1: 'annet varsel' });
      f.gir({ P1: { maaTaStilling: brev } });
      expect(f.hindrer({})).toBe('UGYLDIG_VURDERING');
      f.svar({ P1: 'for sent' });
      f.gir({ P1: { staar: brev } });
    }
  );

  it.each(['34.3.3', '34.4'] as const)(
    'lesning 1: P1 viser til et varsel etter § %s sendt etter innsigelsen, og et ja får datoen for det nye svaret',
    (hjemmel) => {
      const f = forloep(hjemmel);
      f.krav(med('P1'));
      const brev = f.svar({ P1: 'for sent' });
      f.varsle();
      f.krav({ P1: 'senere varsel' });
      f.gir({ P1: { maaTaStilling: brev } });
      const nytt = f.svar({ P1: 'for sent' });
      f.gir({ P1: { staar: nytt } });
    }
  );

  it.each(['34.3.3', '34.4'] as const)(
    'IM-09 og IM-50: P2 er en ny kravpost med et nytt varsel etter § %s, og innsigelsen bare vises',
    (hjemmel) => {
      const f = forloep(hjemmel);
      f.krav(med('P1'));
      f.svar({ P1: 'for sent' });
      f.trekk();
      f.krav({ P2: 'annet varsel' });
      f.gir({ P2: IKKE });
      expect(f.vises()).toBe(true);
      expect(f.hindrer({})).toBeNull();
    }
  );
});

describe('hva fristen regnes fra (IM-10 til IM-15)', () => {
  it.each(['33.4', '34.1.2', '34.1.3'] as const)(
    'IM-10, IM-11 og IM-49 (lesning 5): kravet trekkes, og det nye er selv varselet etter § %s. Byggherren må ta stilling',
    (hjemmel) => {
      const f = forSent(hjemmel);
      f.s.send('TE', trekk(FELLES[hjemmel].spor));
      f.s.send('TE', FELLES[hjemmel].krav);
      expect(f.gir()).toEqual({ maaTaStilling: f.dokument });
    }
  );

  it.each(['33.4', '34.1.2', '34.1.3'] as const)(
    'IM-49: en e-post som godkjenner det nye kravet, og ikke sier noe om varselet etter § %s, gir ikke enighet før byggherren har tatt stilling (VS-U137 punkt 18)',
    (hjemmel) => {
      const { spor, krav, svar: vurderingene } = FELLES[hjemmel];
      const omVarselet = {
        '33.4': 'frist_varsel_ok',
        '34.1.2': 'hovedkrav_varslet_i_tide',
        '34.1.3': 'produktivitet_varslet_i_tide',
      }[hjemmel];
      const girEnighet = (tier: boolean) => {
        const { s } = forSent(hjemmel);
        s.send('TE', trekk(spor));
        s.send('TE', krav);
        const v = vurderingene(s, true);
        s.send('BH', svaret(s, spor, tier ? utenFelt(v, omVarselet) : v, dagenTil(s)));
        return s.u().spor[spor].enighet !== null;
      };
      expect(girEnighet(false), 'forutsetning: kom det i tide, er partene enige').toBe(true);
      expect(girEnighet(true)).toBe(false);
    }
  );

  it('IM-49 når innsigelsen sto i en e-post sendt samme dag som det første kravet, og lagt til senere', () => {
    const s = sak();
    s.send('TE', SVIKT);
    s.send('TE', fastSum(80000));
    const sendt = dagenTil(s);
    const brev = s.send('BH', svaret(s, 'vederlag', vederlaget(s, {}, false), sendt));
    s.send('TE', trekk('vederlag'));
    s.send('TE', fastSum(80000));
    expect(utfallet(s, 'vederlag', '34.1.2')).toEqual({ maaTaStilling: brev.event_id });
  });

  it('IM-10 og IM-49: svarer byggherren at det nye varselet etter § 34.1.2 kom i tide, er innsigelsen gitt opp (VS-U137 punkt 12)', () => {
    const f = forSent('34.1.2');
    f.s.send('TE', trekk('vederlag'));
    f.s.send('TE', fastSum(80000));
    f.svarer(true);
    expect(f.gir()).toBe('gjelder ikke');
    expect(f.s.u().spor.vederlag.enighet, 'byggherren godkjenner alt').not.toBeNull();
    f.s.send('TE', trekk('vederlag'));
    f.s.send('TE', fastSum(80000));
    expect(f.gir(), 'et tredje varsel').toBe('gjelder ikke');
  });

  /** 10 dager er krevd, og byggherren mente at dagene kom for sent og at 4 dager måtte forstås. */
  const forSenteDager = () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', fristkrav(10));
    const dokument = svarer(s, 'frist', fristen({ ...fireDager, dager: 10 }));
    return { s, dokument };
  };
  const fireDager = { spesifisert_krav_ok: false, dager_maatte_forstaa: 4 };

  it.each([
    ['IM-12 og IM-47', 10],
    ['IM-12 og IM-48', 14],
  ])(
    '%s: et nytt krav på %i dager er et nytt varsel etter § 33.6.1, og byggherren må ta stilling (lesning 1 for datoen)',
    (_, dager) => {
      const { s, dokument } = forSenteDager();
      s.send('TE', fristkrav(dager));
      expect(utfallet(s, 'frist', '33.6.1')).toEqual({ maaTaStilling: dokument });
      const nytt = svarer(s, 'frist', fristen({ ...fireDager, dager }));
      expect(s.u().spor.frist.gjeldendeSvar!.utregning).toMatchObject({
        frister: [{ godkjent_dager: 4, subsidiaert_godkjent_dager: dager }],
      });
      expect(utfallet(s, 'frist', '33.6.1'), 'med datoen byggherren sier det').toEqual({
        staar: nytt,
      });
    }
  );

  it.each([
    ['fra løsningen samme dag som det nye kravet, er innsigelsen gjort før det', false],
    ['i en e-post samme dag, og lagt til før det nye kravet, er innsigelsen gjort før det', true],
  ])('IM-47: er svaret sendt %s (VS-U137 punkt 11 og 13)', (_, epost) => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', fristkrav(10), true);
    const for4 = (sendt: string | null) =>
      svaret(s, 'frist', fristen({ ...fireDager, dager: 10 }), sendt);
    const dokument = s.send('BH', for4(epost ? dagenTil(s) : null), true).event_id;
    s.send('TE', fristkrav(10));
    expect(utfallet(s, 'frist', '33.6.1')).toEqual({ maaTaStilling: dokument });
    const nytt = s.send('BH', for4(null)).event_id;
    expect(utfallet(s, 'frist', '33.6.1')).toEqual({ staar: nytt });
  });

  it('IM-47: sier byggherren at det nye kravet kom i tide, er 10 dager godkjent', () => {
    const { s } = forSenteDager();
    s.send('TE', fristkrav(10));
    svarer(s, 'frist', fristen({ dager: 10 }));
    expect(s.u().spor.frist.gjeldendeSvar!.utregning).toMatchObject({
      frister: [{ godkjent_dager: 10 }],
    });
    expect(s.u().spor.frist.enighet).not.toBeNull();
    expect(utfallet(s, 'frist', '33.6.1')).toBe('gjelder ikke');
  });

  it.each(['kravet', 'begrunnelsen'] as const)(
    'IM-13 og IM-52 (lesning 5): %s som svarte på forespørselen, kom for sent, og innsigelsen står også når kravet trekkes og sendes på nytt (VS-U140)',
    (svarteMed) => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      s.send('BH', FORESPORSELEN);
      if (svarteMed === 'begrunnelsen')
        s.send('TE', {
          type: 'foresporselssvar',
          gjelder: s.u().spor.frist.foresporsler[0].foresporsel,
          utdypning: 'Dagene kan ikke beregnes ennå.',
        });
      const vurderinger = {
        frist_varsel_ok: true,
        ...(svarteMed === 'begrunnelsen' ? { spesifisert_krav_ok: true } : {}),
        foresporsel_svar_ok: false,
        vilkar_oppfylt: true,
        dager: 20,
      };
      s.send('TE', fristkrav(20));
      const dokument = svarer(s, 'frist', vurderinger);
      const dag = dagenTil(s);
      s.send('TE', trekk('frist'));
      s.send('TE', fristkrav(20));
      expect(utfallet(s, 'frist', '33.6.2')).toEqual({ staar: dokument });
      svarer(s, 'frist', vurderinger);
      expect(teksten(s), 'brevet viser til det første').toContain(DATOEN(dag));
      expect(utfallet(s, 'frist', '33.6.2')).toEqual({ staar: dokument });
    }
  );

  it('IM-14: grunnen etter § 34.3.3 er ikke oppgitt. Den er den samme for P1 med det samme varselet, og ukjent for P2', () => {
    const f = forloep('34.3.3');
    f.krav(med('P1'));
    const brev = f.svar({ P1: 'for sent' });
    f.krav(med('P1', 'P2'));
    f.gir({ P1: { staar: brev }, P2: { maaTaStilling: brev } });
  });

  it('IM-15: arbeidet etter § 34.4 er det samme for P1, også med et annet varsel, og ukjent for P2', () => {
    const f = forloep('34.4');
    f.krav(med('P1'));
    const maa = { maaTaStilling: f.svar({ P1: 'for sent' }) };
    f.krav({ P1: 'annet varsel', P2: 'varselet' });
    f.gir({ P1: maa, P2: maa });
    f.krav({ P1: 'annet varsel', P2: 'varselet', P3: 'annet varsel' });
    f.gir({ P1: maa, P2: maa, P3: IKKE });
  });
});

describe('en e-post om et krav på 80 000 kr legges til (IM-23 til IM-32)', () => {
  /** Kravet er selv varselet etter punkt 34.1.2. */
  const medKravet = () => {
    const s = sak();
    s.send('TE', SVIKT);
    s.send('TE', fastSum(80000));
    return s;
  };
  /** E-posten sendes, og en dag går før den legges til. */
  const leggerTil = (s: Sak, v: Data) => {
    s.send('TE', innlegget(s));
    const sendt = dagenTil(s);
    const epost = somNyttSvar(s, svaret(s, 'vederlag', v, sendt));
    s.send('TE', innlegget(s));
    return { sendt, dokument: s.send('BH', epost).event_id };
  };

  /** Byggherren gjør innsigelsen gjeldende og godkjenner 50 000 kr, og gir den så opp i e-posten. */
  const gittOpp = () => {
    const s = medKravet();
    const delvis = { vurdering: 'delvis', godkjent_beloep: 50000 };
    const dokument = svarer(s, 'vederlag', vederlaget(s, delvis, false));
    expect(s.u().spor.vederlag.gjeldendeSvar!.utregning, 'forutsetning').toMatchObject({
      godkjent_beloep: 0,
      subsidiaert_godkjent_beloep: 50000,
    });
    const foer = dagenTil(s);
    return { s, dokument, foer, epost: leggerTil(s, vederlaget(s, {}, true)) };
  };

  it('IM-23 og IM-24: innsigelsen gis opp i e-posten, og partene er enige om 80 000 kr', () => {
    const { s, epost } = gittOpp();
    const { gjeldendeSvar, enighet } = s.u().spor.vederlag;
    expect(gjeldendeSvar).toMatchObject({
      dokument: epost.dokument,
      utregning: { godkjent_beloep: 80000 },
    });
    expect(enighet?.grunnlag).toMatchObject({ kilde: 'sammenfall', svar: gjeldendeSvar!.id });
    expect(innsigelseneFoer(sakenNaa(s.u()), 'vederlag')).toEqual([]);
  });

  it('IM-23 og IM-24 (lesning 2): innsigelsen er gitt opp fra dagen e-posten ble sendt, og ikke fra dagen den ble lagt til', () => {
    const { s, dokument, foer, epost } = gittOpp();
    const u = s.u();
    const paa = (dag: string) =>
      innsigelseneFoer(sakenPaaDagen(u, dag), 'vederlag').map((i) => i.dokument);
    const dagenEtter = s.journal.at(-2)!.tidsstempel.slice(0, 10);
    expect(foer < epost.sendt && epost.sendt < dagenEtter, 'forutsetning').toBe(true);
    expect(dagenEtter < dagenTil(s), 'forutsetning: lagt til senere').toBe(true);
    expect(paa(foer), 'før e-posten').toEqual([dokument]);
    expect(paa(dagenEtter), 'etter e-posten, før den ble lagt til').toEqual([]);
  });

  it('IM-31: løsningen kjenner ingen innsigelse, og e-posten sier ikke noe om varselet. Partene er enige om 80 000 kr', () => {
    const s = medKravet();
    leggerTil(s, vederlaget(s, {}));
    const { gjeldendeSvar, enighet } = s.u().spor.vederlag;
    expect(gjeldendeSvar!.utregning).toMatchObject({ godkjent_beloep: 80000 });
    expect(enighet).not.toBeNull();
  });

  it('IM-32 (lesning 6): et eldre brev med innsigelsen legges til etter enigheten, og enigheten står', () => {
    const s = medKravet();
    s.send('TE', innlegget(s));
    const eldre = svaret(s, 'vederlag', vederlaget(s, {}, false), dagenTil(s));
    leggerTil(s, vederlaget(s, {}));
    const { enighet } = s.u().spor.vederlag;
    expect(enighet, 'forutsetning').not.toBeNull();
    const brev = s.send('BH', eldre);
    const u = s.u();
    expect(u.begrensninger).toEqual([]);
    expect(u.spor.vederlag.enighet).toEqual(enighet);
    expect(
      innsigelseneFoer(sakenNaa(u), 'vederlag').map((i) => i.dokument),
      'innsigelsen er ikke gitt opp'
    ).toEqual([brev.event_id]);
  });
});

describe('når noe er endret (IM-40 til IM-57)', () => {
  it('IM-40: kravet økes til 90 000 kr. Godkjennes det, er 0 kr godkjent prinsipalt og 90 000 kr subsidiært', () => {
    const f = forSent('34.1.2');
    f.nyVersjon();
    expect(f.gir()).toEqual({ staar: f.dokument });
    f.svarer(false);
    const { gjeldendeSvar, enighet } = f.s.u().spor.vederlag;
    expect(gjeldendeSvar!.utregning).toMatchObject({
      godkjent_beloep: 0,
      subsidiaert_godkjent_beloep: 90000,
    });
    expect(enighet).toBeNull();
  });

  /** E-posten av 28. september er det første varselet når den legges til. */
  const medEldreVarsel = () => {
    const f = forSent('34.1.2');
    f.s.send('TE', {
      type: 'varsel',
      varsler: [{ hjemmel: '34.1.2' }],
      sendt: '2026-09-28',
      ...SOM_BREV,
      dokumentasjon: [randomUUID()],
    });
    return f;
  };

  it('IM-41: en eldre e-post legges til og blir det første varselet, og byggherren må ta stilling', () => {
    const f = medEldreVarsel();
    expect(f.gir()).toEqual({ maaTaStilling: f.dokument });
  });

  it('IM-57: byggherren svarte ja i IM-41, og blir ikke spurt igjen når kravet rettes til 90 000 kr', () => {
    const f = medEldreVarsel();
    f.svarer(false);
    expect(f.gir(), 'med datoen den først ble gjort gjeldende').toEqual({ staar: f.dokument });
    f.nyVersjon();
    expect(f.gir()).toEqual({ staar: f.dokument });
  });

  it('IM-45 (lesning 3): innsigelsen sto i et svar bare på varselet etter § 34.4. Byggherren tar stilling til P1 og P2, og kan svare ulikt', () => {
    const f = forloep('34.4');
    const brev = f.svarPaaVarselet();
    f.krav(med('P1', 'P2'));
    f.gir({ P1: { maaTaStilling: brev }, P2: { maaTaStilling: brev } });
    expect(f.hindrer({ P1: 'for sent' }), 'uten svar for P2').toBe('UGYLDIG_VURDERING');
    expect(f.hindrer({ P2: 'i tide' }), 'uten svar for P1').toBe('UGYLDIG_VURDERING');
    f.svar({ P1: 'for sent', P2: 'i tide' });
    f.gir({ P1: { staar: brev }, P2: IKKE });
  });

  it('IM-46: innsigelsen sto i svaret på kravet for P1, og felt 2 kommer som P2 i neste versjon', () => {
    const f = forloep('34.4');
    f.krav(med('P1'));
    const brev = f.svar({ P1: 'for sent' });
    f.krav(med('P1', 'P2'));
    f.gir({ P1: { staar: brev }, P2: { maaTaStilling: brev } });
  });

  it('IM-51: påberopelsen kommer i ny versjon, og innsigelsen etter § 32.2 står', () => {
    const f = forSent('32.2');
    f.nyVersjon();
    expect(f.gir()).toEqual({ staar: f.dokument });
  });

  it('påberopelsen etter en aksept av avslaget er et nytt varsel etter § 32.2, og byggherren må ta stilling (VS-U137 punkt 5 og 6, E9)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const dokument = svarer(s, 'forhold', { resultat: 'avslaatt', grunnlag_varslet_i_tide: false });
    s.send('TE', {
      type: 'aksept',
      spor: 'forhold',
      svar: s.u().spor.forhold.gjeldendeSvar!.id,
      regelversjon: KJERNE.regler.versjon,
    });
    s.send('TE', PAABEROPELSE);
    expect(utfallet(s, 'forhold', '32.2')).toEqual({ maaTaStilling: dokument });
  });

  it('IM-52: kravet på dager kommer i ny versjon, og innsigelsen etter § 33.6.2 står (VS-U140)', () => {
    const f = forSent('33.6.2');
    f.nyVersjon();
    expect(f.gir()).toEqual({ staar: f.dokument });
  });

  it('IM-53: kravet om nedsatt produktivitet økes fra 40 000 til 60 000 kr, og innsigelsen etter § 34.1.3 står', () => {
    const f = forSent('34.1.3');
    f.nyVersjon();
    expect(f.gir()).toEqual({ staar: f.dokument });
  });

  it('IM-54: det samme forholdet gir et nytt hinder, og innsigelsen etter § 33.4 står', () => {
    const f = forSent('33.4');
    f.s.send('TE', { ...fristkrav(30), utdypning: 'Pelingen hindrer også grøfta.' });
    expect(f.gir()).toEqual({ staar: f.dokument });
  });

  it.each(['32.2', '33.4', '34.1.2', '34.1.3'] as const)(
    'IM-55: påberopelsen trekkes, og innsigelsen etter § %s gjelder ikke det nye',
    (hjemmel) => {
      const f = forSent(hjemmel);
      f.s.send('TE', trekk('forhold'));
      for (const [part, kommando] of FELLES[hjemmel].foerst) f.s.send(part, kommando);
      f.s.send('TE', FELLES[hjemmel].krav);
      expect(f.gir()).toBe('gjelder ikke');
    }
  );

  it.each(['kravet trekkes først', 'bare påberopelsen trekkes'] as const)(
    'IM-55: innsigelsen mot dagene (§ 33.6.1) gjelder ikke det nye kravet når påberopelsen er trukket (%s)',
    (hva) => {
      const s = sak();
      const vurderinger = fristen({ spesifisert_krav_ok: false, dager_maatte_forstaa: 4 });
      s.send('TE', PAABEROPELSE);
      s.send('TE', fristkrav(20));
      const dokument = svarer(s, 'frist', vurderinger);
      expect(utfallet(s, 'frist', '33.6.1'), 'forutsetning').toEqual({ staar: dokument });
      if (hva === 'kravet trekkes først') s.send('TE', trekk('frist'));
      s.send('TE', trekk('forhold'));
      s.send('TE', PAABEROPELSE);
      s.send('TE', fristkrav(20));
      expect(utfallet(s, 'frist', '33.6.1')).toBe('gjelder ikke');
    }
  );

  it.each(['33.4', '34.1.2', '34.1.3'] as const)(
    'IM-55: kravet trekkes for seg før påberopelsen, og innsigelsen etter § %s gjelder ikke det nye',
    (hjemmel) => {
      const f = forSent(hjemmel);
      f.s.send('TE', trekk(FELLES[hjemmel].spor));
      f.s.send('TE', trekk('forhold'));
      for (const [part, kommando] of FELLES[hjemmel].foerst) f.s.send(part, kommando);
      f.s.send('TE', FELLES[hjemmel].krav);
      expect(f.gir()).toBe('gjelder ikke');
    }
  );

  describe.each(['bare påberopelsen trekkes', 'kravet trekkes først'] as const)('%s', (hva) => {
    it.each(['34.3.3', '34.4'] as const)(
      'IM-55 og IV-62 (forløp G): påberopelsen er trukket, og innsigelsen etter § %s for P1 gjelder ikke det nye, men vises med datoen',
      (hjemmel) => {
        const f = forloep(hjemmel);
        f.krav(med('P1'));
        const dokument = f.svar({ P1: 'for sent' });
        const [id] = idene(f.s);
        const [varsel] = f.varsler;
        if (hva === 'kravet trekkes først') f.s.send('TE', trekk('vederlag'));
        f.s.send('TE', trekk('forhold'));
        f.s.send('TE', PAABEROPELSE);
        f.s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel, arbeid: 'Arbeid 1' }] });
        const nytt = f.s.u().spor.vederlag.kravpostvarsler.at(-1)!.id;
        expect(
          f.s.avvist('TE', kravet(hjemmel, [{ id, varsel }])),
          'varselet fra før trekket'
        ).not.toBeNull();
        f.s.send('TE', kravet(hjemmel, [{ id, varsel: nytt }]));
        expect(utfallet(f.s, 'vederlag', hjemmel)).toBe('gjelder ikke');
        const vist = innsigelserUtenKravpost(sakenNaa(f.s.u()));
        expect(vist.map((i) => i.dokument)).toEqual([dokument]);
      }
    );
  });

  /** To eldre krav med P1 som regningsarbeid, sendt 26. og 28. september, og kravet fra løsningen. */
  const medEldreKrav = () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const post = (rest: Data) => ({ betegnelse: 'P1', beskrivelse: 'Graving', ...rest });
    const krav = (rest: Data): Data => ({
      type: 'krav',
      spor: 'vederlag',
      innhold: { kravposter: [post(rest)] },
    });
    const regning = krav({ oppgjoersform: 'regningsarbeid' });
    s.send('TE', lagtTil(krav({ oppgjoersform: 'tilbud', beloep: 50000 }), '2026-09-30'));
    const id = (rad: { data: Data }) => (rad.data.krav as Data[])[0].id as string;
    const foerste = id(s.send('TE', lagtTil(regning, '2026-09-26')));
    s.send('TE', lagtTil(regning, '2026-09-28'));
    s.send('TE', regning);
    const retter = (dato: string) => s.send('TE', { type: 'retting', gjelder: foerste, dato });
    const svarerP1 = (iTide: boolean, sammeDag = false) =>
      s.send(
        'BH',
        svaret(s, 'vederlag', {
          kravposter: kravposterI(s.u().spor.vederlag.gjeldendeKrav!).map((p) => ({
            gjelder: p.id,
            aksepterer: true,
            varslet_i_tide: iTide,
          })),
        }),
        sammeDag
      ).event_id;
    return { s, retter, svarerP1 };
  };

  it('IM-56: en rettet dato gjør et annet brev til varselet for P1, og byggherren må ta stilling. Et ja beholder den første datoen', () => {
    const { s, retter, svarerP1 } = medEldreKrav();
    const dokument = svarerP1(false);
    expect(utfallet(s, 'vederlag', '34.4'), 'forutsetning').toEqual({ staar: dokument });
    retter('2026-09-29');
    expect(utfallet(s, 'vederlag', '34.4')).toEqual({ maaTaStilling: dokument });
    svarerP1(false);
    expect(utfallet(s, 'vederlag', '34.4')).toEqual({ staar: dokument });
  });

  it('IM-56: rettes datoen samme dag som svaret fra løsningen ble sendt, sto innsigelsen mot det forrige varselet (VS-U137 punkt 13)', () => {
    const { s, retter, svarerP1 } = medEldreKrav();
    const dokument = svarerP1(false, true);
    retter('2026-09-29');
    expect(utfallet(s, 'vederlag', '34.4')).toEqual({ maaTaStilling: dokument });
  });

  it('IM-76 for § 34.4: byggherren svarte nei etter rettingen, og datoen rettes tilbake, så det forrige varselet gjelder igjen', () => {
    const { s, retter, svarerP1 } = medEldreKrav();
    const dokument = svarerP1(false);
    retter('2026-09-29');
    svarerP1(true);
    expect(utfallet(s, 'vederlag', '34.4')).toBe('gjelder ikke');
    retter('2026-09-26');
    expect(utfallet(s, 'vederlag', '34.4')).toEqual({ staar: dokument });
  });

  it('IM-59: P1 viser til et nytt varsel etter § 34.3.3 uten at grunnen er oppgitt, og byggherren må ta stilling', () => {
    const f = forloep('34.3.3');
    f.krav(med('P1'));
    const brev = f.svar({ P1: 'for sent' });
    f.varsle();
    f.krav({ P1: 'senere varsel' });
    f.gir({ P1: { maaTaStilling: brev } });
  });

  it('IM-75: byggherren svarte nei for P3, og en senere innsigelse for P3 er ny', () => {
    const f = forloep('34.4');
    f.krav(med('P1'));
    const brev = f.svar({ P1: 'for sent' });
    f.krav(med('P1', 'P3'));
    f.svar({ P1: 'for sent', P3: 'i tide' });
    const nytt = f.svar({ P1: 'for sent', P3: 'for sent' });
    f.gir({ P1: { staar: brev }, P3: { staar: nytt } });
  });

  it('IM-76: P1 viser til et annet varsel etter § 34.3.3, byggherren svarer nei, og P1 viser så til det forrige varselet igjen', () => {
    const f = forloep('34.3.3');
    f.krav(med('P1'));
    const brev = f.svar({ P1: 'for sent' });
    f.krav({ P1: 'annet varsel' });
    f.svar({ P1: 'i tide' });
    f.gir({ P1: IKKE });
    f.krav(med('P1'));
    f.gir({ P1: { staar: brev } });
  });
});

describe('byggherrens e-post nevner bare P1 (§ 34.3.3, IM-70 til IM-73)', () => {
  const bareP1 = () => {
    const f = forloep('34.3.3');
    f.krav(med('P1', 'P2'));
    const brev = f.svar({ P1: 'for sent' }, true);
    return { f, staar: { staar: brev }, maa: { maaTaStilling: brev } };
  };

  it('IM-70: e-posten legges til. Innsigelsen står mot P1 og er ikke avklart for P2', () => {
    const { f, staar, maa } = bareP1();
    f.gir({ P1: staar, P2: maa });
  });

  it('IM-72: totalentreprenøren godtar e-posten, og enigheten er med innsigelsen for P1 og uten for P2', () => {
    const { f } = bareP1();
    f.godta();
    const { gjeldendeSvar, enighet } = f.s.u().spor.vederlag;
    expect(enighet?.grunnlag.svar).toBe(gjeldendeSvar!.id);
    const medInnsigelsen = gjeldendeSvar!.standpunkter.flatMap((st) =>
      st.art === 'rettidighet' && !st.iTide ? [f.navnet(st.gjelder)] : []
    );
    expect(medInnsigelsen).toEqual(['P1']);
    expect(f.vises(), 'partene er enige, så det er ikke noe å ta stilling til').toBe(false);
  });

  it('IM-73: P3 kommer før P2 er avklart, og byggherren må ta stilling til begge', () => {
    const { f, staar, maa } = bareP1();
    f.krav(med('P1', 'P2', 'P3'));
    f.gir({ P1: staar, P2: maa, P3: maa });
  });
});

describe('forløp C, E og F i #3294', () => {
  const brevet = (f: { s: Sak }) => teksten(f.s).replaceAll('\u00a0', ' ');

  it.each(['34.3.3', '34.4'] as const)(
    'forløp C: innsigelsen for P1 gis opp i et svar bare på varselet etter § %s etter at kravet er trukket. Brevet sier det, og den står ikke når P1 sendes på nytt',
    (hjemmel) => {
      const f = forloep(hjemmel);
      f.krav(med('P1'));
      f.svar({ P1: 'for sent' });
      const dag = dagenTil(f.s);
      f.trekk();
      f.svarPaaVarselet('i tide');
      expect(brevet(f)).toContain('Byggherren gir opp innsigelsen');
      expect(brevet(f), 'brevet innsigelsen sto i').toContain(DATOEN(dag));
      f.krav(med('P1'));
      f.gir({ P1: IKKE });
    }
  );

  it.each([
    ['34.3.3', 'varselet om justerte enhetspriser'],
    ['34.4', 'varselet før oppstart av regningsarbeidet'],
  ] as const)(
    'P1 viser til et annet varsel etter § %s, og byggherren svarer nei. Brevet sier at innsigelsen ikke gjelder det varselet (VS-U137 punkt 12, svaret 24.12 i #3424)',
    (hjemmel, mot) => {
      const f = forloep(hjemmel);
      f.krav(med('P1'));
      f.svar({ P1: 'for sent' });
      f.krav({ P1: 'annet varsel' });
      f.svar({ P1: 'i tide' });
      expect(brevet(f)).toMatch(
        new RegExp(
          `Byggherrens innsigelse i brev .* mot ${mot} gjelder ikke varselet P1 viser til nå\\.`
        )
      );
    }
  );

  /** Kravet er selv varselet for P1 og P2, og byggherren har svart bare på varselet for P1. */
  const bareVarselet = () => {
    const f = forloep('34.3.3');
    f.krav({ P1: 'kravet', P2: 'kravet' });
    const staar = { staar: f.svarPaaVarselet({ P1: 'for sent' }) };
    return { f, staar };
  };

  it('forløp E: byggherren svarer nei for P2 i et nytt svar bare på varselet, og brevet sier at innsigelsen ikke gjelder P2', () => {
    const { f, staar } = bareVarselet();
    f.svarPaaVarselet({ P1: 'for sent', P2: 'i tide' }, true);
    expect(brevet(f)).toContain('gjelder ikke P2.');
    f.gir({ P1: staar, P2: IKKE });
  });

  it('forløp E: byggherren svarer på nytt på det samme kravet etter et nei for P2, og er ikke spurt igjen (VS-U137 punkt 10)', () => {
    const f = forloep('34.3.3');
    f.krav(med('P1'));
    const brev = f.svar({ P1: 'for sent' });
    f.krav(med('P1', 'P2'));
    f.svar({ P1: 'for sent', P2: 'i tide' });
    expect(f.hindrer({ P1: 'for sent' }), 'uten å nevne P2').toBeNull();
    f.svar({ P1: 'for sent' });
    f.gir({ P1: { staar: brev }, P2: IKKE });
  });

  it.each(['34.3.3', '34.4'] as const)(
    'forløp F: byggherren svarte ja for P2 etter § %s, og P3 kommer. Det første brevet nevnes bare med P1, som sto i det (MM-U50)',
    (hjemmel) => {
      const f = forloep(hjemmel);
      f.krav(med('P1'));
      const brev = f.svar({ P1: 'for sent' });
      f.krav(med('P1', 'P2'));
      f.svar({ P1: 'for sent', P2: 'for sent' });
      f.krav(med('P1', 'P2', 'P3'));
      f.gir({ P1: { staar: brev }, P2: { staar: brev }, P3: { maaTaStilling: brev } });
      const [uavklart] = uavklarteInnsigelser(sakenNaa(f.s.u()), 'vederlag');
      expect(uavklart.gjortGjeldendeFor.map(f.navnet)).toEqual(['P1']);
    }
  );
});

describe('innsigelsen ved hvert varsel i svarskjemaet, for alle bestemmelsene (#3454, VS-U137 punkt 5, 10 og 14)', () => {
  const vist = (s: Sak, spor: Spor, hjemmel: string) =>
    tidligereInnsigelser(sakenNaa(s.u()), spor)
      .filter((x) => x.hjemmel === hjemmel)
      .map(({ utfall, dokument, dag }) => ({ utfall, dokument, dag }));
  /** Innsigelsen mot dagene i det første fristkravet. */
  const motDagene = () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', fristkrav(20));
    const dokument = svarer(
      s,
      'frist',
      fristen({ spesifisert_krav_ok: false, dager_maatte_forstaa: 4, dager: 20 })
    );
    return { s, dokument, dag: dagenTil(s) };
  };
  const nyPaaberopelse = (s: Sak, hjemmel: Fellesbestemmelse) => {
    s.send('TE', trekk('forhold'));
    for (const [part, kommando] of FELLES[hjemmel].foerst) s.send(part, kommando);
    s.send('TE', FELLES[hjemmel].krav);
  };

  it.each(FELLESBESTEMMELSENE)('§ %s: den som står, med brevet og dagen', (hjemmel) => {
    const f = forSent(hjemmel);
    f.nyVersjon();
    expect(vist(f.s, FELLES[hjemmel].spor, hjemmel)).toEqual([
      { utfall: 'staar', dokument: f.dokument, dag: f.dag },
    ]);
  });
  it('§ 33.6.1: den som står mot dagene i det samme kravet', () => {
    const { s, dokument, dag } = motDagene();
    expect(vist(s, 'frist', '33.6.1')).toEqual([{ utfall: 'staar', dokument, dag }]);
  });

  it.each(['33.4', '34.1.2', '34.1.3'] as const)(
    '§ %s: byggherren må ta stilling når kravet er trukket og sendt på nytt',
    (hjemmel) => {
      const f = forSent(hjemmel);
      f.s.send('TE', trekk(FELLES[hjemmel].spor));
      f.s.send('TE', FELLES[hjemmel].krav);
      expect(vist(f.s, FELLES[hjemmel].spor, hjemmel)).toEqual([
        { utfall: 'ta_stilling', dokument: f.dokument, dag: f.dag },
      ]);
    }
  );
  it('§ 33.6.1: byggherren må ta stilling til dagene i en ny versjon', () => {
    const { s, dokument, dag } = motDagene();
    s.send('TE', fristkrav(25));
    expect(vist(s, 'frist', '33.6.1')).toEqual([{ utfall: 'ta_stilling', dokument, dag }]);
  });

  // Etter § 33.6.2 kan forespørselen ikke sendes på nytt når dagene er krevd (`FRISTKRAV_SENDT`).
  it.each(['32.2', '33.4', '34.1.2', '34.1.3'] as const)(
    '§ %s: den vises når påberopelsen er trukket og forholdet påberopt på nytt (IM-55)',
    (hjemmel) => {
      const f = forSent(hjemmel);
      nyPaaberopelse(f.s, hjemmel);
      expect(f.gir()).toBe('gjelder ikke');
      expect(vist(f.s, FELLES[hjemmel].spor, hjemmel)).toEqual([
        { utfall: 'vises', dokument: f.dokument, dag: f.dag },
      ]);
    }
  );
  it('§ 33.6.1: den vises når påberopelsen er trukket og forholdet påberopt på nytt (IM-55)', () => {
    const { s, dokument, dag } = motDagene();
    nyPaaberopelse(s, '33.4');
    expect(vist(s, 'frist', '33.6.1')).toEqual([{ utfall: 'vises', dokument, dag }]);
  });

  it.each(['34.3.3', '34.4'] as const)(
    '§ %s: den står for P1, må tas stilling til for P2 med det samme varselet og vises for P3 med et annet når den ikke lenger gjelder noen kravpost',
    (hjemmel) => {
      const f = forloep(hjemmel);
      const utfall = () => vist(f.s, 'vederlag', hjemmel).map((x) => x.utfall);
      f.krav(med('P1'));
      const dokument = f.svar({ P1: 'for sent' });
      expect(utfall()).toEqual(['staar']);
      f.krav(med('P1', 'P2'));
      expect(utfall()).toEqual(['staar', 'ta_stilling']);
      f.krav({ P1: 'varselet', P3: 'annet varsel' });
      expect(utfall(), 'den gjelder P1, og vises ikke for P3 i tillegg').toEqual(['staar']);
      f.krav({ P3: 'annet varsel' });
      expect(vist(f.s, 'vederlag', hjemmel)).toMatchObject([{ utfall: 'vises', dokument }]);
    }
  );

  it.each(FELLESBESTEMMELSENE)('§ %s: en innsigelse som er gitt opp, vises ikke', (hjemmel) => {
    const f = forSent(hjemmel);
    f.svarer(true);
    expect(vist(f.s, FELLES[hjemmel].spor, hjemmel)).toEqual([]);
  });
});

describe('fasiten alene, til kjernen kjenner grunnen (#3413) og flere særskilte poster', () => {
  const grunner = (...x: [string, string][]) => Object.fromEntries(x);
  const medStein = () => {
    const f = forloep('34.3.3', { bareFasiten: true });
    f.krav(med('P1'), { P1: 'stein' });
    return { f, brev: f.svar({ P1: 'for sent' }) };
  };

  it('IM-43: transport er en ny kravpost med det samme varselet og den samme grunnen', () => {
    const { f, brev } = medStein();
    f.krav(med('P1', 'transport'), grunner(['P1', 'stein'], ['transport', 'stein']));
    f.gir({ P1: { staar: brev }, transport: { staar: brev } });
  });

  it('IM-44, IV-25 og IV-26: P1 viser til et nytt varsel om vinterarbeid, og innsigelsen gjelder ikke det', () => {
    const { f } = medStein();
    f.krav({ P1: 'annet varsel' }, { P1: 'vinterarbeid' });
    f.gir({ P1: IKKE });
  });

  it('IM-74 (lesning 4): en ny kravpost med den samme grunnen har et nytt varsel', () => {
    const { f, brev } = medStein();
    f.krav({ P1: 'varselet', P2: 'annet varsel' }, grunner(['P1', 'stein'], ['P2', 'stein']));
    f.gir({ P1: { staar: brev }, P2: { maaTaStilling: brev } });
  });

  it.each([
    ['det samme varselet', 'V1', { maaTaStilling: true }],
    ['et nytt varsel', 'V2', null],
  ] as const)('IM-11: en annen særskilt post etter § 34.1.3 har %s', (_, varsel, ventet) => {
    const krav = (id: string, dag: string, gjelder: string, v: string): Hendelse => ({
      art: 'krav',
      spor: 'vederlag',
      dag,
      id,
      poster: [],
      felles: [{ hjemmel: '34.1.3', varsel: v, gjelder }],
    });
    const hendelser: Hendelse[] = [
      krav('krav 1', '2026-10-12', 'produktivitet', 'V1'),
      {
        art: 'svar',
        dag: '2026-10-13',
        lagtTil: false,
        brev: 'brev 2',
        krav: 'krav 1',
        uttalelser: [{ hjemmel: '34.1.3', varsel: 'V1', gjelder: 'produktivitet', iTide: false }],
      },
      krav('krav 2', '2026-10-14', 'en annen post', varsel),
    ];
    const rad: Innsigelse = { hjemmel: '34.1.3', gjelder: varsel, brev: 'brev 2' };
    expect(innsigelseneEtterVedtakene(hendelser, null)).toEqual(
      ventet ? [{ ...rad, ...ventet }] : []
    );
  });
});
