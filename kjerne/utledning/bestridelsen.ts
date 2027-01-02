/**
 * Bestridelsen av utsagn i en endringsordre i en ny KOE (EO-U54–EO-U59, #3175): hvilke bestridte
 * utsagn som virker, og hvilke en ny endringsordre har gjort opp. Alt leses av KOE-saken alene.
 * Utsagnene og deres spor står i bestridelsen, frosset da den ble sendt (`BestridtUtsagn`).
 */

import { innholdIFristen, type FristIKravet } from '../spor/frist/format.ts';
import {
  KRAVSPOR,
  type BestridtUtsagn,
  type Kravet,
  type Kravspor,
  type StaaendePost,
} from '../typer.ts';
import { alleKravene } from './bortfallet.ts';
import { gjeldendeKravene } from './endringsordre.ts';
import {
  bestridtAvFristen,
  dageneBlir,
  dageneUtenEndring,
  gjelderSammePost,
  somStaar,
  utsagneneDetGjelder,
} from './oppgjoeret.ts';
import { avsluttetAvTe } from './predikater.ts';
import type { Utledning } from './typer.ts';

/**
 * Utsagnene i sporet med et krav som står, eller en enighet som ikke er ført. Har totalentreprenøren
 * godtatt et avslag, står kravet ikke lenger, heller ikke om byggherren svarer på nytt (EO-U74).
 */
function bestridtISporet(
  u: Utledning,
  spor: Kravspor,
  alle: readonly BestridtUtsagn[]
): BestridtUtsagn[] {
  const { gjeldendeKrav: krav, enighet, enigheterOmEldreSvar } = u.spor[spor];
  if (!krav) return [];
  const siste = enighet ?? enigheterOmEldreSvar.at(-1);
  const svar = siste && u.svar[siste.grunnlag.svar].svar;
  const avslaatt =
    svar?.gjelder === krav.id ? utsagneneDetGjelder(alle, { krav, avslag: svar }) : [];
  return utsagneneDetGjelder(alle, { krav }).filter((b) => !avslaatt.includes(b));
}

/** De bestridte utsagnene (EO-U99), også når en ny endringsordre har gjort dem opp. */
export function ikkeOpphevet(u: Utledning): BestridtUtsagn[] {
  const alle = u.bestridelsen?.utsagn ?? [];
  if (!alle.length || avsluttetAvTe(u)) return [];
  const bestridt = KRAVSPOR.flatMap((spor) => bestridtISporet(u, spor, alle));
  return alle.filter((b) => bestridt.some((x) => gjelderSammePost(b, x)));
}

/**
 * Kravene byggherren må ta stilling til i en ny endringsordre, med de bestridte utsagnene hvert av
 * dem fortsatt står mot. Et krav der bestridelsen er over for alle postene det gjelder, er ikke med
 * (EO-U74).
 */
export function kraveneSomStaar(u: Utledning): Kravet[] {
  const bestridt = new Set(ikkeOpphevet(u).map((b) => b.id));
  return gjeldendeKravene(u).flatMap((k) => {
    if (!k.bestrider) return [k];
    const bestrider = k.bestrider.filter((id) => bestridt.has(id));
    return bestrider.length ? [{ ...k, bestrider }] : [];
  });
}

/**
 * Fristene byggherren tar stilling til i posten som svarer på fristkravet `kravet` (`kraveneSomStaar`): dem
 * totalentreprenøren krever, og dagene i de samme postene som det ikke er krevd noe for (EO-U84).
 */
export function fristeneTilPosten(
  u: Utledning,
  kravet: Kravet
): { krevd: FristIKravet[]; uendret: ReturnType<typeof dageneUtenEndring> } {
  const krav = u.spor.frist.gjeldendeKrav;
  const frister = krav ? innholdIFristen(krav).frister : [];
  if (!kravet.bestrider) return { krevd: frister, uendret: [] };
  const mot = (u.bestridelsen?.utsagn ?? []).filter((b) => kravet.bestrider!.includes(b.id));
  const krevd = frister.filter((f) => bestridtAvFristen(mot, f).length);
  return { krevd, uendret: dageneUtenEndring(mot, dageneBlir(krevd, mot)) };
}

/** De bestridte utsagnene som virker: ikke opphevet, og ikke gjort opp av en ny endringsordre. */
export const virksommeBestridelser = (u: Utledning): BestridtUtsagn[] =>
  u.inngaarIEndringsordre ? [] : ikkeOpphevet(u);

/** De bestridte utsagnene en ny endringsordre har gjort opp, og som den derfor har erstattet. */
export const gjortOpp = (u: Utledning): BestridtUtsagn[] =>
  u.inngaarIEndringsordre ? ikkeOpphevet(u) : [];

/**
 * Hva saken `u` har gjort med posten bak `b`: en ny endringsordre har gjort den opp der, saken
 * bestrider den, eller `null`.
 */
export function postenISaken(b: BestridtUtsagn, u: Utledning): 'gjort_opp' | 'bestridt' | null {
  const samme = (x: BestridtUtsagn) => gjelderSammePost(b, x);
  if (gjortOpp(u).some(samme)) return 'gjort_opp';
  return virksommeBestridelser(u).some(samme) ? 'bestridt' : null;
}

/** Postene totalentreprenøren er uenig i i saken `u`, uten å ha krevd noe for dem der eller i en av `sakene`. */
export function posteneUtenKrav(u: Utledning, sakene: readonly Utledning[]): StaaendePost[] {
  const alle = u.bestridelsen?.utsagn ?? [];
  const krevd = [
    ...KRAVSPOR.flatMap((spor) => alleKravene(u, spor)).flatMap((krav) =>
      utsagneneDetGjelder(alle, { krav })
    ),
    ...sakene.flatMap(ikkeOpphevet),
  ];
  return somStaar(alle.filter((b) => !krevd.some((x) => gjelderSammePost(b, x))));
}
