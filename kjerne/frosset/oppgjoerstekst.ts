/**
 * Setningene om hva en post, et fradrag eller en frist blir, og forskjellen fra det som står
 * (EO-U73 ledd 2). Endringsordren, kravet og svaret på kravet bruker de samme.
 */

import type { Oere } from '../regler/beloep.ts';
import { betegnelsen } from '../spor/frist/format.ts';
import { fristMedDager } from '../spor/frist/ordlyd.ts';
import type { BeloepIPosten } from '../spor/vederlag/format.ts';
import {
  posteneBlir,
  vederlagskravetPerPost,
  type Dagene,
  type Oppgjoersendring,
} from '../utledning/oppgjoeret.ts';
import type { BestridtUtsagn, StaaendePost } from '../typer.ts';
import {
  dager,
  ENDRINGSORDRENS_ORD,
  kronerAvOere,
  liste,
  OPPGJOERETS_ORD as ORD,
} from './ordlyd.ts';

/**
 * Det posten blir, og det som står før, i øre. `posten` er posten som står, omtalt, når brevet ikke
 * alt har sagt hvilken det er.
 */
export interface Beloepsendringen {
  blir: Oere;
  foer: Oere;
  posten?: string;
}

/** Omtalen av en post som står. */
export const omtalenAvPosten = (p: StaaendePost): string =>
  ENDRINGSORDRENS_ORD.erstatter.post(p.navn, p.endringsordre);

const navnene = (navn: readonly string[]) =>
  `${navn.length > 1 ? 'postene' : 'post'} ${liste([...navn])}`;

/** Postene samlet per endringsordre, inne i en setning: «postene F1 og F2 i endringsordre EO-1». */
export function posteneMedEndringsordren(postene: readonly StaaendePost[]): string {
  const perOrdre = new Map<string, string[]>();
  for (const { navn, endringsordre } of postene)
    perOrdre.set(endringsordre, [...(perOrdre.get(endringsordre) ?? []), navn]);
  return liste(
    [...perOrdre].map(
      ([eo, navn]) => `${navnene(navn)} i ${ENDRINGSORDRENS_ORD.bestridt.endringsordre(eo)}`
    )
  );
}

/** Setningen om det i `uenigUtenKrav`, som står i `endringsordre`, eller ingen. */
export function utenKravsetningen(
  utsagn: readonly BestridtUtsagn[],
  endringsordre: string | null,
  sak: string
): string[] {
  if (!utsagn.length || !endringsordre) return [];
  // Et avslag har postene det lot stå, bak seg, men ikke seg selv.
  const poster = utsagn.flatMap((b) => b.staar?.find((p) => p.id === b.id)?.navn ?? []);
  const avslag = utsagn.length - poster.length;
  const { avslagene, utenKrav } = ENDRINGSORDRENS_ORD.sakene;
  return [
    utenKrav(
      [...(poster.length ? [navnene(poster)] : []), ...(avslag ? [avslagene(avslag)] : [])],
      endringsordre,
      sak
    ),
  ];
}

/**
 * Hvem som mener at posten eller fristen skal bli det, eller `null` når endringsordren gjør det.
 * `samletFor` er utsagnene når flere poster erstatter dem.
 */
type Kilden = keyof typeof ORD.kilden | null;

const kilde = (k: Kilden) => (k === null ? null : ORD.kilden[k]);
const absolutt = (n: Oere): Oere => (n < 0n ? -n : n);

export function beloepsendringen(
  { blir, foer, posten }: Beloepsendringen,
  kilden: Kilden = null,
  samletFor?: string[]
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

export function dagendringen(
  { frist, blir, forskjellen }: Dagene,
  kilden: Kilden = null,
  samletFor?: string[],
  poster?: string
): string {
  const hva = samletFor ? ORD.samletFor(samletFor) : ORD.fristforlengelsen(poster);
  return `${ORD.blir(kilde(kilden), hva, fristMedDager(betegnelsen(frist), blir))} ${
    forskjellen === 0
      ? ORD.uendret
      : ORD.forskjellen(dager(Math.abs(forskjellen)), forskjellen > 0 ? 'mer' : 'mindre')
  }`;
}

/** Setningene om fristen, med postene når andre poster kan ha dager for den samme fristen (EO-U96). */
function endringenAvFristen(
  e: Extract<Oppgjoersendring, { spor: 'frist' }>,
  kilden: Kilden,
  nevnt: string | null | undefined
): string {
  if (nevnt === undefined) return dagendringen(e, kilden);
  const { endringsordre } = ENDRINGSORDRENS_ORD.bestridt;
  return e.staar.every((p) => endringsordre(p.endringsordre) === nevnt)
    ? dagendringen(e, kilden, undefined, navnene(e.staar.map((p) => p.navn)))
    : `${dagendringen(e, kilden)} ${ORD.gjelder(posteneMedEndringsordren(e.staar))}`;
}

/**
 * Setningen om det kravet, eller byggherrens svar på det, gjør med det som står. Gjelder fristkravet
 * ikke alt som er bestridt, er `nevnt` endringsordren teksten foran har nevnt, eller `null`.
 */
export const endringsteksten = (
  e: Oppgjoersendring,
  kilden: Kilden,
  nevnt?: string | null
): string =>
  e.spor === 'frist'
    ? endringenAvFristen(e, kilden, nevnt)
    : beloepsendringen(
        { blir: e.blir, foer: e.foer, posten: liste(e.staar.map(omtalenAvPosten)) },
        kilden
      );

/** Postene som står når byggherren avslår kravet mot dem (EO-U73 ledd 1). */
export const staarSomFoer = (staar: readonly StaaendePost[]): string[] =>
  staar.length ? [ENDRINGSORDRENS_ORD.avslagetEndrerIkke(staar.map(omtalenAvPosten))] : [];

/** Svaret på kravpostene, med det byggherren godkjenner prinsipalt. */
export interface GodkjentIPosten extends BeloepIPosten {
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
