/**
 * Innloggingen med Catenda (#2965), med merket og illustrasjonen fra Termino (#3048). Kildene er
 * issuene og eksempelet `docs/design/termino/eksempler/Innlogging.png`.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';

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
    const feilen = screen.getByRole('alert');
    expect(feilen).toHaveTextContent('Vi kunne ikke fullføre innloggingen');
    expect(feilen).toHaveTextContent('Prøv igjen med Catenda.');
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

  it('#3048: merket står i skjemaet på brede flater og på himmelen med undertittelen når kortet er stablet', () => {
    const { container } = aapne('/login');
    const [paaHimmelen, iSkjemaet] = screen.getAllByRole('img', { name: 'Termino' });
    expect(paaHimmelen.closest('.illustrasjon .hode')).toHaveTextContent(
      'Krav og endringer i totalentrepriser'
    );
    expect(iSkjemaet.closest('section .merke')).not.toBeNull();
    // Illustrasjonen står først, så rekkefølgen er den samme for skjermleseren som i det stablede kortet.
    const illustrasjon = container.querySelector('.illustrasjon')!;
    expect(illustrasjon.nextElementSibling?.tagName).toBe('SECTION');
  });

  it('#3048: illustrasjonen fra pakken er dekorativ og har to bredder', () => {
    const { container } = aapne('/login');
    const bilde = container.querySelector('.illustrasjon img')!;
    expect(bilde).toHaveAttribute('alt', '');
    expect(bilde.getAttribute('srcset')).toMatch(/innlogging-480.*480w.*innlogging-960.*960w/);
  });
});
