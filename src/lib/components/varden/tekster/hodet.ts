import type { Spor } from '#kjerne/typer.ts';
import type { Brevref } from '../lesing';
import { brevref } from './felles';
import { dato, haerdet } from './format';
import { liten } from './fristkrav';

/**
 * Linja under tittelen i hodet på et skjema som blir et brev: teksten før lenken, lenken til
 * brevet og teksten etter, lest som fortsettelsen av tittelen (#3020, skissen
 * `brevhodet-i-skjemaet.html`). Uten `lenke` står linja uten lenke.
 */
export interface Gjelderlinje {
  foer: string;
  lenke: string | null;
  etter: string;
}

type Brevmeddato = Brevref & { sendt?: string | null };

// Omtalen av registrert korrespondanse har datoen i seg (LV-U45).
const brevetMedDato = (b: Brevmeddato) =>
  b.nummer === null && b.omtale
    ? { lenke: b.omtale, etter: '' }
    : { lenke: brevref(b), etter: ` av ${dato(b.sendt ?? b.registrert)}` };

const SPORET: Record<Spor, string> = {
  forhold: 'forholdet',
  vederlag: 'vederlagsjusteringen',
  frist: 'fristforlengelsen',
};

export const HODET = haerdet({
  brevnummer: (nummer: number) => `Brev ${nummer}`,
  /** For skjermleseren, som ikke ser at brevet går til den andre parten (#3020 punkt 9). */
  tilMottaker: (mottaker: string) => `til ${mottaker}`,
  /** «i brev 3 av 1. oktober 2026». `gjeldende` står bare når kravet har flere versjoner. */
  svar: (b: Brevmeddato, gjeldende: 'krav' | 'påberopelse' | null = null): Gjelderlinje => ({
    foer: gjeldende ? `i gjeldende ${gjeldende}, ` : 'i ',
    ...brevetMedDato(b),
  }),
  /** «oppdaterer kravet i brev 3 av 1. januar 2027». */
  oppdaterer: (hva: 'kravet' | 'påberopelsen', b: Brevmeddato): Gjelderlinje => ({
    foer: `oppdaterer ${hva} i `,
    ...brevetMedDato(b),
  }),
  /** «for svikt i byggherrens prosjektering, påberopt i brev 1». */
  forholdet: (navn: string | null, b: Brevref): Gjelderlinje => ({
    foer: `for ${navn ? liten(navn) : 'forholdet'}, påberopt i `,
    lenke: brevref(b),
    etter: '',
  }),
  /**
   * «om vederlagsjusteringen, viser til brev 4 av 1. oktober 2026»: sporene brevet innlegget viser
   * til, er i, og brevet, som datolinja i tråden sier det (språkfila, #3066).
   */
  sporet: (spor: readonly Spor[], viserTil: Brevmeddato | null = null): Gjelderlinje => {
    const om = `om ${(['forhold', 'vederlag', 'frist'] as const)
      .filter((s) => spor.includes(s))
      .map((s) => SPORET[s])
      .join(' og ')}`;
    return viserTil
      ? { foer: `${om}, viser til `, ...brevetMedDato(viserTil) }
      : { foer: om, lenke: null, etter: '' };
  },
});
