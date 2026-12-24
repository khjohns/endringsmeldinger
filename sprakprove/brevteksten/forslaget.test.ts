/** Forslaget i `forslaget.ts` mot forløpene i nettleseren, funn 3 og alle rekkefølgene (#3486). */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PAABEROPELSE, sak, type Data } from '../../kjerne/tester/brevsak.ts';
import { aksept, brev, dager, lagtTil, paaForholdet, revisjon, skrivUt } from './oppsett.ts';
import { brevet, skjemaet, svarene, vilkaaret, type Rad } from './forslaget.ts';

type Svaret = { dag: number; resultat: string; iTide: boolean | null };
const permutasjoner = <T>(x: T[]): T[][] =>
  x.length < 2
    ? [x]
    : x.flatMap((e, i) =>
        permutasjoner([...x.slice(0, i), ...x.slice(i + 1)]).map((r) => [e, ...r])
      );
/** Radene kjernen skrev, i rekkefølgen de ble lagt til. */
const journalen = (s: ReturnType<typeof sak>) => s.journal as unknown as Rad[];
const lagt = (rekken: Svaret[]): Rad[] | null => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  dager(s, 5);
  for (const x of rekken) {
    const svaret = paaForholdet(s, x.resultat, x.iTide);
    const som = lagtTil(brev(svaret), x.dag);
    if (!s.avvisning('BH', som)) s.send('BH', som);
    else {
      const rev = lagtTil(revisjon(s.u().spor.forhold.sisteSvar!.id, svaret), x.dag);
      if (s.avvisning('BH', rev)) return null;
      s.send('BH', rev);
    }
  }
  return journalen(s);
};
const muligheter = ['avslaatt', 'godkjent'].flatMap((resultat) =>
  [true, false, null].map((iTide) => ({ resultat, iTide }))
);
const settene: Svaret[][] = muligheter.flatMap((a) =>
  muligheter.flatMap((b) => [
    [
      { dag: 3, ...a },
      { dag: 5, ...b },
    ],
    ...muligheter.map((c) => [
      { dag: 3, ...a },
      { dag: 4, ...b },
      { dag: 5, ...c },
    ]),
  ])
);

it('eldre svar lagt til i alle rekkefølger gir samme brev, og vilkåret følger det siste som er sagt', () => {
  let proevd = 0;
  let avvist = 0;
  for (const sett of settene) {
    const siste = sett.at(-1)!;
    const omVarselet = sett.filter((x) => x.iTide !== null).at(-1);
    const fasit = siste.resultat === 'avslaatt' || omVarselet?.iTide === false;
    const brevene = new Set<string>();
    for (const r of permutasjoner(sett)) {
      const j = lagt(r);
      if (!j) {
        avvist++;
        continue;
      }
      proevd++;
      brevene.add(brevet(j, 10).join('\n'));
      expect(vilkaaret(j) === 'svaret', JSON.stringify(r)).toBe(fasit);
      expect(svarene(j)).toHaveLength(sett.length);
    }
    expect(brevene.size).toBeLessThanOrEqual(1);
  }
  skrivUt('rekkefølgene', { sett: settene.length, proevd, avvist });
  expect(proevd).toBeGreaterThan(300);
}, 60_000);

describe('forholdet er påberopt på nytt', () => {
  it.each(['trekk', 'godtatt avslag'])(
    'etter %s får svaret forbeholdet om ubesvart forhold',
    (h) => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      s.send('BH', brev(paaForholdet(s, 'avslaatt', false)));
      s.send(
        'TE',
        (h === 'trekk' ? { type: 'trekk', spor: 'forhold' } : aksept(s, 'forhold')) as Data
      );
      s.send('TE', PAABEROPELSE);
      const j = journalen(s);
      expect(vilkaaret(j)).toBe('forholdet');
      skrivUt(`nytt etter ${h}`, brevet(j, 10).join('\n'));
    }
  );
});

it('tekstene i forløpene i nettleseren', () => {
  const { forlop } = JSON.parse(
    readFileSync(new URL('./skisse/saker.json', import.meta.url), 'utf8')
  ) as {
    forlop: { id: string; journal: Rad[] }[];
  };
  const v = Object.fromEntries(forlop.map((f) => [f.id, vilkaaret(f.journal)]));
  for (const f of forlop)
    skrivUt(
      f.id,
      brevet(f.journal, 10).join('\n') + '\n' + JSON.stringify(skjemaet(f.journal), null, 1)
    );
  expect(v).toEqual({
    'BF-90': 'svaret',
    'BF-91': 'svaret',
    'BF-92': 'forholdet',
    'BF-93': 'ingen',
  });
});
