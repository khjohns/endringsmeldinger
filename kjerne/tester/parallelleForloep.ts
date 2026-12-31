import { Worker } from 'node:worker_threads';
import { expect, onTestFinished } from 'vitest';

/** Fordel de uavhengige forløpene. Sammenligningen trenger alle svarene i opprinnelig rekkefølge. */
export async function parallelleForloep<T>(fil: URL, utvalg: readonly unknown[]): Promise<T[]> {
  type Svar = T[];
  const arbeidere = [0, 1, 2];
  const deler = await Promise.all(
    arbeidere.map(async (del) => {
      const delutvalg = utvalg.filter((_, i) => i % arbeidere.length === del);
      const arbeider = new Worker(fil, {
        workerData: delutvalg,
      });
      onTestFinished(async () => {
        await arbeider.terminate();
      });
      const svar = await new Promise<Svar>((resolve, reject) => {
        let mottatt: Svar | undefined;
        arbeider.once('message', (s: Svar) => {
          mottatt = s;
        });
        arbeider.once('error', reject);
        arbeider.once('messageerror', reject);
        arbeider.once('exit', (kode) => {
          if (kode === 0 && mottatt) resolve(mottatt);
          else reject(new Error(`Del ${del + 1} avsluttet med kode ${kode}, uten gyldig svar`));
        });
      });
      expect(svar).toHaveLength(delutvalg.length);
      return svar;
    })
  );
  return utvalg.map((_, i) => deler[i % deler.length]![Math.floor(i / deler.length)]!);
}
