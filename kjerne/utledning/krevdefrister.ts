/**
 * Det totalentreprenøren har sagt om postene og avslagene saken bestrider, og hvilke frister i kravet som
 * fortsatt er krevd (EO-U76, EO-U93 til EO-U97). Fristen leser fila, så den importerer verken
 * `predikater.ts` eller `endringsordre.ts`, som leser fristen.
 */

import { dokumenterI } from '../format/leser.ts';
import { innholdIFristen, type FristIKravet } from '../spor/frist/format.ts';
import { KRAVSPOR, type BestridtUtsagn, type Krav } from '../typer.ts';
import { alleKravene } from './bortfallet.ts';
import {
  bestridtAvFristkravet,
  gjelderSammePost,
  utsagneneDetGjelder,
  utsagneneFristenGjelder,
} from './oppgjoeret.ts';
import type { Utledning } from './typer.ts';

/** Et krav, et trekk eller en aksept: postene det gjelder, og dem som er bestridt etterpå. */
interface OmPostene {
  gjelder: BestridtUtsagn[];
  bestridt: BestridtUtsagn[];
  /** Totalentreprenøren har trukket bestridelsen uttrykkelig (EO-U95). */
  trukket?: true;
}

/**
 * Det totalentreprenøren har sagt om postene, i rekkefølgen i journalen. Byggherrens svar er ikke med
 * (EO-U93). Etter at saken inngår i en ny endringsordre, kommer det ikke mer (EO-U49 punkt 12).
 */
function sagtOmPostene(u: Utledning, alle: readonly BestridtUtsagn[]): OmPostene[] {
  const krevdI = (krav: readonly Krav[]) =>
    krav.flatMap((k) => utsagneneDetGjelder(alle, { krav: k }));

  /** Kravene som faller bort med trekket eller med innsigelsen etter punkt 32.2 (EO-U94, EO-U95). */
  const bortfallet = (utsagn: string): OmPostene => ({
    gjelder: krevdI(
      KRAVSPOR.flatMap((n) => alleKravene(u, n)).filter((k) => u.bortfall[k.id]?.utsagn === utsagn)
    ),
    bestridt: [],
  });

  const aksepten = (id: string): OmPostene[] => {
    const svar = u.svar[id]?.svar;
    const krav = svar && alleKravene(u, svar.spor).find((k) => k.id === svar.gjelder);
    if (!krav) return [];
    const gjelder = utsagneneDetGjelder(alle, { krav, svar });
    const avslaatt = utsagneneDetGjelder(alle, { krav, avslag: svar });
    return [{ gjelder, bestridt: gjelder.filter((b) => !avslaatt.includes(b)) }];
  };

  // En post som er ute av kravet, er trukket (EO-U76 punkt 1, EO-U97).
  const kravet = (k: Krav): OmPostene => {
    const versjonene = alleKravene(u, k.spor);
    const tidligere = versjonene.slice(
      0,
      versjonene.findIndex((x) => x.id === k.id)
    );
    return { gjelder: krevdI(tidligere), bestridt: krevdI([k]) };
  };

  return [...dokumenterI(u.journal)].flatMap((d) => [
    ...d.utsagn.flatMap((x) => [
      bortfallet(x.id),
      ...(x.art === 'aksept' ? aksepten(x.gjelder) : []),
      // EO-U95, EO-U96.
      ...(x.art === 'trekk_av_bestridelse'
        ? [
            {
              gjelder: alle.filter((b) => x.utsagn.includes(b.id)),
              bestridt: [],
              trukket: true as const,
            },
          ]
        : []),
    ]),
    ...d.krav.map(kravet),
  ]);
}

/**
 * Utsagnene der bestridelsen er over, og om den er trukket. Et trekk står til totalentreprenøren bestrider
 * utsagnet igjen, også når de senere godtar et svar på kravet det var med i (EO-U96).
 */
export function erOver(
  u: Utledning,
  alle: readonly BestridtUtsagn[]
): ReadonlyMap<BestridtUtsagn, { trukket: boolean }> {
  const over = new Map<BestridtUtsagn, { trukket: boolean }>();
  for (const { gjelder, bestridt, trukket = false } of sagtOmPostene(u, alle)) {
    for (const b of alle) {
      if (gjelder.some((x) => gjelderSammePost(b, x)))
        over.set(b, { trukket: trukket || over.get(b)?.trukket === true });
      if (bestridt.some((x) => gjelderSammePost(b, x))) over.delete(b);
    }
  }
  return over;
}

/** De bestridte utsagnene totalentreprenøren ikke har trukket bestridelsen av (EO-U95). */
export function ikkeTrukket(u: Utledning): BestridtUtsagn[] {
  const alle = u.bestridelsen?.utsagn ?? [];
  if (!alle.length) return [];
  const over = erOver(u, alle);
  return alle.filter((b) => !over.get(b)?.trukket);
}

/**
 * Fristene i `krav` som fortsatt er krevd. En frist er ikke krevd lenger når bestridelsen av alt den
 * gjaldt da kravet ble sendt, er trukket (EO-U76 punkt 1, EO-U84, EO-U96). Er avslaget godtatt uten et
 * trekk, er fristen fortsatt med (EO-U92).
 */
export function fristeneSomErKrevd(u: Utledning, krav: Pick<Krav, 'innhold'>): FristIKravet[] {
  const { frister } = innholdIFristen(krav);
  const alle = u.bestridelsen?.utsagn ?? [];
  if (!alle.length) return frister;
  const staar = new Set(ikkeTrukket(u));
  const mot = bestridtAvFristkravet(alle, krav);
  return frister.filter((f) => {
    const gjelder = utsagneneFristenGjelder(f, mot);
    return !gjelder.length || gjelder.some((b) => staar.has(b));
  });
}

/**
 * Fristkravet med bare fristene som fortsatt er krevd. Den som regner med dagene i kravet eller i svaret
 * på det, leser dem herfra. Brevene og visningen av dem viser hele kravet (MM-U50).
 */
export const detSomErKrevd = (u: Utledning, krav: Krav): Krav => ({
  ...krav,
  innhold: { ...krav.innhold, frister: fristeneSomErKrevd(u, krav) },
});
