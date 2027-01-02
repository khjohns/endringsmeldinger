/**
 * Bestridelsen av utsagn i en endringsordre i en ny KOE (EO-U54–EO-U59, #3175): hvilke bestridte
 * utsagn som virker, og hvilke en ny endringsordre har gjort opp. Alt leses av KOE-saken alene.
 * Utsagnene og deres spor står i bestridelsen, frosset da den ble sendt (`BestridtUtsagn`).
 */

import { KRAVSPOR, type BestridtUtsagn, type Kravet } from '../typer.ts';
import { enighetenOm } from './aksepten.ts';
import { gjeldendeKravene } from './endringsordre.ts';
import { erOver } from './krevdefrister.ts';
import { gjelderSammePost, utsagneneDetGjelder } from './oppgjoeret.ts';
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
  const krevd = new Set(
    KRAVSPOR.flatMap((n) => {
      const { gjeldendeKrav: krav, svar } = u.spor[n];
      if (!krav) return [];
      // En post svaret endret, er til oppgjør når svaret er godtatt, også når kravet lot den stå
      // (EO-U92 tilfelle 1).
      const godtatt = svar.filter((s) => s.gjelder === krav.id && enighetenOm(u.spor[n], s));
      const alle = u.bestridelsen?.utsagn ?? [];
      return [{ krav }, ...godtatt.map((s) => ({ krav, svar: s }))].flatMap((x) =>
        utsagneneDetGjelder(alle, x)
      );
    }).map((b) => b.id)
  );
  return gjeldendeKravene(u).flatMap((k) => {
    if (!k.bestrider) return [k];
    const bestrider = k.bestrider.filter((id) => bestridt.has(id));
    return bestrider.some((id) => krevd.has(id)) ? [{ ...k, bestrider }] : [];
  });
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
