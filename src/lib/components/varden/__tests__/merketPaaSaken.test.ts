/**
 * Merket ved kravene under «Tilknyttede krav» på siden for forholdet er det samme som i sakslisten
 * (#3701, MM-U78, MM-U80), med brevet kravet falt bort ved. Sakene er skrevet av kjernen.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, screen, within } from '@testing-library/svelte';
import { minnebane } from '#kjerne/tester/bane.ts';
import { kjoer } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { sakslinjen } from '#kjerne/utledning/visning.ts';
import { brevene, brevForLinja } from '#lib/components/varden/lesing.ts';
import { krevd } from '#lib/components/varden/saksliste.ts';
import { visSaken } from './dokumentsak';
import { lagSakslinje } from './sakslinje';

afterEach(cleanup);

const KRAVENE: Handling[] = [
  {
    handling: 'krav',
    spor: 'forhold',
    hovedkategori: 'endring',
    underkategori: 'irregulaer_endring',
  },
  { handling: 'krav', spor: 'vederlag', belop: 180_000 },
  { handling: 'krav', spor: 'frist', dager: 10 },
];
const trekk = (spor: string): Handling => ({ handling: 'trekk', spor });
const AVSLAGET: Handling = {
  handling: 'brev',
  svar: [{ spor: 'forhold', resultat: 'avslaatt', varslet_i_tide: true, utdypning: 'Nei.' }],
};
const INNSIGELSEN: Handling = {
  handling: 'brev',
  svar: [{ spor: 'forhold', resultat: 'godkjent', varslet_i_tide: false, utdypning: 'For sent.' }],
};
const SAMLET_SVAR: Handling = {
  handling: 'brev',
  svar: [
    { spor: 'forhold', resultat: 'avslaatt', varslet_i_tide: true, utdypning: 'Nei.' },
    { spor: 'vederlag', vurdering: 'delvis', godkjent_belop: 60_000 },
  ],
};
const GODTA: Handling = { handling: 'aksept', spor: 'forhold' };

/** Merket ved vederlagskravet og fristkravet på siden og i sakslisten, og kortet på siden. */
async function merkene(steg: Handling[]) {
  const bane = minnebane({ sakstittel: 'Fasaden' });
  const k = await kjoer({ id: 'merket', rader: [], start: null, steg, kontroller: [] }, bane);
  const [sak] = await k.sakene();
  const linja = lagSakslinje(sakslinjen(sak!.u));
  await visSaken(await bane.journal(), 'TE', 'forhold');
  const kortet = await screen.findByRole('region', { name: 'Tilknyttede krav' });
  const siden = (navn: string) =>
    within(kortet)
      .queryByRole('heading', { level: 3, name: navn, hidden: true })
      ?.closest('li')
      ?.querySelector('.merke')?.textContent ?? null;
  return {
    kortet,
    siden: [siden('Vederlagsjustering'), siden('Fristforlengelse')],
    // Panelet til venstre viser det samme brevet.
    brev: (['vederlag', 'frist'] as const).map(
      (s) => brevForLinja(sak!.u, brevene(sak!.u), s)?.nummer
    ),
    sakslisten: (['vederlag', 'frist'] as const).map((s) => krevd(linja, s, false)!.merknad),
  };
}

describe('merket ved kravet på siden for saken', () => {
  it.each([
    ['bare påberopelsen er trukket', [trekk('forhold')], 'Falt bort', 'Falt bort', [4, 4]],
    [
      'vederlagskravet er trukket før påberopelsen',
      [trekk('vederlag'), trekk('forhold')],
      'Trukket',
      'Falt bort',
      [4, 5],
    ],
    ['avslaget på forholdet er godtatt', [AVSLAGET, GODTA], 'Falt bort', 'Falt bort', [5, 5]],
    [
      'avslaget er godtatt etter at vederlagssvaret ble godtatt',
      [SAMLET_SVAR, { handling: 'aksept', spor: 'vederlag' }, GODTA],
      'Falt bort',
      'Falt bort',
      [6, 6],
    ],
    [
      'innsigelsen etter punkt 32.2 er godtatt før påberopelsen er trukket',
      [INNSIGELSEN, GODTA, trekk('forhold')],
      'Falt bort',
      'Falt bort',
      [5, 5],
    ],
  ] as const)(
    '%s: det samme merket som i sakslisten, og brevet kravet falt bort ved',
    async (_hva, steg, vederlag, frist, ventet) => {
      const { kortet, siden, brev, sakslisten } = await merkene([...KRAVENE, ...steg]);
      expect(siden).toEqual([vederlag, frist]);
      expect(brev).toEqual(ventet);
      for (const nr of ventet)
        expect(within(kortet).getAllByText(`brev ${nr} fra TE`).length).toBeGreaterThan(0);
      expect(sakslisten).toEqual([vederlag.toLowerCase(), frist.toLowerCase()]);
      // Vilkåret byggherren svarte med, står ved svaret (GR-U34 punkt 12). Et ubesvart krav har ikke noe.
      expect(within(kortet).queryAllByText(/^Gjelder hvis|^Et svar blir subsidiært/)).toHaveLength(
        (steg as readonly Handling[]).includes(SAMLET_SVAR) ? 1 : 0
      );
    }
  );

  it('kravene som står, og et nytt krav etter et trekk, venter på svar', async () => {
    const nytt = { ...KRAVENE[1]!, belop: 90_000 };
    const ventet = ['Svar ikke registrert', 'Svar ikke registrert'];
    expect((await merkene([...KRAVENE, AVSLAGET])).siden, 'før aksepten').toEqual(ventet);
    cleanup();
    expect((await merkene([...KRAVENE, trekk('vederlag'), nytt])).siden).toEqual(ventet);
  });
});
