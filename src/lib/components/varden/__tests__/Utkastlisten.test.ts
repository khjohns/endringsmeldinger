/** Hvert utkast i saken er for seg, og merket «Utkast» følger utkastet (#3344, #3352). */
import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { MERKING, linje, medGrunnlag, skrevet } from '#lib/kjernesak/__tests__/provejournal.ts';
import type { Journalrad, Part, Spor } from '#kjerne/typer.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import Vardensak from '../Vardensak.svelte';
import { registrerOppsett } from './vardenOppsett.ts';

registrerOppsett();

const forloepet = (forloep: string, punkt: string, part: Part) =>
  lagDemosak(finnForloep(forloep)!, punkt, part).journal();

/** Åpner saken, og gir funksjonen som sender en kommando fra en annen økt og laster saken på nytt. */
async function aapneSaken(start: Journalrad[], part: Part, spor: Spor) {
  let journal = start;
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
  return async (fra: Part, kommando: unknown) => {
    journal = skrevet(journal, fra, kommando);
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
  await aapneSaken(forloepet('BF-50', 'te-har-lagt-til-varselet-og-kravet', 'TE'), 'TE', 'frist');
  await aapneRettingen();
  await fireEvent.input(screen.getByLabelText(/^Ny dato/), { target: { value: '2026-10-16' } });
  await tilSporet(/^Fristforlengelse/);
  expect(screen.getByRole('region', { name: 'Utkast' })).toHaveTextContent(
    /Sendedatoen for varselet etter punkt\s33\.4/
  );
  await tilSporet(/^Vederlagsjustering/);
  await aapneRettingen();
  expect(screen.getByLabelText(/^Ny dato/)).toHaveValue('');
  await tilSporet(/^Fristforlengelse/);
  await aapneRettingen();
  expect(screen.getByLabelText(/^Ny dato/)).toHaveValue('2026-10-16');
});

it('fanen har ikke merket «Utkast» når siden ikke har utkastet', async () => {
  const imens = await aapneSaken(
    forloepet('BF-01', 'bh-har-mottatt-vederlagskravet', 'BH'),
    'BH',
    'vederlag'
  );
  await fireEvent.click(await screen.findByRole('button', { name: 'Svar på kravet' }));
  await fireEvent.click(screen.getByRole('radio', { name: 'Nei, kravet er tapt' }));
  await imens('TE', { type: 'trekk', spor: 'vederlag' });
  await tilSporet(/^Fristforlengelse/);
  const fanen = panelet().getByRole('button', { name: /^Vederlagsjustering/ });
  expect(fanen).not.toHaveTextContent('Utkast');
  await tilSporet(/^Vederlagsjustering/);
  expect(screen.queryByRole('region', { name: 'Utkast' })).toBeNull();
});

it('utkastet til svaret på to varsler i ett brev har ikke kort når en kollega har svart på det ene', async () => {
  const journal = skrevet(medGrunnlag, 'TE', {
    type: 'send_varsel',
    varsler: [
      { hjemmel: '34.4', arbeid: 'Graving ved kum 4' },
      { hjemmel: '34.4', arbeid: 'Omlegging av fjernvarmerør' },
    ],
  });
  const imens = await aapneSaken(journal, 'BH', 'vederlag');
  await fireEvent.click((await screen.findAllByRole('button', { name: /^Svar på varsle/ }))[0]!);
  expect(screen.getByRole('heading', { name: /^Svar på varslene i brev/ })).toBeVisible();
  await tilSporet(/^Vederlagsjustering/);
  expect(screen.getByRole('region', { name: 'Utkast' })).toBeVisible();
  await imens('BH', {
    type: 'brev',
    svar: [
      {
        spor: 'vederlag',
        gjelder: utledJournal(journal, KJERNE).spor.vederlag.kravpostvarsler[0]!.id,
        regelversjon: KJERNE.regler.versjon,
        vurderinger: { varslet_i_tide: false },
        resultat: {},
      },
    ],
  });
  await vi.waitFor(() => expect(screen.queryByRole('region', { name: 'Utkast' })).toBeNull());
});
