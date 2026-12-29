import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { forsering } from '#kjerne/tester/forseringsforloep.ts';
import type { Part } from '#kjerne/typer.ts';
import { DEMOMERKING } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { linje } from '#lib/kjernesak/__tests__/provejournal.ts';
import Vardensak from '#lib/components/varden/Vardensak.svelte';

afterEach(cleanup);

async function vis(valg: Parameters<typeof forsering>[0], part: Part | null, aktiv = true) {
  const { journal } = await forsering(valg);
  const kjernesak = lagKjernesak({
    sakId: journal[0]!.sak_id,
    prosjektId: 'demo',
    hent: async () => ({
      versjon: journal.at(-1)!.versjon,
      part,
      kontrakt_aktiv: aktiv,
      visning: null as never,
      journal: journal.map(linje),
      leveringsoppdrag: [],
      catenda_lenke: null,
      sakskode: DEMOMERKING.sakskode,
      kontraktsforkortelse: 'K201',
      kan_foreslaa_sakskode: false,
      merking: DEMOMERKING,
    }),
  });
  await kjernesak.last();
  expect(kjernesak.utledning?.forstaatt).toBe(true);
  render(Vardensak, { kjernesak, spor: 'frist' });
  await screen.findByRole('list', { name: 'Brevene, nyeste først' });
  return screen.queryByRole('button', { name: 'Anse avslaget som pålegg om forsering' });
}

it.each([
  ['TE', '13 dager subsidiært', {}, true, true],
  ['TE', '14 dager subsidiært', { dager: 14 }, true, true],
  ['TE', '13 dager godtatt, avslaget på forholdet står', { godtarDagene: true }, true, true],
  ['TE', 'avslaget på forholdet er godtatt', { godtarForholdet: true }, true, false],
  ['TE', '14 dager ubetinget', { grunn: 'godkjent', dager: 14 }, true, false],
  ['BH', '13 dager subsidiært', {}, true, false],
  [null, 'leserolle', {}, true, false],
  ['TE', 'inaktiv kontrakt', {}, false, false],
  [
    'TE',
    '32.2 etter dagene',
    { grunn: '32.2', rekkefoelge: 'dagene først', dager: 14 },
    true,
    true,
  ],
  [
    'TE',
    'dagene etter avslaget',
    { rekkefoelge: 'forholdet først', godtarDagene: true },
    true,
    true,
  ],
] as const)(
  '%s ser ved %s at valget om forsering er tilgjengelig eller borte (FO-U10, FO-U11, DL-U15, DL-U17, #3504)',
  async (part, _, valg, aktiv, vises) => {
    const valget = await vis(valg, part, aktiv);
    if (!vises) return expect(valget).toBeNull();
    expect(valget).toBeEnabled();
    expect(valget!.closest('li')).toHaveTextContent(/Svar på/);
  }
);

it.each([
  [{}, 14],
  [{ godtarDagene: true }, 13],
  [{ bestrider: true, godtarDagene: true, dager: 14 }, 4],
] as const)(
  'ved klikk etter %j ser totalentreprenøren %i dager ved svaret (FO-U11, FO-U12, EO-U73)',
  async (valg, dager) => {
    const valget = await vis(valg, 'TE');
    expect(valget).toBeEnabled();
    const rad = within(valget!.closest('li')!);
    await fireEvent.click(valget!);
    expect(rad.getByRole('status')).toHaveTextContent(`Frist 2 Overtakelse: ${dager} dager`);
  }
);
