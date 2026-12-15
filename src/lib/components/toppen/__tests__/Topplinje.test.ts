/**
 * Topplinja på sidene med innlogging (#2987). Kildene er valgene i issuet: prosjektnavnet går til
 * prosjektvelgeren, og med ett prosjekt står det uten pil og lenke (valg 2), og brukermenyen er
 * den fra prosjektvelgeren (valg 4, #2966).
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import Topplinje from '../Topplinje.svelte';
import { brukermenyen } from '../brukermenyen.svelte.ts';

vi.mock('#lib/api/auth.ts', () => ({ logout: vi.fn() }));

const { default: Rotlayout } = await import('../../../../routes/+layout.svelte');

const BRUKER = { id: 'bruker-a', name: 'Ingrid Berg', email: 'a@example.no' };

afterEach(cleanup);

describe('toppkanten', () => {
  it('#2992: topplinja har den grønne kanten øverst, også i sakslisten og prosjektvelgeren, og skallet i saken kan ta den bort', () => {
    const { container } = render(Topplinje, { bruker: BRUKER });
    expect(container.querySelector('.toppkant')).not.toBeNull();
    cleanup();
    const skallet = render(Topplinje, { bruker: BRUKER, toppkant: false });
    expect(skallet.container.querySelector('.toppkant')).toBeNull();
  });
});

describe('prosjektet i topplinja', () => {
  it('#2987 valg 2, #2992: med flere prosjekter går prosjektnavnet med ArrowLeftRight til prosjektvelgeren', () => {
    render(Topplinje, { bruker: BRUKER, prosjekt: { navn: 'Fjordbyen skole', href: '/' } });
    const lenke = screen.getByRole('link', { name: 'Fjordbyen skole, bytt prosjekt' });
    expect(lenke).toHaveAttribute('href', '/');
    expect(lenke.querySelector('svg.lucide-arrow-left-right')).not.toBeNull();
  });

  it('#2987 valg 2: med ett prosjekt står navnet uten lenke og uten pil', () => {
    render(Topplinje, { bruker: BRUKER, prosjekt: { navn: 'Fjordbyen skole', href: null } });
    const topplinja = within(screen.getByRole('navigation', { name: 'Solfar' }));
    const navnet = topplinja.getByText('Fjordbyen skole');
    expect(navnet.closest('a')).toBeNull();
    expect(navnet.closest('.prosjekt')?.querySelector('svg')).toBeNull();
    expect(topplinja.queryByText(/bytt prosjekt/)).toBeNull();
  });

  it('#2987: lenkene kalleren gir, står i topplinja foran brukermenyen', () => {
    const handlinger = createRawSnippet(() => ({ render: () => '<a href="/ny">Nytt krav</a>' }));
    render(Topplinje, { bruker: BRUKER, prosjekt: { navn: 'Fjordbyen skole' }, handlinger });
    const topplinja = within(screen.getByRole('navigation', { name: 'Solfar' }));
    const lenke = topplinja.getByRole('link', { name: 'Nytt krav' });
    const meny = topplinja.getByRole('button', { name: /Brukermeny for Ingrid Berg/ });
    expect(lenke.compareDocumentPosition(meny) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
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
