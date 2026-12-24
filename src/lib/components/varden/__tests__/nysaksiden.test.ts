/**
 * Siden for en ny sak og utkastet i nettleseren (#1508, #3465): teksten parten har skrevet, går ikke tapt
 * uten beskjed når siden lastes på nytt eller utkastet er endret i en annen fane. Er utfallet av
 * sendingen usikkert, er skjemaet låst til serveren har svart (#1530), i alle fanene.
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ApiError } from '#lib/api/client.ts';
import { DEMOMERKING } from '#lib/kjernesak/demosak.ts';
import type { NySak, SendNySak, Utfylling } from '../nysak';
import { merkInnlogget } from '../lagredeutkast';
import { NYSAK, SENDEFEIL, SKJEMA, USENDT } from '../tekster';
import { nySakUtkast } from '../utkastet';

const { goto, send } = vi.hoisted(() => ({ goto: vi.fn(), send: vi.fn() }));
vi.mock('$app/state', async () => {
  const { reaktiv } = await import('./reaktiv.svelte.ts');
  return {
    page: reaktiv({
      params: { prosjektId: 'p-1' },
      url: new URL('http://lokal/p-1/ny'),
      state: {},
      data: { user: { id: 'bruker-a' } },
    }),
  };
});
vi.mock('$app/navigation', () => ({ goto, beforeNavigate: vi.fn() }));
vi.mock('$app/paths', () => ({ resolve: () => '/p-1' }));
vi.mock('#lib/api/kjerne.ts', async (original) => ({
  ...(await original<object>()),
  hentSaksmerkingForNySak: async () => DEMOMERKING,
  sendNySak: (_prosjekt: string, kommandoId: string) => (nySak: NySak) => send(kommandoId, nySak),
}));
const { page } = await import('$app/state');
const NySakSiden = (await import('../../../../routes/[prosjektId]/ny/+page.svelte')).default;

const utfylling = (beskrivelse: string): Utfylling => ({
  forhold: { gruppe: 'ENDRING', kode: 'IRREG' },
  tittel: 'Teglforblending på fasaden',
  beskrivelse,
  dato: '2026-09-15',
  endringsordre: '',
  vedlegg: [],
});
const IDENE = { sakId: 'sak-1', kommandoId: 'kommando-1' };
const utkastet = () => {
  const lest = nySakUtkast('bruker-a', 'p-1').les();
  return lest?.forstaatt ? lest.utkast : null;
};
const lagret = () => utkastet()?.utfylling.beskrivelse;
const tittelen = () => screen.findByLabelText<HTMLInputElement>(NYSAK.sakstittel);
const NETTBRUDD = new ApiError(0, 'Forbindelsen ble brutt.');
const AVVIST = new ApiError(409, 'Nummeret er tatt.', { error: 'KONFLIKT' });

/** Nettleseren melder endringen til de andre fanene. */
function meld() {
  dispatchEvent(new StorageEvent('storage', { key: noekkelen }));
}
let noekkelen = '';
/** Den andre fanen lagrer utkastet til en ny sak. */
function iDenAndre(beskrivelse: string, idene = IDENE) {
  const annen = nySakUtkast('bruker-a', 'p-1');
  annen.les();
  annen.lagre({ ...idene, utfylling: utfylling(beskrivelse) });
  noekkelen = Object.keys(localStorage).find((n) => n.startsWith('sak:utkast:'))!;
  meld();
}
/** Den andre fanen får svar på sendingen, eller forkaster utkastet. */
function borteIDenAndre() {
  const annen = nySakUtkast('bruker-a', 'p-1');
  annen.les();
  annen.fjern();
  meld();
}
async function sendBrevet() {
  await fireEvent.click(
    await screen.findByRole('button', { name: NYSAK.seBrevet }, { timeout: 4000 })
  );
  await fireEvent.click(await screen.findByRole('checkbox', {}, { timeout: 4000 }));
  await fireEvent.click(screen.getByRole('button', { name: NYSAK.sendTekst }));
}
const proevIgjen = () => screen.findByRole('button', { name: 'Prøv å sende igjen' });
/** Parten sender saken, får et usikkert utfall og åpner skjemaet i en ny fane, som har sin egen `sessionStorage`. */
async function usikkertUtfall() {
  iDenAndre('Teksten som er sendt.');
  send.mockRejectedValueOnce(NETTBRUDD);
  render(NySakSiden);
  await sendBrevet();
  await proevIgjen();
  cleanup();
  sessionStorage.clear();
}

beforeEach(() => {
  localStorage.clear();
  goto.mockClear();
  send.mockReset();
  merkInnlogget('bruker-a');
  page.params = { prosjektId: 'p-1' };
});
afterEach(cleanup);

it('teksten som er rettet etter en avvist sending, står etter en ny lasting', async () => {
  iDenAndre('Teksten som ble avvist.');
  send.mockRejectedValueOnce(AVVIST);
  render(NySakSiden);
  await sendBrevet();
  await screen.findByText(SENDEFEIL.tittel);
  expect(utkastet()).toEqual({ ...IDENE, utfylling: utfylling('Teksten som ble avvist.') });
  iDenAndre('Teksten som er rettet.');
  cleanup();
  render(NySakSiden);
  await tittelen();
  expect(screen.getByDisplayValue('Teksten som er rettet.')).toBeVisible();
  expect(lagret()).toBe('Teksten som er rettet.');
});

it('er en avvist sak sendt fra en annen fane, får den neste nye saken sine egne ID-er', async () => {
  iDenAndre('Teksten som ble avvist.');
  send.mockRejectedValueOnce(AVVIST);
  render(NySakSiden);
  await sendBrevet();
  await screen.findByText(SENDEFEIL.tittel);
  borteIDenAndre();
  iDenAndre('En ny sak.', { sakId: 'sak-2', kommandoId: 'kommando-2' });
  cleanup();
  send.mockResolvedValueOnce({ sakId: 'sak-2' });
  render(NySakSiden);
  await sendBrevet();
  await waitFor(() => expect(send).toHaveBeenCalledTimes(2));
  expect(send).toHaveBeenLastCalledWith(
    'kommando-2',
    expect.objectContaining({ sakId: 'sak-2', utkast: utfylling('En ny sak.') })
  );
  expect(utkastet()).toBeNull();
});

it('er utfallet usikkert, viser en annen fane det samme brevet, og et nytt forsøk sender det uendret', async () => {
  await usikkertUtfall();
  render(NySakSiden);
  expect(await screen.findByText(NYSAK.usikkert.tittel)).toBeVisible();
  expect(screen.queryByLabelText(NYSAK.sakstittel)).toBeNull();
  send.mockResolvedValueOnce({ sakId: 'sak-1' });
  await fireEvent.click(await proevIgjen());
  await waitFor(() => expect(utkastet()).toBeNull());
  expect(send.mock.calls[1]).toEqual(send.mock.calls[0]);
});

// Kilde: samme kommando-ID og samme innhold gir kvitteringen (#418), så serveren lagrer brevet én gang.
it('prøver to faner igjen samtidig, sender begge det samme brevet med de samme ID-ene', async () => {
  await usikkertUtfall();
  const svar: ((s: Awaited<ReturnType<SendNySak>>) => void)[] = [];
  send.mockImplementation(() => new Promise((ok) => svar.push(ok)));
  const [en, to] = [render(NySakSiden), render(NySakSiden)];
  for (const fane of [en, to])
    await fireEvent.click(
      await within(fane.container).findByRole('button', { name: 'Prøv å sende igjen' })
    );
  expect(send).toHaveBeenCalledTimes(3);
  expect(send.mock.calls[1]).toEqual(send.mock.calls[0]);
  expect(send.mock.calls[2]).toEqual(send.mock.calls[0]);
  svar[0]({ sakId: 'sak-1' });
  await waitFor(() => expect(goto).toHaveBeenCalledTimes(1));
  meld();
  svar[1]({ sakId: 'sak-1' });
  await waitFor(() => expect(goto).toHaveBeenCalledTimes(2));
  for (const [, valg] of goto.mock.calls) expect(valg).toEqual({ state: { nySakSendt: true } });
  expect(utkastet()).toBeNull();
});

it('har en annen fane avklart utfallet, går denne til sakslisten', async () => {
  await usikkertUtfall();
  render(NySakSiden);
  await proevIgjen();
  borteIDenAndre();
  await waitFor(() => expect(goto).toHaveBeenCalledWith('/p-1'));
});

// Kilde: vilkår 1 fra orkestratoren 24.12. I saken kan utkastet også leses og forkastes etter en ny lasting.
it('er tilgangen borte, står brevet låst etter et nytt forsøk, og parten kan lese det og forkaste utkastet', async () => {
  await usikkertUtfall();
  render(NySakSiden);
  send.mockRejectedValueOnce(new ApiError(403, 'Ingen tilgang.', { error: 'FORBIDDEN' }));
  await fireEvent.click(await proevIgjen());
  expect(await screen.findByText(SENDEFEIL.ingenTilgang)).toBeVisible();
  expect(screen.getByText(/Teksten som er sendt\./)).toBeVisible();
  expect(utkastet()?.forsok).toBeDefined();
  await fireEvent.click(screen.getByRole('button', { name: SKJEMA.forkast }));
  await fireEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: SKJEMA.forkast })
  );
  expect(utkastet()).toBeNull();
  expect(goto).toHaveBeenCalledWith('/p-1');
});

it('begynner sendingen i en annen fane, går siden til sakslisten', async () => {
  iDenAndre('Teksten.');
  render(NySakSiden);
  await tittelen();
  const annen = nySakUtkast('bruker-a', 'p-1');
  annen.les();
  const x = { ...IDENE, utfylling: utfylling('Teksten.') };
  annen.lagre({ ...x, forsok: { sakId: 'sak-1', utkast: x.utfylling } as never });
  meld();
  await waitFor(() => expect(goto).toHaveBeenCalledWith('/p-1'));
});

it('er utkastet endret i en annen fane før denne har fått beskjed, sendes det ikke', async () => {
  iDenAndre('Teksten.');
  render(NySakSiden);
  await tittelen();
  const annen = nySakUtkast('bruker-a', 'p-1');
  annen.les();
  await fireEvent.click(await screen.findByRole('button', { name: NYSAK.seBrevet }));
  await fireEvent.click(await screen.findByRole('checkbox'));
  annen.lagre({ ...IDENE, utfylling: utfylling('Rettet i den andre fanen.') });
  await fireEvent.click(screen.getByRole('button', { name: NYSAK.sendTekst }));
  await waitFor(() => expect(goto).toHaveBeenCalledWith('/p-1'));
  expect(send).not.toHaveBeenCalled();
  expect(lagret()).toBe('Rettet i den andre fanen.');
});

it('avvises sendingen etter at utkastet er endret i en annen fane, står teksten med grunnen', async () => {
  await usikkertUtfall();
  render(NySakSiden);
  let avvis: (feil: ApiError) => void = () => {};
  send.mockImplementationOnce(() => new Promise((_, nei) => (avvis = nei)));
  await fireEvent.click(await proevIgjen());
  iDenAndre('Rettet i den andre fanen.');
  avvis(AVVIST);
  expect(await screen.findByText(`${AVVIST.message} ${USENDT.annenFane}`)).toBeVisible();
  const teksten = within(screen.getByRole('region', { name: NYSAK.tittel }));
  expect(teksten.getByText('Teksten som er sendt.')).toBeVisible();
  expect(lagret()).toBe('Rettet i den andre fanen.');
  expect(goto).not.toHaveBeenCalled();
});

it('er utkastet lagret her, går siden til sakslisten når det er endret i en annen fane', async () => {
  iDenAndre('Teglforblendingen er pålagt.');
  render(NySakSiden);
  await tittelen();
  iDenAndre('Teglforblendingen er pålagt i møte.');
  await waitFor(() => expect(goto).toHaveBeenCalledWith('/p-1'));
});

it('står teksten på siden når den ikke er lagret, fordi forholdet ikke er valgt', async () => {
  render(NySakSiden);
  await fireEvent.input(await tittelen(), { target: { value: 'Ny port i akse 4' } });
  iDenAndre('Teglforblendingen er pålagt.');
  expect(await screen.findByText(USENDT.annenFane)).toBeVisible();
  const teksten = within(screen.getByRole('region', { name: NYSAK.tittel }));
  expect(teksten.getByText('Ny port i akse 4')).toBeVisible();
  expect(goto).not.toHaveBeenCalled();
});

// Kilde: U-12 i BF-05: et nytt forsøk etter et usikkert utfall gir én sak og ett brev.
it('forkastes utkastet i en annen fane mens svaret går tapt, kan denne fortsatt sende det samme brevet igjen', async () => {
  iDenAndre('Teksten som er sendt.');
  render(NySakSiden);
  let mist: (feil: ApiError) => void = () => {};
  send.mockImplementationOnce(() => new Promise((_, nei) => (mist = nei)));
  await sendBrevet();
  await waitFor(() => expect(send).toHaveBeenCalledOnce());
  borteIDenAndre();
  mist(NETTBRUDD);
  send.mockResolvedValueOnce({ sakId: 'sak-1' });
  await fireEvent.click(await proevIgjen());
  await waitFor(() => expect(send).toHaveBeenCalledTimes(2));
  expect(send.mock.calls[1]).toEqual(send.mock.calls[0]);
});

// Kilde: et utkast fra et eldre skjema viser teksten, som i saken (oppdragsgiver 24.12 i #3465).
it.each([
  [false, USENDT.forklaring(USENDT.aarsak.skjemaet, USENDT.det.brev, false)],
  [
    true,
    `${NYSAK.usikkert.tittel}. ${USENDT.forklaring(USENDT.aarsak.skjemaet, USENDT.det.brev, false)}`,
  ],
])(
  'er skjemaet endret siden utkastet ble lagret, står teksten til parten forkaster det (sendt uten kjent utfall: %s)',
  async (sendt, forklaringen) => {
    if (sendt) await usikkertUtfall();
    else iDenAndre('Teksten som er sendt.');
    localStorage.setItem(
      noekkelen,
      JSON.stringify({ ...JSON.parse(localStorage.getItem(noekkelen)!), format: 0 })
    );
    render(NySakSiden);
    expect(await screen.findByText(forklaringen)).toBeVisible();
    const teksten = within(screen.getByRole('region', { name: NYSAK.tittel }));
    expect(teksten.getAllByText('Teksten som er sendt.')).toHaveLength(1);
    expect(localStorage.getItem(noekkelen)).toContain('Teksten som er sendt.');
    await fireEvent.click(screen.getByRole('button', { name: SKJEMA.forkast }));
    await fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: SKJEMA.forkast })
    );
    expect(localStorage.getItem(noekkelen)).toBeNull();
    expect(goto).toHaveBeenCalledWith('/p-1');
  }
);

// Kilde: «Prosjektgrensen må håndheves ved hvert lesepunkt» i CLAUDE.md. Sperren slipper parten etter 30 sekunder.
it.each([
  ['avvist', AVVIST, false],
  ['usikkert', NETTBRUDD, true],
  ['lagret', null, false],
])(
  'er utfallet %s etter at parten har gått til et annet prosjekt, endres bare utkastet i prosjektet det ble sendt fra',
  async (_utfall, feil, laast) => {
    iDenAndre('Teksten i P1.');
    render(NySakSiden);
    let svar: { ok: (s: { sakId: string }) => void; nei: (f: ApiError) => void };
    send.mockImplementationOnce(() => new Promise((ok, nei) => (svar = { ok, nei })));
    await sendBrevet();
    await waitFor(() => expect(send).toHaveBeenCalledOnce());
    page.params = { prosjektId: 'p-2' };
    cleanup();
    if (feil) svar!.nei(feil);
    else svar!.ok({ sakId: 'sak-1' });
    await new Promise((ferdig) => setTimeout(ferdig));
    expect(nySakUtkast('bruker-a', 'p-2').les()).toBeNull();
    if (feil) {
      expect(utkastet()).toMatchObject({ ...IDENE, utfylling: utfylling('Teksten i P1.') });
      expect(!!utkastet()!.forsok).toBe(laast);
    } else expect(utkastet()).toBeNull();
    expect(goto).not.toHaveBeenCalled();
  }
);
