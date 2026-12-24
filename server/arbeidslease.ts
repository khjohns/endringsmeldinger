/**
 * Leasen på en oppgave som ikke er en jobb i `koe.jobb` (`koe.arbeidslease`), så to instanser av
 * serveren ikke gjør den samme.
 */

import { sql, utenKontekst, type Pool } from './datalag.ts';

/**
 * Leasen på innboksen og kommentarene i Catenda, eller `null` når en annen instans har den
 * (#3409, #3436).
 */
export async function taInnbokslease(db: Pool, leasetidSekunder: number): Promise<string | null> {
  const svar = await utenKontekst(db)
    .input('leasetid_sekunder', sql.Int, leasetidSekunder)
    .execute<{ lease: string | null }>('koe_api.ta_innbokslease');
  return svar.recordset[0].lease;
}

/** Avvises med 54001 når leasen ikke gjelder lenger. */
export async function fornyArbeidslease(
  db: Pool,
  lease: string,
  leasetidSekunder: number
): Promise<void> {
  await utenKontekst(db)
    .input('lease', sql.UniqueIdentifier, lease)
    .input('leasetid_sekunder', sql.Int, leasetidSekunder)
    .execute('koe_api.forny_arbeidslease');
}

export async function slippArbeidslease(db: Pool, lease: string): Promise<void> {
  await utenKontekst(db)
    .input('lease', sql.UniqueIdentifier, lease)
    .execute('koe_api.slipp_arbeidslease');
}
