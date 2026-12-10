/**
 * Beløpet per post i hvert lag i vederlagsoversikten mot tabellen over beløpene i det frosne
 * svarbrevet (#2823). Kortet viser tallene byggherren sendte (MM-U50), og cellen i brevet er
 * beløpet posten har i laget i utregningen i svaret (OV-U31, LV-U97). En post uten fast beløp i
 * laget har oppgjørsformen i cellen og ikke 0 kr (OV-U115, oppdragsgiver 03.12 i #2584).
 */

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { kroner } from '#kjerne/frosset/tekst.ts';
import { minnebane } from '#kjerne/tester/bane.ts';
import { START } from '#kjerne/tester/brukerforloep.ts';
import { kjoer, type Forloep } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { testklokke } from '#kjerne/tester/testmiljoe.ts';
import { brevene } from '#lib/components/varden/lesing.ts';
import { kravetOgSvaret, type KravetOgSvaret } from '#lib/components/varden/vederlagsoversikt.ts';

/** Stegene i startjournalen for BF-44: tre lag, der det første ikke har en kolonne i brevet. */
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

/**
 * Cellene for hvert lag med en kolonne i brevet, slik tabellen i brevet har dem og slik
 * oversikten har dem: beløpet for posten, eller cellen i brevet når oversikten ikke har et beløp.
 */
function cellene(k: KravetOgSvaret) {
  const [kolonner, ...rader] = k.tabell!;
  const postene = rader.slice(0, k.postradene.length);
  const sum = rader.at(postene.length);
  return k.lagene.flatMap((l) => {
    const kolonne = kolonner!.indexOf(l.etikett ? `Godkjent ${l.etikett}` : 'Godkjent');
    if (kolonne < 0) return [];
    const nokkel = (post: string) => {
      const p = k.poster.find((x) => x.post === post)!;
      return p.kravpost?.id ?? p.post;
    };
    const iOversikten = postene.map((rad, i) => {
      const beloepet = l.postbeloep.get(nokkel(k.postradene[i]!));
      return beloepet === undefined ? rad[kolonne] : kroner(beloepet);
    });
    return [
      {
        lag: l.etikett,
        brevet: { poster: postene.map((r) => r[kolonne]), sum: sum?.[kolonne] ?? null },
        oversikten: { poster: iOversikten, sum: sum ? kroner(l.beloep!) : null },
      },
    ];
  });
}

describe('Beløpet per post i oversikten er beløpet i tabellen i brevet (#2823, MM-U50, OV-U31)', () => {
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
    { tilfelle: 'tre lag, der laget i mellom har en kolonne (BF-44)', steg: BF44.steg },
  ])('$tilfelle', async ({ steg }) => {
    const sammenlikning = cellene(await oversikten(steg));
    expect(sammenlikning.length).toBeGreaterThan(0);
    for (const { brevet, oversikten } of sammenlikning) expect(oversikten).toEqual(brevet);
  });

  // Reproduksjon: oversikten fører 0 kr fra laget for påberopelsen etter § 34.1.2 videre til laget
  // der posten ikke har et fast beløp, mens brevet har oppgjørsformen i cellen.
  it.each([
    {
      tilfelle: 'enhetspriser',
      p2: { post: 'P2', metode_akseptert: true },
      kravpost: { oppgjoersform: 'enhetspriser' },
      cellen: 'Enhetspriser',
    },
    {
      tilfelle: 'et tilbud byggherren ikke aksepterer',
      p2: { post: 'P2', metode_akseptert: false, oensket_metode: 'regningsarbeid' },
      kravpost: { belop: 50_000 },
      cellen: 'Regningsarbeid',
    },
  ])(
    '#2823: 0 kr i lag 1 og ikke fast beløp i lag 2 ($tilfelle) gir 0 kr i oversikten og oppgjørsformen i brevet',
    async ({ p2, kravpost, cellen }) => {
      const k = await oversikten([
        PAABEROPELSE,
        krav([{ belop: 100_000 }, kravpost]),
        svar({ varslet_i_tide: false, kravposter: [{ post: 'P1', vurdering: 'godkjent' }, p2] }),
      ]);
      expect(cellene(k)).toEqual([
        {
          lag: 'subsidiært',
          brevet: { poster: ['100\u00a0000\u00a0kr', cellen], sum: null },
          oversikten: { poster: ['100\u00a0000\u00a0kr', '0\u00a0kr'], sum: null },
        },
      ]);
    }
  );
});
