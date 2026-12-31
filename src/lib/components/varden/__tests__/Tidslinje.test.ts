/**
 * Tidslinja i Varden uten oppføringer: det er ingenting å åpne, så hodet er ingen knapp
 * (#1391, funnet fra reviewet av #1373). Like oppføringer gir ikke `each_key_duplicate` (#1393).
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import Tidslinje from '#lib/components/varden/Tidslinje.svelte';
import type { Brevet } from '#lib/components/varden/lesing.ts';

afterEach(cleanup);

describe('Tidslinje', () => {
  it('uten oppføringer kan tidslinja ikke åpnes, og hodet sier at det ikke er noe ennå (#1391)', () => {
    const { container } = render(Tidslinje);
    expect(container.querySelector('details, summary')).toBeNull();
    expect(screen.getByText('Ingen datoer eller brev ennå.')).toBeInTheDocument();
  });

  it('to like oppgitte datoer i samme brev står begge i tidslinja, uten nøkkelkollisjon (#1393)', () => {
    const d = {
      dato: '2026-10-01',
      hva: 'klar_over_forholdet' as const,
      oppgittAv: 'TE' as const,
      brev: {
        id: 'brev-1',
        nummer: 1,
        registrert: '2026-10-02T10:00:00Z',
        omtale: null,
        art: 'krav' as const,
      },
      spor: [],
    };
    const { container } = render(Tidslinje, { datoer: [d, { ...d }], aapen: true });
    expect(container.querySelectorAll('li')).toHaveLength(2);
  });

  describe('lenken til brevet ved et varsel (U-3 i BF-52)', () => {
    const varsel = (avsnitt: string[] | null) => ({
      noekkel: 'v1',
      id: 'v1',
      naar: '2026-10-01',
      hjemmel: '34.4' as const,
      gitt: 'dokument' as const,
      arbeid: null,
      brev: {
        id: 'brev-5',
        nummer: 5,
        registrert: '2026-10-02T10:00:00Z',
        omtale: null,
        art: 'registrert',
        avsnitt,
      } as unknown as Brevet,
    });

    it('akseptfristen står utenfor de sammenlagte varslene på sporsiden', () => {
      const { container } = render(Tidslinje, {
        aapen: false,
        fasteFrister: true,
        varsler: [varsel(null)],
        frister: [
          {
            noekkel: 'frist',
            naar: '2026-11-01',
            hva: 'Akseptfrist',
            kilde: 'Brev 2',
            krevd: true,
          },
        ],
      });
      expect(container.querySelector('details')?.open).toBe(false);
      expect(screen.getByText('Akseptfrist')).toBeVisible();
      expect(screen.getByText('1. november 2026').closest('details')).toBeNull();
    });

    it('viser brevet uten å lukke det, også når det alt vises på smal skjerm (som lenken i datolinja i tråden)', async () => {
      const onles = vi.fn();
      render(Tidslinje, { varsler: [varsel(['Tekst'])], onles });
      await fireEvent.click(screen.getByRole('button', { name: 'brev 5' }));
      expect(onles).toHaveBeenCalledWith('brev-5', true);
    });

    it('korrespondanse uten brevtekst kan ikke vises, og står uten lenke (OV-U80, D-3)', () => {
      render(Tidslinje, { varsler: [varsel(null)], onles: vi.fn() });
      expect(screen.queryByRole('button', { name: 'brev 5' })).toBeNull();
      expect(screen.getByText(/brev 5/)).toBeInTheDocument();
    });
  });

  it('en oppgitt dato står med parten skrevet fullt ut, ikke forkortelsen (språkfila, «Partene»)', () => {
    const d = {
      dato: '2026-10-01',
      hva: 'klar_over_utgiftene' as const,
      oppgittAv: 'TE' as const,
      brev: {
        id: 'brev-5',
        nummer: 5,
        registrert: '2026-10-02T10:00:00Z',
        omtale: null,
        art: 'krav' as const,
      },
      spor: [],
    };
    render(Tidslinje, { datoer: [d], aapen: true });
    expect(screen.getByText('Oppgitt av totalentreprenøren i brev 5')).toBeInTheDocument();
  });
});
