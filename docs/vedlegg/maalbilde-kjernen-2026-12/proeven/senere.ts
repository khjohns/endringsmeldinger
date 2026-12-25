/**
 * Det som kan legges til etter den første ekte saken. Typene prøver at et krav sendt i dag fortsatt er gyldig i det
 * utvidede formatet. De viser ikke at et eldre brev får opplysningen: Det får det aldri. Kjør: tsc (ingen utskrift er riktig).
 */
import type { Brev, Dato, Paaberopelse, Vederlagskrav, Vederlagspost, Vederlagssvar } from './formatet.ts';

type Gyldig<Gammel, Ny> = [Gammel] extends [Ny] ? true : false;

/** Regnestykket for rigg og drift (OV-U89 punkt 20–23, #1724). Beløpet er kravet, også når regnestykket gir et annet. */
interface Regnestykke {
  forlengelse_hverdager: number;
  opprinnelig_byggetid_hverdager: number;
  kapitlet: number;
  andel: number;
  regulering?: number;
  perioden: { fra: Dato; til: Dato };
  igangsatt?: Dato;
  ny_overtakelse?: Dato;
}
type Riggpost = Vederlagspost & { regnestykke?: Regnestykke };
type Riggkrav = Omit<Vederlagskrav, 'poster'> & { poster: [Riggpost, ...Riggpost[]] };
/** Byggherren kan oppgi bare noen av verdiene (OV-U89 punkt 23). */
type Riggsvar = Vederlagssvar & { regnestykker?: Record<string, Partial<Regnestykke>> };
export const REGNESTYKKET_KAN_VENTE: Gyldig<Vederlagskrav, Riggkrav> & Gyldig<Vederlagssvar, Riggsvar> = true;

/** Kontrollen: Var regnestykket påkrevd, kunne ikke et eldre krav leses. */
type Paakrevd = Omit<Vederlagskrav, 'poster'> & { poster: [Vederlagspost & { regnestykke: Regnestykke }, ...Vederlagspost[]] };
export const PAAKREVD_BRYTER: Gyldig<Vederlagskrav, Paakrevd> = false;

/** Force majeure er en egen form uten underkategori, ikke bare en ny verdi (GR-U40, OV-U128). Den avvises til den er bygget. */
type ForceMajeure = { id: string; spor: 'forhold'; hovedkategori: 'force_majeure'; klar_over_forholdet: Dato; underkategori?: never };
export const FORCE_MAJEURE_KAN_VENTE: Gyldig<Paaberopelse, Paaberopelse | ForceMajeure> = true;
/** Kontrollen: Den passer ikke i dagens form, så den kan ikke lagres i to former. */
export const FORCE_MAJEURE_PASSER_IKKE: Gyldig<ForceMajeure, Paaberopelse> = false;

/** Byggherrens krav har den samme formen. Bare hvem som kan sende det, endres (#2714). */
export const KRAVET_ER_DET_SAMME: Gyldig<Vederlagskrav, NonNullable<Brev['krav']>[number]> = true;
