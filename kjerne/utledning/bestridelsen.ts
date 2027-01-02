/**
 * Bestridelsen av utsagn i en endringsordre i en ny KOE (EO-U54–EO-U59, #3175): hvilke bestridte
 * utsagn som virker, og hvilke en ny endringsordre har gjort opp. Alt leses av KOE-saken alene.
 * Utsagnene og deres spor står i bestridelsen, frosset da den ble sendt (`BestridtUtsagn`).
 */

import { innholdIFristen, type FristIKravet } from '../spor/frist/format.ts';
import type { BestridtUtsagn, Kravet } from '../typer.ts';
import { gjeldendeKravene } from './endringsordre.ts';
import { erOver } from './krevdefrister.ts';
import {
  bestridtAvFristen,
  dageneBlir,
  dageneUtenEndring,
  gjelderSammePost,
} from './oppgjoeret.ts';
import { avsluttetAvTe } from './predikater.ts';
import type { Utledning } from './typer.ts';

/**
 * De bestridte utsagnene der bestridelsen ikke er over: Det siste totalentreprenøren har sagt om
 * posten, avgjør (EO-U76, EO-U93 til EO-U97). Er saken avsluttet, er den over for alle (OV-U151).
 */
export function ikkeOpphevet(u: Utledning): BestridtUtsagn[] {
  const alle = u.bestridelsen?.utsagn ?? [];
  if (!alle.length || avsluttetAvTe(u)) return [];
  const over = erOver(u, alle);
  return alle.filter((b) => !over.has(b));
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
