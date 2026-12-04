/**
 * Sidene for vederlaget og fristen sier at kravet er trukket, og i hvilket brev, som siden for
 * forholdet (#2642). Trekket av påberopelsen trekker kravene som er sendt (GR-U5, GR-U25).
 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/svelte';
import { minnebane } from '#kjerne/tester/bane.ts';
import { kjoer, type Forloep } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import type { Utledning } from '#kjerne/utledning/utled.ts';
import { betegnelse } from '#kjerne/utledning/visning.ts';
import Vederlagsoversikt from '#lib/components/varden/Vederlagsoversikt.svelte';
import Fristoversikt from '#lib/components/varden/Fristoversikt.svelte';

afterEach(cleanup);

const PAABEROPELSE: Handling = {
  handling: 'krav',
  spor: 'forhold',
  hovedkategori: 'endring',
  underkategori: 'irregulaer_endring',
  navn: 'K-g1',
  utdypning: 'Pålegg om tegl på østfasaden.',
};
const VEDERLAG: Handling = { handling: 'krav', spor: 'vederlag', belop: 420000, navn: 'K-v1' };
const FRIST: Handling = { handling: 'krav', spor: 'frist', dager: 10, navn: 'K-f1' };

async function vis(side: 'vederlag' | 'frist', steg: Handling[]) {
  const forloep: Forloep = { id: 'trekket', rader: [], start: null, steg, kontroller: [] };
  const k = await kjoer(forloep, minnebane({ sakstittel: 'Fasaden' }));
  const u: Utledning = await k.utledning();
  const betegnelser = {
    forhold: betegnelse(u, 'forhold'),
    vederlag: betegnelse(u, 'vederlag'),
    frist: betegnelse(u, 'frist'),
  };
  render(side === 'vederlag' ? Vederlagsoversikt : Fristoversikt, {
    u,
    betegnelser,
    onles: () => {},
    onspor: () => {},
  });
}

describe('merknaden om trekket på sidene for kravene (#2642)', () => {
  it.each([
    ['vederlag', VEDERLAG],
    ['frist', FRIST],
  ] as const)(
    '%s: et trukket krav står som trukket med brevet trekket står i',
    async (spor, krav) => {
      await vis(spor, [PAABEROPELSE, krav, { handling: 'trekk', spor }]);
      expect(screen.getByRole('note').textContent).toBe('Kravet er trukket i brev 3.');
    }
  );

  it.each([
    ['vederlag', VEDERLAG],
    ['frist', FRIST],
  ] as const)(
    '%s: kravet er trukket med påberopelsen, og merknaden viser til trekket av påberopelsen (GR-U5)',
    async (spor, krav) => {
      await vis(spor, [PAABEROPELSE, krav, { handling: 'trekk', spor: 'forhold' }]);
      expect(screen.getByRole('note').textContent).toBe(
        'Påberopelsen er trukket i brev 3, og dermed også kravet.'
      );
    }
  );

  it('et krav som er trukket før påberopelsen, viser til sitt eget trekk', async () => {
    await vis('vederlag', [
      PAABEROPELSE,
      VEDERLAG,
      { handling: 'trekk', spor: 'vederlag' },
      { handling: 'trekk', spor: 'forhold' },
    ]);
    expect(screen.getByRole('note').textContent).toBe('Kravet er trukket i brev 3.');
  });

  it('uten krav i sporet sier siden ikke at et krav er trukket når påberopelsen er trukket (GR-U25)', async () => {
    await vis('frist', [PAABEROPELSE, VEDERLAG, { handling: 'trekk', spor: 'forhold' }]);
    expect(screen.queryByText(/trukket/)).toBeNull();
  });

  it('et krav som ikke er trukket, har ingen merknad om trekket', async () => {
    await vis('vederlag', [PAABEROPELSE, VEDERLAG]);
    expect(screen.queryByText(/er trukket/)).toBeNull();
  });
});
