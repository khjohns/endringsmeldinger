/** Det som er meddelt i sendte brev, ved spørsmålene i svarskjemaene (VS-U178). */
import type { Innsigelseshjemmel, Spor } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import {
  endredeVarselstandpunkter,
  tidligereSvar,
  type TidligereSvar,
} from '#lib/kjernesak/kontekst.svelte.ts';
import { brevene, type Brevref } from './lesing';

export interface SvarISkjemaet extends TidligereSvar {
  brev: Brevref;
  varselbrev: readonly Brevref[];
  begrunnelsesbrev?: readonly Brevref[];
}

export function svarISkjemaet(u: Utledning): SvarISkjemaet[] {
  const tidligere = tidligereSvar(u);
  if (!tidligere.length) return [];
  const brev = new Map(brevene(u).map((b) => [b.id, b]));
  return tidligere.map((x) => ({
    ...x,
    brev: brev.get(x.dokument)!,
    begrunnelsesbrev: x.begrunnelser?.flatMap((id) => brev.get(u.elementer[id]!.hendelse) ?? []),
    varselbrev: x.varsler.flatMap(
      (v) => (v.kilde === 'brev' && v.dokument && brev.get(v.dokument)) || []
    ),
  }));
}

/** Også svar om et annet varsel eller krav hører til spørsmålet etter samme bestemmelse. */
export const svarEtter = (svar: readonly SvarISkjemaet[], hjemmel: Innsigelseshjemmel | null) =>
  svar.filter((x) => x.standpunkt.hjemmel === hjemmel);

/** Spørsmål som ikke fylles ut fra forrige svar. Kjernen avgjør hvilke som er endret. */
export const varsleneSomVelgesPaaNytt = (u: Utledning, spor: Spor, dokument: string): Set<string> =>
  new Set(
    endredeVarselstandpunkter(u, spor, dokument).map(({ hjemmel, post }) =>
      post === null ? hjemmel : hjemmel === '34.1.3' ? `34.1.3:${post}` : post
    )
  );

/** Et valg i utkastet gjelder samme varsel og de samme meddelte svarene (`foelgVarselspoersmaalet`). */
export function innsigelsespoersmaalet(
  varsel: string | undefined,
  svar: readonly TidligereSvar[]
): string {
  return `${varsel} ${svar.length ? JSON.stringify(svar.map((x) => [x.dokument, x.standpunkt.id])) : 'i tide'}`;
}
