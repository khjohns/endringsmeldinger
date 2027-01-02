/**
 * Bestridelsen av utsagn i en endringsordre i en ny KOE (EO-U54–EO-U59, #3175): hvilke bestridte
 * utsagn som virker, og hvilke en ny endringsordre har gjort opp. Alt leses av KOE-saken alene.
 * Utsagnene og deres spor står i bestridelsen, frosset da den ble sendt (`BestridtUtsagn`).
 */

import { dokumenterI } from '../format/leser.ts';
import { KRAVSPOR, type BestridtUtsagn, type Krav, type Kravet, type Svar } from '../typer.ts';
import { enighetenOm } from './aksepten.ts';
import { alleKravene } from './bortfallet.ts';
import { gjeldendeKravene } from './endringsordre.ts';
import { gjelderSammePost, utsagneneDetGjelder } from './oppgjoeret.ts';
import { avsluttetAvTe } from './predikater.ts';
import type { Utledning } from './typer.ts';

/** Et krav, et trekk eller en aksept: postene det gjelder, og dem som er bestridt etterpå. */
interface OmPostene {
  /** Da brevet ble registrert (`Dokument.registrert`). */
  registrert: string;
  gjelder: BestridtUtsagn[];
  bestridt: BestridtUtsagn[];
}

type Sagt = Omit<OmPostene, 'registrert'>;

/** De bestridte utsagnene svaret på kravet endrer: dem det gjelder, og ikke avslår (EO-U73 ledd 1). */
export function endretAv(
  alle: readonly BestridtUtsagn[],
  krav: Krav,
  svar: Svar
): BestridtUtsagn[] {
  const avslaatt = utsagneneDetGjelder(alle, { krav, avslag: svar });
  return utsagneneDetGjelder(alle, { krav, svar }).filter((b) => !avslaatt.includes(b));
}

/**
 * Det totalentreprenøren har sagt om postene, i rekkefølgen i journalen. Byggherrens svar er ikke med
 * (EO-U93). Etter at saken inngår i en ny endringsordre, kommer det ikke mer (EO-U49 punkt 12).
 */
function sagtOmPostene(u: Utledning, alle: readonly BestridtUtsagn[]): OmPostene[] {
  const krevdI = (krav: readonly Krav[]) =>
    krav.flatMap((k) => utsagneneDetGjelder(alle, { krav: k }));

  /** Kravene som faller bort med trekket eller med innsigelsen etter punkt 32.2 (EO-U94, EO-U95). */
  const bortfallet = (utsagn: string): Sagt => ({
    gjelder: krevdI(
      KRAVSPOR.flatMap((n) => alleKravene(u, n)).filter((k) => u.bortfall[k.id]?.utsagn === utsagn)
    ),
    bestridt: [],
  });

  const aksepten = (id: string): Sagt[] => {
    const svar = u.svar[id]?.svar;
    const krav = svar && alleKravene(u, svar.spor).find((k) => k.id === svar.gjelder);
    if (!krav) return [];
    return [
      { gjelder: utsagneneDetGjelder(alle, { krav, svar }), bestridt: endretAv(alle, krav, svar) },
    ];
  };

  // En post som er ute av kravet, er trukket (EO-U76 punkt 1), også når fristen settes tilbake til
  // dagene som står (EO-U97).
  const kravet = (k: Krav): Sagt => {
    const versjonene = alleKravene(u, k.spor);
    const tidligere = versjonene.slice(
      0,
      versjonene.findIndex((x) => x.id === k.id)
    );
    return { gjelder: krevdI(tidligere), bestridt: krevdI([k]) };
  };

  return [...dokumenterI(u.journal)].flatMap((d) =>
    [
      ...d.utsagn.flatMap((x) => [
        bortfallet(x.id),
        ...(x.art === 'aksept' ? aksepten(x.gjelder) : []),
      ]),
      ...d.krav.map(kravet),
    ].map((sagt) => ({ ...sagt, registrert: d.registrert }))
  );
}

/**
 * Da totalentreprenøren sist bestred posten bak `b` i saken: med kravet eller aksepten, eller med
 * bestridelsen når posten ikke er krevd endret (EO-U97).
 */
export const sistBestridt = (u: Utledning, b: BestridtUtsagn): string =>
  sagtOmPostene(u, u.bestridelsen?.utsagn ?? [])
    .filter(({ bestridt }) => bestridt.some((x) => gjelderSammePost(b, x)))
    .at(-1)?.registrert ??
  [...dokumenterI(u.journal)].find((d) => d.utsagn.some((x) => x.art === 'bestridelse_av_utsagn'))!
    .registrert;

/**
 * De bestridte utsagnene der bestridelsen ikke er over: Det siste totalentreprenøren har sagt om
 * posten, avgjør (EO-U76, EO-U93 til EO-U97). Er saken avsluttet, er den over for alle (OV-U151).
 */
export function ikkeOpphevet(u: Utledning): BestridtUtsagn[] {
  const alle = u.bestridelsen?.utsagn ?? [];
  if (!alle.length || avsluttetAvTe(u)) return [];
  const over = new Set<BestridtUtsagn>();
  for (const { gjelder, bestridt } of sagtOmPostene(u, alle)) {
    for (const b of alle) {
      if (gjelder.some((x) => gjelderSammePost(b, x))) over.add(b);
      if (bestridt.some((x) => gjelderSammePost(b, x))) over.delete(b);
    }
  }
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
