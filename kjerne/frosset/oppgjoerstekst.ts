/**
 * Setningene om hva en post, et fradrag eller en frist blir, og forskjellen fra det som står
 * (EO-U73 ledd 2). Endringsordren, kravet og svaret på kravet bruker de samme.
 */

import type { Oere } from '../regler/beloep.ts';
import { betegnelsen } from '../spor/frist/format.ts';
import type { Dagene } from '../utledning/oppgjoeret.ts';
import { dager, kronerAvOere, OPPGJOERETS_ORD as ORD } from './ordlyd.ts';

/** Det posten blir, og det som står før, i øre. `samletFor` er utsagnene når flere poster erstatter. */
export interface Beloepsendringen {
  blir: Oere;
  foer: Oere;
  samletFor?: string[];
}

/** Hvem som mener at posten eller fristen skal bli det, eller `null` når endringsordren gjør det. */
type Kilden = keyof typeof ORD.kilden | null;

const kilde = (k: Kilden) => (k === null ? null : ORD.kilden[k]);
const absolutt = (n: Oere): Oere => (n < 0n ? -n : n);

export function beloepsendringen(
  { blir, foer, samletFor }: Beloepsendringen,
  kilden: Kilden = null
): string {
  const erFradraget = blir < 0n && foer < 0n && !samletFor;
  const hva = samletFor ? ORD.samletFor(samletFor) : erFradraget ? ORD.fradraget : ORD.posten;
  const verdi = kronerAvOere(absolutt(blir));
  const forskjellen = blir - foer;
  const opp = erFradraget ? 'mindre' : 'mer';
  const ned = erFradraget ? 'større' : 'mindre';
  const setningen = ORD.blir(
    kilde(kilden),
    hva,
    blir < 0n && !erFradraget ? ORD.etFradrag(verdi) : verdi
  );
  return `${setningen} ${
    forskjellen === 0n
      ? ORD.uendret
      : ORD.forskjellen(kronerAvOere(absolutt(forskjellen)), forskjellen > 0n ? opp : ned)
  }`;
}

export function dagendringen({ frist, blir, forskjellen }: Dagene, kilden: Kilden = null): string {
  return `${ORD.blir(kilde(kilden), ORD.fristen(betegnelsen(frist)), dager(blir))} ${
    forskjellen === 0
      ? ORD.uendret
      : ORD.forskjellen(dager(Math.abs(forskjellen)), forskjellen > 0 ? 'mer' : 'mindre')
  }`;
}
