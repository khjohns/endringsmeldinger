/** Godkjennerens side (BF-56, GFK-U34, GFK-U7), med kjernen i minnet og svarene fra serveren satt i testen. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/svelte';

const api = vi.hoisted(() => ({
  hentKoen: vi.fn(),
  hentPakken: vi.fn(),
  godkjennBrevet: vi.fn(),
  returnerBrevet: vi.fn(),
}));
vi.mock('#lib/api/godkjenning.ts', async (original) => ({ ...(await original()), ...api }));

import { ApiError, NETTFEIL } from '#lib/api/client.ts';
import type { Godkjenningen } from '#lib/api/godkjenning.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import {
  linje,
  medGrunnlag,
  medVederlag,
  MERKING,
  SAK,
} from '#lib/kjernesak/__tests__/provejournal.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { FORHOLDSPUNKTET } from '#kjerne/spor/forhold/tekst.ts';
import type { Journalrad } from '#kjerne/typer.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import Godkjenningsside from '../Godkjenningsside.svelte';

const PAKKE = '00000000-0000-4000-8000-000000000001';
const avslaget = {
  type: 'brev',
  svar: [
    {
      spor: 'forhold',
      gjelder: utledJournal(medGrunnlag, KJERNE).spor.forhold.gjeldendeKrav!.id,
      regelversjon: KJERNE.regler.versjon,
      vurderinger: { resultat: 'avslaatt', grunnlag_varslet_i_tide: true },
      resultat: {},
      utdypninger: { [FORHOLDSPUNKTET]: 'Pålegget var ikke en endring.' },
    },
  ],
};

const pakken = (g: Partial<Godkjenningen> = {}) => ({
  status: g.handling ? 'lukket' : 'aapen',
  godkjenning: {
    pakke_id: PAKKE,
    sak_id: SAK,
    brevtittel: 'Svar',
    saksbehandler: 'Kari Lund',
    godkjenner: 'Ola Berg',
    lagt_fram: '2026-10-17T08:00:00.000Z',
    kommentar: 'Se på begrunnelsen.',
    verdi: { beloep: 0, lag: 'prinsipalt', frister: [], deler: [] },
    handling: null,
    venter_paa_deg: true,
    kan_trekkes: false,
    saken_er_endret: false,
    kommando: avslaget,
    utarbeidet_av: { navn: 'Kari Lund', stilling: 'Prosjektleder' },
    stilling: 'Prosjektsjef',
    ...g,
  },
});

function vis(journal: Journalrad[] = medGrunnlag, kontraktAktiv = true) {
  const kjernesak = lagKjernesak({
    sakId: SAK,
    prosjektId: 'p-1',
    hent: async () => ({
      versjon: journal.at(-1)!.versjon,
      part: 'BH',
      kontrakt_aktiv: kontraktAktiv,
      visning: null as never,
      journal: journal.map(linje),
      leveringsoppdrag: [],
      catenda_lenke: null,
      sakskode: MERKING.sakskode,
      kontraktsforkortelse: 'K201',
      kan_foreslaa_sakskode: false,
      merking: {
        ...MERKING,
        brevhode: {
          prosjektnavn: 'Nye Eksempel skole',
          kontraktsnavn: 'Totalentreprise',
          avsender: { organisasjon: 'Byggherren KF', navn: 'Ola Berg' },
          mottaker: { organisasjon: 'Totalentreprenøren AS', navn: null, stilling: null },
          websak_saksnummer: null,
          kopi: [],
        },
      },
    }),
  });
  render(Godkjenningsside, { kjernesak, prosjektId: 'p-1', pakkeId: PAKKE });
}

const overskrift = (name: string | RegExp) => screen.findByRole('heading', { name });
const knapp = (name: string | RegExp) => screen.getByRole('button', { name });
const GODKJENN = 'Godkjenn og send til totalentreprenøren';
const avvist = (status: number, error: string, message = 'Meldingen fra serveren.') =>
  new ApiError(status, message, { error });

async function godkjennMedBekreftelse() {
  await overskrift('Brev til godkjenning');
  await fireEvent.click(screen.getByRole('checkbox'));
  await fireEvent.click(knapp(GODKJENN));
}

// jsdom har ingen layout å måle panelet med.
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
);

beforeEach(() => {
  for (const f of Object.values(api)) f.mockReset();
  api.hentKoen.mockResolvedValue({ godkjenninger: [], ufullstendig: false });
  api.hentPakken.mockResolvedValue(pakken());
});

describe('brevet hos godkjenneren', () => {
  it('viser brevet med merket og den som har utarbeidet det, og standpunktet i panelet (U-5)', async () => {
    vis();
    await overskrift('Brev til godkjenning');
    const arket = screen.getByRole('article');
    expect(arket).toHaveTextContent('Til godkjenning · ikke sendt');
    expect(arket).toHaveTextContent(/Kari Lund\s*Prosjektleder/);
    expect(arket).toHaveTextContent('Settes ved godkjenning');
    expect(arket).not.toHaveTextContent('Dokumentet er elektronisk godkjent.');
    const panelet = screen.getByRole('region', { name: 'Brev til godkjenning' });
    const standpunktet = panelet.querySelector('h2 + p')!.textContent!.replace(/\s+/g, ' ');
    expect(standpunktet).toMatch(/^Byggherren /);
    expect(arket).toHaveTextContent(standpunktet);
  });

  it('uten bekreftelsen sendes ingenting, og fokus går til den (GFK-U34 punkt 4)', async () => {
    vis();
    await overskrift('Brev til godkjenning');
    await fireEvent.click(knapp(GODKJENN));
    expect(api.godkjennBrevet).not.toHaveBeenCalled();
    expect(await screen.findByText(/^Bekreft fullmakten\./)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('checkbox')).toHaveFocus());
  });

  it('sender brevet med begge underskriverne, fullmakten og stillingen (GFK-U34 punkt 6)', async () => {
    api.godkjennBrevet.mockResolvedValue({ event_id: 'e-9' });
    vis();
    await godkjennMedBekreftelse();
    await overskrift('Brevet er sendt til Totalentreprenøren AS');
    const kropp = api.godkjennBrevet.mock.calls[0]![3];
    expect(kropp.fullmakt).toEqual({ art: 'beloep', beloep: 0 });
    expect(kropp.stilling).toBe('Prosjektsjef');
    expect(
      kropp.brev.blankettramme.underskrift.navn.map((n: { navn: string; stilling: string }) => [
        n.navn,
        n.stilling,
      ])
    ).toEqual([
      ['Kari Lund', 'Prosjektleder'],
      ['Ola Berg', 'Prosjektsjef'],
    ]);
  });

  it('et tidligere brev kan leses, og godkjenningen er borte så lenge (U-6 og U-7)', async () => {
    vis(medVederlag);
    await overskrift('Brev til godkjenning');
    await fireEvent.click(knapp('Påberopelsen i brev 1'));
    await overskrift('Brev 1 er sendt tidligere');
    expect(screen.queryByRole('button', { name: GODKJENN })).toBeNull();
    await fireEvent.click(knapp('Alle 2 brevene i saken'));
    expect(screen.getByRole('heading', { name: 'Andre brev i saken' })).toBeInTheDocument();
    expect(knapp('Påberopelsen i brev 1')).not.toHaveAttribute('aria-current');
    await fireEvent.click(knapp('Tilbake til brevet til godkjenning'));
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Brev til godkjenning' })).toHaveFocus()
    );
    expect(knapp(GODKJENN)).toBeInTheDocument();
  });
});

describe('returen (U-14)', () => {
  const aapne = async () => {
    vis();
    await overskrift('Brev til godkjenning');
    await fireEvent.click(knapp('Returner til Kari Lund'));
  };

  it('krever en grunn, og en kommentar når noe må endres', async () => {
    api.returnerBrevet.mockResolvedValue({ handling: 'returnert' });
    await aapne();
    await fireEvent.click(knapp('Returner brevet'));
    expect(screen.getByText('Velg hvorfor du returnerer.')).toBeInTheDocument();
    await fireEvent.click(screen.getByRole('radio', { name: 'Noe må endres i brevet' }));
    await fireEvent.click(knapp('Returner brevet'));
    expect(screen.getByText('Skriv hva som må endres.')).toBeInTheDocument();
    expect(api.returnerBrevet).not.toHaveBeenCalled();
    await fireEvent.input(screen.getByLabelText(/^Kommentar til/), {
      target: { value: ' Rett datoen. ' },
    });
    await fireEvent.click(knapp('Returner brevet'));
    await overskrift('Brevet er returnert til Kari Lund');
    expect(api.returnerBrevet.mock.calls[0]![3]).toEqual({
      grunn: 'endres',
      kommentar: 'Rett datoen.',
    });
  });

  it('uten fullmakten er kommentaren valgfri', async () => {
    api.returnerBrevet.mockResolvedValue({ handling: 'returnert' });
    vis();
    await overskrift('Brev til godkjenning');
    await fireEvent.click(knapp('Returner brevet hvis du ikke har fullmakten'));
    await fireEvent.click(knapp('Returner brevet'));
    await screen.findByText('Kari Lund må velge en annen godkjenner.');
    expect(api.returnerBrevet.mock.calls[0]![3]).toEqual({ grunn: 'fullmakt', kommentar: null });
  });

  it('et brudd i forbindelsen sier at utfallet er ukjent, og skjemaet står', async () => {
    api.returnerBrevet.mockRejectedValue(new ApiError(0, NETTFEIL));
    await aapne();
    await fireEvent.click(screen.getByRole('radio', { name: /^Jeg har ikke fullmakten/ }));
    await fireEvent.click(knapp('Returner brevet'));
    expect(await screen.findByText(/^Vi vet ikke om brevet ble returnert/)).toBeInTheDocument();
    expect(knapp('Returner brevet')).toBeInTheDocument();
  });
});

describe('når brevet ikke kan godkjennes (U-17)', () => {
  it.each([
    ['endret sak', pakken({ saken_er_endret: true }), 'Brevet kan ikke sendes slik det er'],
    ['en annens brev', pakken({ venter_paa_deg: false }), 'Brevet er ikke til godkjenning hos deg'],
    [
      'tatt tilbake',
      pakken({
        handling: {
          handling: 'trukket',
          av: 'Kari Lund',
          tidspunkt: '2026-10-18T08:00:00.000Z',
          grunn: null,
          kommentar: null,
          fullmakt: null,
          event_id: null,
        },
      }),
      'Brevet er ikke lenger til godkjenning',
    ],
    [
      'tatt tilbake, for en godkjenner i et annet team',
      { status: 'lukket', egen_handling: null },
      'Brevet er ikke lenger til godkjenning',
    ],
    [
      'inaktiv kontrakt',
      { status: 'kontrakt_inaktiv', egen_handling: null },
      'Kontrakten er inaktiv',
    ],
  ])('%s: siden sier hva som er skjedd, uten knappen for godkjenning', async (_, svar, tittel) => {
    api.hentPakken.mockResolvedValue(svar);
    vis();
    await overskrift(tittel);
    expect(screen.queryByRole('button', { name: GODKJENN })).toBeNull();
    expect(screen.getByRole('link', { name: 'Åpne saken' })).toBeInTheDocument();
  });

  it('uten tilgang sier siden hvem som kan godkjenne', async () => {
    api.hentPakken.mockRejectedValue(avvist(403, 'FORBIDDEN'));
    vis();
    await overskrift('Du kan ikke åpne dette brevet');
  });

  it('saken blir endret mens godkjenneren leser: brevet er ikke sendt, og siden sier hvorfor (GFK-U7)', async () => {
    api.godkjennBrevet.mockRejectedValue(avvist(409, 'SAKEN_ER_ENDRET'));
    vis();
    await overskrift('Brev til godkjenning');
    api.hentPakken.mockResolvedValue(pakken({ saken_er_endret: true }));
    await godkjennMedBekreftelse();
    await overskrift('Brevet kan ikke sendes slik det er');
  });

  it('endres fullmakten, står den nye med den gamle, og bekreftelsen må gis på nytt (GFK-U43)', async () => {
    api.godkjennBrevet.mockRejectedValue(avvist(409, 'FULLMAKTEN_ER_ENDRET'));
    vis();
    await overskrift('Brev til godkjenning');
    api.hentPakken.mockResolvedValue(
      pakken({ verdi: { beloep: null, lag: 'prinsipalt', frister: [], deler: [] } })
    );
    await godkjennMedBekreftelse();
    await overskrift(/^Du må ha\s*Endret/);
    expect(screen.getByText(/^Før 0/)).toBeInTheDocument();
    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });
});

it('feiler lesingen etter at fullmakten er endret, står ikke den gamle bekreftelsen når den prøves på nytt (GFK-U43)', async () => {
  api.godkjennBrevet.mockRejectedValue(avvist(409, 'FULLMAKTEN_ER_ENDRET'));
  vis();
  await overskrift('Brev til godkjenning');
  api.hentPakken.mockRejectedValueOnce(new ApiError(0, NETTFEIL));
  await godkjennMedBekreftelse();
  await fireEvent.click(await screen.findByRole('button', { name: 'Prøv igjen' }));
  await overskrift('Brev til godkjenning');
  expect(screen.getByRole('checkbox')).not.toBeChecked();
  expect(screen.getByText(/^Før 0/)).toBeInTheDocument();
});

describe('et ukjent utfall (U-20)', () => {
  it('eneste handling er å kontrollere, og brevet kan godkjennes igjen når det ikke er sendt', async () => {
    api.godkjennBrevet.mockRejectedValue(new ApiError(0, NETTFEIL));
    vis();
    await godkjennMedBekreftelse();
    await overskrift('Vi vet ikke om brevet er sendt');
    expect(screen.queryByRole('button', { name: GODKJENN })).toBeNull();
    await fireEvent.click(knapp('Kontroller om brevet er sendt'));
    expect(
      await screen.findByText(/^Brevet er ikke sendt\. Vi har kontrollert/)
    ).toBeInTheDocument();
    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });

  it('er brevet sendt, sier siden det', async () => {
    api.godkjennBrevet.mockRejectedValue(new ApiError(0, NETTFEIL));
    vis();
    await godkjennMedBekreftelse();
    await overskrift('Vi vet ikke om brevet er sendt');
    api.hentPakken.mockResolvedValue({
      status: 'lukket',
      egen_handling: {
        handling: 'godkjent',
        av: 'u-1',
        tidspunkt: '2026-10-18T08:00:00.000Z',
        grunn: null,
        kommentar: null,
        fullmakt: { art: 'beloep', beloep: 0 },
        event_id: 'e-9',
      },
    });
    await fireEvent.click(knapp('Kontroller om brevet er sendt'));
    await overskrift('Brevet er sendt');
    expect(screen.queryByText(/u-1/)).toBeNull();
  });
});
