import { afterEach, expect, it } from 'vitest';
import { render, cleanup, within } from '@testing-library/svelte';
import { vederlagskrav } from '#kjerne/tester/brevsak.ts';
import { svikt, dokument, FAST } from '#kjerne/tester/omleggingsforloep.ts';
import { brevene } from '../lesing';
import { varsellinjeneIVederlaget } from '../varsellinjene';
import VarslerOgDatoer from '../VarslerOgDatoer.svelte';

afterEach(cleanup);

it.each(['vederlag', 'forhold'] as const)(
  'tidslinja for %s viser rettet dato og samme dokument etter punkt 34.1.2 (VS-U146, VS-U163, #3631)',
  (spor) => {
    const s = svikt();
    const v = dokument(s, '34.1.2', '2026-09-20');
    s.send('TE', vederlagskrav([FAST], { viser_til: [v] }));
    function vis(dato: string) {
      const u = s.u();
      expect(u.forstaatt).toBe(true);
      const alle = brevene(u);
      expect(varsellinjeneIVederlaget(u, alle)).toMatchObject([
        { hjemmel: '34.1.2', gitt: 'dokument', naar: dato, brev: { id: v.dokument } },
      ]);
      const { container, unmount } = render(VarslerOgDatoer, { u, alle, spor });
      const rader = within(container)
        .getAllByRole('listitem')
        .filter((li) => li.textContent?.includes('Varsel om vederlagsjustering'));
      expect(rader).toHaveLength(1);
      expect(rader[0]).toHaveTextContent(
        dato === '2026-09-20' ? '20. september 2026' : '19. september 2026'
      );
      unmount();
    }
    vis('2026-09-20');
    s.send('TE', { type: 'retting_av_varseldato', varsel: v.varsel, til: '2026-09-19' });
    vis('2026-09-19');
  }
);
