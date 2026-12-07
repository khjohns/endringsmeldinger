/**
 * Det brevteksten deler med linjen for byggherrens standpunkt og visningen: beløpet avrundet som
 * reglene runder, ordningen av leddene etter laget og punktene i brevet. Linjen står i
 * `frosset/linje.ts`, og ordene i `frosset/ordlyd.ts`.
 */

import { kronerAvOere, LEDETEKSTEN_FOR_BEGRUNNELSEN } from './ordlyd.ts';
import { beloep } from '../regler/beloep.ts';
import type { Avsnitt, Avsnittsdel, Sakskode } from '../typer.ts';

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

/** Sakens kode slik brevene omtaler saken, uten utfylling: «KOE-17» (LV-U44, LV-U45). */
export const sakensKode = (s: Sakskode): string => `${s.kode.toUpperCase()}-${s.loepenummer}`;

/** Punktet med innledningen i svaret, først i brevet og uten overskrift. */
export const INNLEDNINGEN = 'innledning';

/** Punktet med oversiktstabellen i svaret (OV-U73). Cellene står adskilt med tabulator. */
export const OVERSIKTEN = 'oversikt';

/** Punktet med forbeholdet i svaret etter GR-U34, sist i svaret. */
export const FORBEHOLDET = 'forbehold';

/** U-6 i BF-37: punktet for hvert varsel i et brev med flere varsler. */
export const VARSELPUNKTET = 'varsel';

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
 * Partens utdypning under et punkt står med innrykk, og med ledeteksten «Begrunnelse» når punktet
 * har låst tekst (V4). Står punktet bare med overskriften, som «Begrunnelse» i kravet, er
 * overskriften ledeteksten. Forbeholdet har ledeteksten fra løsningen i den låste teksten (V11,
 * LV-U81, KA-U87). Et element uten punkter har utdypningen som et vanlig avsnitt, som beskrivelsen av
 * forholdet i påberopelsen.
 */
export function partensTekst(
  a: Pick<Avsnitt, 'punkt' | 'overskrift' | 'laast' | 'utdypning'>
): Partstekst | null {
  if (!a.utdypning || a.punkt === undefined) return null;
  return {
    partstekst: a.utdypning,
    ledetekst:
      a.punkt !== FORBEHOLDET && a.laast !== a.overskrift ? LEDETEKSTEN_FOR_BEGRUNNELSEN : null,
  };
}

export const tekstenIDelen = (del: Avsnittsdel): string =>
  del.art === 'tekst'
    ? del.tekst
    : (del.art === 'lagslinje' ? del.etikett : del.betegnelse) + (del.fortsettelse ?? '');

/** Den låste teksten i den lagrede inndelingen, med skilletegnene PDF-en bruker. */
export function laastMedOppbygning(
  a: Pick<Avsnitt, 'overskrift' | 'oppbygning'>
): string | undefined {
  const oppbygning = a.oppbygning;
  if (oppbygning === undefined) return undefined;
  const deler =
    oppbygning.art === 'tabell'
      ? [oppbygning.rader.map((rad) => rad.join('\t')).join('\n')]
      : (oppbygning.deler ?? []).map(tekstenIDelen);
  return (a.overskrift === undefined ? deler : [a.overskrift, ...deler]).join('\n\n');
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
  /** Avsnittet som navngir kravposten, først i et punkt for en kravpost (KA-U53). */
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
 * LV-U71: punktene i brevet som tar en begrunnelse, i brevets rekkefølge. Kravposten er avsnittet
 * brevteksten for vederlagskravet setter først i punktet for kravposten (`kravposttekst` i
 * `spor/vederlag/tekst.ts`). I byggherrens svar står kravposten i overskriften (LV-U78).
 */
export const punkteneMedBegrunnelse = (avsnitt: readonly Avsnitt[]): PunktMedBegrunnelse[] =>
  punkteneMed(avsnitt, UTEN_BEGRUNNELSE);
