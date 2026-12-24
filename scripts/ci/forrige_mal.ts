/**
 * Lager malen testene i `<forrige>` bruker: en base bygget av forrige versjon og oppgradert
 * med filene i dette treet, som ved en utrulling (DL-U22). Kjøres av `forrige_versjon.sh`.
 */

import { join, resolve } from 'node:path';
import { lesMigrasjoner, migrer } from '../../server/migrering.ts';
import { lesObjekter } from '../../server/objekter.ts';
import { brukSomMal } from '../../server/tester/sqlserver_migrert.ts';

type Testmodul = typeof import('../../server/tester/sqlserver_migrert.ts');

const forrige = (await import(
  join(resolve(process.argv[2]), 'server/tester/sqlserver_migrert.ts')
)) as Testmodul;

const base = await forrige.opprettMigrertTestbase('forrige');
try {
  const anvendt = await migrer(base.pool, lesMigrasjoner(), lesObjekter());
  console.log(`Den nye versjonen anvendte ${anvendt.length}: ${anvendt.join(', ')}`);
  await brukSomMal(base, forrige.malsum());
} finally {
  await base.slett();
}
if ((await forrige.byggMal()).bygget)
  throw new Error('Forrige versjon brukte ikke malen, så testene ville ikke prøvd den nye basen.');
