/**
 * Det korte brevet der totalentreprenøren bytter varselet eller retter datoen for det, og merket ved svaret
 * etterpå (VS-U146 punkt 11). Kjernen sier hvilke varsler som finnes, og om svaret er merket
 * (`varselendringer`).
 */

import type {
  Dokument,
  Svar,
  VarselIPaaberopelsen,
  Vederlagsvarselhjemmel,
} from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import type { ValgbartVarsel } from '#kjerne/utledning/visning.ts';
import {
  alleKravene,
  avsluttetAvTe,
  varsleneEtterDato,
  varsleneISaken,
  varsleneSomKanVelges,
} from '#lib/kjernesak/kontekst.svelte.ts';
import {
  kjentVederlagsvarsel,
  svaretGjelderEtAnnetVarsel,
  svaretGjelderVarselet,
  varsleneByttetKanVelge,
  varsleneHenvisningenKanVelge,
  type ValgbartIVederlaget,
} from '#lib/kjernesak/vederlagskrav.ts';
import { brevet, brevetMedDatoen, dagenSendt, dokumentene, type Brevref } from './lesing';
import type { DetGamle, Varselref } from './tekster';

const varselref = (u: Utledning, id: string, dato: string): Varselref => ({
  dato,
  brev: brevetMedDatoen(brevet(u, id)!, dato),
});
const refTil = (u: Utledning, { henvisning: h }: VarselIPaaberopelsen): Varselref =>
  varselref(u, 'dokument' in h ? h.dokument : h.hendelse, h.dato);

/**
 * Varselet `id` i handlingen, med datoen totalentreprenøren sist oppga, og påberopelsen eller vederlagskravet som
 * bygger på det. `hjemmel` er `null` for varselet etter punkt 32.2.
 */
export function varseletIBrevet(
  u: Utledning,
  id: string
): {
  varselet: Varselref;
  paaberopelsen: Varselref;
  hjemmel: Vederlagsvarselhjemmel | null;
  gjelder: string | null;
} | null {
  const iKravet = kjentVederlagsvarsel(u, id);
  if (iKravet) {
    const kravet = brevet(u, iKravet.kravbrevet)!;
    return {
      varselet: varselref(u, iKravet.sted, iKravet.dato),
      paaberopelsen: { brev: kravet, dato: dagenSendt(kravet) },
      hjemmel: iKravet.hjemmel,
      gjelder: iKravet.gjelder,
    };
  }
  const kjent = varsleneISaken(u).get(id);
  if (!kjent) return null;
  const paaberopelsen = brevet(u, kjent.paaberopelsen)!;
  return {
    varselet: refTil(u, kjent.varsel),
    paaberopelsen: { brev: paaberopelsen, dato: dagenSendt(paaberopelsen) },
    hjemmel: null,
    gjelder: null,
  };
}

/** Den gjeldende påberopelsen, eller det gjeldende vederlagskravet, som byttet gjelder. */
export function paaberopelsen(
  u: Utledning,
  spor: 'forhold' | 'vederlag' = 'forhold'
): Varselref | null {
  const b = brevet(u, u.spor[spor].gjeldendeKrav?.dokument ?? '');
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

const medRef = (u: Utledning, varslene: readonly ValgbartIVederlaget[]) =>
  varslene.map((v) => ({
    ...v,
    ref: varselref(u, 'dokument' in v.sted ? v.sted.dokument : v.sted.hendelse, v.dato),
  }));

/** Varslene `poster` kan bytte til i stedet for varselet `fra`, med brevet eller dokumentet de står i. */
export const varsleneIKravbyttet = (u: Utledning, fra: string, poster: string[]) =>
  poster.length ? medRef(u, varsleneByttetKanVelge(u, fra, poster)) : [];

/** Varslene det korte brevet etter punkt 34.1.2 kan vise til, med brevet eller dokumentet de står i. */
export const varsleneIHenvisningen = (u: Utledning) => medRef(u, varsleneHenvisningenKanVelge(u));

/**
 * Tittelen kjernen gir det korte brevet, med bestemmelsen for varselet `id` i stedet for punkt 32.2 i `tittel`
 * (`UTSAGNSTITTEL`).
 */
export const varselbrevtittel = (u: Utledning | null, tittel: string, id: string) =>
  tittel.replace('32.2', (u && kjentVederlagsvarsel(u, id)?.hjemmel) ?? '32.2');

const paaberopelsenISvaret = (u: Utledning, svar: Svar) =>
  alleKravene(u, 'forhold').find((k) => k.id === svar.gjelder);

/** Varslene påberopelsen i svaret bygget på da svaret ble sendt. */
const varsleneVedSvaret = (u: Utledning, svar: Svar) =>
  varsleneEtterDato(
    { ...u, journal: u.journal.slice(0, plassenTil(u, svar)) },
    paaberopelsenISvaret(u, svar)
  );
const plassenTil = (u: Utledning, svar: Svar) => u.journal.findIndex((h) => h.id === svar.dokument);

/** Brevet med svaret som gjelder den gamle datoen når datoen for varselet `id` rettes. */
export function svaretMedDatoen(u: Utledning, id: string): Brevref | null {
  if (kjentVederlagsvarsel(u, id)) {
    const { gjeldendeSvar } = u.spor.vederlag;
    return gjeldendeSvar && svaretGjelderVarselet(u, gjeldendeSvar, id)
      ? brevet(u, gjeldendeSvar.dokument)
      : null;
  }
  const svar = u.spor.forhold.sisteSvar;
  return svar && varsleneVedSvaret(u, svar).some((v) => v.id === id)
    ? brevet(u, svar.dokument)
    : null;
}

/**
 * Brevet med svaret som gjelder det gamle varselet når varselet `id` byttes til `til`. Byttes det
 * tilbake til varselet svaret gjelder, er det ingen forskjell.
 */
export function svaretOmDetGamle(
  u: Utledning,
  id: string,
  til: Pick<ValgbartVarsel, 'valg'> | null
): Brevref | null {
  const svar = u.spor.forhold.sisteSvar;
  if (!svar || !varsleneEtterDato(u, paaberopelsenISvaret(u, svar)).some((v) => v.id === id))
    return null;
  const tilbake = varsleneVedSvaret(u, svar).some(
    (v) => (v.henvisning.element ?? v.id) === til?.valg.varsel
  );
  return tilbake ? null : brevet(u, svar.dokument);
}

/** Som `svaretOmDetGamle`, når varselet byttes for `poster` i vederlagskravet. */
export function svaretOmDetGamleIKravet(
  u: Utledning,
  til: Pick<ValgbartIVederlaget, 'valg'> | null,
  poster: readonly string[]
): Brevref | null {
  const { gjeldendeSvar } = u.spor.vederlag;
  return gjeldendeSvar &&
    svaretGjelderEtAnnetVarsel(u, gjeldendeSvar, til?.valg.varsel ?? null, poster)
    ? brevet(u, gjeldendeSvar.dokument)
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
  const foer = varsleneVedSvaret(u, svar);
  const naa = varsleneEtterDato(u, krav);
  const etter = dokumentene({ journal: u.journal.slice(plassenTil(u, svar) + 1) });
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
