/**
 * Det som kan legges til etter den første ekte saken. Typene prøver at et krav sendt i dag fortsatt er gyldig i det
 * utvidede formatet. Kjør: tsc (ingen utskrift er riktig).
 */
import type { Vederlagskrav, Vederlagspost, Vederlagssvar } from './formatet.ts';

type Gyldig<Gammel, Ny> = [Gammel] extends [Ny] ? true : false;

/** Regnestykket for rigg og drift (OV-U89 punkt 20–23, #1724). Beløpet er kravet, også når regnestykket gir et annet. */
interface Regnestykke {
  forlengelse_hverdager: number;
  opprinnelig_byggetid_hverdager: number;
  kapitlet: number;
  andel: number;
}
type Riggpost = Vederlagspost & { regnestykke?: Regnestykke };
type Riggkrav = Omit<Vederlagskrav, 'poster'> & { poster?: [Riggpost, ...Riggpost[]] };
type Riggsvar = Vederlagssvar & { regnestykker?: Record<string, Regnestykke> };
export const REGNESTYKKET_KAN_VENTE: Gyldig<Vederlagskrav, Riggkrav> & Gyldig<Vederlagssvar, Riggsvar> = true;

/** Kontrollen: Var regnestykket påkrevd, kunne ikke et eldre krav leses. */
type Paakrevd = Omit<Vederlagskrav, 'poster'> & { poster?: [Vederlagspost & { regnestykke: Regnestykke }, ...Vederlagspost[]] };
export const PAAKREVD_BRYTER: Gyldig<Vederlagskrav, Paakrevd> = false;
