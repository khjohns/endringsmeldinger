/**
 * En frist som ikke lenger er krevd, teller bare fra endringsordren i fullmakten (EO-U96, #3325).
 */
import { expect, it } from 'vitest';
import { innholdIFristen } from '../../kjerne/spor/frist/format.ts';
import {
  bestridelsen,
  endringsordren,
  fristkravet,
  fristpost,
  kjoert,
  trekketAvBestridelsen,
  utledningen,
} from '../../kjerne/tester/postforloep.ts';
import { forlengelseneISakene } from '../../kjerne/utledning/forlengelsene.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { fullmaktsverdi } from '../fullmakt.ts';

it.each([
  ['bestridt', [], [1, 2], []],
  ['trukket', [trekketAvBestridelsen(2, ['F1'])], [2], [1]],
])('F1 er %s', async (_, trekket, iSvaret, iEndringsordren) => {
  const k = await kjoert([
    endringsordren(1, [], { poster: [fristpost('F1', 1, 10), fristpost('F2', 2, 5)] }),
    bestridelsen(2, 1, ['F1', 'F2']),
    fristkravet(2, [10, 12]),
    ...trekket,
  ]);
  const saker = await Promise.all(
    ['EO-1', 'KOE-2'].map(async (sakId) => ({ sakId, u: await utledningen(k, sakId) }))
  );
  const { u } = saker[1]!;
  const krav = u.spor.frist.gjeldendeKrav!;
  expect(innholdIFristen(krav).frister).toHaveLength(2);
  const verdi = fullmaktsverdi(
    [
      {
        spor: 'frist',
        gjelder: krav.id,
        vurderinger: {
          frist_varsel_ok: true,
          spesifisert_krav_ok: true,
          vilkar_oppfylt: true,
          frister: [{ dager: 10 }, { dager: 12 }],
        },
        resultat: { resultat: 'godkjent', godkjent_dager: 22 },
      },
    ] as unknown as Parameters<typeof fullmaktsverdi>[0],
    u,
    new Map(),
    KJERNE.regler
  );
  expect(verdi.frister.map((f) => f.fristId)).toEqual(iSvaret);
  const { forFullmakten } = forlengelseneISakene(saker, 'KOE-2');
  expect(forFullmakten.map((f) => f.fristId)).toEqual(iEndringsordren);
});
