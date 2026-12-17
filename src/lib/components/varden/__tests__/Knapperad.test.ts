/**
 * Knapperaden for to eller tre korte svar (#3016, variant A i skissen
 * `vederlagssvar-knapper.html`): ekte radioknapper i en gruppe med navn, uten forhåndsvalg, og med
 * feilmeldingen under raden. Piltastene og brikken prøves i nettleseren, ikke her.
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import Knapperad from '#lib/components/varden/Knapperad.svelte';

afterEach(cleanup);

const VALG = [
  { verdi: 'hele', tekst: 'Hele' },
  { verdi: 'deler', tekst: 'Deler' },
  { verdi: 'ingenting', tekst: 'Ingenting' },
];

describe('knapperaden (#3016)', () => {
  it('er en gruppe med spørsmålet som navn og radioknapper med samme navn, uten forhåndsvalg', () => {
    render(Knapperad, {
      navn: 'beloep',
      spoersmaal: 'Hvor mye av beløpet godkjenner du?',
      valg: VALG,
      verdi: null,
    });
    const gruppe = screen.getByRole('group', { name: 'Hvor mye av beløpet godkjenner du?' });
    const knappene = within(gruppe).getAllByRole('radio');
    expect(knappene.map((k) => k.getAttribute('name'))).toEqual(['beloep', 'beloep', 'beloep']);
    expect(knappene.filter((k) => (k as HTMLInputElement).checked)).toEqual([]);
  });

  it('et klikk velger svaret og bare det', async () => {
    render(Knapperad, { navn: 'b', spoersmaal: 'Spørsmålet', valg: VALG, verdi: null });
    await fireEvent.click(screen.getByRole('radio', { name: 'Deler' }));
    expect(screen.getByRole('radio', { name: 'Deler' })).toBeChecked();
    await fireEvent.click(screen.getByRole('radio', { name: 'Ingenting' }));
    expect(screen.getByRole('radio', { name: 'Ingenting' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Deler' })).not.toBeChecked();
  });

  it('merket står i knappen, og skjermleseren leser navnet som sier hva det er', () => {
    render(Knapperad, {
      navn: 'form',
      spoersmaal: 'Oppgjørsform',
      valg: [
        {
          verdi: 'godtar',
          tekst: 'Fast sum',
          merke: '150 000 kr',
          lest: 'Fast sum, totalentreprenørens tilbud, 150 000 kr',
        },
        { verdi: 'enhetspriser', tekst: 'Enhetspriser' },
      ],
      verdi: null,
    });
    const fast = screen.getByRole('radio', {
      name: 'Fast sum, totalentreprenørens tilbud, 150 000 kr',
    });
    expect(fast.closest('label')).toHaveTextContent(/^Fast sum\s*150 000 kr$/);
    expect(screen.getByRole('radio', { name: 'Enhetspriser' })).toBeInTheDocument();
  });

  it('mangler svaret, står meldingen under raden og beskriver gruppen (MM-U32)', () => {
    render(Knapperad, {
      navn: 'b',
      spoersmaal: 'Spørsmålet',
      valg: VALG,
      verdi: null,
      feil: 'Velg hvor mye av beløpet du godkjenner.',
    });
    expect(screen.getByRole('group', { name: 'Spørsmålet' })).toHaveAccessibleDescription(
      'Velg hvor mye av beløpet du godkjenner.'
    );
  });

  it('inaktiv gjør alle svarene utilgjengelige', () => {
    render(Knapperad, {
      navn: 'b',
      spoersmaal: 'Spørsmålet',
      valg: VALG,
      verdi: 'hele',
      inaktiv: true,
    });
    for (const k of screen.getAllByRole('radio')) expect(k).toBeDisabled();
  });

  it('et valgfritt svar kan fjernes med «Fjern svaret», som i valgkortene (U-19 i BF-14)', async () => {
    render(Knapperad, {
      navn: 'b',
      spoersmaal: 'Justeringen',
      valg: VALG.slice(0, 2),
      verdi: null,
      valgfri: true,
    });
    expect(screen.queryByRole('button', { name: /^Fjern svaret/ })).toBeNull();
    await fireEvent.click(screen.getByRole('radio', { name: 'Hele' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Fjern svaret på «Justeringen»' }));
    expect(screen.getByRole('radio', { name: 'Hele' })).not.toBeChecked();
  });
});
