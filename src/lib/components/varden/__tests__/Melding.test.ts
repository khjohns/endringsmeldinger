import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Lastefeil from '../Lastefeil.svelte';
import Melding from '../Melding.svelte';
import Oppdatersiden from '../Oppdatersiden.svelte';
import { delt } from '../meldingstekst';

const tekst = createRawSnippet(() => ({ render: () => '<p>Kunne ikke sende brevet.</p>' }));

afterEach(cleanup);

describe('Melding i Varden (#2188)', () => {
  it('en sendefeil kunngjøres med teksten og har et dekorativt ikon', () => {
    render(Melding, { art: 'feil', children: tekst });
    const feil = screen.getByRole('alert');
    expect(feil.textContent).toContain('Kunne ikke sende brevet.');
    expect(feil.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('en forklaring har ikke ikon (system.md, «Meldingene har tre former»)', () => {
    render(Melding, { art: 'info', levende: false, children: tekst });
    const info = screen.getByText('Kunne ikke sende brevet.').closest('[data-art]')!;
    expect(info).not.toHaveAttribute('role');
    expect(info.querySelector('svg')).toBeNull();
  });

  it('en status har den første setningen som overskrift og lenken til slutt (#3386)', () => {
    render(Melding, {
      art: 'info',
      ikon: true,
      tekst: 'Fristtabellen kunne ikke hentes. Du kan ikke velge en frist fra den nå.',
      handling: createRawSnippet(() => ({ render: () => '<a href="#x">Oppdater siden</a>' })),
    });
    const status = screen.getByRole('status');
    expect(status.querySelector('svg')).not.toBeNull();
    expect(status.querySelector('strong')).toHaveTextContent(/^Fristtabellen kunne ikke hentes$/);
    expect(status.querySelector('p')).toHaveTextContent(
      /^Du kan ikke velge en frist fra den nå\. Oppdater siden$/
    );
  });
});

describe('overskriften i en status (#3386)', () => {
  it.each([
    ['Utkastet er forkastet.', 'Utkastet er forkastet', ''],
    [
      'Du holder på å legge til kravet i e-posten av 3. oktober 2026. Legg til eller forkast det først.',
      'Du holder på å legge til kravet i e-posten av 3. oktober 2026',
      'Legg til eller forkast det først.',
    ],
    [
      'Utkastet er oppdatert med kravet i brev 5. Det du selv har skrevet, står.',
      'Utkastet er oppdatert med kravet i brev 5',
      'Det du selv har skrevet, står.',
    ],
    ['Kravet gjelder pkt. 34.1.2 første ledd.', 'Kravet gjelder pkt. 34.1.2 første ledd', ''],
  ])('«%s»', (hele, overskrift, resten) => {
    expect(delt(hele)).toEqual({ overskrift, resten });
  });
});

describe('lenken «Oppdater siden» (#3386)', () => {
  it('henter saken, og overskriften får fokus når meldingen er borte', async () => {
    document.body.insertAdjacentHTML('beforeend', '<h3 id="fristene">Fristene</h3>');
    const last = vi.fn(async () => true);
    const { unmount } = render(Oppdatersiden, { kjernesak: { last }, fokus: 'fristene' });
    last.mockImplementation(async () => {
      unmount();
      return true;
    });
    await fireEvent.click(screen.getByRole('button', { name: 'Oppdater siden' }));
    expect(last).toHaveBeenCalledOnce();
    const overskriften = document.getElementById('fristene')!;
    await vi.waitFor(() => expect(overskriften).toHaveFocus());
    overskriften.remove();
  });
});

describe('innholdet kunne ikke hentes (#3386)', () => {
  it('knappen venter mens det prøves, og klokkeslettet er for siste forsøk', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-23T09:05:00Z') });
    try {
      let svar!: () => void;
      const onproevIgjen = vi.fn(() => new Promise<void>((r) => (svar = r)));
      render(Lastefeil, { tittel: 'Sakene kunne ikke hentes', forklaring: 'Prøv.', onproevIgjen });
      expect(screen.getByText(/^Sist forsøkt/)).toHaveTextContent('Sist forsøkt kl. 10.05.');

      await fireEvent.click(screen.getByRole('button', { name: 'Prøv igjen' }));
      expect(screen.getByRole('button', { name: 'Prøver igjen …' })).toBeVisible();
      expect(screen.queryByText(/^Sist forsøkt/)).toBeNull();

      vi.setSystemTime(new Date('2026-12-23T09:07:00Z'));
      svar();
      expect(await screen.findByText(/^Sist forsøkt/)).toHaveTextContent('Sist forsøkt kl. 10.07.');
    } finally {
      vi.useRealTimers();
    }
  });

  it('uten noe å prøve igjen står bare lenken', () => {
    render(Lastefeil, {
      tittel: 'Prosjektet finnes ikke, eller du har ikke tilgang til det',
      forklaring: 'Kontroller lenken.',
      lenke: { tekst: 'Til prosjektene', href: '/' },
      nivaa: 1,
    });
    expect(screen.getByRole('heading', { level: 1 })).toBeVisible();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByText(/Sist forsøkt/)).toBeNull();
    expect(screen.getByRole('link', { name: 'Til prosjektene' })).toHaveAttribute('href', '/');
  });
});
