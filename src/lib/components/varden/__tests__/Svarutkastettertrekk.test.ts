/**
 * Utkastet til svaret på forholdet når påberopelsen er trukket mens byggherren skriver (#2104): meldingen
 * om at svaret ikke kan sendes, med «Forkast utkast», og hvor fokus står.
 */
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import {
  MERKING,
  SAK,
  linje,
  medGrunnlag,
  skrevet,
} from '#lib/kjernesak/__tests__/provejournal.ts';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import { SAKEN } from '#lib/components/varden/tekster/index.ts';

afterEach(cleanup);

const KAN_IKKE =
  'Totalentreprenøren har trukket påberopelsen, så svaret kan ikke sendes. Utkastet står til du forkaster det.';

/** Saken der byggherren har et utkast, og totalentreprenøren kan trekke påberopelsen. */
async function saken() {
  let journal = medGrunnlag;
  const kjernesak = lagKjernesak({
    sakId: SAK,
    prosjektId: 'p-1',
    part: 'BH',
    hent: async () => ({
      versjon: journal.at(-1)!.versjon,
      part: 'BH',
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
  render(Vardensak, { kjernesak, spor: 'forhold' });
  await fireEvent.click(await screen.findByRole('button', { name: /^Svar på påberopelsen|^Svar/ }));
  await screen.findByRole('button', { name: 'Forkast utkast' });
  return {
    trekk: async () => {
      journal = skrevet(medGrunnlag, 'TE', { type: 'trekk', spor: 'forhold' });
      await kjernesak.last();
    },
  };
}

describe('utkastet til svaret når påberopelsen er trukket (#2104)', () => {
  it('står med meldingen om at svaret ikke kan sendes, og kan forkastes (code-review)', async () => {
    const { trekk } = await saken();
    await trekk();
    const meldingen = await screen.findByText(KAN_IKKE);
    // Skjemaet brukeren sto i, er borte, så fokus står ved meldingen (WCAG 2.4.3).
    expect(meldingen.closest('[tabindex="-1"]')).toHaveFocus();
    await fireEvent.click(screen.getByRole('button', { name: 'Forkast utkast' }));
    const dialog = screen.getByRole('dialog', { hidden: true });
    await fireEvent.click(within(dialog).getByRole('button', { name: 'Forkast utkast' }));
    expect(await screen.findByText('Utkastet er forkastet.')).toBeTruthy();
    expect(document.querySelector('.merke-utkast')).toBeNull();
  });

  it('står fokus et annet sted enn i skjemaet når påberopelsen trekkes, blir det stående (kontrollen av rettingene)', async () => {
    const { trekk } = await saken();
    const annet = document.createElement('button');
    document.body.append(annet);
    annet.focus();
    await trekk();
    await screen.findByText(KAN_IKKE);
    expect(annet).toHaveFocus();
    annet.remove();
  });

  it('etter trekket vises oversikten først, og utkastet kan forkastes når byggherren åpner det (#2179)', async () => {
    const { trekk } = await saken();
    await fireEvent.click(screen.getAllByRole('button', { name: /^Vederlagsjustering/ })[0]!);
    await trekk();
    await fireEvent.click(
      within(screen.getAllByRole('list', { name: SAKEN.kontraktsforhold })[0]!).getByRole('button')
    );
    expect(screen.queryByText(KAN_IKKE)).toBeNull();
    await fireEvent.click(screen.getByRole('button', { name: 'Se utkastet' }));
    expect(await screen.findByText(KAN_IKKE)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Forkast utkast' })).toBeTruthy();
  });
});
