/**
 * TEs varsel i vederlaget uten krav, «Bare varsle» i kravskjemaet (U-1–U-5 i BF-37, U-11 i
 * BF-14): varslene i brevet, ett per rad, og kommandoen kjernen tar imot (`send_varsel` fra
 * løsningen, `varsel` for et varsel sendt utenfor løsningen). Kjernen avgjør hvilke varsler som kan
 * sendes (`sende_varsel:<hjemmel>` og `varsle:<hjemmel>` i handlingene), lager brevet og avviser
 * det den ikke godtar.
 */

import type { Kravvarselhjemmel } from '#kjerne/typer.ts';
import {
  korrespondansefeilene,
  registreringen,
  tomKorrespondanse,
  type Korrespondansevalg,
} from './korrespondansen';
import type { Mangel } from './mangler';
import { vedleggskart } from './nysak';
import {
  hjemlerForRaden as hjemlerForRadenI,
  manglerIRadene,
  nyVarselrad as nyRad,
  varselposten,
  type KunnskapsdatoEtterBrevet,
  type Varselrad as Rad,
  type Varselradene,
} from './varselrader';
import { KUNNSKAPSDATO, VEDERLAGSVARSEL } from './tekster';

/**
 * Bestemmelsene et varsel i vederlaget kan gjelde, i rekkefølgen skjemaet tilbyr dem, som i
 * prototypen: de som kan gis flere ganger, først.
 */
export const VARSELHJEMLENE = ['34.4', '34.3.3', '34.1.2', '34.1.3'] as const;
export type Vederlagsvarselhjemmel = (typeof VARSELHJEMLENE)[number] & Kravvarselhjemmel;

/** Ett varsel i brevet, med en bestemmelse i vederlaget. */
export type Varselrad = Rad<Vederlagsvarselhjemmel>;

/**
 * Varslene i brevet, og `utenfor` når TE registrerer et varsel sendt utenfor løsningen (U-5). Typen,
 * datoen og dokumentet gjelder alle varslene (D-4).
 */
export interface Varslingsvalg extends Varselradene<Vederlagsvarselhjemmel> {
  utenfor: Korrespondansevalg | null;
}

/** Nøkkelen i handlingene for varselet: varselet etter § 34.1.2 er varselet i sporet (OV-U5). */
export const handlingsnoekkel = (type: 'sende_varsel' | 'varsle', h: Vederlagsvarselhjemmel) =>
  `${type}:${h === '34.1.2' ? 'vederlag' : h}`;

/** Typen og bestemmelsen i nøkkelen for et varsel i vederlaget, det motsatte av `handlingsnoekkel`. */
export function fraHandlingsnoekkel(
  n: string
): ['sende_varsel' | 'varsle', Vederlagsvarselhjemmel] {
  const [type, etter] = n.split(':') as ['sende_varsel' | 'varsle', string];
  return [type, (etter === 'vederlag' ? '34.1.2' : etter) as Vederlagsvarselhjemmel];
}

/** Om kjernen tilbyr et varsel i vederlaget fra løsningen, og som registrering. */
export const kanVarsle = (handlinger: readonly string[]) => ({
  kanSende: tilbudteHjemler(handlinger, false).length > 0,
  kanRegistrere: tilbudteHjemler(handlinger, true).length > 0,
});

/** Bestemmelsene kjernen tilbyr nå, fra løsningen eller som registrering. */
export const tilbudteHjemler = (handlinger: readonly string[], registrer: boolean) =>
  VARSELHJEMLENE.filter((h) =>
    handlinger.includes(handlingsnoekkel(registrer ? 'varsle' : 'sende_varsel', h))
  );

/** Varselet en ny registrering eller «Bare varsle» begynner med: varselet i sporet når det tilbys (OV-U5). */
export function foersteVarsel(
  handlinger: readonly string[],
  registrer: boolean
): Vederlagsvarselhjemmel | undefined {
  const tilbudt = tilbudteHjemler(handlinger, registrer);
  return tilbudt.includes('34.1.2') ? '34.1.2' : tilbudt[0];
}

/** En ny rad med bestemmelsen. */
export const nyVarselrad = (v: Varslingsvalg, hjemmel: Vederlagsvarselhjemmel): Varselrad =>
  nyRad(v, hjemmel);

/** Skjemaet med én rad for `hjemmel`, og som registrering når `registrer`. */
export function startvarsling(
  hjemmel: Vederlagsvarselhjemmel,
  registrer: boolean,
  utenfor: Korrespondansevalg | null = null
): Varslingsvalg {
  const v: Varslingsvalg = { rader: [], utenfor: null, nye: 0 };
  v.rader.push(nyVarselrad(v, hjemmel));
  if (registrer) v.utenfor = utenfor ?? tomKorrespondanse();
  return v;
}

/** Bestemmelsene raden kan få (`hjemlerForRaden` i radene), i rekkefølgen skjemaet tilbyr dem. */
export const hjemlerForRaden = (
  v: Varslingsvalg,
  rad: Varselrad | null,
  tilbudt: readonly Vederlagsvarselhjemmel[]
): Vederlagsvarselhjemmel[] => hjemlerForRadenI(v, rad, tilbudt, VARSELHJEMLENE);

/** Kommandoen TE sender: `send_varsel` fra løsningen, eller `varsel` med registreringen. */
export function varslingen(v: Varslingsvalg): Record<string, unknown> {
  const varsler = v.rader.map(varselposten);
  return v.utenfor
    ? { type: 'varsel', varsler, ...registreringen(v.utenfor) }
    : { type: 'send_varsel', varsler };
}

/** Vedleggene i registreringen, med ID-ene i kommandoen. */
export const vedleggIVarslingen = (v: Varslingsvalg) => vedleggskart(v.utenfor?.vedlegg ?? []);

/**
 * Det som mangler før brevet kan lages, med feltet (MM-U32): det som mangler i radene
 * (`manglerIRadene`) og feltene i registreringen. `sendes` er datoen brevet sendes, eller ble
 * sendt for en registrering.
 */
export function manglerIVarslingen(
  v: Varslingsvalg,
  prefiks: string,
  navnet: (r: Varselrad) => string,
  sendes: string | null,
  tilbudt: readonly Vederlagsvarselhjemmel[],
  etterBrevet: KunnskapsdatoEtterBrevet
): Mangel[] {
  const ut = manglerIRadene(v, {
    prefiks,
    navnet,
    sendes,
    tilbudt,
    etterBrevet,
    tekstene: {
      ingen: VEDERLAGSVARSEL.ingenVarsler,
      velg: VEDERLAGSVARSEL.ingenVarsler,
      kanIkke: v.utenfor ? VEDERLAGSVARSEL.kanIkkeRegistreres : VEDERLAGSVARSEL.kanIkkeSendes,
      arbeidMangler: (h) => VEDERLAGSVARSEL.beskrivelse[h].mangler,
      etterBrevet: KUNNSKAPSDATO.etterBrevet,
    },
  });
  if (v.utenfor)
    for (const [felt, t] of korrespondansefeilene(v.utenfor, 'utenfor'))
      ut.push({ felt: `${prefiks}-${felt}`, post: null, tekst: t });
  return ut;
}
