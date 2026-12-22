/** Rapporten i testene for rapportsiden, regnet av kjernen fra `rapportprosjekt.ts` (#3101). */
import { KJERNE } from '#kjerne/versjon.ts';
import { sakskodeFra } from '#kjerne/tester/brukerforloep.ts';
import { rapportprosjektet } from '#kjerne/tester/rapportprosjekt.ts';
import { rapportsvaret } from '#lib/kontroll/rapportsvaret.ts';
import type { Rapportsvaret } from '#lib/kontroll/rapport.ts';

export async function eksempelrapporten(): Promise<Rapportsvaret> {
  const saker = await rapportprosjektet();
  return rapportsvaret(
    await Promise.all(
      saker.map(async ({ kode, bane }) => ({
        sakId: bane.sakId,
        opprettet: '2026-11-12T08:00:00.000Z',
        sakskode: sakskodeFra(kode),
        journal: await bane.journal(),
      }))
    ),
    new Date('2026-12-22T09:42:00Z'),
    KJERNE
  );
}
