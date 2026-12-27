/**
 * Beløpet per post i hvert lag i vederlagsoversikten mot tabellen over beløpene i det frosne
 * svarbrevet (#2823): MM-U50, OV-U31, LV-U97, OV-U115 og oppdragsgiver 03.12 i #2584.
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

/** Kolonnen for laget i brevet: «Godkjent» uten lag, ellers vilkåret for laget (LV-U107). */
const kolonnen = ({ vilkaar }: KravetOgSvaret['lagene'][number]) => {
  const [v] = vilkaar;
  if (!v) return 'Godkjent';
  return v.art === 'varsel' ? `Hvis varselet etter punkt ${v.hjemmel} kom i tide` : null;
};

/**
 * Cellene for hvert lag brevet har beløp for, slik tabellen i brevet har dem og slik oversikten har
 * dem: beløpet for posten, eller `UTEN_BELOEP`. Beløpet for den særskilte posten i laget der også
 * varselet etter punkt 34.1.3 kom i tide, står i fotnoten til posten.
 */
function cellene(k: KravetOgSvaret) {
  const [kolonner, ...rader] = k.tabell!;
  const postene = rader.slice(0, k.postradene.length);
  const sum = rader.at(postene.length);
  const laast = k.svarbrev!.avsnitt!.map((a) => a.laast).join('\n');
  const fotnoten = /^\* (.+?\skr) hvis også varselet etter punkt\s34\.1\.3 kom i tide/mu.exec(
    laast
  )?.[1];
  const nokkel = (post: string) => {
    const p = k.poster.find((x) => x.post === post)!;
    return p.kravpost.id;
  };
  const iOversikten = (l: KravetOgSvaret['lagene'][number], post: string) => {
    const beloepet = l.postbeloep.get(nokkel(post));
    return beloepet === undefined ? UTEN_BELOEP : kroner(beloepet);
  };
  return k.lagene.flatMap((l): { brevet: unknown; oversikten: unknown }[] => {
    const kolonne = kolonner!.findIndex((c) => c.replaceAll('\u00a0', ' ') === kolonnen(l));
    if (kolonne >= 0)
      return [
        {
          brevet: {
            poster: postene.map((r) => (/\skr$/.test(r[kolonne]!) ? r[kolonne] : UTEN_BELOEP)),
            sum: sum?.[kolonne] ?? null,
          },
          oversikten: {
            poster: k.postradene.map((post) => iOversikten(l, post)),
            sum: sum ? kroner(l.beloep!) : null,
          },
        },
      ];
    // Vilkåret etter punkt 34.1.3 står ved standpunktet til den særskilte kravposten (OV-U152).
    const saerskilt = k.poster.find((p) =>
      l.standpunkter.some(
        ({ standpunkt: s, vilkaar: v }) =>
          'gjelder' in s &&
          s.gjelder === p.kravpost.id &&
          v?.vilkaar.some((i) => i.art === 'varsel' && i.hjemmel === '34.1.3')
      )
    );
    return saerskilt ? [{ brevet: fotnoten, oversikten: iOversikten(l, saerskilt.post) }] : [];
  });
}

describe('Beløpet per post i oversikten er beløpet i tabellen i brevet (#2823, MM-U50, OV-U31)', () => {
  it.each([
    {
      tilfelle: 'en post med 0 kr, uten lag',
      antall: 1,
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
      tilfelle: 'tre lag, der laget i mellom har en kolonne og det siste en fotnote (BF-44)',
      antall: 2,
      steg: BF44.steg,
    },
    {
      tilfelle: '0 kr i lag 1 og en post etter enhetspriser i lag 2',
      antall: 1,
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
      antall: 1,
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
  ])('$tilfelle', async ({ steg, antall }) => {
    const sammenlikning = cellene(await oversikten(steg));
    expect(sammenlikning).toHaveLength(antall);
    for (const { brevet, oversikten } of sammenlikning) expect(oversikten).toEqual(brevet);
  });
});
