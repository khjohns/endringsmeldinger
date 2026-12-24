/** Utkastene i saksvisningen: ett per skjema og det skjemaet gjelder (#3344). */

import type { Spor } from '#kjerne/typer.ts';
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
}
export type Utkast = { [A in Art]: UtkastAv<A> }[Art];
