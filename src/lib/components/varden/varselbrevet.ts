/**
 * Det korte brevet der totalentreprenøren bytter varselet eller retter datoen for det, og merket ved svaret
 * etterpå (VS-U146 punkt 11). Kjernen sier hvilke varsler som finnes, og om svaret er merket
 * (`varselendringer`).
 */

import { omtalenAvDokumentet } from '#kjerne/frosset/brevdeler.ts';
import type { Dokument, Svar, VarselIPaaberopelsen } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import {
  alleKravene,
  avsluttetAvTe,
  varsleneEtterDato,
  varsleneISaken,
  varsleneSomKanVelges,
} from '#lib/kjernesak/kontekst.svelte.ts';
import { brevet, dagenSendt, dokumentene, type Brevref } from './lesing';
import type { DetGamle, Varselref } from './tekster';

/** Brevet eller dokumentet `id` med datoen. Et dokument omtales med datoen totalentreprenøren sist oppga. */
function varselref(u: Utledning, id: string, dato: string): Varselref {
  const b = brevet(u, id)!;
  return {
    dato,
    brev: b.korrespondansetype
      ? {
          ...b,
          omtale: omtalenAvDokumentet({
            innhold: [...b.punkter],
            korrespondansetype: b.korrespondansetype,
            sendt: dato,
          }),
        }
      : b,
  };
}
const refTil = (u: Utledning, { henvisning: h }: VarselIPaaberopelsen): Varselref =>
  varselref(u, 'dokument' in h ? h.dokument : h.hendelse, h.dato);

/** Varselet `id` i handlingen, med datoen totalentreprenøren sist oppga, og påberopelsen som bygger på det. */
export function varseletIBrevet(u: Utledning, id: string) {
  const kjent = varsleneISaken(u).get(id);
  if (!kjent) return null;
  const paaberopelsen = brevet(u, kjent.paaberopelsen)!;
  return {
    varselet: refTil(u, kjent.varsel),
    paaberopelsen: { brev: paaberopelsen, dato: dagenSendt(paaberopelsen) } satisfies Varselref,
  };
}

/** Den gjeldende påberopelsen, som byttet gjelder. */
export function paaberopelsen(u: Utledning): Varselref | null {
  const b = brevet(u, u.spor.forhold.gjeldendeKrav?.dokument ?? '');
  return b && { brev: b, dato: dagenSendt(b) };
}

/**
 * Varslene totalentreprenøren kan bytte til: de påberopelsen ikke bygger på, og som ikke er sendt etter den
 * (VS-U146 punkt 17).
 */
export function varsleneIByttet(u: Utledning) {
  const grensen = paaberopelsen(u)?.dato;
  return varsleneSomKanVelges(u)
    .filter((v) => !v.brukt && !!grensen && v.dato <= grensen)
    .map((v) => ({
      ...v,
      ref: varselref(u, 'dokument' in v.sted ? v.sted.dokument : v.sted.hendelse, v.dato),
    }));
}

const paaberopelsenISvaret = (u: Utledning, svar: Svar) =>
  alleKravene(u, 'forhold').find((k) => k.id === svar.gjelder);

/** Brevet med byggherrens siste svar, når påberopelsen svaret gjelder, bygger på varselet `id`. */
export function svaretOmVarselet(u: Utledning, id: string): Brevref | null {
  const svar = u.spor.forhold.sisteSvar;
  return svar && varsleneEtterDato(u, paaberopelsenISvaret(u, svar)).some((v) => v.id === id)
    ? brevet(u, svar.dokument)
    : null;
}

export interface Varselendringen {
  /** Brevet med svaret. */
  svaret: string;
  gammelt: DetGamle;
  /** Saken er avsluttet, og byggherren svarer ikke på nytt (VS-U146 punkt 20). */
  lukket: boolean;
  byttet: { fra: Varselref[]; til: Varselref[]; i: Brevref } | null;
  rettet: { datoer: { fra: string; til: string }[]; i: Brevref } | null;
}

/** Det totalentreprenøren har endret i varselet etter byggherrens siste svar, eller `null`. */
export function varselendringen(u: Utledning): Varselendringen | null {
  const svar = u.spor.forhold.sisteSvar;
  const endret = svar ? u.svar[svar.id]!.varselendringer : [];
  if (!svar || !endret.length) return null;
  const krav = paaberopelsenISvaret(u, svar);
  const plassen = u.journal.findIndex((h) => h.id === svar.dokument);
  const foer = varsleneEtterDato({ ...u, journal: u.journal.slice(0, plassen) }, krav);
  const naa = varsleneEtterDato(u, krav);
  const etter = dokumentene({ journal: u.journal.slice(plassen + 1) });
  const sisteBrev = (art: Dokument['utsagn'][number]['art']) =>
    brevet(u, etter.findLast((d) => d.utsagn.some((x) => x.art === art))!.id)!;
  const ikkeI = (andre: readonly VarselIPaaberopelsen[]) => (v: VarselIPaaberopelsen) =>
    !andre.some((x) => x.id === v.id);
  const byttet = endret.includes('varselet_byttet');
  const rettet = endret.includes('varseldatoen_rettet');
  return {
    svaret: svar.dokument,
    gammelt: byttet && rettet ? 'begge' : byttet ? 'varselet' : 'datoen',
    lukket: avsluttetAvTe(u),
    byttet: byttet
      ? {
          fra: foer.filter(ikkeI(naa)).map((v) => refTil(u, v)),
          til: naa.filter(ikkeI(foer)).map((v) => refTil(u, v)),
          i: sisteBrev('bytte_av_varsel'),
        }
      : null,
    rettet: rettet
      ? {
          datoer: foer.flatMap((v) => {
            const ny = naa.find((x) => x.id === v.id)?.henvisning.dato;
            return ny && ny !== v.henvisning.dato ? [{ fra: v.henvisning.dato, til: ny }] : [];
          }),
          i: sisteBrev('retting_av_varseldato'),
        }
      : null,
  };
}
