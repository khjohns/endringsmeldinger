/**
 * Byggherrens tidligere innsigelser i svarskjemaene (#3454), lest av kjernen med én funksjon for alle
 * bestemmelsene (`tidligereInnsigelser`).
 */

import {
  erKravpostvarselhjemmel,
  type Innsigelseshjemmel,
  type Spor,
  type Standpunkt,
} from '#kjerne/typer.ts';
import { endredeVarselstandpunkter } from '#kjerne/utledning/visning.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import {
  innsigelsenSomHindrer,
  tidligereInnsigelser,
  type TidligereInnsigelse,
} from '#lib/kjernesak/innsigelser.ts';
import { innsigelsenGjelderIkke } from '#lib/kjernesak/vederlagskrav.ts';
import { brevet, type Brevref } from './lesing';
import { oppgivelsestekst } from './tekster/standpunkt';

/**
 * Innsigelsen med brevet den først sto i, brevet med varselet den gjaldt, og brevet med varselet som gjelder nå,
 * når det er et annet.
 */
export interface Innsigelsesvisning extends TidligereInnsigelse {
  brev: Brevref;
  sist?: NonNullable<TidligereInnsigelse['sist']> & { brev: Brevref };
  mot: Brevref | null;
  varselbrev: Brevref | null;
}

/** Innsigelsene i svarskjemaet, for et svar på kravet eller varselet `svaretGjelder`. */
export const innsigelseneISkjemaet = (
  u: Utledning,
  spor: Spor,
  svaretGjelder?: string
): Innsigelsesvisning[] =>
  tidligereInnsigelser(u, spor, svaretGjelder).map(({ sist, ...x }) => ({
    ...x,
    ...(sist ? { sist: { ...sist, brev: brevet(u, sist.dokument)! } } : {}),
    brev: brevet(u, x.dokument)!,
    mot: x.motBrevet ? brevet(u, x.motBrevet) : null,
    varselbrev: x.annetVarsel ? brevet(u, x.annetVarsel) : null,
  }));

/** Innsigelsene ved varselet etter `hjemmel`, for kravposten eller varselet `gjelder` når den er oppgitt. */
export const innsigelseneVed = <T extends TidligereInnsigelse>(
  innsigelsene: readonly T[],
  hjemmel: Innsigelseshjemmel | null,
  gjelder?: string
): T[] =>
  innsigelsene.filter(
    (x) => x.hjemmel === hjemmel && (gjelder === undefined || x.gjelder === gjelder)
  );

/** Svaret gjentar innsigelsen som står, uten at byggherren velger noe (VS-U96 punkt 9 og 34). */
export const gjentarInnsigelsen = (innsigelsene: readonly TidligereInnsigelse[]): boolean =>
  innsigelsenSomHindrer(innsigelsene)?.utfall === 'staar';

/** Standpunktet til varselet: det byggherren har valgt, og ellers innsigelsen svaret gjentar. */
export const medInnsigelsen = (
  valgt: boolean | null,
  innsigelsene: readonly TidligereInnsigelse[]
): boolean | null => valgt ?? (gjentarInnsigelsen(innsigelsene) ? false : null);

/** Innsigelsen «i tide» gir opp (VS-U137 punkt 12). */
export function innsigelsenSomGisOpp<T extends TidligereInnsigelse>(
  iTide: boolean | null,
  innsigelsene: readonly T[]
): T | null {
  const x = innsigelsenSomHindrer(innsigelsene);
  return iTide === true && x?.iTideBetyr === 'gir_opp' ? x : null;
}

/** Linjen i «Punktene i brevet» når standpunktet gir opp en innsigelse (VS-U137 punkt 12), ellers `null`. */
export function oppgivelsen(
  s: Standpunkt,
  innsigelsene: readonly Innsigelsesvisning[]
): string | null {
  if (s.art !== 'rettidighet') return null;
  const gjelder = erKravpostvarselhjemmel(s.hjemmel) ? s.gjelder : undefined;
  const x = innsigelsenSomGisOpp(s.iTide, innsigelseneVed(innsigelsene, s.hjemmel, gjelder));
  return x && oppgivelsestekst(s.hjemmel, x.sist?.brev ?? x.brev, true, undefined, x.sist?.mener);
}

/**
 * Spørsmålet om varselet etter `hjemmel` i svarskjemaet: innsigelsene ved det, standpunktet svaret har, og
 * teksten når svaret gir opp innsigelsen.
 */
export function varselsvalget(
  innsigelsene: readonly Innsigelsesvisning[],
  hjemmel: Innsigelseshjemmel,
  valgt: boolean | null
): { innsigelsene: Innsigelsesvisning[]; iTide: boolean | null; oppgivelse: string | null } {
  const ved = innsigelseneVed(innsigelsene, hjemmel);
  const iTide = medInnsigelsen(valgt, ved);
  const x = innsigelsenSomGisOpp(iTide, ved);
  return {
    innsigelsene: ved,
    iTide,
    oppgivelse:
      x && oppgivelsestekst(hjemmel, x.sist?.brev ?? x.brev, true, undefined, x.sist?.mener),
  };
}

/**
 * Kravpostene og bestemmelsene der et nytt svar ikke fylles ut fra svaret i brevet `dokument`: dem med en innsigelse
 * som står eller må tas stilling til (VS-U137 punkt 10 og 14), og kravpostene brevet sa at innsigelsen for en annen
 * ikke gjelder (punkt 12).
 */
export const varsleneSomVelgesPaaNytt = (u: Utledning, spor: Spor, dokument: string): Set<string> =>
  new Set([
    ...(spor === 'vederlag' ? innsigelsenGjelderIkke(u, dokument).keys() : []),
    ...endredeVarselstandpunkter(u, spor, dokument).map(({ hjemmel, post }) =>
      post === null ? hjemmel : hjemmel === '34.1.3' ? `34.1.3:${post}` : post
    ),
    ...tidligereInnsigelser(u, spor)
      .filter((x) => x.utfall !== 'vises')
      .map((x) => (erKravpostvarselhjemmel(x.hjemmel) ? x.gjelder : x.hjemmel)),
  ]);

/**
 * Spørsmålet om varselet `varsel` og innsigelsen byggherren svarer på, så et valg i utkastet ikke blir stående
 * når det er et annet (`foelgVarselspoersmaalet`, VS-U137 punkt 10).
 */
export function innsigelsespoersmaalet(
  varsel: string | undefined,
  innsigelsene: readonly TidligereInnsigelse[]
): string {
  const x = innsigelsenSomHindrer(innsigelsene);
  return `${varsel} ${x ? `${x.utfall} ${x.dokument}` : 'i tide'}`;
}
