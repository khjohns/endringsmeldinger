/**
 * Forespørselen om antall dager er et utkast som de andre (#3688). Forventningene er svarene 24.12 i
 * #3344 og lagringen i #3465.
 */
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { PAABEROPELSE, sak } from '#kjerne/tester/brevsak.ts';
import type { Part } from '#kjerne/typer.ts';
import { ApiError, NETTFEIL } from '#lib/api/client.ts';
import { lagretTekst, merkInnlogget, utkastlager } from '../lagredeutkast';
import { SAKEN, USENDT } from '../tekster';
import type { Utkast } from '../utkastene';
import Vardensak from '../Vardensak.svelte';
import { saken, tekst } from './dokumentsak';

beforeEach(() => {
  localStorage.clear();
  merkInnlogget('bruker-a');
});
afterEach(cleanup);

const GJELDER = 'Forsinket levering av tegninger til fasaden.';
const BEGRUNNELSE = 'Byggherren viser til møtet.';
const BE_OM = 'Be om antall dager';
const knapp = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const hvaFeltet = () => screen.queryByRole('textbox', { name: /Hva gjelder forespørselen/ });
const begrunnelsen = () => screen.queryByRole('textbox', { name: /^Begrunnelse/ });
const lagrede = () => Object.keys(localStorage).filter((n) => n.startsWith('sak:utkast:'));

function medPaaberopelse() {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  return s;
}

/** Åpner saken på nytt, som når siden lastes, med utkastene i nettleseren. */
async function aapne(s: ReturnType<typeof sak>, send?: () => Promise<void>) {
  cleanup();
  const vist = await saken(s.journal, 'BH', send);
  render(Vardensak, {
    kjernesak: vist.kjernesak,
    spor: 'frist',
    utkastlager: (part: Part) => utkastlager<Utkast>('bruker-a', 'p-1', 'sak-1', part),
  });
  await screen.findByRole('heading', { level: 1 });
  return vist;
}

async function skriv() {
  await knapp(BE_OM);
  await fireEvent.input(hvaFeltet()!, { target: { value: GJELDER } });
  await fireEvent.input(begrunnelsen()!, { target: { value: BEGRUNNELSE } });
}

async function sendBrevet() {
  await knapp('Se brevet før sending');
  await screen.findByTestId('laast-tekst');
  await fireEvent.click(screen.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }));
  await knapp('Send til totalentreprenøren');
}

it('teksten står når siden er lastet på nytt', async () => {
  const s = medPaaberopelse();
  await aapne(s);
  await skriv();
  await waitFor(() => expect(lagrede()).toHaveLength(1));
  await aapne(s);
  await knapp(SAKEN.fortsettUtkastet);
  expect(hvaFeltet()).toHaveValue(GJELDER);
  expect(begrunnelsen()).toHaveValue(BEGRUNNELSE);
});

it('«Be om antall dager» åpner utkastet som er i gang', async () => {
  const s = medPaaberopelse();
  await aapne(s);
  await skriv();
  await aapne(s);
  await knapp(BE_OM);
  expect(hvaFeltet()).toHaveValue(GJELDER);
  expect(lagrede()).toHaveLength(1);
});

it('utkastet kan ikke endres mens brevet sendes, og er borte når det er sendt', async () => {
  let svar = () => {};
  const { kjernesak } = await aapne(
    medPaaberopelse(),
    () => new Promise<void>((ferdig) => (svar = ferdig))
  );
  await skriv();
  await sendBrevet();
  await waitFor(() => expect(kjernesak.sender).toBe(true));
  await fireEvent.click(screen.getByRole('link', { name: /^Tilbake til/ }));
  await knapp(BE_OM);
  expect(hvaFeltet()).toBeNull();
  expect(await screen.findByTestId('laast-tekst')).toHaveTextContent(GJELDER);
  svar();
  await waitFor(() => expect(kjernesak.sender).toBe(false));
  await waitFor(() => expect(lagrede()).toHaveLength(0));
});

/** Forespørselen er lagret på serveren, og nettverket falt ut før svaret kom fram. */
async function lagretUtenSvar() {
  const s = medPaaberopelse();
  const kall = vi.fn().mockRejectedValueOnce(new ApiError(0, NETTFEIL));
  kall.mockResolvedValue(undefined);
  const vist = await aapne(s, kall);
  await skriv();
  await sendBrevet();
  await waitFor(() => expect(vist.kjernesak.usikkertUtfall).toBe(true));
  s.send('BH', { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2', gjelder: GJELDER });
  return { s, vist };
}

// Serveren spørres med den samme ID-en, og svarer da med kvitteringen i stedet for å lagre brevet igjen.
it('en forespørsel som ble lagret uten at svaret kom fram, sendes ikke en gang til', async () => {
  const { vist } = await lagretUtenSvar();
  await vist.kjernesak.last();
  await fireEvent.click(screen.getByRole('link', { name: 'Tilbake til utkastet' }));
  await knapp('Se brevet før sending');
  await waitFor(() => expect(lagrede()).toHaveLength(0));
  expect(hvaFeltet()).toBeNull();
  expect(screen.queryByRole('checkbox', { name: 'Jeg har kontrollert brevet' })).toBeNull();
  expect(tekst(document.body)).toMatch(/Brevet er sendt til totalentreprenøren/);
  expect(new Set(vist.kommandoIder).size).toBe(1);
});

it('en forespørsel som ble lagret uten at svaret kom fram, er ikke et utkast når siden er lastet på nytt', async () => {
  const { s, vist } = await lagretUtenSvar();
  const etter = await aapne(s);
  await waitFor(() => expect(lagrede()).toHaveLength(0));
  expect(await screen.findByText(/^Brevet er sendt til totalentreprenøren/)).toBeVisible();
  expect(screen.queryByRole('button', { name: SAKEN.fortsettUtkastet })).toBeNull();
  expect(new Set([...vist.kommandoIder, ...etter.kommandoIder]).size).toBe(1);
});

it('et avsluttende mellomrom etter sendingen gir ikke et nytt utkast av et brev som er lagret', async () => {
  const { s } = await lagretUtenSvar();
  await fireEvent.click(screen.getByRole('link', { name: 'Tilbake til utkastet' }));
  await fireEvent.input(hvaFeltet()!, { target: { value: `${GJELDER} ` } });
  await aapne(s);
  await waitFor(() => expect(lagrede()).toHaveLength(0));
});

it('en ny tekst etter sendingen står som et nytt utkast når brevet er lagret', async () => {
  const { s } = await lagretUtenSvar();
  await fireEvent.click(screen.getByRole('link', { name: 'Tilbake til utkastet' }));
  await fireEvent.input(hvaFeltet()!, { target: { value: 'Noe annet.' } });
  const { kommandoIder } = await aapne(s);
  await waitFor(() => expect(kommandoIder).toHaveLength(1));
  await knapp(SAKEN.fortsettUtkastet);
  expect(hvaFeltet()).toHaveValue('Noe annet.');
});

it('når påberopelsen er trukket, står begge tekstene med forklaringen til byggherren forkaster utkastet', async () => {
  const s = medPaaberopelse();
  const { kjernesak } = await aapne(s);
  await skriv();
  s.send('TE', { type: 'trekk', spor: 'forhold' });
  await kjernesak.last();
  await waitFor(() => expect(hvaFeltet()).toBeNull());
  const siden = tekst(screen.getByRole('main'));
  expect(siden).toContain(USENDT.aarsak.paaberopelsenTrukket);
  expect(siden).toContain(GJELDER);
  expect(siden).toContain(BEGRUNNELSE);
  expect(screen.getByRole('button', { name: 'Forkast utkast' })).toBeVisible();
});

it('forespørselen kan ikke endres her når den er endret i en annen fane', async () => {
  await aapne(medPaaberopelse());
  await skriv();
  await waitFor(() => expect(lagrede()).toHaveLength(1));
  const [noekkel] = lagrede();
  const { utkast } = JSON.parse(localStorage.getItem(noekkel!)!) as { utkast: Utkast };
  const fraDenAndre = lagretTekst({
    ...utkast,
    valg: { hvaGjelder: 'Fra den andre fanen.', begrunnelse: '' },
  } as Utkast);
  localStorage.setItem(noekkel!, fraDenAndre);
  dispatchEvent(new StorageEvent('storage', { key: noekkel }));
  expect(await screen.findByText(USENDT.annenFane)).toBeVisible();
  expect(hvaFeltet()).toBeNull();
  expect(localStorage.getItem(noekkel!)).toBe(fraDenAndre);
});

it('fristen har merket «Utkast» når et annet spor er valgt', async () => {
  await aapne(medPaaberopelse());
  const fristen = () =>
    within(screen.getByRole('navigation', { name: 'Forholdet og kravene i saken' }));
  await skriv();
  await fireEvent.click(fristen().getByRole('button', { name: /^Vederlagsjustering/ }));
  expect(fristen().getByRole('button', { name: /^Fristforlengelse/ })).toHaveTextContent(/Utkast/);
});
