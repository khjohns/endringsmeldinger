/**
 * Beløpet per post i hvert lag i vederlagsoversikten mot beløpene i det frosne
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

/** Stegene i startjournalen for BF-44: tre lag. */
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

/** En celle uten beløp: oppgjørsformen, eller at posten ikke er med i laget. */
const UTEN_BELOEP = 'uten beløp';

const utenGjentakelser = (x: readonly string[]) => x.filter((v, i) => v !== x[i - 1]);

/** Beløpene for kravposten i hvert ledd, i rekkefølgen brevet har dem ved kravposten (VS-U165). */
const iBrevet = (k: KravetOgSvaret, post: string): string[] =>
  k.svarbrev!.avsnitt!.flatMap(({ oppbygning: o }) =>
    o?.art !== 'blankett'
      ? []
      : o.ruter
          .flatMap((r) => (r.art === 'post' && r.rad.noekkel === post ? (r.rad.ruter ?? []) : []))
          .flatMap((r) => {
            if (r.art === 'tallrad') return [tekstenILeddene(r.verdi)];
            if (r.art !== 'felt' || r.ledetekst !== 'Godkjent') return [];
            return [/Kravet er tapt$/.test(tekstenILeddene(r.tekst)) ? kroner(0) : UTEN_BELOEP];
          })
  );

/** Beløpene for kravposten i hvert ledd i oversikten. */
const iOversikten = (k: KravetOgSvaret, post: string): string[] => {
  const { id } = k.poster.find((p) => p.post === post)!.kravpost;
  return k.lagene.map((l) => {
    const beloepet = l.postbeloep.get(id);
    return beloepet === undefined ? UTEN_BELOEP : kroner(beloepet);
  });
};

describe('Beløpet per post i oversikten er beløpet i brevet (#2823, MM-U50, OV-U31)', () => {
  it.each([
    {
      tilfelle: 'en post med 0 kr, uten lag',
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
      tilfelle: 'tre lag (BF-44)',
      steg: BF44.steg,
    },
    {
      tilfelle: '0 kr i lag 1 og en post etter enhetspriser i lag 2',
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
      tilfelle: '0 kr i lag 1 og et tilbud byggherren ikke aksepterer i lag 2',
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
  ])('$tilfelle', async ({ steg }) => {
    const k = await oversikten(steg);
    expect(k.postradene.length).toBeGreaterThan(1);
    for (const post of k.postradene) {
      const brevet = iBrevet(k, post);
      expect(brevet, `forutsetning: ${post} har beløp i brevet`).not.toEqual([]);
      expect(utenGjentakelser(iOversikten(k, post))).toEqual(utenGjentakelser(brevet));
    }
    // Summen i tabellen er det som er godkjent hvis innsigelsene fører frem.
    const sum = k.tabell!.at(k.postradene.length + 1);
    if (sum) expect(sum.at(-1)).toBe(kroner(k.lagene[0]!.beloep!));
  });
});
