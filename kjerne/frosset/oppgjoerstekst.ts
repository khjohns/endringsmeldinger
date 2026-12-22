/**
 * Setningene om hva en post, et fradrag eller en frist blir, og forskjellen fra det som står
 * (EO-U73 ledd 2). Endringsordren, kravet og svaret på kravet bruker de samme.
 */

import type { Oere } from '../regler/beloep.ts';
import { betegnelsen } from '../spor/frist/format.ts';
import { fristMedDager } from '../spor/frist/ordlyd.ts';
import {
  bestridtAvKravet,
  dageneBlir,
  posteneBlir,
  somStaar,
  vederlagskravetPerPost,
  type Dagene,
  type Oppgjoersendring,
} from '../utledning/oppgjoeret.ts';
import type { BestridtUtsagn, Postfrist, StaaendePost } from '../typer.ts';
import {
  dager,
  ENDRINGSORDRENS_ORD,
  kronerAvOere,
  liste,
  OPPGJOERETS_ORD as ORD,
} from './ordlyd.ts';

/**
 * Det posten blir, og det som står før, i øre. `samletFor` er utsagnene når flere poster erstatter,
 * og `posten` er posten som står, omtalt, når brevet ikke alt har sagt hvilken det er.
 */
export interface Beloepsendringen {
  blir: Oere;
  foer: Oere;
  samletFor?: string[];
  posten?: string;
}

/** Omtalen av en post som står. */
export const omtalenAvPosten = (p: StaaendePost): string =>
  ENDRINGSORDRENS_ORD.erstatter.post(p.navn, p.endringsordre);

/** Hvem som mener at posten eller fristen skal bli det, eller `null` når endringsordren gjør det. */
type Kilden = keyof typeof ORD.kilden | null;

const kilde = (k: Kilden) => (k === null ? null : ORD.kilden[k]);
const absolutt = (n: Oere): Oere => (n < 0n ? -n : n);

export function beloepsendringen(
  { blir, foer, samletFor, posten }: Beloepsendringen,
  kilden: Kilden = null
): string {
  const erFradraget = blir < 0n && foer < 0n && !samletFor;
  const hva = samletFor
    ? ORD.samletFor(samletFor)
    : erFradraget
      ? ORD.fradraget(posten)
      : (posten ?? ORD.posten);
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
      ? erFradraget && kilden === null
        ? ORD.sammeFradrag
        : ORD.uendret
      : ORD.forskjellen(kronerAvOere(absolutt(forskjellen)), forskjellen > 0n ? opp : ned)
  }`;
}

export function dagendringen({ frist, blir, forskjellen }: Dagene, kilden: Kilden = null): string {
  return `${ORD.blir(kilde(kilden), ORD.fristforlengelsen, fristMedDager(betegnelsen(frist), blir))} ${
    forskjellen === 0
      ? ORD.uendret
      : ORD.forskjellen(dager(Math.abs(forskjellen)), forskjellen > 0 ? 'mer' : 'mindre')
  }`;
}

/** Setningen om det kravet, eller byggherrens svar på det, gjør med det som står. */
export const endringsteksten = (e: Oppgjoersendring, kilden: Kilden): string =>
  e.spor === 'frist'
    ? dagendringen(e, kilden)
    : beloepsendringen(
        { blir: e.blir, foer: e.foer, posten: liste(e.staar.map(omtalenAvPosten)) },
        kilden
      );

/** Postene som står når byggherren avslår kravet mot dem (EO-U73 ledd 1). */
const staarSomFoer = (staar: readonly StaaendePost[]): string[] =>
  staar.length ? [ENDRINGSORDRENS_ORD.avslagetEndrerIkke(staar.map(omtalenAvPosten))] : [];

/** Svaret på kravpostene og den særskilte posten, med det byggherren godkjenner prinsipalt. */
export interface GodkjentIPosten {
  saerskilt?: 'produktivitet';
  bestrider?: string;
  beloep: Oere | null;
  avslaatt: boolean;
}

/** Hva byggherrens svar på vederlagskravet gjør postene til. */
export const posteneEtterSvaret = (
  svarene: readonly GodkjentIPosten[],
  bestridt: readonly BestridtUtsagn[]
): string[] =>
  vederlagskravetPerPost(bestridt, svarene).flatMap(({ staar, krav }) =>
    krav.every((k) => k.avslaatt)
      ? staarSomFoer(staar)
      : posteneBlir(krav, bestridt).map((x) => endringsteksten(x, 'svar'))
  );

/** Hva byggherrens svar på fristkravet gjør dagene til. `null` er et svar som avslår kravet. */
export const dageneEtterSvaret = (
  frister: readonly Postfrist[] | null,
  bestridt: readonly BestridtUtsagn[]
): string[] =>
  frister
    ? dageneBlir(frister, bestridt).map((x) => endringsteksten(x, 'svar'))
    : staarSomFoer(somStaar(bestridtAvKravet(bestridt, { spor: 'frist' })));
