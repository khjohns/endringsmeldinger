/**
 * Visningen i forholdssporet: frafallet av pålegget og etikettene for svaret og enigheten.
 * `utledning/visning.ts` slår opp i sporet gjennom `VISNING` (#1783).
 */

import { prinsipalt } from '../../frosset/byggeklosser.ts';
import type { Forholdsresultat } from '../../regler/typer.ts';
import type { Utledning } from '../../utledning/typer.ts';
import type { Sporsvisning } from '../../utledning/visning.ts';

export const VISNING_I_FORHOLDET = {
  varseletikett: () => null,
  paaleggFrafalt: (u) => u.frafalt,
  svaretsEtiketter: (u, virkning) => {
    const ut: string[] = [];
    if (u.frafalt) ut.push('paalegg_frafalt');
    if (u.forholdAvvist) ut.push('avslaatt');
    if (virkning && !u.spor.forhold.trukket) ut.push('enige');
    return ut;
  },
  kravetErEtterspurt: () => false,
} satisfies Sporsvisning;

/** Byggherrens gjeldende svar på forholdet i sakslisten (#1022). */
export interface ForholdetISakslisten {
  svar: { resultat: Forholdsresultat } | null;
}

export function forholdetISakslisten(u: Utledning): ForholdetISakslisten {
  const g = u.spor.forhold.gjeldendeSvar?.standpunkter.find((p) => p.art === 'forhold');
  return { svar: g?.art === 'forhold' ? { resultat: g.resultat } : null };
}

/** Byggherrens gjeldende svar på forholdet i rapporten (#3098, U-7 i BF-53). */
export interface ForholdetIRapporten {
  /**
   * `subsidiaert` når byggherren prinsipalt påberoper at varselet etter punkt 32.2 kom for sent, så
   * resultatet er det subsidiære standpunktet.
   */
  svar: { resultat: Forholdsresultat; subsidiaert: boolean } | null;
}

export function forholdetIRapporten(u: Utledning): ForholdetIRapporten {
  const { svar } = forholdetISakslisten(u);
  const g = u.spor.forhold.gjeldendeSvar;
  return {
    svar:
      svar && g
        ? {
            resultat: svar.resultat,
            subsidiaert: prinsipalt(g.beslutningsgrunnlag.virkninger)?.art === 'rettidighet',
          }
        : null,
  };
}
