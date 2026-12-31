/**
 * Den seneste datoen totalentreprenøren kan oppgi, er brevets dato (VS-U8, VS-U83, #3672). Skjemaet som
 * åpnes før midnatt og sendes etter, godtar den nye dagen, som kjernen.
 */

import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { tick } from 'svelte';
import { handlinger } from '#kjerne/kommandoer/handlinger.ts';
import { oppgittDatoEtterBrevet } from '#kjerne/kommandoer/nyttelast.ts';
import { vederlagskrav } from '#kjerne/tester/brevsak.ts';
import { FAST, paaberopt, varsle } from '#kjerne/tester/omleggingsforloep.ts';
import Korrigering from '#lib/components/varden/Korrigering.svelte';
import Kunnskapsdato from '#lib/components/varden/Kunnskapsdato.svelte';
import { saken } from './dokumentsak';

const I_DAG = '2026-11-02';
const I_MORGEN = '2026-11-03';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(new Date(`${I_DAG}T23:55:00+01:00`));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it.each([
  [
    'pålegget',
    Korrigering,
    'korrigere:',
    (gjelder: string) => ({ type: 'korrigering', gjelder, paalegg_mottatt: I_MORGEN }) as const,
  ],
  [
    'utgiftene',
    Kunnskapsdato,
    'oppgi_kunnskapsdato:',
    (gjelder: string) =>
      ({ type: 'kunnskapsdato', gjelder, klar_over_utgiftene: I_MORGEN }) as const,
  ],
] as const)(
  'skjemaet for datoen for %s godtar dagens dato når dagen har skiftet siden det ble åpnet',
  async (_, skjema, handlingen, kommando) => {
    const s = paaberopt();
    varsle(s, '34.1.3', 'Betong');
    s.send('TE', vederlagskrav([FAST]));
    const u = s.u();
    const gjelder = handlinger(u, 'TE')
      .find((h) => h.startsWith(handlingen))!
      .slice(handlingen.length);
    const { kjernesak } = await saken(s.journal, 'TE');
    const onbrevkontroll = vi.fn();
    const { container } = render(skjema, {
      kjernesak,
      u,
      gjelder,
      onbrevkontroll,
      onforkast: () => {},
    });
    const datoen = container.querySelector<HTMLInputElement>('input[type="date"]')!;
    const gaaVidere = () =>
      fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));

    await fireEvent.input(datoen, { target: { value: I_MORGEN } });
    await gaaVidere();
    expect(oppgittDatoEtterBrevet(kommando(gjelder), I_DAG)?.regel).toBe('DATO_ETTER_BREVET');
    expect([datoen.max, onbrevkontroll.mock.calls.length]).toEqual([I_DAG, 0]);

    vi.setSystemTime(new Date(`${I_MORGEN}T00:04:00+01:00`));
    vi.advanceTimersByTime(60_000);
    await tick();
    await gaaVidere();
    expect(oppgittDatoEtterBrevet(kommando(gjelder), I_MORGEN)).toBeNull();
    expect([datoen.max, onbrevkontroll.mock.calls.length]).toEqual([I_MORGEN, 1]);
  }
);
