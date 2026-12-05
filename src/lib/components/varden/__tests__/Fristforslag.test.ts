/**
 * Kravet om fristforlengelse som stiplet forslag til neste brev etter varselet etter punkt 33.4
 * (#2626, U-15 i BF-45), i samme mønster som kravet om vederlagsjustering (U-10 i BF-37, #2610).
 */

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import type { Part } from '#kjerne/typer.ts';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import { finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import { FRISTKRAV } from '#lib/components/varden/tekster/index.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';

afterEach(cleanup);

async function vis(part: Part) {
  const demosak = lagDemosak(finnForloep('BF-45')!, 'te-skal-kreve-fristen', part);
  const kjernesak = lagKjernesak({
    sakId: demosak.sakId,
    prosjektId: 'demo',
    part,
    hent: demosak.hent,
    send: demosak.send,
  });
  await kjernesak.last();
  render(Vardensak, { kjernesak, spor: 'frist' });
  await screen.findByRole('heading', { level: 1 });
}

describe('kravet om fristforlengelse etter varselet (U-15 i BF-45)', () => {
  it('etter varselet i brev 2 står kravet stiplet øverst i tråden som forslag til neste brev, ikke nederst i kortet', async () => {
    await vis('TE');
    const traaden = await screen.findByRole('list', { name: 'Brevene, nyeste først' });
    const [forslaget, brevet] = within(traaden)
      .getAllByRole('listitem')
      .filter((li) => li.parentElement === traaden && !li.classList.contains('maaned'));
    expect(forslaget!.classList.contains('tom')).toBe(true);
    expect(
      within(forslaget!).getByRole('button', { name: 'Send krav om fristforlengelse' })
    ).toBeTruthy();
    expect(brevet!.textContent).toContain('brev 2');
    expect(screen.getAllByRole('button', { name: 'Send krav om fristforlengelse' })).toHaveLength(
      1
    );
    expect(screen.queryByRole('region', { name: 'Det du kan gjøre nå' })).toBeNull();
    // Forslaget åpner kravskjemaet.
    await fireEvent.click(within(forslaget!).getByRole('button'));
    expect(await screen.findByRole('form')).toBeTruthy();
  });

  it('byggherren ser ikke forslaget til totalentreprenørens krav i tråden (kontrollsak)', async () => {
    await vis('BH');
    const traaden = await screen.findByRole('list', { name: 'Brevene, nyeste først' });
    expect(traaden.textContent).toContain('brev 2');
    expect(traaden.querySelector('.tom')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Send krav om fristforlengelse' })).toBeNull();
  });
});

describe('fristkravet i demoruta (#2691)', () => {
  it('kravskjemaet viser valget av frist fra fristtabellen, med en frist som ikke er registrert, og ikke meldingen om at tabellen ikke kunne hentes', async () => {
    await vis('TE');
    await fireEvent.click(screen.getByRole('button', { name: 'Send krav om fristforlengelse' }));
    await screen.findByRole('form');
    expect(screen.queryByText(FRISTKRAV.ingenFristtabell)).toBeNull();
    await fireEvent.click(screen.getByRole('button', { name: FRISTKRAV.leggTil }));
    const valget = await screen.findByRole('group', { name: FRISTKRAV.fristEtikett });
    expect(within(valget).getByRole('radio', { name: /^2 Overtakelse/ })).toBeTruthy();
    expect(within(valget).getByRole('radio', { name: /^3 Mekanisk ferdigstillelse/ })).toBeTruthy();
    expect(within(valget).getByRole('radio', { name: FRISTKRAV.ikkeRegistrert })).toBeTruthy();
  });
});
