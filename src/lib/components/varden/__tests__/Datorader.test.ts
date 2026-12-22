/** Datoradene ved varselet (#3223): datoen brytes ikke, og boksen har bare kolonnene den bruker. */

import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/svelte';
import Datorader from '#lib/components/varden/Datorader.svelte';
import { settInnStilen } from './komponentstil';

afterEach(cleanup);

let fjernStilen: () => void;
beforeAll(() => {
  fjernStilen = settInnStilen('Datorader');
});
afterAll(() => fjernStilen());

const rad = { navn: 'Klar over forholdet', verdi: '16. desember 2026' };
const boksen = () => screen.getByText(rad.navn).closest('dl')!;

it('uten kilde har boksen bare kolonnene for navnet og datoen, og datoen brytes ikke', () => {
  render(Datorader, { rader: [rad] });
  expect(boksen()).not.toHaveClass('med-kilde');
  expect(getComputedStyle(screen.getByText(rad.verdi)).whiteSpace).toBe('nowrap');
});

it('med kilde har boksen en tredje kolonne, og kilden brytes', () => {
  render(Datorader, { rader: [{ ...rad, kilde: 'Oppgitt av totalentreprenøren i brev 1' }] });
  expect(boksen()).toHaveClass('med-kilde');
  expect(getComputedStyle(screen.getByText(/^Oppgitt av/)).whiteSpace).toBe('normal');
});
