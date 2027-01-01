/** Byggherrens begrunnelse i forespørselen etter punkt 33.6.2, med «Vis til» (VS-U180 og VS-U181, #3667). */
import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/svelte';
import { type Data, PAABEROPELSE, sak, svar } from '#kjerne/tester/brevsak.ts';
import { ApiError } from '#lib/api/client.ts';
import Vardensak from '../Vardensak.svelte';
import { saken, tekst, visSaken } from './dokumentsak';

afterEach(cleanup);

const gjelder = 'Forsinket levering av tegninger til fasaden.';
const knapp = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const visTil = () => screen.queryAllByRole('button', { name: /^Vis til/ });
const begrunnelsen = () =>
  screen.getByRole<HTMLTextAreaElement>('textbox', { name: /^Begrunnelse/ });

/** Byggherren mente at begge varslene kom for sent, og påberopelsen bygger nå på et nyere varsel. */
function medInnsigelser() {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('BH', {
    type: 'brev',
    svar: [
      svar('forhold', s.krav('forhold'), { resultat: 'godkjent', grunnlag_varslet_i_tide: false }),
    ],
  });
  const varselbrevet = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
  const varselet = (varselbrevet.data.utsagn as Data[])[0]!.id as string;
  s.send('BH', {
    type: 'brev',
    svar: [svar('frist', varselet, { varslet_i_tide: false }, {}, null)],
  });
  s.send('TE', { ...PAABEROPELSE, varsler: ['paaberopelsen'] });
  return s;
}

async function skjemaet(s: ReturnType<typeof sak>) {
  const vist = await visSaken(s.journal, 'BH', 'frist');
  await knapp('Be om antall dager');
  await fireEvent.input(screen.getByRole('textbox', { name: /Hva gjelder forespørselen/ }), {
    target: { value: gjelder },
  });
  return vist;
}

/** Skriver forespørselen og sender den, uten å vente på svaret fra serveren. */
async function skrivOgSend(kjernesak: Awaited<ReturnType<typeof saken>>['kjernesak']) {
  render(Vardensak, { kjernesak, spor: 'frist' });
  await knapp('Be om antall dager');
  await fireEvent.input(screen.getByRole('textbox', { name: /Hva gjelder forespørselen/ }), {
    target: { value: gjelder },
  });
  await fireEvent.input(begrunnelsen(), { target: { value: 'Første tekst.' } });
  await knapp('Se brevet før sending');
  await screen.findByTestId('laast-tekst');
  await fireEvent.click(screen.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }));
  await knapp('Send til totalentreprenøren');
}

async function send(vist: Awaited<ReturnType<typeof skjemaet>>) {
  await fireEvent.click(screen.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }));
  await knapp('Send til totalentreprenøren');
  await waitFor(() => expect(vist.tilServeren).toHaveLength(1));
  return vist.tilServeren[0] as Record<string, unknown>;
}

it('viser svarene etter hver bestemmelse, og setter ikke inn noe før byggherren velger det', async () => {
  const vist = await skjemaet(medInnsigelser());
  expect(
    [...document.querySelectorAll('.historikk .tittel')].map((x) => tekst(x)),
    'tittelen sier hvilken bestemmelse svarene gjelder'
  ).toEqual([
    'Byggherrens tidligere svar etter punkt 32.2',
    'Byggherrens tidligere svar etter punkt 33.4',
  ]);
  expect(visTil()).toHaveLength(2);
  expect(begrunnelsen()).toHaveValue('');
  await knapp('Se brevet før sending');
  const brev = tekst(await screen.findByTestId('laast-tekst'));
  expect(brev).toContain(gjelder);
  expect(brev).not.toMatch(/innsigelse|Forbehold|begrunnelse$/);
  expect(await send(vist)).not.toHaveProperty('utdypning');
});

it('«Vis til» setter inn én setning per svar, og brevet har teksten slik byggherren endret den', async () => {
  const vist = await skjemaet(medInnsigelser());
  for (const i of [0, 1, 0]) await fireEvent.click(visTil()[i]!);
  const satt = begrunnelsen().value;
  expect(satt).toMatch(
    /^Byggherren viser til innsigelsen etter punkt 32\.2 i brev 2 av 3\. oktober 2026 mot [^.]+\. Byggherren viser til innsigelsen etter punkt 33\.4 i brev 4 av 5\. oktober 2026 mot [^.]+\.$/
  );
  const skrevet = satt.replace('viser til innsigelsen', 'holder  fast ved innsigelsen');
  await fireEvent.input(begrunnelsen(), { target: { value: skrevet } });
  await knapp('Se brevet før sending');
  expect((await screen.findByTestId('laast-tekst')).textContent).toContain(skrevet);
  const sendt = await send(vist);
  expect(sendt).toMatchObject({ type: 'foresporsel', gjelder, utdypning: skrevet });
  expect(Object.keys(sendt)).not.toContain('svar');
});

it('teksten står når byggherren går tilbake fra brevkontrollen, og er borte når brevet er sendt', async () => {
  const vist = await skjemaet(medInnsigelser());
  await fireEvent.input(begrunnelsen(), { target: { value: 'Byggherren viser til møtet.' } });
  await knapp('Se brevet før sending');
  await screen.findByTestId('laast-tekst');
  await fireEvent.click(screen.getByRole('link', { name: 'Tilbake til saken' }));
  expect(screen.getByRole('textbox', { name: /Hva gjelder forespørselen/ })).toHaveValue(gjelder);
  expect(begrunnelsen()).toHaveValue('Byggherren viser til møtet.');
  await knapp('Se brevet før sending');
  await screen.findByTestId('laast-tekst');
  await send(vist);
  // Kvitteringen viser brevet som ble sendt.
  await fireEvent.click(await screen.findByRole('link', { name: /^Tilbake til/ }));
  expect(await screen.findByRole('button', { name: 'Be om antall dager' })).toBeVisible();
  expect(screen.queryByRole('textbox', { name: /Hva gjelder forespørselen/ })).toBeNull();
  expect(screen.queryByRole('textbox', { name: /^Begrunnelse/ })).toBeNull();
});

it('det byggherren skriver mens brevet sendes, står etterpå', async () => {
  let svar = () => {};
  const { kjernesak } = await saken(
    medInnsigelser().journal,
    'BH',
    () => new Promise<void>((ferdig) => (svar = ferdig))
  );
  await skrivOgSend(kjernesak);
  await fireEvent.click(await screen.findByRole('link', { name: /^Tilbake til kravet om/ }));
  await fireEvent.input(begrunnelsen(), { target: { value: 'En ny tekst.' } });
  svar();
  await waitFor(() => expect(kjernesak.sender).toBe(false));
  expect(begrunnelsen()).toHaveValue('En ny tekst.');
});

it('en forespørsel som ble lagret uten at svaret kom fram, sendes ikke en gang til', async () => {
  const s = medInnsigelser();
  const kall = vi.fn().mockRejectedValueOnce(new ApiError(0, 'Nettverksfeil'));
  kall.mockResolvedValue(undefined);
  const { kjernesak } = await saken(s.journal, 'BH', kall);
  await skrivOgSend(kjernesak);
  await waitFor(() => expect(kjernesak.usikkertUtfall).toBe(true));
  s.send('BH', { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2', gjelder });
  await kjernesak.last();
  await fireEvent.click(screen.getByRole('link', { name: 'Tilbake til saken' }));
  expect(begrunnelsen()).toHaveValue('Første tekst.');
  await knapp('Se brevet før sending');
  await waitFor(() => expect(screen.queryByRole('textbox', { name: /^Begrunnelse/ })).toBeNull());
  expect(screen.queryByRole('checkbox', { name: 'Jeg har kontrollert brevet' })).toBeNull();
  expect(tekst(document.body)).toMatch(/[Ss]endt til totalentreprenøren/);
});

it('et nytt trykk på «Vis til» bytter ikke ut det byggherren har skrevet om', async () => {
  await skjemaet(medInnsigelser());
  await fireEvent.click(visTil()[0]!);
  const endret = begrunnelsen()
    .value.replace('til innsigelsen', 'til svaret')
    .replace(' mot ', ' på ');
  await fireEvent.input(begrunnelsen(), { target: { value: endret } });
  await fireEvent.click(visTil()[0]!);
  expect(begrunnelsen().value.startsWith(endret)).toBe(true);
});

it('uten tidligere svar står bare feltet for begrunnelsen', async () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  await skjemaet(s);
  expect(document.querySelector('.historikk')).toBeNull();
  expect(begrunnelsen()).toBeVisible();
});
