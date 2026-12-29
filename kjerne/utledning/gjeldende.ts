/**
 * Det gjeldende svaret i et spor, svaret på forholdet et svar regnes mot, og svaret en aksept kan
 * gjelde (KA-U92).
 */

import { beggeDelene } from './bortfallet.ts';
import type { Krav, Kravspor, Spor, Svar } from '../typer.ts';
import { avslaarForholdet } from '../spor/forhold/utledning.ts';
import type { Utledning } from './typer.ts';

export type Svarbetingelse = 'ubesvart' | 'avvist';

/** GR-U34 punkt 8–14, VS-U168. Et ubesvart forhold er ikke et avslag. */
export function betingelsenFraForholdet(u: Utledning, spor: Kravspor): Svarbetingelse | undefined {
  if (u.forholdAvklart) return undefined;
  return svaretPaaForholdet(u) && u.spor[spor].subsidiaer.length ? 'avvist' : 'ubesvart';
}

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

/**
 * OV-U32: byggherrens siste svar på påberopelsen, som et svar på vederlag eller frist regnes med, også når
 * påberopelsen er falt bort. Uten `paaberopelse` er det den gjeldende.
 * VS-U168. Etter godtatt innsigelse etter 32.2 behandles nye krav som ved uavklart forhold.
 */
export const svaretPaaForholdet = (
  u: Utledning,
  paaberopelse: Pick<Krav, 'id'> | null | undefined = u.spor.forhold.gjeldendeKrav
): Svar | null =>
  paaberopelse && !(u.preklusjonGodtatt && paaberopelse.id === u.spor.forhold.gjeldendeKrav?.id)
    ? (ikkeErstattet(
        beggeDelene(u, 'forhold').flatMap((s) => s.svar),
        paaberopelse.id
      )[0] ?? null)
    : null;

/**
 * KA-U88 punkt 7, KA-U92: svaret TE kan godta i sporet, eller `null`. Det er byggherrens siste
 * svar når det gjelder gjeldende krav, og etter en ny kravversjon bare når det avslår forholdet.
 */
export function svaretSomKanGodtas(u: Utledning, spor: Spor): Svar | null {
  const { gjeldendeKrav, sisteSvar } = u.spor[spor];
  if (sisteSvar === null) return null;
  return sisteSvar.gjelder === gjeldendeKrav?.id || avslaarForholdet(sisteSvar) ? sisteSvar : null;
}
