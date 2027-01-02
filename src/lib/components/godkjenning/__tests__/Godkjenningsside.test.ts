/** Godkjennerens side (BF-56, GFK-U34, GFK-U7), med kjernen i minnet og svarene fra serveren satt i testen. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';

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
  medSvar,
  medVederlag,
  MERKING,
  SAK,
  skrevet,
} from '#lib/kjernesak/__tests__/provejournal.ts';
import { brevfeltene, brevTilGodkjenning, harTekst } from '#lib/kjernesak/brevtekst.ts';
import type { ForhaandsvistBrev } from '#kjerne/kommandoer/kommando.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { FORBEHOLDET } from '#kjerne/format/brevet.ts';
import { regnUtSvar } from '#kjerne/frosset/utregning.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { FORHOLDSPUNKTET } from '#kjerne/spor/forhold/tekst.ts';
import type { Journalrad, Spor } from '#kjerne/typer.ts';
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

const BREVHODE = {
  prosjektnavn: 'Nye Eksempel skole',
  kontraktsnavn: 'Totalentreprise',
  avsender: { organisasjon: 'Byggherren KF', navn: 'Ola Berg' },
  mottaker: { organisasjon: 'Totalentreprenøren AS', navn: null, stilling: null },
  websak_saksnummer: null,
  kopi: [],
};

/** Brevet saksbehandleren la fram for `godkjenner`. */
function lagtFram(
  godkjenner: string,
  kommando: Record<string, unknown> = avslaget,
  journal = medGrunnlag
): ForhaandsvistBrev {
  const brev = brevTilGodkjenning(
    kommando,
    SAK,
    { ...MERKING, brevhode: BREVHODE },
    journal,
    KJERNE,
    { utarbeidetAv: { navn: 'Kari Lund', stilling: 'Prosjektleder' }, stilling: null, godkjenner }
  );
  if (!harTekst(brev)) throw new Error(`Brevet ble ikke laget: ${JSON.stringify(brev)}`);
  return brevfeltene(brev);
}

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
    verdi: { beloep: 0, frister: [], deler: [] },
    beloep_lagt_fram: g.verdi?.beloep ?? 0,
    handling: null,
    venter_paa_deg: true,
    kan_trekkes: false,
    kravendring: null,
    brev: g.handling ? null : lagtFram(g.godkjenner ?? 'Ola Berg'),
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
        brevhode: BREVHODE,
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

  const medFrist = skrevet(medGrunnlag, 'TE', {
    type: 'krav',
    spor: 'frist',
    innhold: { frister: [{ navn: 'Sluttfristen', dager: 10 }] },
    utdypning: 'Pelingen tar to uker lenger.',
  });
  const krav = (journal: Journalrad[], spor: Spor) =>
    utledJournal(journal, KJERNE).spor[spor].gjeldendeKrav!;
  const VALGENE =
    'Valgene i svaret avgjør om det stemmer med kravet, også når svaret har et forbehold.';
  it.each<[Spor, Journalrad[], Record<string, unknown>, string[]]>([
    [
      'forhold',
      medGrunnlag,
      { resultat: 'godkjent', grunnlag_varslet_i_tide: true },
      [
        'Svaret er en endringsordre.',
        'Valgene i svaret avgjør om det stemmer med påberopelsen, også når svaret har et forbehold. Kravene om vederlag og frist står for seg.',
      ],
    ],
    [
      'vederlag',
      medSvar,
      {
        kravposter: [
          {
            gjelder: kravposterI(krav(medSvar, 'vederlag'))[0]!.id,
            vurdering: 'godkjent',
            aksepterer: true,
          },
        ],
      },
      [
        VALGENE,
        'Svaret samsvarer med totalentreprenørens krav om vederlagsjustering. Totalentreprenøren trenger ikke å godta svaret.',
      ],
    ],
    [
      'frist',
      medFrist,
      {
        frist_varsel_ok: true,
        spesifisert_krav_ok: true,
        vilkar_oppfylt: true,
        frister: [{ dager: 10 }],
      },
      [
        VALGENE,
        'Svaret samsvarer med totalentreprenørens krav om fristforlengelse. Totalentreprenøren trenger ikke å godta svaret.',
        expect.stringMatching(/^Det er ikke registrert svar på påberopelsen\./),
      ],
    ],
  ])(
    'svaret på %s med et forbehold sier hva det gjør, før godkjenneren sender det (KA-U87)',
    async (spor, journal, vurderinger, setningene) => {
      const kommando = {
        type: 'brev',
        svar: [
          {
            spor,
            gjelder: krav(journal, spor).id,
            regelversjon: KJERNE.regler.versjon,
            vurderinger,
            resultat: regnUtSvar(
              spor,
              vurderinger,
              { krav: krav(journal, spor), paaberopelse: krav(journal, 'forhold') },
              KJERNE.regler
            ),
            utdypninger: { [FORBEHOLDET]: 'Forutsatt at tegningene leveres.' },
          },
        ],
      };
      api.hentPakken.mockResolvedValue(
        pakken({ kommando, brev: lagtFram('Ola Berg', kommando, journal) })
      );
      vis(journal);
      const delen = (await overskrift('Når brevet er sendt')).parentElement!;
      expect(knapp(GODKJENN)).toBeVisible();
      expect([...delen.querySelectorAll('p')].map((p) => p.textContent)).toEqual(setningene);
    }
  );

  const virkningeneAv = async (journal: Journalrad[], svar: [Spor, Record<string, unknown>][]) => {
    const kommando = {
      type: 'brev',
      svar: svar.map(([spor, vurderinger]) => ({
        spor,
        gjelder: krav(journal, spor).id,
        regelversjon: KJERNE.regler.versjon,
        vurderinger,
        resultat: regnUtSvar(
          spor,
          vurderinger,
          { krav: krav(journal, spor), paaberopelse: krav(journal, 'forhold') },
          KJERNE.regler
        ),
        ...(spor === 'vederlag' ? {} : { utdypninger: { [PUNKTET[spor]]: 'Begrunnelsen.' } }),
      })),
    };
    api.hentPakken.mockResolvedValue(
      pakken({ kommando, brev: lagtFram('Ola Berg', kommando, journal) })
    );
    vis(journal);
    const delen = (await overskrift('Når brevet er sendt')).parentElement!;
    return [...delen.querySelectorAll('p')].map((p) => p.textContent!);
  };
  const PUNKTET = { forhold: FORHOLDSPUNKTET, frist: '33.4' };

  it('mener byggherren at fristvarselet mangler, sier siden ikke at det kom for sent (VS-U146 punkt 12)', async () => {
    const setningene = await virkningeneAv(medFrist, [
      [
        'frist',
        {
          frist_varsel_ok: false,
          mener_om_varselet: 'mangler',
          spesifisert_krav_ok: true,
          vilkar_oppfylt: true,
          frister: [{ dager: 10 }],
        },
      ],
    ]);
    expect(setningene).toContain(
      'Totalentreprenørens aksept omfatter hele svaret, også at varselet mangler.'
    );
    expect(setningene.join(' ')).not.toContain('kom for sent');
  });

  it('svarer brevet også på forholdet, sier siden ikke at svaret på det mangler (GR-U34)', async () => {
    const setningene = await virkningeneAv(medVederlag, [
      ['forhold', { resultat: 'avslaatt', grunnlag_varslet_i_tide: true }],
      [
        'vederlag',
        {
          kravposter: [
            {
              gjelder: kravposterI(krav(medVederlag, 'vederlag'))[0]!.id,
              vurdering: 'godkjent',
              aksepterer: true,
            },
          ],
        },
      ],
    ]);
    expect(setningene).toContain(VALGENE);
    expect(setningene.join(' ')).not.toContain('Det er ikke registrert svar på påberopelsen');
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
    api.godkjennBrevet.mockResolvedValue({
      event_id: 'e-9',
      fullmakt: { art: 'beloep', beloep: 0 },
    });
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

describe('brevet hos de andre på byggherrens side (GFK-U48)', () => {
  const hosOla = (g: Partial<Godkjenningen> = {}) =>
    pakken({ venter_paa_deg: false, kan_trekkes: true, stilling: null, ...g });

  it.each([true, false])(
    'viser brevet, verdien og kommentaren, uten å kunne godkjenne eller returnere (aktiv kontrakt: %s)',
    async (aktiv) => {
      api.hentPakken.mockResolvedValue(
        hosOla({
          godkjenner: 'Nina Solli',
          verdi: {
            beloep: 3000,
            frister: [],
            deler: [{ spor: 'vederlag', kilde: 'svaret', beloep: 3000, ukjent: null }],
          },
        })
      );
      vis(medVederlag, aktiv);
      await overskrift('Brev til godkjenning');
      expect(screen.getByText('Brevet venter på godkjenning fra Nina Solli.')).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Kommentar fra Kari Lund' })).toBeInTheDocument();
      expect(screen.getByText('Se på begrunnelsen.')).toBeInTheDocument();
      await overskrift('Godkjenneren må ha fullmakt til');
      expect(screen.getByText(/^3\s000\skr$/)).toBeInTheDocument();
      // Underskriften er godkjennerens, ikke den som leser (Ola Berg er innlogget).
      expect(screen.getByRole('article')).toHaveTextContent('Nina Solli');
      expect(screen.getByRole('article')).not.toHaveTextContent('Ola Berg');

      expect(screen.queryByRole('button', { name: /Godkjenn|Returner/ })).toBeNull();
      expect(screen.queryByRole('checkbox')).toBeNull();
      expect(screen.queryByRole('textbox')).toBeNull();
      expect(screen.queryByText(/^Når du godkjenner$/)).toBeNull();
      expect(screen.getByRole('link', { name: 'Tilbake til saken' })).toBeInTheDocument();
      expect(screen.getByRole('main')).not.toHaveTextContent(/\bdu\b/i);
    }
  );

  it('er kravet endret, sier siden at brevet må tas tilbake, og viser det med verdien og kommentaren (GFK-U7, GFK-U48)', async () => {
    api.hentPakken.mockResolvedValue(
      hosOla({
        kravendring: { spor: 'forhold', varsel: false, hva: 'endret' },
        godkjenner: 'Nina Solli',
      })
    );
    vis();
    await overskrift('Brevet kan ikke sendes slik det er');
    expect(
      screen.getByText(/^Totalentreprenøren har endret påberopelsen etter at Kari Lund la fram/)
    ).toBeInTheDocument();
    expect(screen.getByText(/^Ta brevet tilbake, se over endringen/)).toBeInTheDocument();
    expect(screen.queryByText(/Du trenger ikke gjøre noe/)).toBeNull();
    expect(screen.getByRole('article')).toHaveTextContent('Pålegget var ikke en endring.');
    expect(screen.getByText('Se på begrunnelsen.')).toBeInTheDocument();
    await overskrift(/^Godkjenneren må ha fullmakt/);
  });

  it('kan lese de andre brevene i saken, og teksten sier ikke at leseren skal godkjenne', async () => {
    api.hentPakken.mockResolvedValue(hosOla());
    vis(medVederlag);
    await overskrift('Brev til godkjenning');
    await fireEvent.click(knapp('Påberopelsen i brev 1'));
    await overskrift('Brev 1 er sendt tidligere');
    expect(screen.getByText(/^Det er ikke brevet som er til godkjenning\./)).toBeInTheDocument();
    await fireEvent.click(knapp('Alle 2 brevene i saken'));
    expect(screen.getByText(/Brevet som er til godkjenning, er ikke sendt ennå/)).toBeVisible();
  });
});

describe('fullmakten er endret siden brevet ble lagt fram (U-27, GFK-U43)', () => {
  const verdi = (beloep: number | null): Godkjenningen['verdi'] => ({
    beloep,
    frister: [],
    deler: [{ spor: 'vederlag', kilde: 'svaret', beloep, ukjent: null }],
  });
  const ENDRET = 'Fullmakten er endret siden svaret ble lagt fram. Brevet er ikke sendt.';

  it('første gang brevet åpnes, står den nye fullmakten først med merket og den gamle', async () => {
    api.hentPakken.mockResolvedValue(pakken({ verdi: verdi(3000), beloep_lagt_fram: 0 }));
    vis();
    await overskrift(/^Du må ha fullmakt til\s*Endret/);
    expect(screen.getByText(/^3\s000\skr$/)).toBeInTheDocument();
    expect(screen.getByText(/^Før 0\skr$/)).toBeInTheDocument();
    expect(screen.getByText(ENDRET)).toBeInTheDocument();
    const overskriftene = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(overskriftene[0]).toMatch(/^Du må ha fullmakt til/);
    expect(overskriftene).toContain('Brev til godkjenning');
    expect(screen.getByRole('checkbox', { name: /3\s000\skr/ })).not.toBeChecked();
  });

  it.each([
    ['returen er avbrutt', /^Returner til/, 'Avbryt'],
    ['et annet brev er lest', 'Påberopelsen i brev 1', 'Tilbake til brevet til godkjenning'],
  ])('når %s, går fokus til den nye fullmakten, som står først', async (_, bort, tilbake) => {
    api.hentPakken.mockResolvedValue(pakken({ verdi: verdi(3000), beloep_lagt_fram: 0 }));
    vis(medVederlag);
    const fullmakten = () => screen.getByRole('heading', { name: /^Du må ha fullmakt til/ });
    await waitFor(fullmakten);
    await fireEvent.click(knapp(bort));
    await fireEvent.click(knapp(tilbake));
    await waitFor(() => expect(fullmakten()).toHaveFocus());
  });

  it('er fullmakten tilbake på den som ble avvist, står ikke merket fra avvisningen', async () => {
    api.hentPakken.mockResolvedValue(pakken({ verdi: verdi(3000), beloep_lagt_fram: 3000 }));
    vis();
    api.godkjennBrevet.mockRejectedValueOnce(avvist(409, 'FULLMAKTEN_ER_ENDRET'));
    await overskrift('Brev til godkjenning');
    api.hentPakken.mockResolvedValue(pakken({ verdi: verdi(6000), beloep_lagt_fram: 3000 }));
    await godkjennMedBekreftelse();
    await screen.findByText(/^Før 3\s000\skr$/);
    await screen.findByRole('button', { name: GODKJENN });
    api.godkjennBrevet.mockRejectedValueOnce(avvist(409, 'ANNEN_BREVTEKST'));
    api.hentPakken.mockResolvedValue(pakken({ verdi: verdi(3000), beloep_lagt_fram: 3000 }));
    await godkjennMedBekreftelse();
    await screen.findByRole('checkbox', { name: /3\s000\skr/ });
    expect(screen.queryByText('Endret')).toBeNull();
    expect(screen.queryByText(/mens du leste/)).toBeNull();
  });

  it('er fullmakten den samme igjen etter avvisningen, sier siden at brevet ikke ble sendt', async () => {
    api.godkjennBrevet.mockRejectedValueOnce(
      avvist(409, 'FULLMAKTEN_ER_ENDRET', 'Svaret ble ikke sendt. Fullmakten er en annen.')
    );
    vis();
    await godkjennMedBekreftelse();
    expect(await screen.findByText('Svaret ble ikke sendt. Fullmakten er en annen.')).toBeVisible();
    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });

  it('var fullmakten ubegrenset, står det som den gamle', async () => {
    api.hentPakken.mockResolvedValue(pakken({ verdi: verdi(3000), beloep_lagt_fram: null }));
    vis();
    expect(await screen.findByText('Før ubegrenset fullmakt')).toBeInTheDocument();
  });

  it('de andre på byggherrens side ser den samme endringen', async () => {
    api.hentPakken.mockResolvedValue(
      pakken({ verdi: verdi(3000), beloep_lagt_fram: 0, venter_paa_deg: false })
    );
    vis();
    await overskrift(/^Godkjenneren må ha fullmakt til\s*Endret/);
    expect(screen.getByText('Brevet venter på godkjenning fra Ola Berg.')).toBeInTheDocument();
    expect(screen.getByText(ENDRET)).toBeInTheDocument();
  });

  it('er fullmakten den samme, vises ikke merket', async () => {
    api.hentPakken.mockResolvedValue(pakken({ verdi: verdi(3000), beloep_lagt_fram: 3000 }));
    vis();
    await overskrift('Du må ha fullmakt til');
    expect(screen.queryByText('Endret')).toBeNull();
    expect(screen.queryByText(ENDRET)).toBeNull();
  });
});

it('er brevet godkjent fra en annen fane, viser kvitteringen fullmakten som er lagret (GFK-U34 punkt 4)', async () => {
  api.godkjennBrevet.mockResolvedValue({
    event_id: 'e-9',
    fullmakt: { art: 'beloep', beloep: 6000 },
  });
  vis();
  await godkjennMedBekreftelse();
  await overskrift('Brevet er sendt til Totalentreprenøren AS');
  expect(screen.getByText(/^Du godkjente brevet med fullmakt til 6\s000\skr\.$/)).toBeVisible();
});

describe('et annet brev er sendt i saken, så brevet får et nytt nummer (GFK-U40)', () => {
  it('godkjenneren ser det nye nummeret og sender brevet med det', async () => {
    api.godkjennBrevet.mockResolvedValue({
      event_id: 'e',
      fullmakt: { art: 'beloep', beloep: 0 },
    });
    vis(medVederlag);
    await overskrift('Brev til godkjenning');
    expect(
      screen.getByText(/^Et annet brev er sendt i saken\. Dette brevet får derfor nummer 3\./)
    ).toBeInTheDocument();
    await godkjennMedBekreftelse();
    const { brev } = api.godkjennBrevet.mock.calls[0]![3] as { brev: ForhaandsvistBrev };
    expect(brev.merking).not.toBe(lagtFram('Ola Berg').merking);
    expect(brev.brevtekst).toEqual(lagtFram('Ola Berg').brevtekst);
  });

  it('er ingen brev sendt siden, står det ikke noe om nummeret', async () => {
    vis();
    await overskrift('Brev til godkjenning');
    expect(screen.queryByText(/^Et annet brev er sendt i saken/)).toBeNull();
  });
});

describe('teksten i brevet er en annen enn da det ble lagt fram (GFK-U49)', () => {
  const brev = { ...lagtFram('Ola Berg'), brevtittel: 'Tittelen Kari la fram' };

  it('godkjenneren ser hva som er endret, og godkjenner brevet slik det er nå', async () => {
    api.hentPakken.mockResolvedValue(pakken({ brev }));
    api.godkjennBrevet.mockResolvedValue({ event_id: 'e', fullmakt: { art: 'beloep', beloep: 0 } });
    vis();
    await overskrift('Endret i brevet');
    const panelet = screen.getByRole('region', { name: 'Endret i brevet' });
    expect(panelet).toHaveTextContent(
      /Da brevet ble lagt fram\s*Tittelen Kari la fram\s*Slik det blir sendt\s*Svar på påberopelse/
    );
    expect(screen.getByRole('article')).not.toHaveTextContent('Tittelen Kari la fram');
    expect(knapp(/^Returner til/)).toBeEnabled();
    await godkjennMedBekreftelse();
    const sendt = api.godkjennBrevet.mock.calls[0]![3] as { brev: ForhaandsvistBrev };
    expect(sendt.brev.brevtittel).toBe(lagtFram('Ola Berg').brevtittel);
  });

  it('de andre hos byggherren ser endringen og brevet slik det ble lagt fram', async () => {
    api.hentPakken.mockResolvedValue(pakken({ brev, venter_paa_deg: false, kan_trekkes: true }));
    vis();
    await overskrift('Endret i brevet');
    expect(screen.getByRole('article')).toHaveTextContent('Tittelen Kari la fram');
    expect(screen.getByRole('main')).not.toHaveTextContent(/\bdu\b/i);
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
    [
      'trukket krav',
      pakken({ kravendring: { spor: 'forhold', varsel: false, hva: 'trukket' } }),
      'Brevet kan ikke sendes slik det er',
    ],
    [
      'tatt tilbake',
      pakken({
        venter_paa_deg: false,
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
  ])('%s: siden sier hva som er skjedd, uten knappen for godkjenning', async (_, svar, tittel) => {
    api.hentPakken.mockResolvedValue(svar);
    vis();
    await overskrift(tittel);
    expect(screen.queryByRole('button', { name: GODKJENN })).toBeNull();
    expect(screen.getByRole('link', { name: 'Åpne saken' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Tilbake til saken' })).toBeNull();
  });

  it('i en inaktiv kontrakt sier siden at brevet ikke kan godkjennes (DL-U17 punkt 10)', async () => {
    vis(medGrunnlag, false);
    await overskrift('Kontrakten er inaktiv');
    expect(screen.getByRole('article')).toHaveTextContent('Pålegget var ikke en endring.');
    expect(screen.queryByRole('button', { name: GODKJENN })).toBeNull();
  });

  it('uten tilgang sier siden hvem som kan godkjenne', async () => {
    api.hentPakken.mockRejectedValue(avvist(403, 'FORBIDDEN'));
    vis();
    await overskrift('Du kan ikke åpne dette brevet');
  });

  it('kravet blir endret mens godkjenneren leser: brevet er ikke sendt, siden sier hvorfor, og brevet kan leses (GFK-U7)', async () => {
    api.godkjennBrevet.mockRejectedValue(avvist(409, 'KRAVET_ER_ENDRET'));
    vis();
    await overskrift('Brev til godkjenning');
    api.hentPakken.mockResolvedValue(
      pakken({ kravendring: { spor: 'forhold', varsel: false, hva: 'endret' } })
    );
    await godkjennMedBekreftelse();
    const tittelen = await overskrift('Brevet kan ikke sendes slik det er');
    await waitFor(() => expect(tittelen).toHaveFocus());
    expect(screen.getByText(/^Du trenger ikke gjøre noe\. Kari Lund må se på/)).toBeInTheDocument();
    expect(screen.getByRole('article')).toHaveTextContent('Pålegget var ikke en endring.');
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('avviser kjernen svaret i saken slik den er nå, står grunnen og brevet som ble lagt fram', async () => {
    api.hentPakken.mockResolvedValue(pakken());
    vis(medSvar);
    await overskrift('Brevet kan ikke sendes slik det er');
    expect(
      screen.getByText(/^Saken er endret etter at Kari Lund la fram brevet\. \S/)
    ).toBeInTheDocument();
    expect(screen.getByRole('article')).toHaveTextContent('Pålegget var ikke en endring.');
    expect(screen.queryByRole('button', { name: GODKJENN })).toBeNull();
  });

  it('endres fullmakten, står den nye med den gamle, og bekreftelsen må gis på nytt (GFK-U43)', async () => {
    api.godkjennBrevet.mockRejectedValue(avvist(409, 'FULLMAKTEN_ER_ENDRET'));
    vis();
    await overskrift('Brev til godkjenning');
    api.hentPakken.mockResolvedValue(pakken({ verdi: { beloep: null, frister: [], deler: [] } }));
    await godkjennMedBekreftelse();
    await overskrift(/^Du må ha\s*Endret/);
    expect(screen.getByText(/^Før 0/)).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Fullmakten ble endret mens du leste.');
    await waitFor(() => expect(screen.getByRole('heading', { name: /^Du må ha/ })).toHaveFocus());
    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });
});

it('feiler lesingen etter at fullmakten er endret, står ikke den gamle bekreftelsen når den prøves på nytt (GFK-U43)', async () => {
  api.godkjennBrevet.mockRejectedValue(avvist(409, 'FULLMAKTEN_ER_ENDRET'));
  vis();
  await overskrift('Brev til godkjenning');
  api.hentPakken.mockResolvedValue(pakken({ verdi: { beloep: null, frister: [], deler: [] } }));
  api.hentPakken.mockRejectedValueOnce(new ApiError(0, NETTFEIL));
  await godkjennMedBekreftelse();
  await fireEvent.click(await screen.findByRole('button', { name: 'Prøv igjen' }));
  await overskrift('Brev til godkjenning');
  expect(screen.getByRole('checkbox')).not.toBeChecked();
  expect(screen.getByText(/^Før 0/)).toBeInTheDocument();
});

describe('et ukjent utfall (U-20)', () => {
  // Kilde: svaret 2.1.2027 (8 A i #3670).
  it('godkjenneren blir ved brevet til serveren har svart, og utfallet er ukjent når det ikke kommer noe svar på 30 sekunder', async () => {
    api.godkjennBrevet.mockImplementation(() => new Promise(() => {}));
    vis();
    await overskrift('Brev til godkjenning');
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      await godkjennMedBekreftelse();
      expect(screen.getAllByRole('status').map((x) => x.textContent)).toContain('Sender …');
      const brevene = screen.getByRole('navigation', { name: 'Brevene' });
      for (const b of within(brevene).getAllByRole('button')) {
        expect(b).toHaveAttribute('aria-disabled', 'true');
        await fireEvent.click(b);
      }
      await fireEvent.click(screen.getByRole('button', { name: /^Returner brevet/ }));
      expect(screen.getByRole('button', { name: 'Sender …' })).toBeVisible();
      const signalet = api.godkjennBrevet.mock.lastCall![4] as AbortSignal;
      expect(signalet.aborted).toBe(false);
      await vi.advanceTimersByTimeAsync(30_500);
      await overskrift('Vi vet ikke om brevet er sendt');
      expect(signalet.aborted, 'forespørselen sendes ikke etterpå').toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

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
    api.hentPakken.mockResolvedValue(
      pakken({
        handling: {
          handling: 'godkjent',
          av: 'Ola Berg',
          tidspunkt: '2026-10-18T08:00:00.000Z',
          grunn: null,
          kommentar: null,
          fullmakt: { art: 'beloep', beloep: 0 },
          event_id: 'e-9',
        },
      })
    );
    await fireEvent.click(knapp('Kontroller om brevet er sendt'));
    await overskrift('Brevet er sendt');
  });
});
