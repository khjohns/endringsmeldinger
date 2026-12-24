/** Hvert utkast i saken er for seg, og merket «Utkast» følger utkastet (#3344, #3352). */
import { expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { MERKING, linje, skrevet } from '#lib/kjernesak/__tests__/provejournal.ts';
import type { Part, Spor } from '#kjerne/typer.ts';
import Vardensak from '../Vardensak.svelte';
import { registrerOppsett } from './vardenOppsett.ts';

registrerOppsett();

async function aapneSaken(forloep: string, punkt: string, part: Part, spor: Spor) {
  let journal = lagDemosak(finnForloep(forloep)!, punkt, part).journal();
  const kjernesak = lagKjernesak({
    sakId: 'sak-1',
    prosjektId: 'demo',
    part,
    hent: async () => ({
      versjon: journal.at(-1)!.versjon,
      part,
      visning: null as never,
      journal: journal.map(linje),
      leveringsoppdrag: [],
      catenda_lenke: null,
      sakskode: null,
      kontraktsforkortelse: null,
      kan_foreslaa_sakskode: false,
      merking: MERKING,
    }),
  });
  await kjernesak.last();
  render(Vardensak, { kjernesak, spor });
  return async (trekk: Spor) => {
    journal = skrevet(journal, 'TE', { type: 'trekk', spor: trekk });
    await kjernesak.last();
  };
}
const panelet = () =>
  within(screen.getByRole('navigation', { name: 'Forholdet og kravene i saken' }));
const tilSporet = (navn: RegExp) => fireEvent.click(panelet().getByRole('button', { name: navn }));

async function aapneRettingen() {
  const liste = await screen.findByRole('list', { name: /^Brevene/ });
  for (const li of within(liste).getAllByRole('listitem')) {
    const tittelen = li.querySelector('button.tittel');
    if (tittelen) await fireEvent.click(tittelen);
    const rett = screen.queryAllByRole('button', { name: /^Rett datoen/ })[0];
    if (rett) return fireEvent.click(rett);
  }
  throw new Error('Ingen dato kan rettes i sporet.');
}

it('rettingen av datoen for kravet starter tom når datoen for varselet er påbegynt', async () => {
  await aapneSaken('BF-50', 'te-har-lagt-til-varselet-og-kravet', 'TE', 'frist');
  await aapneRettingen();
  await fireEvent.input(screen.getByLabelText(/^Ny dato/), { target: { value: '2026-10-16' } });
  await tilSporet(/^Vederlagsjustering/);
  await aapneRettingen();
  expect(screen.getByLabelText(/^Ny dato/)).toHaveValue('');
  await tilSporet(/^Fristforlengelse/);
  await aapneRettingen();
  expect(screen.getByLabelText(/^Ny dato/)).toHaveValue('2026-10-16');
});

it('fanen har ikke merket «Utkast» når siden ikke har utkastet', async () => {
  const trekk = await aapneSaken('BF-01', 'bh-har-mottatt-vederlagskravet', 'BH', 'vederlag');
  await fireEvent.click(await screen.findByRole('button', { name: 'Svar på kravet' }));
  await fireEvent.click(screen.getByRole('radio', { name: 'Nei, kravet er tapt' }));
  await trekk('vederlag');
  await tilSporet(/^Fristforlengelse/);
  const fanen = panelet().getByRole('button', { name: /^Vederlagsjustering/ });
  expect(fanen).not.toHaveTextContent('Utkast');
  await tilSporet(/^Vederlagsjustering/);
  expect(screen.queryByRole('region', { name: 'Utkast' })).toBeNull();
});
