/**
 * Leasen på en oppgave som ikke er en jobb i `koe.jobb` (`koe.arbeidslease`), så to instanser av
 * serveren ikke gjør den samme. Prosedyren som velger oppgaven, tar leasen.
 */

import { sql, utenKontekst, type Pool } from './datalag.ts';

export async function slippArbeidslease(db: Pool, lease: string): Promise<void> {
  await utenKontekst(db)
    .input('lease', sql.UniqueIdentifier, lease)
    .execute('koe_api.slipp_arbeidslease');
}
