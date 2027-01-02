/**
 * Varselet etter punkt 32.2 og datoen i skjemaene for påberopelsen: ny sak med varselet i et dokument, en ny
 * versjon som velger varslene, korrigeringen og kontrollen av datoene. Kilden er VS-U146 punkt 9, 10 og 17
 * og resultat 1, 5 og 6 i #3561.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import type { Journalrad } from '#kjerne/typer.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { demomerking, finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import { medGrunnlag, opprettet, skrevet } from '#lib/kjernesak/__tests__/provejournal.ts';
import Korrigering from '../Korrigering.svelte';
import NySak from '../NySak.svelte';
import Vardensak from '../Vardensak.svelte';
import { saken } from './skjemasak';

afterEach(cleanup);

const ENDRINGER = 'Endringer, jf. punkt\u00a031 og 32';
const EPOSTEN = {
  vedlegg_id: '0a1b2c3d-0000-4000-8000-000000000002',
  filnavn: 'epost.pdf',
  innhold_sha256: 'b'.repeat(64),
};

const klikk = (rolle: string, name: string | RegExp) =>
  fireEvent.click(screen.getByRole(rolle, { name }));
const skriv = (etikett: string | RegExp, value: string) =>
  fireEvent.input(screen.getByLabelText(etikett), { target: { value } });
const seBrevet = () => klikk('button', 'Se brevet før sending');
const paaminnelsen = () => screen.queryByText('Kontroller datoene');

async function velgForhold(navn: RegExp, gruppe = ENDRINGER) {
  await klikk('button', gruppe);
  await klikk('radio', navn);
}

/** Skjemaet for ny sak mot kjernen i minnet, som lagrer saken slik serveren gjør. */
async function nySak(forhold = /^Irregulær endring/) {
  const demosak = lagDemosak(finnForloep('BF-05')!, 'start', 'TE');
  const onsendt = vi.fn();
  render(NySak, {
    sakId: demosak.sakId,
    send: demosak.opprett,
    hentMerking: async () => demomerking('TE'),
    vedleggForNySak: demosak.vedleggForNySak,
    onsendt,
    onavbrutt: vi.fn(),
  });
  await velgForhold(forhold);
  await skriv('Tittel på saken', 'Endret fundamentering');
  return { demosak, onsendt };
}

async function fyllUtDokumentet(dato: string, knappen = 'Varselet er gitt før') {
  await klikk('button', knappen);
  await klikk('radio', 'E-post');
  await skriv('Datoen det ble sendt', dato);
  await fireEvent.change(screen.getByLabelText('Dokumentet du varslet i'), {
    target: { files: [new File(['varsel'], 'epost.pdf', { type: 'application/pdf' })] },
  });
  await screen.findByRole('button', { name: 'Fjern epost.pdf' });
  await skriv('Kort beskrivelse av varselet', 'E-posten til byggelederen.');
}

describe('ny sak der varselet alt er gitt (resultat 1)', () => {
  it('sender dokumentet med saken, og påberopelsen bygger på varselet i det', async () => {
    const { demosak, onsendt } = await nySak();
    await skriv('Beskrivelse av pålegget', 'Byggherren påla en annen fundamentering.');
    await skriv('Når mottok totalentreprenøren pålegget?', '2026-09-01');
    await fyllUtDokumentet('2026-09-02');
    expect(screen.queryByText('Ingen vedlegg')).toBeNull();
    await seBrevet();
    expect(await screen.findByTestId('laast-tekst')).toHaveTextContent(
      'Forholdet ble varslet i totalentreprenørens e-post av 2. september 2026 (punkt 32.2).'
    );
    await klikk('checkbox', 'Jeg har kontrollert brevet');
    await klikk('button', 'Send til byggherren');
    await waitFor(() => expect(onsendt).toHaveBeenCalled());

    const [, dokumentet, kravet] = demosak.journal();
    expect(dokumentet).toMatchObject({
      event_type: 'dokument_lagt_til',
      data: { sendt: '2026-09-02', korrespondansetype: 'e_post' },
    });
    expect(kravet!.data).toMatchObject({
      krav: [{ varsler: [{ henvisning: { dokument: dokumentet!.event_id, dato: '2026-09-02' } }] }],
    });
  });

  it('sier hva som mangler i dokumentet, og angrer til at varselet gis i brevet', async () => {
    await nySak();
    await skriv('Beskrivelse av pålegget', 'Byggherren påla en annen fundamentering.');
    await skriv('Når mottok totalentreprenøren pålegget?', '2026-09-01');
    await klikk('button', 'Varselet er gitt før');
    await seBrevet();
    for (const tekst of [
      'Velg hvordan varselet ble gitt.',
      'Oppgi datoen varselet ble sendt.',
      'Legg ved dokumentet du varslet i.',
      'Beskriv varselet.',
    ])
      expect(screen.getAllByText(tekst).length).toBeGreaterThan(0);
    await klikk('button', 'Varselet gis i dette brevet');
    expect(screen.queryByText('Beskriv varselet.')).toBeNull();
    await seBrevet();
    expect(await screen.findByTestId('laast-tekst')).toHaveTextContent(
      'Brevet er varsel etter NS 8407 punkt 32.2.'
    );
  });

  it('kan vise til et varsel også når forholdet ikke krever det, og må ikke (VS-U146 punkt 10, VS-U167)', async () => {
    await nySak(/^Endringsordre/);
    await skriv(/^Beskrivelse av/, 'Endringsordren gjelder peling.');
    await skriv(/^Endringsordrens nummer/, 'EO-7');
    expect(screen.getByText(/Valgfritt for dette forholdet\./)).toBeVisible();
    await seBrevet();
    expect(await screen.findByTestId('laast-tekst')).not.toHaveTextContent('e-post av');
    cleanup();

    await nySak(/^Endringsordre/);
    await skriv(/^Beskrivelse av/, 'Endringsordren gjelder peling.');
    await skriv(/^Endringsordrens nummer/, 'EO-7');
    await fyllUtDokumentet('2026-09-02', 'Vis til et varsel');
    await seBrevet();
    expect(await screen.findByTestId('laast-tekst')).toHaveTextContent(
      'e-post av 2. september 2026'
    );
  });
});

describe('datoen i en ny sak (resultat 6)', () => {
  it('kan være når totalentreprenøren ble klar over forholdet når det ikke er noe pålegg', async () => {
    const { demosak, onsendt } = await nySak();
    await klikk('button', 'Totalentreprenøren har ikke mottatt et pålegg');
    await skriv('Beskrivelse av forholdet', 'Grunnen avviker fra det som er oppgitt.');
    await skriv('Når ble totalentreprenøren klar over forholdet?', '2026-09-01');
    await seBrevet();
    await screen.findByTestId('laast-tekst');
    await klikk('checkbox', 'Jeg har kontrollert brevet');
    await klikk('button', 'Send til byggherren');
    await waitFor(() => expect(onsendt).toHaveBeenCalled());
    const { innhold } = utledJournal(demosak.journal(), KJERNE).spor.forhold.gjeldendeKrav!;
    expect(innhold).toMatchObject({ klar_over_forholdet: '2026-09-01' });
    expect(innhold).not.toHaveProperty('paalegg_mottatt');
  });

  it('kan byttes tilbake, og bare i kategoriene som tillater begge', async () => {
    await nySak();
    await klikk('button', 'Totalentreprenøren har ikke mottatt et pålegg');
    await klikk('button', 'Totalentreprenøren har mottatt et pålegg');
    expect(screen.getByLabelText('Når mottok totalentreprenøren pålegget?')).toHaveFocus();
    cleanup();
    await nySak(/^Endringsordre/);
    expect(screen.queryByRole('button', { name: /mottatt et pålegg/ })).toBeNull();
  });
});

describe('kontrollen av datoene (VS-U146 punkt 17)', () => {
  it('ber om kontroll når varselet er eldre enn pålegget, og stopper ikke brevet', async () => {
    await nySak();
    await skriv('Beskrivelse av pålegget', 'Byggherren påla en annen fundamentering.');
    await skriv('Når mottok totalentreprenøren pålegget?', '2026-09-02');
    await fyllUtDokumentet('2026-09-02');
    expect(paaminnelsen()).toBeNull();
    await skriv('Datoen det ble sendt', '2026-09-01');
    expect(paaminnelsen()!.parentElement).toHaveTextContent(
      'Varselet ble sendt 1. september 2026, før pålegget ble mottatt 2. september 2026.'
    );
    await seBrevet();
    expect(await screen.findByTestId('laast-tekst')).toBeTruthy();
  });
});

/** Saken med e-posten lagt til den 20. september, før eller etter påberopelsen. */
const medEposten = (journal: Journalrad[]) =>
  skrevet(
    journal,
    'TE',
    {
      type: 'registrert_brev',
      innhold: [
        {
          avsender: 'TE',
          art: 'varsel',
          spor: 'forhold',
          hjemmel: '32.2',
          gjelder: 'Pelene på akse 4',
        },
      ],
      sendt: '2026-09-20',
      korrespondansetype: 'e_post',
      beskrivelse: 'E-posten til byggelederen.',
      dokumentasjon: [EPOSTEN.vedlegg_id],
    },
    new Map([[EPOSTEN.vedlegg_id, EPOSTEN]])
  );

const grense = { lastOpp: vi.fn(), slett: vi.fn() };

/** «Oppdater påberopelse» i saken, med en begrunnelse. */
async function nyVersjon(journal: Journalrad[]) {
  render(Vardensak, { kjernesak: await saken(journal, 'TE'), spor: 'forhold' });
  await fireEvent.click(await screen.findByRole('button', { name: 'Oppdater påberopelse' }));
  await fireEvent.input(await screen.findByRole('textbox', { name: 'Begrunnelse' }), {
    target: { value: 'Ny begrunnelse.' },
  });
}
const brevteksten = async () => {
  await seBrevet();
  return (await screen.findAllByTestId('laast-tekst')).at(-1)!;
};
/** Linjene i hvert valg, og om det er krysset av. */
const avkrysset = () =>
  within(screen.getByRole('group', { name: 'Hvor er den irregulære endringen varslet?' }))
    .getAllByRole<HTMLInputElement>('checkbox')
    .map((x) => [
      [...x.nextElementSibling!.childNodes].map((n) => n.textContent!.trim()).filter(Boolean),
      x.checked,
    ]);

describe('en ny versjon av påberopelsen (resultat 5)', () => {
  it('har det forrige varselet valgt, og viser varslene med datoen og omtalen', async () => {
    await nyVersjon(medEposten(medGrunnlag));
    expect(avkrysset()).toEqual([
      [
        [
          'Totalentreprenørens e-post av 20. september 2026',
          'Varsel om irregulær endring',
          'Pelene på akse 4',
        ],
        false,
      ],
      [['Brev 1: Varsel om irregulær endring', 'Sendt 16. oktober 2026'], true],
      [['Dette brevet', 'Velg dette hvis du varsler nå.'], false],
    ]);
    expect(await brevteksten()).toHaveTextContent(
      'Forholdet ble varslet i brev 1 av 16. oktober 2026 (punkt 32.2).'
    );
  });

  it('kan bygge på et dokument i saken og brevet selv, og ber om kontroll av datoene', async () => {
    await nyVersjon(medEposten(medGrunnlag));
    expect(paaminnelsen()).toBeNull();
    await klikk('checkbox', /Brev 1/);
    await klikk('checkbox', /e-post/);
    await klikk('checkbox', /Dette brevet/);
    expect(paaminnelsen()).toBeTruthy();
    const brevet = await brevteksten();
    expect(brevet).toHaveTextContent('Brevet er varsel etter NS 8407 punkt 32.2.');
    expect(brevet).toHaveTextContent(
      'Forholdet ble varslet i totalentreprenørens e-post av 20. september 2026 (punkt 32.2).'
    );
    expect(brevet).not.toHaveTextContent('varslet i brev 1');
  });

  it('kan vise til et varsel når påberopelsen ikke bygger på et fra før (VS-U167)', async () => {
    const svikt = skrevet(medGrunnlag.slice(0, 1), 'TE', {
      type: 'krav',
      spor: 'forhold',
      innhold: {
        hovedkategori: 'svikt',
        underkategori: 'grunnforhold',
        klar_over_forholdet: '2026-10-01',
      },
      utdypning: 'Fjell høyere enn antatt.',
    });
    await nyVersjon(medEposten(svikt));
    expect(screen.queryByRole('group', { name: 'Hvor er forholdet varslet?' })).toBeNull();
    await klikk('button', 'Vis til et varsel');
    expect(screen.getByRole('group', { name: 'Hvor er forholdet varslet?' })).toBeVisible();
    await klikk('checkbox', /e-post/);
    expect(await brevteksten()).toHaveTextContent(
      'i totalentreprenørens e-post av 20. september 2026'
    );
  });

  it('krever minst ett varsel', async () => {
    await nyVersjon(medGrunnlag);
    await klikk('checkbox', /Brev 1/);
    await seBrevet();
    expect(screen.getByText('Velg hvor det er varslet.')).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: 'Jeg har kontrollert brevet' })).toBeNull();
  });
});

it('den første påberopelsen i en sak med et varsel i et dokument kan bygge på det', async () => {
  const journal = medEposten([opprettet]);
  const kjernesak = await saken(journal, 'TE');
  const onbrevkontroll = vi.fn();
  render(NySak, {
    onavbrutt: vi.fn(),
    vedleggForNySak: grense,
    saken: { kjernesak, u: utledJournal(journal, KJERNE), onbrevkontroll },
  });
  await velgForhold(/^Irregulær endring/);
  await skriv('Beskrivelse av pålegget', 'Byggherren påla en annen fundamentering.');
  await skriv('Når mottok totalentreprenøren pålegget?', '2026-09-15');
  expect(avkrysset().map(([, valgt]) => valgt)).toEqual([false, false]);
  await klikk('checkbox', /Dette brevet/);
  expect(avkrysset().map(([, valgt]) => valgt)).toEqual([false, true]);
  await klikk('checkbox', /e-post/);
  expect(avkrysset().map(([, valgt]) => valgt)).toEqual([true, true]);
  await klikk('checkbox', /Dette brevet/);
  await seBrevet();
  await waitFor(() => expect(onbrevkontroll).toHaveBeenCalled());
  expect(onbrevkontroll.mock.lastCall![0].kommando.varsler).toEqual([
    expect.objectContaining({ dokument: journal.at(-1)!.event_id }),
  ]);
});

describe('korrigeringen av datoen', () => {
  async function korriger(journal: Journalrad[]) {
    const kjernesak = await saken(journal, 'TE');
    const u = utledJournal(journal, KJERNE);
    const onbrevkontroll = vi.fn();
    render(Korrigering, {
      kjernesak,
      u,
      gjelder: u.datoopplysninger.at(-1)!.id,
      onbrevkontroll,
      onforkast: vi.fn(),
    });
    return onbrevkontroll;
  }

  it('retter hva datoen gjelder, også med den samme datoen', async () => {
    const send = await korriger(medGrunnlag);
    await skriv('Ny dato for når pålegget ble mottatt', '2026-10-01');
    await seBrevet();
    expect(send).not.toHaveBeenCalled();
    await klikk('button', 'Totalentreprenøren har ikke mottatt et pålegg');
    expect(
      screen.getByLabelText('Ny dato for når totalentreprenøren ble klar over forholdet')
    ).toHaveFocus();
    await seBrevet();
    expect(send.mock.lastCall![0].kommando).toMatchObject({ klar_over_forholdet: '2026-10-01' });
    expect(send.mock.lastCall![0].kommando).not.toHaveProperty('paalegg_mottatt');
  });

  it('ber om kontroll når den nye datoen er etter varselet, og har ikke valget ved svikt', async () => {
    await korriger(medGrunnlag);
    await skriv('Ny dato for når pålegget ble mottatt', '2026-10-17');
    expect(paaminnelsen()).toBeTruthy();
    cleanup();
    await korriger(
      skrevet([opprettet], 'TE', {
        type: 'krav',
        spor: 'forhold',
        innhold: {
          hovedkategori: 'svikt',
          underkategori: 'medvirkning',
          klar_over_forholdet: '2026-10-01',
        },
        utdypning: 'Tegningene kom for sent.',
      })
    );
    expect(screen.queryByRole('button', { name: /mottatt et pålegg/ })).toBeNull();
  });
});
