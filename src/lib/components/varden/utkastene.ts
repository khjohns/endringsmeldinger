/** Utkastene i saksvisningen: ett per skjema og det skjemaet gjelder (#3344). */

import { brevtekstI } from '#kjerne/format/leser.ts';
import { KRAVSPOR, type Avsnitt, type Journalrad, type Spor } from '#kjerne/typer.ts';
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
  /** Saken utkastet sist fulgte. En fane med en eldre sak endrer det ikke. */
  saksversjon?: number;
  /** Brevet som er sendt uten at utfallet er kjent. */
  sendes?: SendtBrev;
}
export type Utkast = { [A in Art]: UtkastAv<A> }[Art];

/** Brevet slik det ble sendt, mot saken i `versjon`. */
export interface SendtBrev {
  versjon: number;
  /** Avsnittene, også med det parten har skrevet selv. */
  tekst: string;
  /** Kommandoen, for skjemaene som har mer enn ett brev. */
  type: unknown;
  /** Valgene brevet ble laget av. */
  valg: string;
}

const tekstenI = (avsnitt: readonly Avsnitt[]) =>
  JSON.stringify(avsnitt.map((a) => [a.laast, a.utdypning ?? null]));

/** Valgene brevet lages av. En opplasting som feilet, er ikke med i brevet. */
const valgeneI = (x: Pick<Utkast, 'valg'>) =>
  JSON.stringify(x.valg, (felt, v: unknown) => (felt === 'opplasting' ? undefined : v));

export const sendtBrevet = (
  x: Pick<Utkast, 'valg'>,
  k: { avsnitt: readonly Avsnitt[]; kommando: Record<string, unknown> },
  versjon: number
): SendtBrev => ({
  versjon,
  tekst: tekstenI(k.avsnitt),
  type: k.kommando.type,
  valg: valgeneI(x),
});

/**
 * Utkastet er sendt: hendelsen rett etter versjonen brevet ble sendt mot, har den samme teksten.
 * Har parten endret utkastet etterpå, står det.
 */
export function erLagret(
  x: Pick<Utkast, 'valg'>,
  { versjon, tekst, valg }: SendtBrev,
  journal: readonly Journalrad[]
): boolean {
  const rad = journal.find((r) => r.versjon === versjon + 1);
  const avsnitt = rad && brevtekstI(rad);
  return !!avsnitt && tekstenI(avsnitt) === tekst && valgeneI(x) === valg;
}

/** Opplastingen går i den åpne fanen, og lagres ikke med utkastet. */
export function utenOpplasting(x: Utkast): Utkast {
  if (x.valg && 'opplasting' in x.valg)
    x.valg.opplasting = { venter: [], feil: [] } satisfies Opplastingsstatus;
  return x;
}

/** Utkastet fra en annen fane, med opplastingen som går i denne. */
export function medOpplastingen(x: Utkast, her: Utkast): Utkast {
  if (x.valg && 'opplasting' in x.valg && her.valg && 'opplasting' in her.valg)
    x.valg.opplasting = her.valg.opplasting;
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
