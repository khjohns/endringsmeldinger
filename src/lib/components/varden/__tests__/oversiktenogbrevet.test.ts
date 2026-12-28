/**
 * Beløpet ved hver post i vederlagsoversikten mot beløpet i det frosne
 * svarbrevet (#2823): MM-U50, OV-U31, VS-U165, OV-U115 og oppdragsgiver 03.12 i #2584.
 */

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { tekstenILeddene } from '#kjerne/format/blanketten.ts';
import { kroner } from '#kjerne/frosset/tekst.ts';
import { minnebane } from '#kjerne/tester/bane.ts';
import { START } from '#kjerne/tester/brukerforloep.ts';
import { kjoer, type Forloep } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { testklokke } from '#kjerne/tester/testmiljoe.ts';
import { brevene } from '#lib/components/varden/lesing.ts';
import { kravetOgSvaret, type KravetOgSvaret } from '#lib/components/varden/vederlagsoversikt.ts';

/** Stegene i startjournalen for BF-44: to innsigelser. */
const BF44 = JSON.parse(readFileSync('docs/domenetabell/brukerforlop/BF-44.json', 'utf8')) as {
  steg: Handling[];
};
const PAABEROPELSE = BF44.steg[0]!;

const krav = (kravposter: object[]): Handling =>
  ({ handling: 'krav', spor: 'vederlag', kravposter }) as Handling;
const svar = (vurdering: object): Handling =>
  ({ handling: 'brev', svar: [{ spor: 'vederlag', ...vurdering }] }) as Handling;

async function oversikten(steg: Handling[]): Promise<KravetOgSvaret> {
  const forloep: Forloep = { id: 'oversikten', rader: [], start: null, steg, kontroller: [] };
  const valg = { klokke: testklokke(START) };
  const kjoert = await kjoer(forloep, minnebane({ sakstittel: 'Pelingen' }), { valg });
  const u = await kjoert.utledning();
  return kravetOgSvaret(u, brevene(u))!;
}

/** Oppgjørsformen i stedet for et beløp. */
const UTEN_BELOEP = 'uten beløp';

/** Beløpslinjen ved posten, uavhengig av tabellcellene (#3631). */
const iBrevet = (k: KravetOgSvaret, post: string): string[] =>
  k.svarbrev!.avsnitt!.flatMap(({ oppbygning: o }) =>
    o?.art !== 'blankett'
      ? []
      : o.ruter
          .flatMap((r) => (r.art === 'post' && r.rad.noekkel === post ? (r.rad.ruter ?? []) : []))
          .flatMap((r) => {
            if (r.art === 'tallrad') return [tekstenILeddene(r.verdi)];
            if (r.art !== 'felt' || r.ledetekst !== 'Godkjent') return [];
            return [UTEN_BELOEP];
          })
  );

describe('Beløpet per post i oversikten er beløpet i brevet (#2823, MM-U50, OV-U31)', () => {
  it.each([
    {
      verdier: [0, 50000],
      tilfelle: 'uttrykkelig avslag på P1, uten innsigelse',
      steg: [
        PAABEROPELSE,
        krav([{ belop: 100_000 }, { belop: 50_000 }]),
        svar({
          varslet_i_tide: true,
          kravposter: [
            { post: 'P1', vurdering: 'avslaatt' },
            { post: 'P2', vurdering: 'godkjent' },
          ],
        }),
      ],
    },
    {
      verdier: [100000, 10000],
      tilfelle: 'innsigelse mot hele kravet og unntak ved P2 (BF-44)',
      steg: BF44.steg,
    },
    {
      verdier: [100000, null],
      tilfelle: 'tap og en post etter enhetspriser',
      steg: [
        PAABEROPELSE,
        krav([{ belop: 100_000 }, { oppgjoersform: 'enhetspriser' }]),
        svar({
          varslet_i_tide: false,
          kravposter: [
            { post: 'P1', vurdering: 'godkjent' },
            { post: 'P2', metode_akseptert: true },
          ],
        }),
      ],
    },
    {
      verdier: [100000, null],
      tilfelle: 'tap og et tilbud byggherren ikke aksepterer',
      steg: [
        PAABEROPELSE,
        krav([{ belop: 100_000 }, { belop: 50_000 }]),
        svar({
          varslet_i_tide: false,
          kravposter: [
            { post: 'P1', vurdering: 'godkjent' },
            { post: 'P2', metode_akseptert: false, oensket_metode: 'regningsarbeid' },
          ],
        }),
      ],
    },
  ])('$tilfelle', async ({ steg, verdier }) => {
    const k = await oversikten(steg);
    expect(k.postradene).toEqual(['P1', 'P2']);
    expect(k.poster.map((p) => p.godkjent)).toEqual(verdier);
    for (const [i, post] of k.postradene.entries()) {
      const tall = verdier[i];
      expect(iBrevet(k, post)).toEqual([tall == null ? UTEN_BELOEP : kroner(tall)]);
      if (tall != null)
        expect(k.tabell![i + 1]!.at(-1)).toBe(
          kroner(tall) + (k.poster[i]!.unntak.length ? '*' : '')
        );
    }
    const sum = verdier[0]! + (verdier[1] ?? 0);
    expect(k.godkjent).toBe(sum);
    expect(k.tabell!.at(3)?.at(-1)).toBe(k.poster[1]!.krevd === null ? undefined : kroner(sum));
  });
});
