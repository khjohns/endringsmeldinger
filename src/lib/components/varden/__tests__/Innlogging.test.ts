/**
 * Innloggingen med Catenda (#2965), med landskapet og ordmerket fra Termino (#2688). Kildene er
 * issuet og prototypen `docs/design/prototyper/solfar/innlogging.html`.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { SOLFARSYMBOL } from '../solfarsymbol';

const gaaTilInnlogging = vi.hoisted(() => vi.fn());
const adresse = vi.hoisted(() => ({ url: new URL('http://localhost/login') }));
vi.mock('#lib/api/auth.ts', () => ({ gaaTilInnlogging }));
vi.mock('$app/state', () => ({
  page: {
    get url() {
      return adresse.url;
    },
  },
}));

const { default: Innlogging } = await import('../../../../routes/login/+page.svelte');

function aapne(sti: string) {
  adresse.url = new URL(`http://localhost${sti}`);
  return render(Innlogging);
}

afterEach(() => {
  cleanup();
  gaaTilInnlogging.mockReset();
});

describe('innloggingen', () => {
  it('#2965: uten direktelenke går innloggingen tilbake til forsiden', async () => {
    aapne('/login');
    expect(
      screen.getByText('Bruk Catenda-kontoen din for å åpne prosjektene du er medlem av.')
    ).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
    await fireEvent.click(screen.getByRole('button', { name: 'Logg inn med Catenda' }));
    expect(gaaTilInnlogging).toHaveBeenCalledWith('/');
  });

  it('#2965: med direktelenke til en sak beholder innloggingen returstien', async () => {
    aapne('/login?return_to=%2Fp1%2Fsak-1%3Fspor%3Dfrist');
    expect(
      screen.getByText('Logg inn med Catenda for å gå tilbake til prosjektet.')
    ).toBeInTheDocument();
    await fireEvent.click(screen.getByRole('button', { name: 'Logg inn med Catenda' }));
    expect(gaaTilInnlogging).toHaveBeenCalledWith('/p1/sak-1?spor=frist');
    expect(screen.getByRole('link', { name: 'Om Termino' })).toHaveAttribute(
      'href',
      '/om-termino?return_to=%2Fp1%2Fsak-1%3Fspor%3Dfrist'
    );
  });

  it('#2965: etter avbrutt innlogging står feilen som varsel, og en ny prøve skjuler den og venter', async () => {
    aapne('/login?error=login_failed');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Vi kunne ikke fullføre innloggingen. Prøv igjen med Catenda.'
    );
    await fireEvent.click(screen.getByRole('button', { name: 'Logg inn med Catenda' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(gaaTilInnlogging).toHaveBeenCalledWith('/');
  });

  it('#2965: mens Catenda åpnes, venter knappen og sender ikke brukeren videre på nytt ved dobbeltklikk', async () => {
    aapne('/login');
    const knapp = screen.getByRole('button', { name: 'Logg inn med Catenda' });
    await fireEvent.click(knapp);
    await fireEvent.click(knapp);
    expect(knapp).toHaveTextContent('Åpner Catenda …');
    expect(knapp).toHaveAttribute('aria-disabled', 'true');
    expect(gaaTilInnlogging).toHaveBeenCalledTimes(1);
  });

  it('#2965: kommer brukeren tilbake fra Catenda med «Tilbake», kan knappen brukes igjen', async () => {
    aapne('/login');
    const knapp = screen.getByRole('button', { name: 'Logg inn med Catenda' });
    await fireEvent.click(knapp);
    const tilbake = new Event('pageshow') as PageTransitionEvent;
    Object.defineProperty(tilbake, 'persisted', { value: true });
    window.dispatchEvent(tilbake);
    await Promise.resolve();
    expect(knapp).toHaveTextContent('Logg inn med Catenda');
    expect(knapp).not.toHaveAttribute('aria-disabled');
  });

  it('#2965: kommer brukeren tilbake fra Catenda etter en ny prøve, står ikke det gamle feilvarselet igjen', async () => {
    aapne('/login?error=login_failed');
    await fireEvent.click(screen.getByRole('button', { name: 'Logg inn med Catenda' }));
    const tilbake = new Event('pageshow') as PageTransitionEvent;
    Object.defineProperty(tilbake, 'persisted', { value: true });
    window.dispatchEvent(tilbake);
    await Promise.resolve();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('#2965: hjelpen om kontotilgang åpnes i en dialog, og «Om Termino» lenker til informasjonssiden', async () => {
    aapne('/login');
    await fireEvent.click(screen.getByRole('button', { name: 'Trenger du hjelp?' }));
    const dialog = screen.getByRole('dialog', { name: 'Tilgang til prosjektet' });
    expect(dialog).toHaveTextContent(
      'Bruk kontoen som mottok invitasjonen til prosjektet i Catenda.'
    );
    expect(screen.getByRole('link', { name: 'Om Termino' })).toHaveAttribute('href', '/om-termino');
  });

  it('#2688: siden har ordmerket alene, og symbolet på steinen i det dekorative landskapet har samme geometri som merket', () => {
    const { container } = aapne('/login');
    expect(screen.getByText('Termino')).toBeInTheDocument();
    const landskap = container.querySelector('svg[viewBox="0 0 400 310"]')!;
    expect(landskap).toHaveAttribute('aria-hidden', 'true');
    const steinen = landskap.querySelector('g[transform="translate(86 142.2) scale(2.18)"]')!;
    expect(steinen.querySelector('path')).toHaveAttribute('d', SOLFARSYMBOL.bue);
    expect(steinen.querySelector('circle')).toHaveAttribute('r', String(SOLFARSYMBOL.sol.r));
  });
});
