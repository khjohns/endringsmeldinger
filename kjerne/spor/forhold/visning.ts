/**
 * Visningen i forholdssporet: frafallet av pålegget, etikettene for svaret og enigheten, og varslene
 * totalentreprenøren kan velge for påberopelsen.
 * `utledning/visning.ts` slår opp i sporet gjennom `VISNING` (#1783).
 */

import { paaberopelsenErTrukket } from '../../utledning/bortfallet.ts';
import { iDetRettedeDokumentet } from '../../utledning/dokumentene.ts';
import { slikDenVises } from '../../utledning/slikdenvises.ts';
import type { Forholdsresultat } from '../../regler/typer.ts';
import type { MenerOmVarselet, Svar } from '../../typer.ts';
import type { Utledning } from '../../utledning/typer.ts';
import type { Sporsvisning } from '../../utledning/visning.ts';
import { resultatIForholdet, stedet } from './format.ts';
import { preklusjonPaaberopt } from './frysing.ts';
import {
  muligeVarsler,
  varsleneEtterDato,
  varsleneIDokumentet,
  varsleneISaken,
  type MuligVarsel,
} from './utledning.ts';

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
export const svaretSomGjelder = (u: Utledning): Svar | null =>
  slikDenVises(u).spor.forhold.gjeldendeSvar ??
  (u.forholdAvvist ? slikDenVises(u).spor.forhold.sisteSvar : null);

/** Svaret på forholdet i sakslisten (`svaretSomGjelder`, #1022). */
export interface ForholdetISakslisten {
  svar: { resultat: Forholdsresultat } | null;
}

export function forholdetISakslisten(u: Utledning): ForholdetISakslisten {
  const g = svaretSomGjelder(u);
  return { svar: g?.spor === 'forhold' ? { resultat: resultatIForholdet(g.godkjenner) } : null };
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
  const subsidiaert = preklusjonPaaberopt(g);
  const mener = g.spor === 'forhold' && g.innsigelser?.[0].mener;
  return {
    svar: {
      resultat: svar.resultat,
      subsidiaert,
      ...(subsidiaert && mener ? { mener_om_varselet: mener } : {}),
    },
  };
}

/** Et varsel totalentreprenøren kan velge for påberopelsen (VS-U146 punkt 9 og 10). */
export interface ValgbartVarsel extends MuligVarsel {
  /** Den gjeldende påberopelsen bygger på varselet. `id` er ID-en det har der. */
  brukt: { id: string } | null;
}

/**
 * Varslene totalentreprenøren kan velge, det som ble sendt først, først: varslene i dokumentene, og varslene
 * og kravene i brevene. Et varsel i et dokument som en påberopelse har brukt, har datoen fra påberopelsen, og det
 * den gjeldende bygger på, kan velges også når det er rettet bort fra dokumentet (OV-U150 punkt 2).
 */
export function varsleneSomKanVelges(u: Utledning): ValgbartVarsel[] {
  const kjente = [...varsleneISaken(u).values()].map((k) => iDetRettedeDokumentet(u, k.varsel));
  const gjeldende = varsleneEtterDato(u, u.spor.forhold.gjeldendeKrav).map((v) =>
    iDetRettedeDokumentet(u, v)
  );
  const lest = muligeVarsler(u);
  for (const { id, henvisning } of gjeldende) {
    const varsel = henvisning.element ?? id;
    if (!('dokument' in henvisning) || lest.some((v) => v.valg.varsel === varsel)) continue;
    const d = u.dokumentene.find((x) => x.id === henvisning.dokument);
    if (d) lest.push(...varsleneIDokumentet(d).filter((v) => v.valg.varsel === varsel));
  }
  return lest
    .map((v): ValgbartVarsel => {
      const erDette = (x: (typeof kjente)[number]) =>
        (x.henvisning.element ?? x.id) === v.valg.varsel;
      const bruktFoer = kjente.find(erDette);
      const naa = gjeldende.find(erDette);
      const dato = bruktFoer?.henvisning.dato ?? v.dato;
      return {
        ...v,
        sted:
          bruktFoer && 'dokument' in bruktFoer.henvisning
            ? { dokument: stedet(bruktFoer) }
            : v.sted,
        dato,
        valg: 'dokument' in v.valg ? { ...v.valg, dato } : v.valg,
        brukt: naa ? { id: naa.id } : null,
      };
    })
    .sort((a, b) => a.dato.localeCompare(b.dato));
}
