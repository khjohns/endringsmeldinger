import { parallelleForloep } from './parallelleForloep.ts';
import { expect, it } from 'vitest';
import { type proevVederlagsbrevene, utvalgetAvVederlagsbrev } from './motmodellen.ts';

it('ulike ledd og godtakelser i motmodellen får ulike brev', async () => {
  const utvalg = utvalgetAvVederlagsbrev();
  expect(utvalg).toHaveLength(711);
  const svar = await parallelleForloep<ReturnType<typeof proevVederlagsbrevene>[number]>(
    new URL('./vederlagsbrev-arbeider.ts', import.meta.url),
    utvalg
  );
  expect(svar.map((s) => s.kilde)).toEqual(utvalg.map((k) => k.kilde));
  const tekster = new Map<string, string>();
  const avvik: unknown[] = [];
  for (const { kilde, brev, resultat, forventet } of svar) {
    if (resultat !== forventet) avvik.push({ kilde, resultat });
    for (const [tekst, ledd] of brev) {
      const foer = tekster.get(tekst);
      if (foer !== undefined && foer !== ledd) avvik.push({ kilde, foer, ledd, tekst });
      tekster.set(tekst, ledd);
    }
  }
  expect(avvik).toEqual([]);
}, 120_000);
