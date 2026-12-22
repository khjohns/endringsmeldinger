/**
 * Oppgjøret av det som er bestridt (EO-U72–EO-U75, #3280): postene som står til en ny post erstatter
 * dem, det kravet eller den nye posten gjør dem til, og forskjellen. Et avslag endrer ikke noe av
 * det (EO-U73 ledd 1). En post, et fradrag og dager regnes likt.
 */

import { beloep, type Oere } from '../regler/beloep.ts';
import { fristnoekkel } from '../spor/frist/utledning.ts';
import type { BestridtUtsagn, Kravet, Postfrist, StaaendePost } from '../typer.ts';
import { gruppen } from './bestridelsen.ts';
import type { Utledning } from './typer.ts';

/**
 * Et fradrag: en post om vederlag under 0 kr, eller uten beløp etter enhetsprisene (GFK-U37,
 * GFK-U38). Et avslag har ikke spor og er aldri et fradrag.
 */
export const erFradrag = (p: { spor?: string; fradrag?: boolean; beloep?: number }): boolean =>
  p.spor === 'vederlag' && (p.fradrag === true || (p.beloep !== undefined && p.beloep < 0));

/** Postene bak de bestridte utsagnene, hver én gang. */
export const somStaar = (bestridt: readonly BestridtUtsagn[]): StaaendePost[] => [
  ...new Map(bestridt.flatMap((b) => b.staar).map((p) => [p.id, p])).values(),
];

/**
 * De bestridte utsagnene kravet står mot: det kravposten oppgir (EO-U75), og ellers alle i gruppen,
 * fordi fristen og den særskilte vederlagsjusteringen har ett krav hver.
 */
export function bestridtAvKravet(
  u: Pick<Utledning, 'bestridelsen'>,
  kravet: Pick<Kravet, 'spor' | 'saerskilt'>,
  bestrider: string | undefined
): BestridtUtsagn[] {
  const iGruppen = (u.bestridelsen?.utsagn ?? []).filter((b) => gruppen(b) === gruppen(kravet));
  return gruppen(kravet) === 'vederlagsjustering'
    ? iGruppen.filter((b) => b.id === bestrider)
    : iGruppen;
}

/** De bestridte utsagnene om vederlagsjusteringen, som kravpostene står mot. */
const omVederlagsjusteringen = (u: Pick<Utledning, 'bestridelsen'>): BestridtUtsagn[] =>
  (u.bestridelsen?.utsagn ?? []).filter((b) => gruppen(b) === 'vederlagsjustering');

/** Utsagnet kravposten bestrider: det totalentreprenøren oppgir, eller det eneste i gruppen (EO-U75). */
export function utsagnetKravpostenBestrider(
  u: Pick<Utledning, 'bestridelsen'>,
  oppgitt: string | undefined
): string | undefined {
  const utsagnene = omVederlagsjusteringen(u);
  return oppgitt ?? (utsagnene.length === 1 ? utsagnene[0].id : undefined);
}

/** Det krevde for det som står bak bestridte utsagn som deler post. */
export interface KravetOmPosten {
  staar: StaaendePost[];
  krevd: Oere | null;
}

/**
 * Vederlagskravet per post som står: kravpostene mot utsagn med den samme posten bak seg, samlet, og
 * den særskilte vederlagsjusteringen. Bare utsagn med et krav er med.
 */
export function vederlagskravetPerPost(
  u: Pick<Utledning, 'bestridelsen'>,
  kravposter: readonly { bestrider?: string; krevd: Oere | null }[],
  produktivitet: Oere | null | undefined
): KravetOmPosten[] {
  const perPost = new Map<string, { bestridt: BestridtUtsagn[]; krevd: (Oere | null)[] }>();
  for (const b of omVederlagsjusteringen(u)) {
    const mot = kravposter.filter((p) => utsagnetKravpostenBestrider(u, p.bestrider) === b.id);
    if (!mot.length) continue;
    const noekkel = b.staar.map((p) => p.id).join() || b.id;
    const g = perPost.get(noekkel) ?? { bestridt: [], krevd: [] };
    perPost.set(noekkel, {
      bestridt: [...g.bestridt, b],
      krevd: [...g.krevd, ...mot.map((p) => p.krevd)],
    });
  }
  const saerskilt = (u.bestridelsen?.utsagn ?? []).filter((b) => gruppen(b) === 'produktivitet');
  return [
    ...[...perPost.values()].map((g) => ({
      staar: somStaar(g.bestridt),
      krevd: summenAv(g.krevd),
    })),
    ...(produktivitet === undefined || !saerskilt.length
      ? []
      : [{ staar: somStaar(saerskilt), krevd: produktivitet }]),
  ];
}

/** Summen, eller `null` når et av beløpene er ukjent. */
export const summenAv = (beloepene: readonly (Oere | null)[]): Oere | null =>
  beloepene.reduce<Oere | null>((sum, b) => (sum === null || b === null ? null : sum + b), 0n);

/** Beløpet som står, i øre: 0 uten noen post, og `null` når en post er uten beløp. */
export const beloepetSomStaar = (staar: readonly StaaendePost[]): Oere | null =>
  summenAv(
    staar.map((p) => (p.spor === 'vederlag' && p.beloep !== undefined ? beloep(p.beloep) : null))
  );

/** Det postene skal bli, og forskjellen fra det som står, i øre. `null` når det er ukjent. */
export interface Oppgjoeret {
  blir: Oere | null;
  forskjellen: Oere | null;
}

/**
 * Kravet, eller beløpet byggherren godkjenner i et svar på det, mot det som står (EO-U73 ledd 2).
 * Mot et fradrag er kravet det totalentreprenøren krever i tillegg (EO-U58, EO-U72), og ellers er
 * det beløpet posten skal bli.
 */
export function kravetMotDetSomStaar(
  krevd: Oere | null,
  staar: readonly StaaendePost[]
): Oppgjoeret {
  const foer = beloepetSomStaar(staar);
  return staar.some(erFradrag)
    ? { blir: summenAv([foer, krevd]), forskjellen: krevd }
    : {
        blir: krevd,
        forskjellen: krevd === null || foer === null ? null : krevd - foer,
      };
}

/** Dagene en frist skal bli, og forskjellen fra det som står. */
export interface Dagene {
  frist: Omit<Postfrist, 'dager'>;
  blir: number;
  forskjellen: number;
}

/** Dagene per frist mot det som står (EO-U73 ledd 2). En frist bare den ene siden har, er 0 dager i den andre. */
export function dageneMotDetSomStaar(
  blir: readonly Postfrist[],
  staar: readonly StaaendePost[]
): Dagene[] {
  const dagene = new Map<string, Dagene>();
  for (const { dager, ...frist } of blir)
    dagene.set(fristnoekkel(frist), { frist, blir: dager, forskjellen: dager });
  for (const { dager, ...frist } of staar.flatMap((p) => (p.spor === 'frist' ? p.frister : []))) {
    const k = fristnoekkel(frist);
    const d = dagene.get(k) ?? { frist, blir: 0, forskjellen: 0 };
    dagene.set(k, { ...d, forskjellen: d.forskjellen - dager });
  }
  return [...dagene.values()];
}
