/**
 * En sak som inngår i en endringsordre, er lukket: byggherren kan ikke svare på nytt (EO-U49 punkt 12,
 * #3672). Skjemaene for datoene og tråden sier det samme som kjernen.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/svelte';
import { regnUtSvar } from '#kjerne/frosset/utregning.ts';
import { handlinger } from '#kjerne/kommandoer/handlinger.ts';
import {
  FRIST_FULLT,
  FRISTKRAV,
  inngaarIEndringsordre,
  medFristen,
  svar,
  vederlagskrav,
} from '#kjerne/tester/brevsak.ts';
import {
  FAST,
  forhold,
  FULLT,
  paaberopt,
  svarVederlag,
  svikt,
  varsle,
} from '#kjerne/tester/omleggingsforloep.ts';
import type { Spor } from '#kjerne/typer.ts';
import { KJERNE } from '#kjerne/versjon.ts';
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
  const { skjema, svar: besvar, gjelder, kommando } = TILFELLENE[spor as 'forhold' | 'vederlag'];
  const forloepet = (iEndringsordre: boolean) => {
    const s = paaberopt();
    besvar(s);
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
      iEndringsordre
        ? `Svaret i brev 3 gjaldt bare hvis forholdet ga grunnlag for kravet. ${stillingen}`
        : `gis under forutsetning av at forholdet gir grunnlag for kravet. ${stillingen}`
    );
  }
);

describe.each(['vederlag', 'frist'] as const)('vilkåret i svaret i %s', (spor) => {
  // EO-U49 punkt 15 og 19, og oppdragsgiver 1.1.2027 (#3639).
  it.each([
    ['hadde en innsigelse', { resultat: 'godkjent', grunnlag_varslet_i_tide: false }, false, true],
    ['avslo forholdet', { resultat: 'avslaatt', grunnlag_varslet_i_tide: true }, false, true],
    ['avslo svikten', { resultat: 'avslaatt', grunnlag_varslet_i_tide: true }, true, false],
  ])(
    'når byggherren %s, står vilkåret, og under det at endringsordren er svaret på forholdet når den er det',
    async (_, vurderinger, omSvikt, erSvaret) => {
      const s = omSvikt ? svikt() : paaberopt();
      forhold(s, vurderinger);
      if (spor === 'vederlag') {
        s.send('TE', vederlagskrav([FAST]));
        svarVederlag(s, { P1: FULLT }, omSvikt ? { hovedkrav_varslet_i_tide: true } : {});
      } else {
        s.send('TE', FRISTKRAV);
        const krav = s.u().spor.frist.gjeldendeKrav!;
        const v = medFristen(FRIST_FULLT[0]);
        const paaberopelse = s.u().spor.forhold.gjeldendeKrav;
        const utregning = regnUtSvar('frist', v, { krav, paaberopelse }, KJERNE.regler);
        s.send('BH', { type: 'brev', svar: [svar('frist', krav.id, v, utregning)] });
      }
      const kortet = async () => {
        await visSaken(s.journal, 'TE', spor);
        return tekst(await screen.findByRole('region', { name: 'Kravet og svaret' }));
      };
      const VILKAARET = 'Svaret gjelder bare dersom forholdet gir grunnlag for kravet.';
      const SVARET = 'Endringsordren er byggherrens svar på forholdet.';
      const foer = await kortet();
      expect(foer).toContain(VILKAARET);
      expect(foer).not.toContain(SVARET);
      cleanup();
      inngaarIEndringsordre(s);
      const etter = await kortet();
      // #3728: svaret i brevet er et tidligere svar.
      expect(etter).toContain('Svaret i brev 4 gjaldt bare hvis forholdet ga grunnlag for kravet.');
      expect(etter).not.toMatch(/Svaret gjelder bare|gis under forutsetning/);
      expect(etter.includes(SVARET)).toBe(erSvaret);
    }
  );
});
