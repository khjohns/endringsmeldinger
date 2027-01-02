/** Fullmakten for svaret på et fristkrav mot en post som også har en frist det ikke er krevd noe for (#3325). */

import { expect, it } from 'vitest';
import {
  bestridelsen,
  endringsordren,
  fristkravet,
  fristpost,
  kjoert,
  utledningen,
} from '../../kjerne/tester/postforloep.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { fullmaktsverdi } from '../fullmakt.ts';

it('K9 og DF-08: 20 dager i en endringsordre skal bli 30, og fullmakten regnes av de 30, ikke av 50 eller 10, og ikke av de 5 som står (FR-09, GFK-U55)', async () => {
  const frister = [
    { frist_id: 1, dager: 20 },
    { frist_id: 2, dager: 5 },
  ];
  const k = await kjoert([
    endringsordren(1, [], { poster: [{ ...fristpost('F1', 1, 1), frister }] }),
    bestridelsen(2, 1, ['F1']),
    fristkravet(2, [], 'K2-f', { frister: [{ frist_id: 1, dager: 40 }] }),
  ]);
  const u = await utledningen(k, 'KOE-2');
  const svar = {
    spor: 'frist',
    gjelder: u.spor.frist.gjeldendeKrav!.id,
    vurderinger: {
      frist_varsel_ok: true,
      spesifisert_krav_ok: true,
      vilkar_oppfylt: true,
      frister: [{ dager: 30 }],
    },
    resultat: {},
  } as unknown as Parameters<typeof fullmaktsverdi>[0][number];
  const verdi = fullmaktsverdi([svar], u, new Map([[1, 100_000]]), KJERNE.regler);
  expect(verdi.beloep).toBe(3_000_000);
  expect(verdi.frister.map((f) => [f.fristId, f.dager])).toEqual([[1, 30]]);
});
