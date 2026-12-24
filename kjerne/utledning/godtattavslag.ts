/**
 * Det visningen sier om en enighet der kravet mot det bestridte er avslått: postene som står som før
 * (EO-U73 ledd 1). Ingen regel leser det. Hvilke bestridelser som er opphevet, avgjør
 * `godtattAvslaatt` i `bestridelsen.ts`.
 */

import { dagsvarene, innholdIFristen } from '../spor/frist/format.ts';
import { fristnoekkel } from '../spor/frist/utledning.ts';
import { krevdIVederlaget, vederlagskravetErAvslaatt } from '../spor/vederlag/format.ts';
import type { StaaendePost } from '../typer.ts';
import { alleKraveneMedEldre } from './bortfallet.ts';
import { bestridtAvKravet, somStaar, vederlagskravetPerPost } from './oppgjoeret.ts';
import type { Enighet, Utledning } from './typer.ts';

type Postnavn = Pick<StaaendePost, 'navn' | 'endringsordre'>;
/** En post som står, med beløpet den har, eller `null` når den er uten beløp. */
export type PostMedBeloep = Postnavn & { beloep: number | null };
/** En post som står, med dagene den har for én frist. */
export type PostMedDager = Postnavn & { dager: number };

const postnavnet = ({ navn, endringsordre }: StaaendePost): Postnavn => ({ navn, endringsordre });

/** Svaret enigheten gjelder, og kravversjonen det svarte på. */
function svaretOgKravet(u: Utledning, { grunnlag }: Enighet) {
  const { svar } = u.svar[grunnlag.svar];
  const krav = alleKraveneMedEldre(u, svar.spor).find((k) => k.id === svar.gjelder)!;
  return { svar, krav };
}

interface Vederlagsavslaget {
  /** Tom når det bestridte er et avslag som ikke lot noen post stå. */
  staar: PostMedBeloep[];
  /** Svaret avslår alle vederlagskravene i kravversjonen, så ingen post får et nytt beløp. */
  heleKravet: boolean;
}

/** Avslaget i en enighet om vederlaget, eller `null` når svaret ikke avslår noe krav mot det bestridte. */
export function vederlagsavslaget(u: Utledning, enighet: Enighet): Vederlagsavslaget | null {
  const { svar, krav } = svaretOgKravet(u, enighet);
  const perPost = vederlagskravetPerPost(u.bestridelsen?.utsagn ?? [], krevdIVederlaget(krav));
  const avslaatt = perPost.filter((x) => x.krav.every((k) => vederlagskravetErAvslaatt(svar, k)));
  if (!avslaatt.length) return null;
  return {
    staar: avslaatt
      .flatMap((x) => x.staar)
      .flatMap((p) =>
        p.spor === 'vederlag' ? [{ ...postnavnet(p), beloep: p.beloep ?? null }] : []
      ),
    heleKravet: avslaatt.length === perPost.length,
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
  const avslaatt = new Set(
    dagsvarene(krav, svar)
      .filter((f) => f.avslaatt)
      .map(fristnoekkel)
  );
  const dagene = (noekkel: string): PostMedDager[] =>
    somStaar(bestridt).flatMap((p) =>
      p.spor === 'frist'
        ? p.frister
            .filter((f) => fristnoekkel(f) === noekkel)
            .map(({ dager }) => ({ ...postnavnet(p), dager }))
        : []
    );
  return new Map(
    innholdIFristen(krav)
      .frister.filter((f) => avslaatt.has(fristnoekkel(f)))
      .map((f) => [f.id, dagene(fristnoekkel(f))])
  );
}
