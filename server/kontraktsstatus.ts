/**
 * Om kontrakten er aktiv (#3233, DL-U17 punkt 10, DL-U20). Operasjonene bruker prosedyrene i
 * `koe_drift`, som bare `koe_driftsrolle` kan kjøre. Tilgangen til dem kontrolleres av den som
 * kaller. Basen avviser en handling i en inaktiv kontrakt (`koe_api.krev_aktiv_kontrakt`), og
 * tilgangsloggen får hver endring.
 */
import { utledJournal } from '../kjerne/sakstyper/register.ts';
import type { Journalrad, Part } from '../kjerne/typer.ts';
import { sporetErLukket } from '../kjerne/utledning/predikater.ts';
import { avsluttetAvTe } from '../kjerne/utledning/visning.ts';
import { KJERNE } from '../kjerne/versjon.ts';
import { sql, utenKontekst, type Pool } from './datalag.ts';

/**
 * Saken er åpen: den er ikke lukket (`sporetErLukket`), og totalentreprenøren har ikke trukket
 * påberopelsen (GR-U5). En sak kjernen ikke forstår, er åpen. Bare tallet drift ser, bygger på det.
 */
export function sakenErAapen(journal: Journalrad[]): boolean {
  const u = utledJournal(journal, KJERNE);
  return !u.forstaatt || !(sporetErLukket(u) || avsluttetAvTe(u));
}

/** Det drift ser før kontrakten gjøres inaktiv (DL-U20). Bare antall, ingen saksdata. */
export interface Kontraktsstatus {
  aktiv: boolean;
  aapneSaker: number;
  svarTilGodkjenning: number;
  /** Brev som er sendt, men ikke levert til Catenda. De leveres også når kontrakten er inaktiv. */
  brevIkkeLevert: number;
}

export async function lesKontraktsstatus(pool: Pool, prosjekt: string): Promise<Kontraktsstatus> {
  const svar = await utenKontekst(pool).input('prosjekt', sql.NVarChar(4000), prosjekt).execute<{
    aktiv: boolean;
    aapne_saker: number;
    svar_til_godkjenning: number;
    brev_ikke_levert: number;
  }>('koe_drift.kontraktsstatus');
  const rad = svar.recordset[0];
  return {
    aktiv: rad.aktiv,
    aapneSaker: rad.aapne_saker,
    svarTilGodkjenning: rad.svar_til_godkjenning,
    brevIkkeLevert: rad.brev_ikke_levert,
  };
}

/** Vilkåret i DL-U20 mangler, så statusen er ikke endret. */
export class VilkaaretMangler extends Error {}

async function settAktiv(pool: Pool, prosjekt: string, aktiv: boolean): Promise<boolean> {
  const svar = await utenKontekst(pool)
    .input('prosjekt', sql.NVarChar(4000), prosjekt)
    .input('aktiv', sql.Bit, aktiv)
    .execute<{ endret: boolean }>('koe_drift.sett_kontrakt_aktiv');
  return svar.recordset[0].endret;
}

/**
 * Gjør kontrakten inaktiv når drift bekrefter at begge partene har bekreftet det skriftlig
 * (DL-U20). Venter på sendinger som pågår. Returnerer om statusen ble endret.
 *
 * @throws VilkaaretMangler
 */
export async function gjoerKontraktenInaktiv(
  pool: Pool,
  prosjekt: string,
  { bekreftetSkriftligAv }: { bekreftetSkriftligAv: readonly Part[] }
): Promise<boolean> {
  if (!bekreftetSkriftligAv.includes('TE') || !bekreftetSkriftligAv.includes('BH'))
    throw new VilkaaretMangler(
      'Kontrakten gjøres inaktiv bare når både totalentreprenøren og byggherren har bekreftet det skriftlig.'
    );
  return settAktiv(pool, prosjekt, false);
}

/**
 * Gjør kontrakten aktiv igjen når en av partene har bedt om det (DL-U20). Returnerer om statusen
 * ble endret.
 *
 * @throws VilkaaretMangler
 */
export async function gjoerKontraktenAktiv(
  pool: Pool,
  prosjekt: string,
  { bedtOmAv }: { bedtOmAv: Part }
): Promise<boolean> {
  if (bedtOmAv !== 'TE' && bedtOmAv !== 'BH')
    throw new VilkaaretMangler(
      'Kontrakten gjøres aktiv bare når totalentreprenøren eller byggherren har bedt om det.'
    );
  return settAktiv(pool, prosjekt, true);
}
