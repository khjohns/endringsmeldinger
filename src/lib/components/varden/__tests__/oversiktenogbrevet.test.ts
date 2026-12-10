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

/** En celle uten beløp: oppgjørsformen, eller at posten ikke er med i laget. */
const UTEN_BELOEP = 'uten beløp';

/**
 * Cellene for hvert lag med en kolonne i brevet, slik tabellen i brevet har dem og slik
 * oversikten har dem: beløpet for posten, eller `UTEN_BELOEP`.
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
      return beloepet === undefined ? UTEN_BELOEP : kroner(beloepet);
    });
    return [
      {
        lag: l.etikett,
        brevet: {
          poster: postene.map((r) => (/\skr$/.test(r[kolonne]!) ? r[kolonne] : UTEN_BELOEP)),
          sum: sum?.[kolonne] ?? null,
        },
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
    const sammenlikning = cellene(await oversikten(steg));
    expect(sammenlikning.length).toBeGreaterThan(0);
    for (const { brevet, oversikten } of sammenlikning) expect(oversikten).toEqual(brevet);
  });
});
