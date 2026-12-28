/**
 * Det visningen sier om en enighet der kravet mot det bestridte er avslått: postene som står som før
 * (EO-U73 ledd 1). Ingen regel leser det. Hvilke bestridelser som er opphevet, avgjør
 * `godtattAvslaatt` i `bestridelsen.ts`.
 */

import { betegnelsen, dagsvarene, innholdIFristen } from '../spor/frist/format.ts';
import { fristnoekkel } from '../spor/frist/utledning.ts';
import {
  beloepeneILeddene,
  krevdIVederlaget,
  vederlagskravetErAvslaatt,
  venterPaaTilbud,
} from '../spor/vederlag/format.ts';
import type { BestridtUtsagn, StaaendePost } from '../typer.ts';
import { alleKravene } from './bortfallet.ts';
import {
  avslaattOmFristen,
  bestridtAvKravet,
  somStaar,
  vederlagskravetPerPost,
} from './oppgjoeret.ts';
import type { Enighet, Utledning } from './typer.ts';

type Postnavn = Pick<StaaendePost, 'navn' | 'endringsordre'>;
/** En post som står, med beløpet den har, eller `null` når den er uten beløp. */
export type PostMedBeloep = Postnavn & { beloep: number | null };
/**
 * En post som står, med dagene den har for én frist. `frist` er navnet på fristen når kravet gjaldt en
 * annen.
 */
export type PostMedDager = Postnavn & { dager: number; frist?: string };

const postnavnet = ({ navn, endringsordre }: StaaendePost): Postnavn => ({ navn, endringsordre });

/** Svaret enigheten gjelder, og kravversjonen det svarte på. */
function svaretOgKravet(u: Utledning, { grunnlag }: Enighet) {
  const { svar } = u.svar[grunnlag.svar];
  const krav = alleKravene(u, svar.spor).find((k) => k.id === svar.gjelder)!;
  return { svar, krav };
}

export interface Vederlagsenigheten {
  /** Beløpet i enigheten, eller `null` når ingen post får et fast beløp (MM-U45 punkt 2). */
  beloep: number | null;
  /**
   * Bare når krav mot det bestridte er avslått: postene som står. Tom når det bestridte er et avslag
   * som ikke lot noen post stå.
   */
  avslaatt?: PostMedBeloep[];
  /** Alle vederlagskravene i kravversjonen er avslått mot det bestridte. */
  heleKravetAvslaatt: boolean;
}

/** Det partene er enige om i vederlaget. */
export function vederlagetIEnigheten(u: Utledning, enighet: Enighet): Vederlagsenigheten {
  const { svar, krav } = svaretOgKravet(u, enighet);
  const kravene = krevdIVederlaget(krav);
  const avslaatt = vederlagskravetPerPost(u.bestridelsen?.utsagn ?? [], kravene).filter((x) =>
    x.krav.every(
      (k) => !venterPaaTilbud(svar, k.gjelder) && vederlagskravetErAvslaatt(svar, k.gjelder)
    )
  );
  const avslaatte = new Set(avslaatt.flatMap((x) => x.krav));
  const resten = kravene.filter((k) => !avslaatte.has(k));
  const beloepene = beloepeneILeddene(svar.utregning);
  const harBeloep = resten.some(
    (k) => !venterPaaTilbud(svar, k.gjelder) && (beloepene.get(k.gjelder)?.[0] ?? null) !== null
  );
  return {
    beloep: harBeloep ? (enighet.grunnlag.utfall.beloep ?? null) : null,
    ...(avslaatt.length && {
      avslaatt: avslaatt
        .flatMap((x) => x.staar)
        .flatMap((p) =>
          p.spor === 'vederlag' ? [{ ...postnavnet(p), beloep: p.beloep ?? null }] : []
        ),
    }),
    heleKravetAvslaatt: avslaatt.length > 0 && !resten.length,
  };
}

/**
 * Fristene med avslått krav i en enighet i en KOE som bestrider dager, etter ID-en i kravet, med
 * postene som har dager for fristen og står som før.
 */
export function fristavslagene(
  u: Utledning,
  enighet: Enighet
): ReadonlyMap<string, PostMedDager[]> {
  const bestridt = bestridtAvKravet(u.bestridelsen?.utsagn ?? [], { spor: 'frist' });
  if (!bestridt.length) return new Map();
  const { svar, krav } = svaretOgKravet(u, enighet);
  const svarene = dagsvarene(krav, svar);
  const avslaatt = new Set(svarene.filter((f) => f.avslaatt).map(fristnoekkel));
  const fristene = innholdIFristen(krav).frister;
  const iKravet = new Set(fristene.map(fristnoekkel));
  const dageneI = (utsagn: readonly BestridtUtsagn[]) =>
    somStaar(utsagn).flatMap((p) =>
      p.spor === 'frist'
        ? p.frister.map((f) => ({ post: postnavnet(p), f, noekkel: fristnoekkel(f) }))
        : []
    );
  const staar = dageneI(bestridt);
  const heltAvslaatt = dageneI(avslaattOmFristen(svarene, bestridt));
  /**
   * Har ingen av postene fristen, er det dagene kravet ikke nevner, som står, i postene der hele
   * kravet er avslått.
   */
  const dagene = (noekkel: string): PostMedDager[] => {
    const forFristen = staar.filter((x) => x.noekkel === noekkel);
    return forFristen.length
      ? forFristen.map(({ post, f }) => ({ ...post, dager: f.dager }))
      : heltAvslaatt
          .filter((x) => !iKravet.has(x.noekkel))
          .map(({ post, f }) => ({ ...post, dager: f.dager, frist: betegnelsen(f) }));
  };
  return new Map(
    fristene
      .filter((f) => avslaatt.has(fristnoekkel(f)))
      .map((f) => [f.id, dagene(fristnoekkel(f))])
  );
}
