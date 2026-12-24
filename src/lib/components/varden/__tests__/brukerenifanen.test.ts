/**
 * Brukeren fanen lagrer og sender for, er brukeren siden vises for (#3465): et brev fra den forrige
 * brukeren sendes ikke med sesjonen til den nye.
 */
import { cleanup, render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { annenErInnlogget } from '../lagredeutkast';

const getSession = vi.hoisted(() => vi.fn());
vi.mock('$app/navigation', () => ({ afterNavigate: vi.fn(), refreshAll: vi.fn() }));
vi.mock('#lib/api/auth.ts', () => ({ getSession, logout: vi.fn() }));
const { load } = await import('../../../../routes/+layout');
const { default: Rotlayout } = await import('../../../../routes/+layout.svelte');

const INNLOGGET = 'sak:innlogget';
const hent = async (id: string) => {
  getSession.mockResolvedValue({ id, name: id });
  return (await load({ url: new URL('http://lokal/p-1') } as never)) as never;
};
const siden = createRawSnippet(() => ({
  render: () => `<p>${localStorage.getItem(INNLOGGET)}</p>`,
}));

beforeEach(() => localStorage.clear());
afterEach(cleanup);

it('forhåndslastes en side etter at en annen har logget inn i en annen fane, sender fanen fortsatt ikke noe', async () => {
  const { rerender } = render(Rotlayout, { data: await hent('bruker-a'), children: siden });
  localStorage.setItem(INNLOGGET, 'bruker-b');
  const forhaandslastet = await hent('bruker-b');
  expect(annenErInnlogget()).toBe(true);
  await rerender({ data: forhaandslastet });
  expect(annenErInnlogget()).toBe(false);
});

it('forhåndslastingen melder ikke den nye brukeren, så den andre fanen gjør det og denne lastes på nytt', async () => {
  render(Rotlayout, { data: await hent('bruker-a'), children: siden });
  await hent('bruker-b');
  expect(localStorage.getItem(INNLOGGET)).toBe('bruker-a');
});

it('brukeren er kjent når siden leser utkastene', async () => {
  render(Rotlayout, { data: await hent('bruker-a'), children: siden });
  expect(screen.getByText('bruker-a')).toBeVisible();
});
