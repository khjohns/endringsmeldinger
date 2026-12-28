/**
 * Det brevteksten deler med linjen for byggherrens standpunkt og visningen: beløpet avrundet som
 * reglene runder, ordningen av leddene etter laget og punktene i brevet. Linjen står i
 * `frosset/linje.ts`, og ordene i `frosset/ordlyd.ts`.
 */

import { ENDRINGSORDRENS_ORD, kronerAvOere, LEDETEKSTEN_FOR_BEGRUNNELSEN } from './ordlyd.ts';
import { beloep } from '../regler/beloep.ts';
import { ENDRINGSORDREPUNKTENE, FORBEHOLDET } from '../format/brevet.ts';
import {
  hjemmelenI,
  innsigelsesnoekkel,
  medMellomrom,
  SAMMENDRAGET,
  tekstenILeddene,
} from '../format/blanketten.ts';
import type { Avsnitt, Blankett } from '../typer.ts';

export { dager, KORRESPONDANSETYPEN, medHardeMellomrom } from './ordlyd.ts';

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

/** Punktet med akseptfristen sist i svaret (HF-U23 punkt 2, arbeidsvalget 14.11 i #502). */
export const AKSEPTFRISTEN = 'akseptfrist';

/**
 * Delene uten begrunnelse (LV-U71; forholdet etter #2145, LV-U41, MM-U50; akseptfristen etter
 * HF-U23 punkt 5). Forbeholdet har sitt eget felt i svaret.
 */
const UTEN_BEGRUNNELSE: ReadonlySet<string> = new Set([
  FORHOLDET,
  AKSEPTFRISTEN,
  FORBEHOLDET,
  SAMMENDRAGET,
]);

/** Et punkt i brevet som tar en begrunnelse (`punkteneMedBegrunnelse`). */
export interface PunktMedBegrunnelse {
  punkt: string;
  overskrift?: string;
  /** Overskriften, eller det første avsnittet i et punkt uten overskrift. */
  foerstIPunktet: string;
}

/**
 * Stedene for partens begrunnelser i en del i blankettform, med nøklene de har i kommandoen: hver
 * kravpost og frist, innsigelsen etter en bestemmelse når posten også har et tall som forutsetter at
 * den ikke fører frem (P4 i eksempel 2), og ellers punktet selv (BL-1, BL-5).
 */
function stedeneIBlanketten(a: Avsnitt, { ruter }: Blankett): PunktMedBegrunnelse[] {
  const rader = ruter.flatMap((r) =>
    r.art === 'post' ? [r.rad] : r.art === 'tabell' && r.gjelder !== 'del' ? r.rader : []
  );
  if (!rader.length) {
    // Begrunnelsen står etter det siste feltet, så feltet har navnet når punktet har flere.
    const ledetekst = ruter
      .flatMap((r) =>
        r.art === 'felt' && r.ledetekst ? [medMellomrom(r.ledetekst, r.tillegg)] : []
      )
      .at(-1);
    const navn = ledetekst ?? a.overskrift;
    return [
      {
        punkt: a.punkt!,
        ...(ledetekst === undefined && a.overskrift ? { overskrift: a.overskrift } : {}),
        foerstIPunktet: navn ?? a.laast.split('\n\n', 1)[0]!,
      },
    ];
  }
  return rader.flatMap((rad) => {
    const [foerste, andre] = rad.celler.map((c) => tekstenILeddene(c.tekst));
    // Den særskilte vederlagsjusteringen har ikke noe postnummer.
    const navn = foerste === rad.noekkel && andre ? `${foerste} ${andre}` : foerste || andre!;
    const iRaden = rad.ruter ?? [];
    return [
      ...iRaden.flatMap((r, i) => {
        const hjemmel = r.art === 'felt' && hjemmelenI(r.tillegg);
        // BL-20 og #3631: I svar på vederlagskrav står vilkåret over posten.
        const egenPost =
          hjemmel === '34.1.3' && ruter.some((x) => x.art === 'post' && x.rad === rad);
        return hjemmel &&
          iRaden.slice(i).some((x) => x.art === 'tallrad' && (egenPost || x.vilkaar))
          ? [
              {
                punkt: innsigelsesnoekkel(rad.noekkel, hjemmel),
                foerstIPunktet: `${navn}: ${medMellomrom(r.ledetekst, r.tillegg)}`,
              },
            ]
          : [];
      }),
      { punkt: rad.noekkel, foerstIPunktet: navn },
    ];
  });
}

/** En post i tabellen kan også ha en egen rute. Ruten har stedene, og står da for posten. */
function utenGjentatte(stedene: { gjelder: string; sted: PunktMedBegrunnelse }[]) {
  const noekkelen = ({ gjelder, sted }: (typeof stedene)[number]) => `${gjelder} ${sted.punkt}`;
  const siste = new Map(stedene.map((s, i) => [noekkelen(s), i]));
  return stedene.filter((s, i) => siste.get(noekkelen(s)) === i).map(({ sted }) => sted);
}

/** LV-U71: stedene i en blankett som tar en begrunnelse, i brevets rekkefølge. */
export const punkteneMedBegrunnelse = (avsnitt: readonly Avsnitt[]): PunktMedBegrunnelse[] =>
  utenGjentatte(
    avsnitt.flatMap((a) =>
      a.punkt === undefined || UTEN_BEGRUNNELSE.has(a.punkt) || a.oppbygning?.art !== 'blankett'
        ? []
        : stedeneIBlanketten(a, a.oppbygning).map((sted) => ({ gjelder: a.gjelder, sted }))
    )
  );
