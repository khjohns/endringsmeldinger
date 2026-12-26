/** Køen til godkjenneren (U-1, U-2 og U-4 i BF-56). */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/svelte';

const hentKoen = vi.hoisted(() => vi.fn());
vi.mock('#lib/api/godkjenning.ts', async (original) => ({ ...(await original()), hentKoen }));

import {
  glemTilGodkjenning,
  hentTilGodkjenning,
} from '#lib/components/toppen/tilgodkjenning.svelte.ts';
import Godkjenningskoe from '../Godkjenningskoe.svelte';

const brev = (id: string, beloep: number | null, lagtFram = beloep) => ({
  pakke_id: id,
  prosjekt_id: 'p-1',
  prosjektnavn: 'Nye Eksempel skole',
  sak_id: 's-1',
  sakskode: { kode: 'koe', loepenummer: 12 },
  sakstittel: `Saken ${id}`,
  brevtittel: 'Svar på krav om vederlagsjustering',
  saksbehandler: 'Kari Lund',
  lagt_fram: '2026-10-06T11:05:00.000Z',
  beloep,
  beloep_lagt_fram: lagtFram,
});

beforeEach(glemTilGodkjenning);

async function vis(koen: unknown) {
  if (koen instanceof Error) hentKoen.mockRejectedValue(koen);
  else hentKoen.mockResolvedValue(koen);
  await hentTilGodkjenning();
  render(Godkjenningskoe, { bruker: { name: 'Ola Berg' } });
}

describe('køen', () => {
  it('viser brevene med fullmakten, og en ukjent verdi som ubegrenset og ikke 0 kr', async () => {
    await vis({ godkjenninger: [brev('A', 185000), brev('B', null)], ufullstendig: false });
    const rader = within(screen.getByRole('main')).getAllByRole('link');
    expect(rader[0]).toHaveTextContent('KOE-12 · Nye Eksempel skole');
    expect(rader[0]).toHaveTextContent(/185\s000\skr/);
    expect(rader[0]).toHaveAttribute('href', expect.stringContaining('/p-1/s-1/godkjenning/A'));
    expect(rader[1]).toHaveTextContent('Ubegrenset');
    expect(rader[1]).not.toHaveTextContent(/\b0\skr/);
    expect(screen.getByRole('link', { name: 'Til godkjenning 2 venter' })).toBeInTheDocument();
  });

  it('et brev som krever en annen fullmakt enn da det ble lagt fram, har merket «Endret» (U-27)', async () => {
    const koen = [brev('A', 3000, 0), brev('B', null, 3000), brev('C', 3000)];
    await vis({ godkjenninger: koen, ufullstendig: false });
    const rader = within(screen.getByRole('main')).getAllByRole('link');
    expect(rader.map((r) => within(r).queryAllByText('Endret').length)).toEqual([1, 1, 0]);
  });

  it('uten brev sier siden det, og topplinja har ikke noe tall', async () => {
    await vis({ godkjenninger: [], ufullstendig: false });
    expect(screen.getByText('Ingen brev venter på deg')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Til godkjenning' })).toBeInTheDocument();
  });

  it('kan et prosjekt ikke leses, sier siden at lista kan mangle brev (DL-U21)', async () => {
    await vis({ godkjenninger: [], ufullstendig: true });
    expect(screen.getByText(/^Lista kan mangle brev/)).toBeInTheDocument();
    expect(screen.queryByText('Ingen brev venter på deg')).toBeNull();
  });

  it('en feil vises som en feil, ikke som en tom kø', async () => {
    await vis(new Error('nede'));
    expect(screen.getByRole('alert')).toHaveTextContent('Brevene kunne ikke hentes');
    expect(screen.queryByText('Ingen brev venter på deg')).toBeNull();
  });
});
