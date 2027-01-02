/**
 * Siden for en ny endringsordre: byggherren blir på siden til serveren har svart, og den samme
 * endringsordren blir ikke sendt to ganger etter et ukjent utfall. Kildene er svaret 2.1.2027 (8 A i
 * #3670) og punkt 2 i #3745.
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ApiError, NETTFEIL } from '#lib/api/client.ts';
import type { SakIProsjektet } from '#lib/kjernesak/endringsordre.ts';
import { DEMOMERKING } from '#lib/kjernesak/demosak.ts';
import { PAABEROPELSE, sak } from '#kjerne/tester/brevsak.ts';
import {
  aksepten,
  bestridelsen,
  endringsordren,
  fristkravet,
  fristpost,
  kjoert,
  svaret,
} from '#kjerne/tester/postforloep.ts';
import { lagretTekst, merkInnlogget, UTKASTFORMAT } from '../lagredeutkast';
import { ENDRINGSORDREN, SENDEFEIL, SKJEMA, USENDT } from '../tekster';

const { goto, send, navigasjon } = vi.hoisted(() => ({
  goto: vi.fn(),
  send: vi.fn(),
  navigasjon: { foer: (() => {}) as (n: object) => void },
}));
const KOE_18 = { kode: 'koe', loepenummer: 18 } as const;
function koeSaken(): SakIProsjektet {
  const s = sak(undefined, KOE_18);
  s.send('TE', PAABEROPELSE);
  return {
    sakId: 'koe-a',
    tittel: 'Endret fundamentering',
    sakskode: KOE_18,
    versjon: s.journal.length,
    journal: s.journal.map((r) => ({ ...r, sak_id: 'koe-a' })),
  };
}
/** Saker en test legger til i prosjektet, etter ID-en siden leser dem med. */
const sakene = new Map<string, SakIProsjektet>();
vi.mock('$app/state', async () => {
  const { reaktiv } = await import('./reaktiv.svelte.ts');
  return {
    page: reaktiv({
      params: { prosjektId: 'p-1' },
      url: new URL('http://lokal/p-1/endringsordre'),
      state: {},
      data: { user: { id: 'bruker-a' } },
    }),
  };
});
vi.mock('$app/navigation', () => ({
  goto,
  beforeNavigate: (f: (n: object) => void) => (navigasjon.foer = f),
}));
vi.mock('$app/paths', () => ({ resolve: () => '/p-1' }));
vi.mock('#lib/queries/caseList.ts', () => ({
  createCaseListQuery: () => ({
    data: {
      saker: [
        {
          sak_id: 'koe-a',
          sakstype: 'krav_om_endringsordre',
          sakstittel: 'Endret fundamentering',
          ...KOE_18,
          forstaatt: true,
        },
      ],
    },
  }),
}));
vi.mock('#lib/kjernesak/endringsordre.ts', async (original) => ({
  ...(await original<object>()),
  lesSakIProsjektet: async (id: string) => sakene.get(id) ?? koeSaken(),
}));
vi.mock('#lib/api/kjerne.ts', async (original) => ({
  ...(await original<object>()),
  hentSaksmerkingForNySak: async () => ({
    ...DEMOMERKING,
    sakskode: { kode: 'eo', loepenummer: 3 },
  }),
  utstedEndringsordre: (_prosjekt: string, kommandoId: string) => (eo: object) =>
    send(kommandoId, eo),
}));
const Siden = (await import('../../../../routes/[prosjektId]/endringsordre/+page.svelte')).default;

const NETTBRUDD = new ApiError(0, NETTFEIL);
const beskrivelsen = () => screen.findByLabelText('Beskrivelse av endringen');
const trykk = async (navn: string | RegExp) =>
  fireEvent.click(await screen.findByRole('button', { name: navn }));
const proevIgjen = () => screen.findByRole('button', { name: 'Prøv å sende igjen' });
const lagret = () => Object.keys(localStorage).filter((n) => n.startsWith('sak:utkast:'));

async function fyllUtOgSend(tittel = 'Flytting av teknisk rom', iPosten = async () => {}) {
  await trykk('Legg til sak');
  await trykk(/KOE-0?18/);
  await screen.findByRole('button', { name: /^Fjern KOE-/ });
  await fireEvent.input(screen.getByLabelText('Tittel'), { target: { value: tittel } });
  await fireEvent.input(await beskrivelsen(), { target: { value: 'Rommet flyttes til plan 2.' } });
  await iPosten();
  await trykk('Se brevet før sending');
  await fireEvent.click(await screen.findByRole('checkbox', { name: /^Jeg har kontrollert/ }));
  await trykk(ENDRINGSORDREN.sendTekst);
}
/** Byggherren prøver å gå til en annen side. */
function stoppes() {
  const cancel = vi.fn();
  navigasjon.foer({ type: 'link', shallow: false, willUnload: false, cancel });
  return cancel.mock.calls.length > 0;
}
async function lastPaaNytt() {
  cleanup();
  render(Siden);
}

beforeEach(() => {
  localStorage.clear();
  sakene.clear();
  goto.mockClear();
  send.mockReset();
  merkInnlogget('bruker-a');
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it('etter et ukjent utfall og en ny lasting står det samme brevet, og et nytt forsøk sender det uendret med den samme ID-en', async () => {
  send.mockRejectedValueOnce(NETTBRUDD);
  render(Siden);
  await fyllUtOgSend();
  await proevIgjen();
  await lastPaaNytt();
  expect(await screen.findByText(ENDRINGSORDREN.usikkert.tittel)).toBeVisible();
  expect(screen.getByText('Rommet flyttes til plan 2.')).toBeVisible();
  expect(screen.getByText(/KOE-0?18 stenges/)).toBeVisible();
  send.mockResolvedValueOnce({ sakId: 'eo-1' });
  await fireEvent.click(await proevIgjen());
  await waitFor(() => expect(goto).toHaveBeenCalled());
  expect(send.mock.calls[1]).toEqual(send.mock.calls[0]);
  expect(lagret()).toEqual([]);
});

it('blir byggherren på siden til serveren har svart, og kan gå videre når det ikke kommer noe svar på 30 sekunder', async () => {
  send.mockImplementation(() => new Promise(() => {}));
  render(Siden);
  await beskrivelsen();
  expect(stoppes()).toBe(false);
  vi.useFakeTimers({ shouldAdvanceTime: true });
  await fyllUtOgSend();
  await vi.advanceTimersByTimeAsync(29_000);
  expect(stoppes()).toBe(true);
  await vi.advanceTimersByTimeAsync(1_500);
  expect(screen.getByText(ENDRINGSORDREN.usikkert.tittel)).toBeVisible();
  expect(stoppes()).toBe(false);
});

it('avvises forsøket etter en ny lasting, går byggherren tilbake til skjemaet med det som var fylt ut', async () => {
  send.mockRejectedValueOnce(NETTBRUDD);
  render(Siden);
  await fyllUtOgSend();
  await proevIgjen();
  await lastPaaNytt();
  send.mockRejectedValueOnce(new ApiError(409, 'Saken er endret.', { error: 'VERSJONSKONFLIKT' }));
  await fireEvent.click(await proevIgjen());
  expect(await screen.findByText(SENDEFEIL.tittel)).toBeVisible();
  expect(lagret()).toEqual([]);
  await trykk(/^Tilbake til/);
  expect(await beskrivelsen()).toHaveValue('Rommet flyttes til plan 2.');
  expect(screen.getByLabelText('Tittel')).toHaveValue('Flytting av teknisk rom');
  expect(screen.getByRole('button', { name: /^Fjern KOE-/ })).toBeVisible();
});

it('står dagene skjemaet fylte ut og dagene byggherren skrev, når forsøket avvises etter en ny lasting (EO-U52, EO-U84)', async () => {
  const forloepet = await kjoert([
    endringsordren(1, [], {
      poster: [
        {
          ...fristpost('F1', 1, 1),
          frister: [
            { frist_id: 1, dager: 20 },
            { frist_id: 2, dager: 5 },
          ],
        },
      ],
    }),
    bestridelsen(2, 1, ['F1']),
    fristkravet(2, [], 'K2-f', { frister: [{ frist_id: 1, dager: 40 }] }),
    svaret(2, [30]),
    aksepten(2, 'S2-f'),
  ]);
  for (const [navn, kode] of [
    ['KOE-2', 'koe'],
    ['EO-1', 'eo'],
  ] as const) {
    const bane = forloepet.sak(navn);
    const journal = await bane.journal();
    const lest: SakIProsjektet = {
      sakId: bane.sakId,
      tittel: navn,
      sakskode: { kode, loepenummer: kode === 'koe' ? 18 : 1 },
      versjon: journal.at(-1)!.versjon,
      journal,
    };
    sakene.set(kode === 'koe' ? 'koe-a' : bane.sakId, lest);
  }
  const dagene = async () => {
    await trykk(/^(Fyll ut|Endre) F1/);
    return screen.getAllByRole<HTMLInputElement>('textbox', { name: /^[23] / });
  };
  const verdiene = async () => (await dagene()).map((f) => f.value);

  send.mockRejectedValueOnce(NETTBRUDD);
  render(Siden);
  await fyllUtOgSend(undefined, async () => {
    const felt = await dagene();
    expect(felt.map((f) => f.value)).toEqual(['30', '5']);
    await fireEvent.input(felt[1]!, { target: { value: '7' } });
    await trykk('Ferdig');
  });
  await proevIgjen();
  await lastPaaNytt();
  send.mockRejectedValueOnce(new ApiError(409, 'Saken er endret.', { error: 'VERSJONSKONFLIKT' }));
  await fireEvent.click(await proevIgjen());
  await screen.findByText(SENDEFEIL.tittel);
  expect(send.mock.calls[1]).toEqual(send.mock.calls[0]);
  expect(send.mock.calls[1]![1].kommando.poster[0].frister).toEqual([
    { frist_id: 1, dager: 30 },
    { frist_id: 2, dager: 7 },
  ]);
  await trykk(/^Tilbake til/);
  expect(await verdiene()).toEqual(['30', '7']);
});

it('står forsøket med ukjent utfall når en annen endringsordre sendes i en annen fane', async () => {
  const en = render(Siden);
  send.mockRejectedValueOnce(NETTBRUDD);
  await fyllUtOgSend('Den første');
  await proevIgjen();
  en.unmount();
  const [id] = lagret();
  const forsoeket = localStorage.getItem(id!)!;
  localStorage.clear();
  merkInnlogget('bruker-a');
  render(Siden);
  await beskrivelsen();
  // Den andre fanen får et ukjent utfall mens skjemaet står åpent her.
  localStorage.setItem(id!, forsoeket);
  send.mockRejectedValueOnce(NETTBRUDD);
  await fyllUtOgSend('Den andre');
  await proevIgjen();
  expect(lagret()).toHaveLength(2);
  send.mockResolvedValueOnce({ sakId: 'eo-2' });
  await fireEvent.click(await proevIgjen());
  await waitFor(() => expect(lagret()).toEqual([id]));
});

it('står det nyere forsøket når en fane med det eldre forkaster sitt', async () => {
  send.mockRejectedValueOnce(NETTBRUDD);
  render(Siden);
  await fyllUtOgSend();
  await proevIgjen();
  await lastPaaNytt();
  await proevIgjen();
  const [id] = lagret();
  const innholdet = JSON.parse(localStorage.getItem(id!)!).utkast;
  innholdet.forsoek.kommando.beskrivelse = 'Rettet i den andre fanen.';
  localStorage.setItem(id!, lagretTekst(innholdet));
  await trykk(SKJEMA.forkast);
  await fireEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: SKJEMA.forkast })
  );
  expect(localStorage.getItem(id!)).toContain('Rettet i den andre fanen.');
});

it('vises teksten når forsøket er lagret i en eldre form, og den kan forkastes', async () => {
  send.mockRejectedValueOnce(NETTBRUDD);
  render(Siden);
  await fyllUtOgSend();
  await proevIgjen();
  const [id] = lagret();
  const innholdet = JSON.parse(localStorage.getItem(id!)!);
  localStorage.setItem(
    id!,
    JSON.stringify({ ...JSON.parse(lagretTekst(innholdet.utkast)), format: UTKASTFORMAT - 1 })
  );
  await lastPaaNytt();
  expect(await screen.findByText(new RegExp(ENDRINGSORDREN.usikkert.tittel))).toBeVisible();
  expect(screen.getByText('Rommet flyttes til plan 2.')).toBeVisible();
  await trykk(SKJEMA.forkast);
  expect(screen.getByText(USENDT.forkast)).toBeVisible();
  await fireEvent.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: SKJEMA.forkast })
  );
  expect(lagret()).toEqual([]);
});
