/**
 * Den første påberopelsen i en sak som finnes, som en sak fra en topic (KT-U12 punkt 4). Kilden
 * er arbeidsvalget og de forventede resultatene i #2680.
 */
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/svelte';
import type { Part, Spor } from '#kjerne/typer.ts';
import { finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import { registrerOppsett, sendBrevet } from './vardenOppsett.ts';

registrerOppsett();

const ENDRINGER = 'Endringer, jf. punkt 31 og 32';

/** BF-01 «start»: saken er opprettet, og ingen krav er sendt. */
async function vis(punkt: string, part: Part, spor: Spor = 'forhold') {
  const demosak = lagDemosak(finnForloep('BF-01')!, punkt, part);
  const kjernesak = lagKjernesak({
    sakId: demosak.sakId,
    prosjektId: 'demo',
    part,
    hent: demosak.hent,
    send: demosak.send,
  });
  await kjernesak.last();
  render(Vardensak, { kjernesak, spor });
  await screen.findByRole('heading', { level: 1 });
  return { kjernesak, demosak };
}

/** Skjemaet står med knappen til brevkontrollen. */
const skjemaet = () => screen.queryByRole('button', { name: 'Se brevet før sending' });

describe('den første påberopelsen i en sak uten påberopelse (#2680)', () => {
  it('totalentreprenøren får skjemaet uten feltet for tittelen, også fra en lenke til et annet spor, og sender påberopelsen i saken', async () => {
    const { kjernesak } = await vis('start', 'TE', 'vederlag');
    expect(kjernesak.utledning!.spor.forhold.gjeldendeKrav).toBeNull();
    expect(skjemaet()).toBeTruthy();
    expect(
      screen.getByRole('heading', { level: 2, name: /^Påberopelse av forholdet/ })
    ).toBeTruthy();
    expect(screen.queryByLabelText('Tittel på saken')).toBeNull();

    await fireEvent.click(screen.getByRole('button', { name: ENDRINGER }));
    await fireEvent.click(screen.getByRole('radio', { name: /^Irregulær endring/ }));
    await fireEvent.input(screen.getByLabelText('Beskrivelse av pålegget'), {
      target: { value: 'Byggherren påla teglforblending i stedet for platekledning.' },
    });
    await fireEvent.input(screen.getByLabelText('Når mottok totalentreprenøren pålegget?'), {
      target: { value: '2026-09-15' },
    });
    await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
    await sendBrevet('Send til byggherren');
    await screen.findByText('Påberopelsen er sendt.');

    const paaberopelsen = kjernesak.utledning!.spor.forhold.gjeldendeKrav;
    expect(paaberopelsen?.innhold).toMatchObject({
      hovedkategori: 'endring',
      paalegg_mottatt: '2026-09-15',
    });
    // Når påberopelsen er sendt, ser totalentreprenøren oversikten (forventet resultat 2).
    expect(skjemaet()).toBeNull();
  });

  it('«Forkast utkast» fører til oversikten, og skjemaet åpnes ikke igjen av seg selv', async () => {
    await vis('start', 'TE');
    await fireEvent.click(screen.getByRole('button', { name: 'Forkast utkast' }));
    await fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Forkast utkast' })
    );
    await screen.findByText(/forkastet/i);
    expect(skjemaet()).toBeNull();
  });

  it('byggherren ser oversikten i en sak uten påberopelse (forventet resultat 3)', async () => {
    await vis('start', 'BH');
    expect(skjemaet()).toBeNull();
  });

  it('totalentreprenøren ser oversikten når påberopelsen er sendt (forventet resultat 2)', async () => {
    const { kjernesak } = await vis('forholdet-er-godkjent', 'TE');
    expect(kjernesak.utledning!.spor.forhold.gjeldendeKrav).not.toBeNull();
    expect(skjemaet()).toBeNull();
  });
});
