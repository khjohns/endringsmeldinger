/**
 * TEs varsel i vederlaget uten krav, «Bare varsle» i kravskjemaet (U-1–U-5 i BF-37, U-11 i
 * BF-14): varslene i brevet, ett per rad, og kommandoen kjernen tar imot (`send_varsel`).
 * Kjernen avgjør hvilke varsler som kan sendes (`sende_varsel:<hjemmel>` i handlingene), lager brevet
 * og avviser det den ikke godtar.
 */

import { VARSELSPOR, type Kravvarselhjemmel, type Vederlagsvarselhjemmel } from '#kjerne/typer.ts';
import type { Mangel } from './mangler';
import {
  hjemlerForRaden as hjemlerForRadenI,
  manglerIRadene,
  nyVarselrad,
  varselposten,
  type KunnskapsdatoEtterBrevet,
  type Varselrad as Rad,
  type Varselradene,
} from './varselrader';
import { KUNNSKAPSDATO, VEDERLAGSVARSEL } from './tekster';

/** Rekkefølgen i skjemaet. Varselet etter punkt 33.4 har egen inngang i Fristkrav. */
export const VARSELHJEMLENE = ['34.4', '34.3.3', '34.1.2', '34.1.3', '33.4'] as const;
export type Varselrad = Rad<Kravvarselhjemmel>;
export type Varslingsvalg = Varselradene<Kravvarselhjemmel>;

/** Nøkkelen for varselet i sporet har spornavnet (OV-U5). */
export const handlingsnoekkel = (h: Kravvarselhjemmel) =>
  `sende_varsel:${h === '34.1.2' || h === '33.4' ? VARSELSPOR[h] : h}`;

/** Bestemmelsen i nøkkelen for et varsel i vederlaget, det motsatte av `handlingsnoekkel`. */
export function fraHandlingsnoekkel(n: string): Vederlagsvarselhjemmel {
  const etter = n.split(':')[1];
  return (etter === 'vederlag' ? '34.1.2' : etter) as Vederlagsvarselhjemmel;
}

/** Bestemmelsene kjernen tilbyr nå. */
export const tilbudteHjemler = (handlinger: readonly string[]) =>
  VARSELHJEMLENE.filter((h) => handlinger.includes(handlingsnoekkel(h)));

/** Skjemaet med én rad for `hjemmel`. */
export function startvarsling(hjemmel: Vederlagsvarselhjemmel): Varslingsvalg {
  const v: Varslingsvalg = { rader: [], nye: 0 };
  v.rader.push(nyVarselrad(v, hjemmel));
  return v;
}

/** Bestemmelsene raden kan få (`hjemlerForRaden` i radene), i rekkefølgen skjemaet tilbyr dem. */
export const hjemlerForRaden = (
  v: Varslingsvalg,
  rad: Varselrad | null,
  tilbudt: readonly Kravvarselhjemmel[]
): Kravvarselhjemmel[] => hjemlerForRadenI(v, rad, tilbudt, VARSELHJEMLENE);

/** Kommandoen TE sender. */
export const varslingen = (v: Varslingsvalg): Record<string, unknown> => ({
  type: 'send_varsel',
  varsler: v.rader.map(varselposten),
});

/**
 * Det som mangler før brevet kan lages, med feltet (MM-U32): det som mangler i radene
 * (`manglerIRadene`). `sendes` er datoen brevet sendes.
 */
export function manglerIVarslingen(
  v: Varslingsvalg,
  prefiks: string,
  navnet: (r: Varselrad) => string,
  sendes: string,
  tilbudt: readonly Kravvarselhjemmel[],
  etterBrevet: KunnskapsdatoEtterBrevet
): Mangel[] {
  return manglerIRadene(v, {
    prefiks,
    navnet,
    sendes,
    tilbudt,
    etterBrevet,
    tekstene: {
      ingen: VEDERLAGSVARSEL.ingenVarsler,
      kanIkke: VEDERLAGSVARSEL.kanIkkeSendes,
      arbeidMangler: (h) => VEDERLAGSVARSEL.beskrivelse[h].mangler,
      etterBrevet: KUNNSKAPSDATO.etterBrevet,
    },
  });
}
