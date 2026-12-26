/**
 * Visningen i forholdssporet: frafallet av pålegget og etikettene for svaret og enigheten.
 * `utledning/visning.ts` slår opp i sporet gjennom `VISNING` (#1783).
 */

import { paaberopelsenErTrukket } from '../../utledning/bortfallet.ts';
import { slikDenVises } from '../../utledning/slikdenvises.ts';
import type { Forholdsresultat } from '../../regler/typer.ts';
import type { MenerOmVarselet, Svar } from '../../typer.ts';
import type { Utledning } from '../../utledning/typer.ts';
import type { Sporsvisning } from '../../utledning/visning.ts';
import { preklusjonPaaberopt } from './frysing.ts';

export const VISNING_I_FORHOLDET = {
  varseletikett: () => null,
  paaleggFrafalt: (u) => u.frafalt,
  svaretsEtiketter: (u, virkning) => {
    const ut: string[] = [];
    if (u.frafalt) ut.push('paalegg_frafalt');
    if (u.forholdAvvist) ut.push('avslaatt');
    if (virkning && !paaberopelsenErTrukket(u)) ut.push('enige');
    // VS-U146 punkt 11: svaret som kan godtas, gjelder varslene slik de var da det ble sendt.
    const svaret = u.spor.forhold.sisteSvar;
    if (svaret) ut.push(...u.svar[svaret.id]!.varselendringer.map((x) => `${x}_etter_svaret`));
    return ut;
  },
  kravetErEtterspurt: () => false,
} satisfies Sporsvisning;

/** Byggherrens gjeldende svar på forholdet, eller avslaget som er godtatt etter en ny versjon (KA-U92). */
const svaretSomGjelder = (u: Utledning): Svar | null =>
  slikDenVises(u).spor.forhold.gjeldendeSvar ??
  (u.forholdAvvist ? slikDenVises(u).spor.forhold.sisteSvar : null);

/** Svaret på forholdet i sakslisten (`svaretSomGjelder`, #1022). */
export interface ForholdetISakslisten {
  svar: { resultat: Forholdsresultat } | null;
}

export function forholdetISakslisten(u: Utledning): ForholdetISakslisten {
  const g = svaretSomGjelder(u)?.standpunkter.find((p) => p.art === 'forhold');
  return { svar: g?.art === 'forhold' ? { resultat: g.resultat } : null };
}

/** Svaret på forholdet i rapporten (`svaretSomGjelder`, #3098, U-7 i BF-53). */
export interface ForholdetIRapporten {
  /**
   * `subsidiaert` når byggherren prinsipalt gjør innsigelsen etter punkt 32.2 gjeldende, så
   * resultatet er det subsidiære standpunktet. `mener_om_varselet` står bare da.
   */
  svar: {
    resultat: Forholdsresultat;
    subsidiaert: boolean;
    mener_om_varselet?: MenerOmVarselet;
  } | null;
}

export function forholdetIRapporten(u: Utledning): ForholdetIRapporten {
  const { svar } = forholdetISakslisten(u);
  const g = svaretSomGjelder(u);
  if (!svar || !g) return { svar: null };
  const subsidiaert = preklusjonPaaberopt(g, g.beslutningsgrunnlag);
  const mener = g.standpunkter.find((p) => p.art === 'rettidighet')?.mener;
  return {
    svar: {
      resultat: svar.resultat,
      subsidiaert,
      ...(subsidiaert && mener ? { mener_om_varselet: mener } : {}),
    },
  };
}
