/** Utkastene i saksvisningen: ett per skjema og det skjemaet gjelder (#3344). */

import { laastTekstIAvsnittene } from '#kjerne/kommandoer/skriving.ts';
import type { Avsnitt, Journalrad, Spor } from '#kjerne/typer.ts';
import type { Forholdssvarvalg } from './forholdssvar';
import type { Fristkravvalg } from './fristkrav';
import type { Fristsvarvalg } from './fristsvar';
import type {
  Innleggsvalg,
  Korrigeringsvalg,
  Svarvalg,
  Varselbrevvalg,
  Varselsvalg,
  Varslenesvalg,
  Versjonsvalg,
} from './kommandoer';
import type { Lagttilvalg } from './korrespondansen';
import type { Paaberopelsesskjema } from './nysak';
import type { Kravvalg } from './vederlagskrav';
import type { Varslingsvalg } from './vederlagsvarsel';

/** Brevet slik det ble sendt, mot saken i `versjon`. */
export interface SendtBrev {
  versjon: number;
  tekst: string[];
  /** Kommandoen, for skjemaene som har mer enn ett brev. */
  type: string;
}

/** Brevet er lagret: hendelsen rett etter versjonen det ble sendt mot, har den samme teksten. */
export function erLagret({ versjon, tekst }: SendtBrev, journal: readonly Journalrad[]): boolean {
  const avsnitt = journal.find((r) => r.versjon === versjon + 1)?.data.brevtekst;
  return (
    Array.isArray(avsnitt) &&
    JSON.stringify(laastTekstIAvsnittene(avsnitt as Avsnitt[])) === JSON.stringify(tekst)
  );
}

/** Valgene i hvert skjema. */
export interface Utkastvalg {
  forholdssvar: Forholdssvarvalg;
  vederlagssvar: Svarvalg;
  fristsvar: Fristsvarvalg;
  vederlagskrav: Kravvalg | null;
  vederlagsvarsel: Varslingsvalg;
  fristkrav: Fristkravvalg | null;
  korrigering: Korrigeringsvalg;
  kunnskapsdato: Korrigeringsvalg;
  retting: Korrigeringsvalg;
  nyversjon: Versjonsvalg;
  paaberopelse: Paaberopelsesskjema;
  varselsvar: Varselsvalg;
  varslenesvar: Varslenesvalg;
  varselbrevsvar: Varselbrevvalg;
  innlegg: Innleggsvalg;
  korrespondanse: Lagttilvalg;
}
export type Art = keyof Utkastvalg;

/**
 * Ett utkast. Alt som er knyttet til det, viser til `id`: arbeidsflaten, historikken, kortet og
 * vedleggene. Er utkastet borte, er de det også.
 */
export interface UtkastAv<A extends Art> {
  id: string;
  art: A;
  /** Siden utkastet står på. */
  spor: Spor;
  /** Det utkastet gjelder, når parten kan ha flere av skjemaet, som et varsel eller et brev. */
  gjelder: string;
  valg: Utkastvalg[A];
  /** Korrespondansen kravet eller svaret legges til fra (OV-U80, #3334). */
  lagtTil?: Lagttilvalg;
  /** Brevet som er sendt uten at utfallet er kjent. */
  sendes?: SendtBrev;
}
export type Utkast = { [A in Art]: UtkastAv<A> }[Art];
