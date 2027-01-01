/**
 * Posten i en endringsordre når flere saker kan ha bestridt den (#3325): hva en annen sak har gjort
 * med den, og hvilke av de bestridte utsagnene et krav gjelder. Saken svarer selv for om den
 * fortsatt bestrider posten (`bestridelsen.ts`).
 */

import { dagsvarene, innholdIFristen } from '../spor/frist/format.ts';
import { krevdIVederlaget } from '../spor/vederlag/format.ts';
import type { BestridtUtsagn, Krav, StaaendePost, Svar } from '../typer.ts';
import { gjortOpp, virksommeBestridelser } from './bestridelsen.ts';
import {
  bestridtAvKravet,
  dageneEtterSvaret,
  dageneMotDetSomStaar,
  erstattesMed,
  gjelderFristen,
  somStaar,
  type Dagene,
} from './oppgjoeret.ts';
import type { Utledning } from './typer.ts';

/** Utsagnene er det samme, eller har den samme posten bak seg (EO-U76 punkt 4). */
export function gjelderSammePost(a: BestridtUtsagn, b: BestridtUtsagn): boolean {
  const ider = new Set(erstattesMed([a]));
  return erstattesMed([b]).some((id) => ider.has(id));
}

/**
 * Hva saken `u` har gjort med posten bak `b`: en ny endringsordre har gjort den opp der, saken
 * bestrider den, eller `null`.
 */
export function postenISaken(b: BestridtUtsagn, u: Utledning): 'gjort_opp' | 'bestridt' | null {
  const samme = (x: BestridtUtsagn) => gjelderSammePost(b, x);
  if (gjortOpp(u).some(samme)) return 'gjort_opp';
  return virksommeBestridelser(u).some(samme) ? 'bestridt' : null;
}

/** Postene bak utsagnene `mine` som utsagnene `andre` også har bak seg. */
export function fellesPoster(
  mine: readonly BestridtUtsagn[],
  andre: readonly BestridtUtsagn[]
): StaaendePost[] {
  const ider = new Set(erstattesMed(andre));
  return somStaar(mine).filter((p) => ider.has(p.id));
}

/** Utsagnene om fristen som `dagene` endrer. En endret frist som ingen av postene har, gjelder alle. */
function medEndretFrist(
  bestridt: readonly BestridtUtsagn[],
  dagene: readonly Pick<Dagene, 'frist' | 'forskjellen'>[]
): BestridtUtsagn[] {
  const omFristen = bestridtAvKravet(bestridt, { spor: 'frist' });
  const staar = somStaar(omFristen);
  const endret = dagene.filter((d) => d.forskjellen !== 0);
  return omFristen.filter((b) =>
    endret.some(
      ({ frist }) =>
        !b.staar ||
        b.staar.some((p) => gjelderFristen(p, frist)) ||
        !staar.some((p) => gjelderFristen(p, frist))
    )
  );
}

/**
 * De bestridte utsagnene kravet gjelder. En frist som står uendret i et fristkrav, er ikke et krav
 * (EO-U84). En endret frist som ingen av postene har, gjelder alle, som i `avslaattOmFristen`.
 */
export function utsagneneKravetGjelder(
  bestridt: readonly BestridtUtsagn[],
  krav: Pick<Krav, 'spor' | 'innhold'>
): BestridtUtsagn[] {
  if (krav.spor === 'forhold') return [];
  if (krav.spor === 'vederlag') {
    const gjelder = new Set(
      krevdIVederlaget(krav).flatMap(({ saerskilt, bestrider }) =>
        bestridtAvKravet(bestridt, { spor: 'vederlag', saerskilt }, bestrider)
      )
    );
    return bestridt.filter((b) => gjelder.has(b));
  }
  const staar = somStaar(bestridtAvKravet(bestridt, { spor: 'frist' }));
  return medEndretFrist(bestridt, dageneMotDetSomStaar(innholdIFristen(krav).frister, staar));
}

/**
 * De bestridte utsagnene en aksept av svaret på kravet gjelder: dem kravet gjelder, og dem svaret
 * endrer dagene i (EO-U92 tilfelle 1, VS-U146 punkt 12).
 */
export function utsagneneAkseptenGjelder(
  bestridt: readonly BestridtUtsagn[],
  krav: Krav,
  svar: Pick<Svar, 'utregning'>
): BestridtUtsagn[] {
  const iKravet = utsagneneKravetGjelder(bestridt, krav);
  if (krav.spor !== 'frist') return iKravet;
  const endringer = dageneEtterSvaret(dagsvarene(krav, svar), bestridt).endringer.flatMap((e) =>
    e.spor === 'frist' ? [e] : []
  );
  const iSvaret = medEndretFrist(bestridt, endringer);
  return bestridt.filter((b) => iKravet.includes(b) || iSvaret.includes(b));
}
