/**
 * En ny sak som kommer fra en annen (GR-U40 punkt 9 og 10, VS-U146 punkt 20 og OV-U151, #3671):
 * valget i skjemaet og «Knyttet til» i begge sakene.
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type KnyttetSak, nySakKropp } from '#lib/api/kjerne.ts';
import { DEMOMERKING } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { MERKING, SAK, linje, medGrunnlag } from '#lib/kjernesak/__tests__/provejournal.ts';
import type { Kandidat } from '../endringsordre';
import type { SendNySak, Utfylling } from '../nysak';
import NySak from '../NySak.svelte';
import Vardensak from '../Vardensak.svelte';

afterEach(cleanup);

const AVSLUTTET: Kandidat = {
  sakId: 'sak-21',
  tittel: 'Endret trasé for drensledningen',
  sakskode: { kode: 'koe', loepenummer: 21 },
};
const UTEN_NUMMER: Kandidat = { sakId: 'sak-uten', tittel: 'Uten brev', sakskode: null };
const UTFYLLING: Utfylling = {
  forhold: { gruppe: 'ENDRING', kode: 'IRREG' },
  tittel: 'Teglforblending på fasaden',
  beskrivelse: 'Byggherren påla teglforblending i stedet for platekledning.',
  dato: '2026-09-15',
  endringsordre: '',
  vedlegg: [],
};

describe('saken den nye kommer fra, i skjemaet', () => {
  const felt = () =>
    screen.queryByRole<HTMLSelectElement>('combobox', {
      name: /^Saken den nye kommer fra/,
    });
  function aapne(kandidater: Kandidat[] = [AVSLUTTET, UTEN_NUMMER], utkast = UTFYLLING) {
    const send = vi.fn<SendNySak>(async () => ({ sakId: 'ny-sak' }));
    const onendret = vi.fn<(u: Utfylling) => void>();
    render(NySak, {
      sakId: 'ny-sak',
      send,
      hentMerking: async () => DEMOMERKING,
      vedleggForNySak: { lastOpp: vi.fn(), slett: vi.fn() },
      kandidater,
      utkast,
      onavbrutt: vi.fn(),
      onendret,
    });
    return { send, onendret };
  }
  const velg = (value: string) => fireEvent.change(felt()!, { target: { value } });
  async function tilBrevet() {
    await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
    return screen.findByRole('checkbox', { name: 'Jeg har kontrollert brevet' });
  }
  async function sendBrevet() {
    await fireEvent.click(
      screen.queryByRole('checkbox', { name: 'Jeg har kontrollert brevet' }) ?? (await tilBrevet())
    );
    await fireEvent.click(screen.getByRole('button', { name: 'Send til byggherren' }));
  }
  const kroppen = (send: ReturnType<typeof aapne>['send']) =>
    nySakKropp(send.mock.calls[0]![0], 'kommando-1');

  it('er frivillig, og ingen sak er valgt på forhånd', async () => {
    const { send } = aapne();
    expect(felt()).toHaveValue('');
    expect(felt()).not.toBeRequired();
    expect([...felt()!.options].map((o) => o.text)).toEqual([
      'Ingen sak valgt',
      'KOE-21 · Endret trasé for drensledningen',
      'Uten brev',
    ]);
    await sendBrevet();
    expect(kroppen(send)).not.toHaveProperty('opprettet_fra_sak');
  });

  it('sender den valgte saken, og brevet nevner den ikke', async () => {
    const { send, onendret } = aapne();
    await velg('sak-21');
    expect(
      screen.getByText(/^Det som er krevd, svart og godtatt i KOE-21, står som før\./)
    ).toBeVisible();
    expect(onendret.mock.lastCall![0]).toMatchObject({ fraSak: 'sak-21' });
    await tilBrevet();
    expect(screen.getByText('Den nye saken og KOE-21 viser til hverandre.')).toBeVisible();
    expect(screen.getByTestId('laast-tekst')).not.toHaveTextContent('KOE-21');
    await sendBrevet();
    expect(kroppen(send)).toMatchObject({ opprettet_fra_sak: 'sak-21' });
  });

  it('kan velges bort igjen', async () => {
    const { send } = aapne();
    await velg('sak-21');
    await velg('');
    expect(screen.queryByText(/^Det som er krevd, svart og godtatt/)).toBeNull();
    await sendBrevet();
    expect(kroppen(send)).not.toHaveProperty('opprettet_fra_sak');
  });

  it('står valgt når utkastet åpnes igjen', () => {
    aapne(undefined, { ...UTFYLLING, fraSak: 'sak-21' });
    expect(felt()).toHaveValue('sak-21');
  });

  it('sender ikke en sak fra utkastet som ikke kan velges lenger', async () => {
    const { send } = aapne([UTEN_NUMMER], { ...UTFYLLING, fraSak: 'sak-21' });
    expect(felt()).toHaveValue('');
    await sendBrevet();
    expect(kroppen(send)).not.toHaveProperty('opprettet_fra_sak');
  });

  it('vises ikke når prosjektet ikke har en KOE-sak', () => {
    aapne([]);
    expect(felt()).toBeNull();
  });
});

describe('«Knyttet til» i saken', () => {
  const knyttet = (sak_id: string, loepenummer: number, endring: Partial<KnyttetSak> = {}) => ({
    sak_id,
    sakskode: { kode: 'koe' as const, loepenummer },
    sakstittel: `Sak ${loepenummer}`,
    forstaatt: true,
    avslutning: null,
    ...endring,
  });
  async function aapne(saker: { opprettet_fra?: KnyttetSak | null; nye_saker?: KnyttetSak[] }) {
    const kjernesak = lagKjernesak({
      sakId: SAK,
      prosjektId: 'p-1',
      part: 'BH',
      hent: async () => ({
        versjon: medGrunnlag.at(-1)!.versjon,
        part: 'BH',
        visning: null as never,
        journal: medGrunnlag.map(linje),
        leveringsoppdrag: [],
        catenda_lenke: null,
        sakskode: null,
        kontraktsforkortelse: null,
        kan_foreslaa_sakskode: false,
        merking: MERKING,
        ...saker,
      }),
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, sakslenke: (id: string) => `/p-1/${id}` });
  }
  const lenkene = () =>
    within(screen.getByRole('region', { name: 'Knyttet til' }))
      .getAllByRole('link')
      .map((a) => [
        a.getAttribute('href'),
        [...a.children].map((e) => e.textContent!.replaceAll('\u00a0', ' ')),
      ]);

  it.each([
    ['trukket', 'paaberopelsen_trukket', 'Totalentreprenøren trakk påberopelsen 5. november 2026'],
    [
      'godtatt avslag',
      'avslaget_paa_forholdet_godtatt',
      'Totalentreprenøren godtok avslaget på forholdet 5. november 2026',
    ],
  ] as const)('den nye viser den gamle med datoen: %s', async (_, betegnelse, tekst) => {
    await aapne({
      opprettet_fra: knyttet('gammel', 17, { avslutning: { betegnelse, dato: '2026-11-05' } }),
    });
    expect(lenkene()).toEqual([
      ['/p-1/gammel', ['KOE-17', 'Sak 17', 'Denne saken ble opprettet fra KOE-17', tekst]],
    ]);
  });

  it('den nye sier ikke noe om påberopelsen når den gamle ikke er avsluttet', async () => {
    await aapne({ opprettet_fra: knyttet('gammel', 17) });
    expect(lenkene()).toEqual([
      ['/p-1/gammel', ['KOE-17', 'Sak 17', 'Denne saken ble opprettet fra KOE-17']],
    ]);
  });

  it('en gammel sak som ikke er forstått, ser ikke ut som en åpen sak', async () => {
    await aapne({
      opprettet_fra: knyttet('gammel', 17, { forstaatt: false, sakskode: null, sakstittel: null }),
    });
    expect(lenkene()).toEqual([
      [
        '/p-1/gammel',
        [
          'Uten tittel',
          'Denne saken ble opprettet fra «Uten tittel»',
          'Saken har en hendelse som ikke kan leses, så det vises ikke om den er avsluttet',
        ],
      ],
    ]);
  });

  it('den gamle viser alle de nye i rekkefølgen fra serveren', async () => {
    await aapne({ nye_saker: [knyttet('ny-b', 19), knyttet('ny-a', 18)] });
    expect(lenkene()).toEqual([
      ['/p-1/ny-b', ['KOE-19', 'Sak 19', 'Opprettet fra denne saken']],
      ['/p-1/ny-a', ['KOE-18', 'Sak 18', 'Opprettet fra denne saken']],
    ]);
  });

  it('vises ikke når saken ikke er knyttet til en annen', async () => {
    await aapne({ opprettet_fra: null, nye_saker: [] });
    expect(screen.queryByRole('region', { name: 'Knyttet til' })).toBeNull();
  });
});
