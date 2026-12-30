import { Worker } from 'node:worker_threads';
import { expect, it } from 'vitest';
import { type proevVederlagsbrevene, utvalgetAvVederlagsbrev } from './motmodellen.ts';

it('ulike ledd og godtakelser i motmodellen får ulike brev', async ({ onTestFinished }) => {
  const utvalg = utvalgetAvVederlagsbrev();
  expect(utvalg).toHaveLength(711);
  // Forløpene er uavhengige, men hvert brev skal sammenlignes med brevene fra alle delene.
  const arbeidere = [0, 1, 2];
  const deler = await Promise.all(
    arbeidere.map(async (del) => {
      const kjeder = utvalg.filter((_, i) => i % arbeidere.length === del);
      const arbeider = new Worker(new URL('./vederlagsbrev-arbeider.ts', import.meta.url), {
        workerData: kjeder,
      });
      onTestFinished(async () => {
        await arbeider.terminate();
      });
      type Svar = ReturnType<typeof proevVederlagsbrevene>;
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
      expect(svar.map((s) => s.kilde)).toEqual(kjeder.map((k) => k.kilde));
      return svar;
    })
  );
  const tekster = new Map<string, string>();
  const avvik: unknown[] = [];
  // Behold rekkefølgen fra modellen også i feilmeldingene.
  for (const i of utvalg.keys()) {
    const { kilde, brev, resultat, forventet } =
      deler[i % deler.length]![Math.floor(i / deler.length)]!;
    if (resultat !== forventet) avvik.push({ kilde, resultat });
    for (const [tekst, ledd] of brev) {
      const foer = tekster.get(tekst);
      if (foer !== undefined && foer !== ledd) avvik.push({ kilde, foer, ledd, tekst });
      tekster.set(tekst, ledd);
    }
  }
  expect(avvik).toEqual([]);
}, 120_000);
