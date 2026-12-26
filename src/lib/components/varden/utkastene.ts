/** Utkastene i saksvisningen: ett per skjema og det skjemaet gjelder (#3344). */

import type { Ventende } from '#lib/kjernesak/kontekst.svelte.ts';
import { KRAVSPOR, type Spor } from '#kjerne/typer.ts';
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
import {
  erTomtPaaberopelsesskjema,
  type Opplastingsstatus,
  type Paaberopelsesskjema,
} from './nysak';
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
  /** Et utkast lagret i en annen form (`UTKASTFORMAT`). Bare tekstene brukes. */
  eldre: object;
}
export type Art = keyof Utkastvalg;
export type Skjemaart = Exclude<Art, 'eldre'>;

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
  /** Sendingene der utfallet ikke er kjent. */
  sendes?: Sending[];
  /**
   * Pakkene brevet er lagt fram til godkjenning i, med valgene i hver av dem. En pakke som ikke ble
   * lagret, finnes ikke på serveren.
   */
  framlagt?: { pakke: string; valg: string }[];
}
export type Utkast = { [A in Art]: UtkastAv<A> }[Art];

/** Sendingen av brevet i utkastet. */
export interface Sending {
  forsoek: Ventende;
  /** Valgene brevet ble laget av. */
  valg: string;
}

/** Det skjemaene holder rede på selv: opplastingen, og postene slik de sto i brevet. */
const IKKE_VALGT = ['opplasting', 'iBrevet'];
/** Det parten har valgt og skrevet, slik det står nå. */
export const valgeneI = (x: Pick<Utkast, 'valg' | 'lagtTil'>) =>
  JSON.stringify([x.valg, x.lagtTil], (felt, v: unknown) =>
    IKKE_VALGT.includes(felt) ? undefined : v
  );

/** Opplastingen går i den åpne fanen, og lagres ikke med utkastet. */
export function utenOpplasting(x: Utkast): Utkast {
  if (x.valg && 'opplasting' in x.valg)
    x.valg.opplasting = { venter: [], feil: [] } satisfies Opplastingsstatus;
  return x;
}

/** Utkastet fra en annen form, på siden det sto på. */
export function eldreUtkast({ id, utkast }: { id: string; utkast: unknown }): Utkast {
  const { spor, valg, lagtTil } = utkast as { spor?: Spor; valg?: unknown; lagtTil?: unknown };
  return {
    id,
    art: 'eldre',
    spor: KRAVSPOR.find((s) => s === spor) ?? 'forhold',
    gjelder: '',
    valg: { lagtTil, valg },
  };
}

/** Et skjema parten ikke har fylt ut noe i, lagres ikke når saken åpner det av seg selv. */
export const skalLagres = (x: Pick<Utkast, 'art' | 'valg'>): boolean =>
  x.art !== 'eldre' &&
  !!x.valg &&
  !(x.art === 'paaberopelse' && erTomtPaaberopelsesskjema(x.valg as Paaberopelsesskjema));
