/**
 * Leasen på en oppgave som ikke er en jobb i `koe.jobb` (`koe.arbeidslease`), så to instanser av
 * serveren ikke gjør den samme.
 */

import { sql, utenKontekst, type Pool } from './datalag.ts';

/** Leasen på kommentarene i Catenda, eller `null` når en annen instans har den (#3409). */
export async function taKommentarlease(db: Pool, leasetidSekunder: number): Promise<string | null> {
  const svar = await utenKontekst(db)
    .input('leasetid_sekunder', sql.Int, leasetidSekunder)
    .execute<{ lease: string | null }>('koe_api.ta_kommentarlease');
  return svar.recordset[0].lease;
}

export async function slippArbeidslease(db: Pool, lease: string): Promise<void> {
  await utenKontekst(db)
    .input('lease', sql.UniqueIdentifier, lease)
    .execute('koe_api.slipp_arbeidslease');
}
