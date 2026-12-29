import { ukjenteFelt } from '../format/skjema.ts';
import { UgyldigVurdering } from '../regler/feil.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import {
  utenGren,
  type Enighetsgrunnlag,
  type Krav,
  type Spor,
  type Standpunkt,
  type Svar,
  type Utfall,
} from '../typer.ts';
import type { Foresporselsrelasjon } from '../utledning/foresporsler.ts';
import { kategori } from '../spor/forhold/format.ts';

/** Det i et svar virkningene regnes av: sporet, standpunktene og serverens utregning. */
export type Svarinnhold = Pick<Svar, 'spor' | 'standpunkter' | 'utregning'> &
  Partial<Pick<Svar, 'beslutningsgrunnlag'>>;

/** Varslingsplikten i § 32.2 gjelder kategorien i påberopelsen (GR-U11). */
export function gjelderVarslingsplikten(
  krav: Pick<Krav, 'innhold'> | null | undefined,
  regler: Regelsett
): boolean {
  const { hovedkategori, underkategori } = kategori(krav);
  return regler.gjelderVarslingsplikten(hovedkategori, underkategori);
}

/** Svarplikten etter punkt 34.1.2 følger kategorien ved sending (MM-U79). */
export function svarplikt3412(paaberopelse: Krav | null | undefined, regler: Regelsett): boolean {
  return regler.gjelderVarslingspliktenForVederlag(kategori(paaberopelse).hovedkategori);
}

export function standpunktet<A extends Standpunkt['art']>(svar: Svarinnhold, art: A) {
  return svar.standpunkter.find((s): s is Extract<Standpunkt, { art: A }> => s.art === art);
}

export interface Svarvurdering {
  resultat?: unknown;
  grunnlag_varslet_i_tide?: unknown;
  varslet_i_tide?: unknown;
  /** Hva innsigelsen går ut på (`MenerOmVarselet`), og «for sent» uten feltet. */
  mener_om_varselet?: unknown;
  hovedkrav_varslet_i_tide?: unknown;
  /** Svaret på hver kravpost, som en liste med `Kravpostvurdering` (KA-U57 (c) og (d), KA-U59). */
  kravposter?: unknown;
  rigg_vurdering?: unknown;
  rigg_varslet_i_tide?: unknown;
  hold_tilbake?: unknown;
  frist_varsel_ok?: unknown;
  spesifisert_krav_ok?: unknown;
  foresporsel_svar_ok?: unknown;
  mener_om_svaret?: unknown;
  foresporsler?: unknown;
  begrunnelse_ikke_svar?: unknown;
  vilkar_oppfylt?: unknown;
  /** Vurderingen av dagene for hver frist i kravet (`Fristvurdering` i `spor/frist/frysing.ts`). */
  frister?: unknown;
}

/**
 * Et felt kjernen ikke leser i vurderingene, ville blitt godtatt uten virkning, så det avvises
 * (MM-U2; kravet i #1663 og #1732).
 */
export function avvisUkjenteFelt(
  v: Svarvurdering,
  lest: ReadonlySet<string>,
  svaretPaa: string
): void {
  const ukjente = ukjenteFelt(v, lest);
  if (ukjente.length)
    throw new UgyldigVurdering(
      Object.fromEntries(
        ukjente.map((felt) => [felt, `kjernen leser ikke feltet i svaret på ${svaretPaa}`])
      )
    );
}

/** Frysingen i ett spor, som `frosset/standpunkt.ts` slår opp gjennom `FRYSING` (#1783). */
export interface Svarsfrysing {
  utfall(svar: Svarinnhold): Utfall;
  godkjennerHeleKravet(svar: Svarinnhold): boolean;
  /** Vilkåret for enigheten om svaret (GR-U7, `enighetsgrunnlag`). */
  vilkaar: Enighetsgrunnlag['vilkaar'];
}

/** Det serverens utregning av svaret regnes av (`regnUtSvar` i `frosset/utregning.ts`). */
export interface Utregningsgrunnlag {
  krav: Krav;
  paaberopelse: Krav | null;
  foresporsel: Foresporselsrelasjon | null;
}

/** Utregningen i ett spor, som `frosset/utregning.ts` slår opp gjennom `UTREGNING` (#1783). */
export interface Svarsutregning {
  /** Serverens utregning av svaret (`regnUtSvar`). */
  regnUt(
    v: Svarvurdering,
    grunnlag: Utregningsgrunnlag,
    regler: Regelsett
  ): Record<string, unknown>;
  /** En vurdering kjernen ennå ikke har et standpunkt for (`utenforOmfanget`). */
  utenforOmfanget(v: Record<string, unknown>): string | null;
}

/**
 * Innslaget for sporet i en rolle som slår opp i sporene (#1783). Et spor uten innslag kaster,
 * som en gren som mangler (`utenGren`).
 */
export function iSporet<T extends Partial<Record<Spor, unknown>>, S extends Spor & keyof T>(
  tabell: T,
  spor: S
): T[S] {
  return Object.hasOwn(tabell, spor) ? tabell[spor] : utenGren(spor as never);
}
