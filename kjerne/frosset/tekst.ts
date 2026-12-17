/**
 * Det brevteksten deler med linjen for byggherrens standpunkt og visningen: beløpet avrundet som
 * reglene runder, ordningen av leddene etter laget og punktene i brevet. Linjen står i
 * `frosset/linje.ts`, og ordene i `frosset/ordlyd.ts`.
 */

import { ENDRINGSORDRENS_ORD, kronerAvOere, LEDETEKSTEN_FOR_BEGRUNNELSEN } from './ordlyd.ts';
import { beloep } from '../regler/beloep.ts';
import { ENDRINGSORDREPUNKTENE, FORBEHOLDET, OVERSIKTEN, tekstenIDelen } from '../format/brevet.ts';
import type { Avsnitt } from '../typer.ts';

export {
  dager,
  INNSIGELSEN_MOT,
  KORRESPONDANSETYPEN,
  medHardeMellomrom,
  vilkaaretILagslinjen,
} from './ordlyd.ts';

/** Kroner med ordene i brevet (`kronerAvOere`), avrundet til hele øre som reglene runder (`beloep`). */
export const kroner = (n: number): string => kronerAvOere(beloep(n)!);

/**
 * Leddene ordnet etter laget, så standpunktene i samme lag står under én etikett (OV-U32). Et
 * ledd uten lag står med sporets første lag, `foerste`, og aldri under en senere etikett
 * (OV-U33; spørsmål 8 i spørsmålsfila for #1663, 09.11). Ellers beholdes rekkefølgen.
 */
export function iLagene<T>(ledd: T[], plass: (l: T) => number | null, foerste: number): T[] {
  return ledd
    .map((l) => ({ l, k: plass(l) ?? foerste }))
    .sort((a, b) => a.k - b.k)
    .map(({ l }) => l);
}

/** Punktet med innledningen i svaret, først i brevet og uten overskrift. */
export const INNLEDNINGEN = 'innledning';

/**
 * Punktet med forholdet i svaret på vederlaget og fristen: det første laget når forholdet er
 * avslått eller varselet etter punkt 32.2 er påberopt for sent (OV-U32, LV-U34).
 */
export const FORHOLDET = 'forholdet';

/** Partens utdypning under et punkt, med ledeteksten over den (V4 og V11 i brevform C). */
export interface Partstekst {
  partstekst: string;
  ledetekst: string | null;
}

/**
 * Ledeteksten over partens utdypning under et punkt, når brevet sendes: «Begrunnelse» når punktet
 * har låst tekst (V4). Står punktet bare med overskriften, som «Begrunnelse» i kravet, er
 * overskriften ledeteksten. Forbeholdet har ledeteksten fra løsningen i den låste teksten (V11,
 * LV-U81, KA-U87). Et element uten punkter har utdypningen som et vanlig avsnitt, som beskrivelsen
 * av forholdet i påberopelsen. Ledeteksten fryses med punktet (LV-U100).
 */
export function ledeteksten(
  a: Pick<Avsnitt, 'punkt' | 'overskrift' | 'laast' | 'utdypning'>
): string | null {
  if (!a.utdypning || a.punkt === undefined) return null;
  // BF-06: beskrivelsen i endringsordren er byggherrens pålegg, ikke en begrunnelse.
  const [endringen, , konsekvensene] = ENDRINGSORDREPUNKTENE;
  if (a.punkt === endringen) return ENDRINGSORDRENS_ORD.endringen.ledetekst;
  if (a.punkt === konsekvensene) return ENDRINGSORDRENS_ORD.konsekvenser.ledetekst;
  return a.punkt !== FORBEHOLDET && a.laast !== a.overskrift ? LEDETEKSTEN_FOR_BEGRUNNELSEN : null;
}

/** Punktet med ledeteksten det skal fryses med, når det har en (LV-U100). */
export const medLedeteksten = <A extends Avsnitt>(a: A): A => {
  const ledetekst = ledeteksten(a);
  return ledetekst === null ? a : { ...a, ledetekst };
};

/**
 * Partens utdypning under et punkt, med ledeteksten punktet ble frosset med (LV-U100). Et element
 * uten punkter har utdypningen som et vanlig avsnitt.
 */
export function partensTekst(
  a: Pick<Avsnitt, 'punkt' | 'utdypning' | 'ledetekst'>
): Partstekst | null {
  if (!a.utdypning || a.punkt === undefined) return null;
  return { partstekst: a.utdypning, ledetekst: a.ledetekst ?? null };
}

/** Et punkt for en kravpost har kravpostens faste betegnelse som navn (KA-U53). */
export const erKravpostpunkt = (punkt: string | undefined): boolean =>
  punkt !== undefined && /^P[1-9]\d*$/.test(punkt);

/** Punktet med akseptfristen sist i svaret (HF-U23 punkt 2, arbeidsvalget 14.11 i #502). */
export const AKSEPTFRISTEN = 'akseptfrist';

/**
 * Punktene i svaret uten utdypning (LV-U71; forholdet etter #2145, LV-U41, MM-U50; akseptfristen
 * etter HF-U23 punkt 5).
 */
export const UTEN_BEGRUNNELSE_I_SVARET: readonly string[] = [
  INNLEDNINGEN,
  OVERSIKTEN,
  FORHOLDET,
  AKSEPTFRISTEN,
];

// Forbeholdet har sitt eget felt i svaret.
const UTEN_BEGRUNNELSE = new Set([...UTEN_BEGRUNNELSE_I_SVARET, FORBEHOLDET]);

/** Et punkt i brevet som tar en begrunnelse (`punkteneMedBegrunnelse`). */
export interface PunktMedBegrunnelse {
  punkt: string;
  overskrift?: string;
  /**
   * Avsnittet som navngir kravposten, først i punktet: i et trekk, og i en kravpost i et krav sendt
   * før posten fikk overskriften (KA-U53, #2857).
   */
  kravpost?: string;
  /** Overskriften, eller det første avsnittet i et punkt uten overskrift. */
  foerstIPunktet: string;
}

const punkteneMed = (
  avsnitt: readonly Avsnitt[],
  uten: ReadonlySet<string>
): PunktMedBegrunnelse[] =>
  avsnitt.flatMap((a) => {
    if (a.punkt === undefined || uten.has(a.punkt)) return [];
    const foerste = a.oppbygning?.art === 'avsnitt' ? a.oppbygning.deler?.[0] : undefined;
    return [
      {
        punkt: a.punkt,
        ...(a.overskrift === undefined ? {} : { overskrift: a.overskrift }),
        ...(foerste?.art === 'kravpost' ? { kravpost: tekstenIDelen(foerste) } : {}),
        foerstIPunktet:
          a.overskrift ?? (foerste ? tekstenIDelen(foerste) : a.laast.split('\n\n', 1)[0]!),
      },
    ];
  });

/**
 * LV-U71: punktene i brevet som tar en begrunnelse, i brevets rekkefølge. Kravposten står i
 * overskriften, i vederlagskravet (#2857) og i byggherrens svar (LV-U78). I et trekk, og i et krav
 * sendt før #2857, er den avsnittet først i punktet.
 */
export const punkteneMedBegrunnelse = (avsnitt: readonly Avsnitt[]): PunktMedBegrunnelse[] =>
  punkteneMed(avsnitt, UTEN_BEGRUNNELSE);
