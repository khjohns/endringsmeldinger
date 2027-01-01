/**
 * En sak som inngår i en endringsordre, er lukket: byggherren kan ikke svare på nytt (EO-U49 punkt 12,
 * #3672). Skjemaene for datoene og tråden sier det samme som kjernen.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/svelte';
import { handlinger } from '#kjerne/kommandoer/handlinger.ts';
import { inngaarIEndringsordre, vederlagskrav } from '#kjerne/tester/brevsak.ts';
import {
  FAST,
  forhold,
  FULLT,
  paaberopt,
  svarVederlag,
  varsle,
} from '#kjerne/tester/omleggingsforloep.ts';
import type { Spor } from '#kjerne/typer.ts';
import Korrigering from '#lib/components/varden/Korrigering.svelte';
import Kunnskapsdato from '#lib/components/varden/Kunnskapsdato.svelte';
import { saken, tekst, visSaken } from './dokumentsak';

afterEach(cleanup);

type Sak = ReturnType<typeof paaberopt>;

/** Handlingen med datoen, skjemaet for den og svaret byggherren ga før endringsordren. */
const TILFELLENE = {
  forhold: {
    skjema: Korrigering,
    svar: (s: Sak) => forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true }),
    gjelder: (s: Sak) => s.u().datoopplysninger.at(-1)!.id,
    kommando: (gjelder: string) => ({
      type: 'korrigering',
      gjelder,
      paalegg_mottatt: '2026-09-20',
    }),
  },
  vederlag: {
    skjema: Kunnskapsdato,
    svar: (s: Sak) => {
      varsle(s, '34.1.3', 'Betong');
      s.send('TE', vederlagskrav([FAST]));
      svarVederlag(s, { P1: FULLT });
    },
    gjelder: (s: Sak) =>
      handlinger(s.u(), 'TE')
        .find((h) => h.startsWith('oppgi_kunnskapsdato:'))!
        .split(':')[1]!,
    kommando: (gjelder: string) => ({
      type: 'kunnskapsdato',
      gjelder,
      klar_over_utgiftene: '2026-09-20',
    }),
  },
} as const;

describe.each(['forhold', 'vederlag'] as const)('brevet om en dato i %s', (spor: Spor) => {
  const { skjema, svar, gjelder, kommando } = TILFELLENE[spor as 'forhold' | 'vederlag'];
  const forloepet = (iEndringsordre: boolean) => {
    const s = paaberopt();
    svar(s);
    if (iEndringsordre) inngaarIEndringsordre(s);
    return s;
  };

  it.each([true, false])(
    'sier at saken står lukket når den inngår i en endringsordre: %s',
    async (iEndringsordre) => {
      const s = forloepet(iEndringsordre);
      const u = s.u();
      expect(handlinger(u, 'BH').some((h) => h.startsWith(`revidere:${spor}`))).toBe(
        !iEndringsordre
      );
      const { kjernesak } = await saken(s.journal, 'TE');
      const { container } = render(skjema, {
        kjernesak,
        u,
        gjelder: gjelder(s),
        onbrevkontroll: () => {},
        onforkast: () => {},
      });
      expect(tekst(container).includes('Saken står lukket.')).toBe(iEndringsordre);
      cleanup();
      s.send('TE', kommando(gjelder(s)));
      await visSaken(s.journal, 'TE', spor);
      const traaden = tekst(await screen.findByRole('list', { name: /^Brevene/ }));
      expect(traaden.includes('Saken står lukket.')).toBe(iEndringsordre);
      expect(traaden.includes('i et senere svar')).toBe(!iEndringsordre);
    }
  );
});

// EO-U49 punkt 15: endringsordren er byggherrens svar på forholdet.
it.each([
  [true, 'Endringsordren er byggherrens svar på forholdet.'],
  [false, 'Svar på forholdet er ikke registrert.'],
])(
  'forbeholdet i svaret på vederlagskravet sier hva som er svaret på forholdet når saken inngår i en endringsordre: %s',
  async (iEndringsordre, stillingen) => {
    const s = paaberopt();
    s.send('TE', vederlagskrav([FAST]));
    svarVederlag(s, { P1: FULLT });
    if (iEndringsordre) inngaarIEndringsordre(s);
    await visSaken(s.journal, 'BH', 'vederlag');
    const kortet = tekst(await screen.findByRole('region', { name: 'Kravet og svaret' }));
    expect(kortet).toContain(
      `gis under forutsetning av at forholdet gir grunnlag for kravet. ${stillingen}`
    );
  }
);
