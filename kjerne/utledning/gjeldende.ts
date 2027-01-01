/**
 * Det gjeldende svaret i et spor, svaret på forholdet et svar regnes mot, og svaret en aksept kan
 * gjelde (KA-U92).
 */

import type { Krav, Kravspor, Spor, Svar } from '../typer.ts';
import {
  avslaarForholdet,
  grunnerFraForholdet,
  preklusjonPaaberopt,
} from '../spor/forhold/frysing.ts';
import type { Subsidiaergrunn } from '../regler/forhold.ts';
import type { Enighet, Utledning } from './typer.ts';

export type Svarbetingelse = 'ubesvart' | 'avvist';

/** GR-U34 punkt 8–14, VS-U168. Et ubesvart forhold er ikke et avslag. */
export function betingelsenFraForholdet(u: Utledning, spor: Kravspor): Svarbetingelse | undefined {
  if (u.forholdAvklart) return undefined;
  return u.spor[spor].subsidiaer.length ? 'avvist' : 'ubesvart';
}

/** KA-U88 punkt 12. Vilkåret gjelder også for enigheten om et eldre svar (EO-U74). */
export const enighetenErBetinget = (u: Utledning, enighet: Enighet): boolean =>
  enighet.grunnlag.vilkaar !== null && !u.forholdAvklart;

/** Svarene på kravet som ikke er erstattet. Flere enn ett er en tvetydig relasjon. */
export function ikkeErstattet(svar: Svar[], kravId: string): Svar[] {
  const paaKravet = svar.filter((s) => s.gjelder === kravId);
  const erstattet = new Set(paaKravet.map((s) => s.erstatter).filter((e) => e !== null));
  return paaKravet.filter((s) => !erstattet.has(s.id));
}

/** Byggherrens siste svar i sporet: svaret på den siste kravversjonen byggherren har svart på. */
export function sisteSvaret(krav: readonly Krav[], svar: Svar[]): Svar | null {
  for (const k of [...krav].reverse()) {
    const [siste] = ikkeErstattet(svar, k.id);
    if (siste) return siste;
  }
  return null;
}

/**
 * OV-U89 punkt 13: saken gjelder en endring i den gjeldende påberopelsen, så § 34.1.2 ikke krever
 * varsel. Svaret på varselet tilbys ikke og avvises (`hindrerSvaretPaaVarselet`), og vederlaget har
 * etiketten `varsel_kreves_ikke` (OV-U15).
 */
export function varselEtter3412KrevesIkke(u: Utledning): boolean {
  const paaberopelse = u.spor.forhold.gjeldendeKrav;
  return paaberopelse !== null && u.paaberopelserUtenVarsel3412.includes(paaberopelse.id);
}

/** VS-U168. Bare en innsigelse godtatt før det nye kravet eller svaret er ute av grunnlaget. */
export function grunnlagFraForholdet(
  svar: Svar | null,
  godtatt: (id: string) => boolean
): Svar | null {
  return svar && preklusjonPaaberopt(svar) && godtatt(svar.id) ? null : svar;
}

/** Grunnlaget for et nytt kravsvar før eventuelt svar på forholdet i samme brev (OV-U32). */
export function svaretPaaForholdet({ spor: { forhold } }: Utledning): Svar | null {
  return grunnlagFraForholdet(forhold.gjeldendeSvar, () => !!forhold.enighet?.aksept);
}

/** GR-U34 punkt 11 og 14. Grunnene et nytt kravsvar får; `subsidiaer` i sporet gjelder det sendte svaret. */
export function grunneneForNyttSvar(u: Utledning): Subsidiaergrunn[] {
  const svar = svaretPaaForholdet(u);
  return svar ? grunnerFraForholdet(svar) : [];
}

/**
 * KA-U88 punkt 7, KA-U92: svaret TE kan godta i sporet, eller `null`. Det er byggherrens siste
 * svar når det gjelder gjeldende krav, og etter en ny kravversjon bare når det avslår forholdet.
 */
export function svaretSomKanGodtas(u: Utledning, spor: Spor): Svar | null {
  const { gjeldendeKrav, sisteSvar } = u.spor[spor];
  if (sisteSvar === null) return null;
  return sisteSvar.gjelder === gjeldendeKrav?.id || avslaarForholdet(sisteSvar) ? sisteSvar : null;
}
