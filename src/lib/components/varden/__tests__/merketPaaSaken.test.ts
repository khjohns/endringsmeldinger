/**
 * Merket ved kravene under «Tilknyttede krav» på siden for forholdet er det samme som i sakslisten
 * (#3701, MM-U78, MM-U80). Sakene er skrevet av kjernen.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, screen, within } from '@testing-library/svelte';
import { minnebane } from '#kjerne/tester/bane.ts';
import { kjoer } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { sakslinjen } from '#kjerne/utledning/visning.ts';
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
    sakslisten: (['vederlag', 'frist'] as const).map((s) => krevd(linja, s, false)!.merknad),
  };
}

describe('merket ved kravet på siden for saken', () => {
  it.each([
    ['bare påberopelsen er trukket', [trekk('forhold')], 'Falt bort', 'Falt bort'],
    [
      'vederlagskravet er trukket før påberopelsen',
      [trekk('vederlag'), trekk('forhold')],
      'Trukket',
      'Falt bort',
    ],
    ['avslaget på forholdet er godtatt', [AVSLAGET, GODTA], 'Falt bort', 'Falt bort'],
  ] as const)('%s: det samme merket som i sakslisten', async (_hva, steg, vederlag, frist) => {
    const { kortet, siden, sakslisten } = await merkene([...KRAVENE, ...steg]);
    expect(siden).toEqual([vederlag, frist]);
    expect(sakslisten).toEqual([vederlag.toLowerCase(), frist.toLowerCase()]);
    expect(within(kortet).queryByText(/^Gjelder hvis|^Et svar blir subsidiært/)).toBeNull();
  });

  it('kravene som står, og et nytt krav etter et trekk, venter på svar', async () => {
    const nytt = { ...KRAVENE[1]!, belop: 90_000 };
    const ventet = ['Svar ikke registrert', 'Svar ikke registrert'];
    expect((await merkene([...KRAVENE, AVSLAGET])).siden, 'før aksepten').toEqual(ventet);
    cleanup();
    expect((await merkene([...KRAVENE, trekk('vederlag'), nytt])).siden).toEqual(ventet);
  });
});
