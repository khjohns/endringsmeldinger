/**
 * Topplinja på sidene med innlogging (#2987). Kildene er valgene i issuet: prosjektnavnet går til
 * prosjektvelgeren, og med ett prosjekt står det uten pil og lenke (valg 2), og brukermenyen er
 * den fra prosjektvelgeren (valg 4, #2966).
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import Topplinje from '../Topplinje.svelte';
import { brukermenyen } from '../brukermenyen.svelte.ts';

vi.mock('#lib/api/auth.ts', () => ({ logout: vi.fn() }));

const { default: Rotlayout } = await import('../../../../routes/+layout.svelte');

const BRUKER = { id: 'bruker-a', name: 'Ingrid Berg' };

afterEach(cleanup);

describe('prosjektet i topplinja', () => {
  it('#2987 valg 2, #2992: med flere prosjekter går prosjektnavnet med ArrowLeftRight til prosjektvelgeren', () => {
    render(Topplinje, { bruker: BRUKER, prosjekt: { navn: 'Fjordbyen skole', href: '/' } });
    const lenke = screen.getByRole('link', { name: 'Fjordbyen skole, bytt prosjekt' });
    expect(lenke).toHaveAttribute('href', '/');
    expect(lenke.querySelector('svg.lucide-arrow-left-right')).not.toBeNull();
  });

  it('#2987 valg 2: med ett prosjekt står navnet uten lenke og uten pil', () => {
    render(Topplinje, { bruker: BRUKER, prosjekt: { navn: 'Fjordbyen skole', href: null } });
    const topplinja = within(screen.getByRole('navigation', { name: 'Termino' }));
    const navnet = topplinja.getByText('Fjordbyen skole');
    expect(navnet.closest('a')).toBeNull();
    expect(navnet.closest('.prosjekt')?.querySelector('svg')).toBeNull();
    expect(topplinja.queryByText(/bytt prosjekt/)).toBeNull();
  });

  it('#2994: topplinja har bare merket, prosjektet og brukermenyen, og ingen lenke som hører til én sak', () => {
    render(Topplinje, { bruker: BRUKER, prosjekt: { navn: 'Fjordbyen skole', href: '/' } });
    const topplinja = within(screen.getByRole('navigation', { name: 'Termino' }));
    expect(topplinja.getAllByRole('link')).toEqual([
      topplinja.getByRole('link', { name: 'Termino' }),
      topplinja.getByRole('link', { name: 'Fjordbyen skole, bytt prosjekt' }),
    ]);
    expect(topplinja.getAllByRole('button')).toHaveLength(1);
  });
});

describe('navnet i brukermenyen', () => {
  it.each(['', '  '])('#3372: mangler navnet («%s»), står reserven i knappen og menyen', (name) => {
    render(Topplinje, { bruker: { name } });
    const knapp = screen.getByRole('button', { name: 'Brukermeny for Bruker uten navn' });
    expect(knapp.querySelector('.initialer')?.textContent?.trim()).toBe('');
    expect(knapp.querySelector('svg.lucide-user')).not.toBeNull();
    expect(document.querySelector('.menynavn')).toHaveTextContent('Bruker uten navn');
  });

  it('med navn står initialene og navnet, uten reserven', () => {
    render(Topplinje, { bruker: BRUKER });
    const knapp = screen.getByRole('button', { name: /Brukermeny for Ingrid Berg/ });
    expect(knapp.querySelector('.initialer')).toHaveTextContent('IB');
    expect(knapp.querySelector('svg.lucide-user')).toBeNull();
  });
});

describe('den faste utloggingen i rotlayouten (#2987 valg 4)', () => {
  const side = (html: string) => createRawSnippet(() => ({ render: () => html }));

  it('#2987: på en side med topplinja står utloggingen bare i brukermenyen', () => {
    render(Topplinje, { bruker: BRUKER });
    expect(brukermenyen.vises).toBe(true);
    render(Rotlayout, { data: { user: BRUKER }, children: side('<main></main>') });
    // Menyen er lukket, så knappen i den er skjult til den åpnes.
    expect(screen.getAllByRole('button', { name: 'Logg ut', hidden: true })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Logg ut' })).toBeNull();
  });

  it('#2987: på en side uten topplinja, som feilsiden, står den faste utloggingen', () => {
    const vist = render(Topplinje, { bruker: BRUKER });
    vist.unmount();
    expect(brukermenyen.vises).toBe(false);
    render(Rotlayout, { data: { user: BRUKER }, children: side('<main>500</main>') });
    expect(screen.getByRole('button', { name: 'Logg ut' })).toBeVisible();
  });

  it('#2987: topplinja uten innlogget bruker har ingen brukermeny å melde inn', () => {
    render(Topplinje, { bruker: null });
    expect(brukermenyen.vises).toBe(false);
  });
});

it('følger systemet til brukeren velger et fast tema, også med lukket meny', async () => {
  const system = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal('matchMedia', () => system);
  try {
    render(Rotlayout, {
      data: { user: BRUKER },
      children: createRawSnippet(() => ({ render: () => '<main></main>' })),
    });
    render(Topplinje, { bruker: BRUKER });
    await fireEvent.click(screen.getByRole('button', { name: /Brukermeny/ }));
    const valgt = (name: string) => screen.getByRole('radio', { name });
    expect(valgt('Som systemet')).toBeChecked();
    await fireEvent.click(valgt('Lys'));
    expect(localStorage.getItem('koe-theme')).toBe('light');
    system.matches = true;
    system.dispatchEvent(new Event('change'));
    expect(document.documentElement).not.toHaveClass('dark');
    await fireEvent.click(valgt('Mørk'));
    expect(document.documentElement).toHaveClass('dark');
    expect(localStorage.getItem('koe-theme')).toBe('dark');
    await fireEvent.click(valgt('Som systemet'));
    await fireEvent.click(screen.getByRole('button', { name: /Brukermeny/ }));
    system.matches = false;
    system.dispatchEvent(new Event('change'));
    expect(document.documentElement).not.toHaveClass('dark');
  } finally {
    vi.unstubAllGlobals();
    localStorage.removeItem('koe-theme');
  }
});
