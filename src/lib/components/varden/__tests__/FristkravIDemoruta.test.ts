/**
 * Fristkravet i demoruta har fristtabellen for prosjektet fra startjournalene (#2691), så
 * valget av frist vises som mot serveren.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import { FRISTKRAV } from '#lib/components/varden/tekster/index.ts';
import { finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';

afterEach(cleanup);

async function vis() {
  const demosak = lagDemosak(finnForloep('BF-45')!, 'te-skal-kreve-fristen', 'TE');
  const kjernesak = lagKjernesak({
    sakId: demosak.sakId,
    prosjektId: 'demo',
    part: 'TE',
    hent: demosak.hent,
    send: demosak.send,
  });
  await kjernesak.last();
  render(Vardensak, { kjernesak, spor: 'frist' });
  await screen.findByRole('heading', { level: 1 });
}

describe('fristkravet i demoruta (#2691)', () => {
  it('kravskjemaet viser valget av frist fra fristtabellen, med en frist som ikke er registrert, og ikke meldingen om at tabellen ikke kunne hentes', async () => {
    await vis();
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
