/**
 * Byggherrens tidligere innsigelser i svarskjemaene (#3454), lest av kjernen med én funksjon for alle
 * bestemmelsene (`tidligereInnsigelser`).
 */

import {
  erKravpostvarselhjemmel,
  erStandpunktTilVarsel,
  type Innsigelseshjemmel,
  type Spor,
  type Standpunkt,
} from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import {
  endredeVarselstandpunkter,
  innsigelsenVedSpoersmaalet,
  tidligereInnsigelser,
  type TidligereInnsigelse,
} from '#lib/kjernesak/innsigelser.ts';
import { brevet, type Brevref } from './lesing';
import { oppgivelsestekst } from './tekster/standpunkt';

/**
 * Innsigelsen med brevet den først sto i, brevet med varselet den gjaldt, og brevet med varselet som gjelder nå,
 * når det er et annet.
 */
export interface Innsigelsesvisning extends TidligereInnsigelse {
  brev: Brevref;
  omtale?: NonNullable<TidligereInnsigelse['omtale']> & { brev: Brevref };
  mot: Brevref | null;
}

/** Innsigelsene i svarskjemaet, for et svar på kravet eller varselet `svaretGjelder`. */
export const innsigelseneISkjemaet = (
  u: Utledning,
  spor: Spor,
  svaretGjelder?: string
): Innsigelsesvisning[] =>
  tidligereInnsigelser(u, spor, svaretGjelder).map(({ omtale, ...x }) => ({
    ...x,
    ...(omtale ? { omtale: { ...omtale, brev: brevet(u, omtale.dokument)! } } : {}),
    brev: brevet(u, x.dokument)!,
    mot: x.motBrevet ? brevet(u, x.motBrevet) : null,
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

/** Innsigelsen «i tide» gir opp (VS-U146 punkt 12). */
export function innsigelsenSomGisOpp<T extends TidligereInnsigelse>(
  iTide: boolean | null,
  innsigelsene: readonly T[]
): T | null {
  return iTide === true ? (innsigelsene.find((x) => x.utfall === 'staar') ?? null) : null;
}

/** Linjen i «Punktene i brevet» når standpunktet gir opp en innsigelse (VS-U146 punkt 12), ellers `null`. */
export function oppgivelsen(
  s: Standpunkt,
  innsigelsene: readonly Innsigelsesvisning[]
): string | null {
  if (s.art !== 'rettidighet') return null;
  const gjelder = erKravpostvarselhjemmel(s.hjemmel) ? s.gjelder : undefined;
  const x = innsigelsenSomGisOpp(s.iTide, innsigelseneVed(innsigelsene, s.hjemmel, gjelder));
  return (
    x && oppgivelsestekst(s.hjemmel, x.omtale?.brev ?? x.brev, true, undefined, x.omtale?.mener)
  );
}

/** Tidligere innsigelser ved spørsmålet og teksten når byggherren gir opp innsigelsen. */
export function varselsvalget(
  innsigelsene: readonly Innsigelsesvisning[],
  hjemmel: Innsigelseshjemmel,
  iTide: boolean | null
): { innsigelsene: Innsigelsesvisning[]; oppgivelse: string | null } {
  const ved = innsigelseneVed(innsigelsene, hjemmel);
  const x = innsigelsenSomGisOpp(iTide, ved);
  return {
    innsigelsene: ved,
    oppgivelse:
      x && oppgivelsestekst(hjemmel, x.omtale?.brev ?? x.brev, true, undefined, x.omtale?.mener),
  };
}

/** Varslene svaret i brevet `dokument` har en innsigelse mot, med kravposten når varselet er for en. */
const innsigelseneIBrevet = (u: Utledning, spor: Spor, dokument: string) =>
  u.spor[spor].svar
    .filter((s) => s.dokument === dokument)
    .flatMap((s) => s.standpunkter)
    .flatMap((x) => {
      if (!erStandpunktTilVarsel(x) || x.iTide) return [];
      const forPosten = x.hjemmel === '34.1.3' || erKravpostvarselhjemmel(x.hjemmel);
      return [{ hjemmel: x.hjemmel, post: forPosten ? x.gjelder : null }];
    });

/** Kravpostene i brevet `dokument` som bygger på et varsel det har en innsigelse mot for en annen kravpost. */
function posteneUtenInnsigelsen(u: Utledning, spor: Spor, dokument: string) {
  const medInnsigelse = innsigelseneIBrevet(u, spor, dokument);
  const har = (v: { hjemmel: Innsigelseshjemmel; post: string | null }) =>
    medInnsigelse.some((x) => x.hjemmel === v.hjemmel && x.post === v.post);
  return u.spor[spor].svar
    .filter((s) => s.dokument === dokument)
    .flatMap((s) => {
      const ved = (u.varsleneVedSvaret[s.id] ?? []).filter((v) => v.post !== null);
      const varslene = new Set(ved.filter(har).map((v) => `${v.hjemmel} ${v.varsel}`));
      return ved.filter((v) => !har(v) && varslene.has(`${v.hjemmel} ${v.varsel}`));
    });
}

export const innsigelseForEnAnnen = (u: Utledning, dokument: string, post: string): boolean =>
  posteneUtenInnsigelsen(u, 'vederlag', dokument).some((v) => v.post === post);

/**
 * Kravpostene og bestemmelsene der et nytt svar ikke fylles ut fra svaret i brevet `dokument`: der brevet har en
 * innsigelse mot varselet, også for en annen kravpost og når varselet nå er et annet, der en innsigelse står, og der
 * varselet som kom i tide, er byttet (VS-U146 punkt 12).
 */
export const varsleneSomVelgesPaaNytt = (u: Utledning, spor: Spor, dokument: string): Set<string> =>
  new Set([
    ...[
      ...endredeVarselstandpunkter(u, spor, dokument),
      ...innsigelseneIBrevet(u, spor, dokument),
      ...posteneUtenInnsigelsen(u, spor, dokument),
    ].map(({ hjemmel, post }) =>
      post === null ? hjemmel : hjemmel === '34.1.3' ? `34.1.3:${post}` : post
    ),
    ...tidligereInnsigelser(u, spor)
      .filter((x) => x.utfall === 'staar')
      .map((x) => (erKravpostvarselhjemmel(x.hjemmel) ? x.gjelder : x.hjemmel)),
  ]);

/**
 * Spørsmålet om varselet `varsel` og innsigelsen byggherren svarer på, så et valg i utkastet ikke blir stående
 * når det er et annet (`foelgVarselspoersmaalet`, VS-U146 punkt 12).
 */
export function innsigelsespoersmaalet(
  varsel: string | undefined,
  innsigelsene: readonly TidligereInnsigelse[]
): string {
  const x = innsigelsenVedSpoersmaalet(innsigelsene);
  return `${varsel} ${x ? `${x.utfall} ${x.dokument}` : 'i tide'}`;
}
