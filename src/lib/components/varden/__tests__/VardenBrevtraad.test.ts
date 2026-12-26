import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { finnForloep, lagDemosak } from '#lib/kjernesak/demosak.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import {
  MERKING,
  SAK,
  linje,
  medVederlag,
  skrevet,
} from '#lib/kjernesak/__tests__/provejournal.ts';
import { utledJournal } from '#kjerne/sakstyper/register.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import type { Avsnitt } from '#kjerne/typer.ts';
import { brevene } from '#lib/components/varden/lesing.ts';
import { TRAADEN } from '#lib/components/varden/tekster/traaden.ts';
import Brevpanel from '#lib/components/varden/Brevpanel.svelte';
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import { registrerOppsett, vindusbredde } from './vardenOppsett.ts';

registrerOppsett();

it('bruker den frosne trådtittelen med en annen ordlyd i brevtittelen (MM-U57)', () => {
  const brev = (journal: typeof medVederlag) => brevene(utledJournal(journal, KJERNE)).at(-1)!;
  expect(TRAADEN.hva(brev(medVederlag))).toBe('Krav om vederlagsjustering');

  const rad = medVederlag.at(-1)!;
  const ny = {
    ...rad,
    data: {
      ...rad.data,
      brevtittel: 'Vederlaget for pelingen · KOE-17',
      tittelopplysninger: { sak: MERKING.sakskode },
      traadtittel: 'Krav for pelingen etter punkt 34.1.1',
    },
  };
  const lest = brev([...medVederlag.slice(0, -1), ny]);
  expect(lest.brevtittel).toBe('Vederlaget for pelingen · KOE-17');
  expect(TRAADEN.hva(lest)).toBe('Krav for pelingen etter punkt 34.1.1');
});

it('viser den lagrede brevtittelen eller «Brev» når trådtittelen mangler i format 1 (#2547)', () => {
  const rad = medVederlag.at(-1)!;
  const tittelITråden = (brev: typeof rad) =>
    TRAADEN.hva(brevene(utledJournal([...medVederlag.slice(0, -1), brev], KJERNE)).at(-1)!);
  expect(rad.data.traadtittel).toBe('Krav om vederlagsjustering');
  const gammel = structuredClone({ ...rad, format: 1 });
  delete gammel.data.brevhode;
  delete gammel.data.blankettramme;
  delete gammel.data.traadtittel;
  delete gammel.data.tittelopplysninger;
  for (const a of gammel.data.brevtekst as Avsnitt[]) delete a.oppbygning;
  expect(tittelITråden(gammel)).toBe('Krav om vederlagsjustering i sak KOE-17');
  delete gammel.data.brevtittel;
  expect(tittelITråden(gammel)).toBe('Brev');
  expect(
    tittelITråden({ ...rad, data: { ...rad.data, brevtittel: 'Justering for pelingen' } })
  ).toBe('Krav om vederlagsjustering');
});

it('viser det nyeste brevet i vederlagstråden til høyre (BF-08, #2242)', async () => {
  const demosak = lagDemosak(finnForloep('BF-08')!, 'te-har-mottatt-svaret', 'TE');
  const kjernesak = lagKjernesak({
    sakId: demosak.sakId,
    prosjektId: 'demo',
    part: 'TE',
    hent: demosak.hent,
    send: demosak.send,
  });
  await kjernesak.last();
  render(Vardensak, { kjernesak, spor: 'vederlag' });

  const brev = await screen.findByRole('region', { name: 'Brevet' });
  expect(within(brev).getByRole('heading', { level: 2, name: /^Brev 2 ·/ })).toBeVisible();
  const raden = document.querySelector<HTMLElement>('li[aria-current="true"]')!;
  expect(within(raden).getByText(/\bbrev 2$/)).toBeVisible();
  expect(within(brev).getByRole('button', { name: 'Neste oppføring' })).toHaveAttribute(
    'aria-disabled',
    'true'
  );
  expect(within(brev).getByRole('button', { name: 'Last ned brevet som PDF' })).toBeDisabled();
  // «Lukk brevet» står i verktøylinja bare ved siden av et skjema (#3066).
  expect(within(brev).queryByRole('button', { name: 'Lukk brevet' })).toBeNull();
  // LV-U102: «Sendt …» står i verktøylinja ved plassen i tråden, ikke på arket, og bare én gang.
  expect(within(brev).getByRole('article')).not.toHaveTextContent('Sendt');
  const stempel = within(brev).getByTestId('stempel');
  expect(stempel).toHaveTextContent(/^Sendt \d/);
  expect(stempel.parentElement).toHaveTextContent(/^Brev 2 (av|·)/);
  expect(brev).not.toHaveTextContent('Sendt herfra');
});

it('viser det nyeste brevet med tekst i fristtråden til høyre også når et senere brev i et annet spor har tekst (BF-45, #2242)', async () => {
  const demosak = lagDemosak(finnForloep('BF-45')!, 'te-har-mottatt-svaret', 'TE');
  const journal = skrevet(demosak.journal(), 'TE', {
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: [{ beskrivelse: 'Tilleggspeling', oppgjoersform: 'tilbud', beloep: 120000 }],
    },
    utdypning: 'Tilbud på pelingen.',
  });
  const kjernesak = lagKjernesak({
    sakId: demosak.sakId,
    prosjektId: 'demo',
    part: 'TE',
    hent: async () => ({
      versjon: journal.at(-1)!.versjon,
      part: 'TE',
      visning: null as never,
      journal: journal.map(linje),
      leveringsoppdrag: [],
      catenda_lenke: null,
      sakskode: null,
      kontraktsforkortelse: null,
      kan_foreslaa_sakskode: false,
      merking: MERKING,
    }),
    send: demosak.send,
  });
  await kjernesak.last();
  const siste = kjernesak.utledning!.journal.at(-1);
  expect(siste?.art === 'dokument' && siste.dokument.brevnummer).toBe(5);
  expect(siste?.art === 'dokument' && siste.dokument.brevtekst).not.toBeNull();
  render(Vardensak, { kjernesak, spor: 'frist' });

  const brev = await screen.findByRole('region', { name: 'Brevet' });
  expect(within(brev).getByRole('heading', { level: 2, name: /^Brev 4 ·/ })).toBeVisible();
  const raden = document.querySelector<HTMLElement>('li[aria-current="true"]')!;
  expect(within(raden).getByText(/\bbrev 4$/)).toBeVisible();
});

it('merker brevet som åpnes ved lasting, og oppdaterer ulest i tråden og panelet (#2561)', async () => {
  const registrerLesing = vi.fn(async () => ({ success: true as const }));
  const kjernesak = lagKjernesak({
    sakId: 'prove',
    prosjektId: 'prosjekt',
    hent: async () => ({
      versjon: medVederlag.at(-1)!.versjon,
      part: 'BH',
      visning: null as never,
      journal: medVederlag.map(linje),
      leveringsoppdrag: [],
      leste_brev: [],
      catenda_lenke: null,
      sakskode: null,
      kontraktsforkortelse: null,
      kan_foreslaa_sakskode: false,
      merking: MERKING,
    }),
    registrerLesing,
  });
  await kjernesak.last();
  render(Vardensak, { kjernesak, spor: 'forhold' });

  const breveneISaken = brevene(kjernesak.utledning!);
  const valgtRad = document.querySelector<HTMLElement>('li[aria-current="true"]')!;
  const valgtId = valgtRad.dataset.brevId!;
  const ulestBrev = breveneISaken.find((b) => b.avsender === 'TE' && b.id !== valgtId)!;
  await waitFor(() => expect(registrerLesing).toHaveBeenCalledWith('prove', valgtId, 'prosjekt'));
  await waitFor(() => expect(within(valgtRad).queryByText('ulest')).toBeNull());
  const ulestRad = document.querySelector<HTMLElement>(`[data-brev-id="${ulestBrev.id}"]`)!;
  expect(within(ulestRad).getByText('ulest')).toBeVisible();
  expect(screen.getAllByText('1 ulest').length).toBeGreaterThan(0);
  // #2992: fanen har prikken og antallet for skjermleseren; prikken holder plassen når den er lest.
  const panelet = within(screen.getByRole('navigation', { name: 'Forholdet og kravene i saken' }));
  const fanen = panelet.getByRole('button', { name: /1 ulest$/ });
  expect(fanen.querySelector('.ulestprikk.synlig')).not.toBeNull();
  // #2994: antallet står én gang i navnet på sporet, og prikken er skjult for skjermleseren.
  expect(fanen.textContent!.match(/ulest/g)).toHaveLength(1);
  await fireEvent.click(within(ulestRad).getByRole('button', { name: /^Les brevet/ }));
  await waitFor(() => expect(within(ulestRad).queryByText('ulest')).toBeNull());
  expect(screen.queryByText('1 ulest')).toBeNull();
  expect(fanen.querySelector('.ulestprikk')).not.toBeNull();
  expect(fanen.querySelector('.ulestprikk.synlig')).toBeNull();
});

it('der panelet er felt inn, har fanen med uleste prikken og «1 ulest» for skjermleseren, og alle fanene holder av plassen til prikken (#2992)', async () => {
  vindusbredde(1280);
  const kjernesak = lagKjernesak({
    sakId: 'prove',
    prosjektId: 'prosjekt',
    hent: async () => ({
      versjon: medVederlag.at(-1)!.versjon,
      part: 'BH',
      visning: null as never,
      journal: medVederlag.map(linje),
      leveringsoppdrag: [],
      leste_brev: [],
      catenda_lenke: null,
      sakskode: null,
      kontraktsforkortelse: null,
      kan_foreslaa_sakskode: false,
      merking: MERKING,
    }),
    registrerLesing: vi.fn(async () => ({ success: true as const })),
  });
  await kjernesak.last();
  render(Vardensak, { kjernesak, spor: 'vederlag' });
  const fanene = within(
    await screen.findByRole('navigation', { name: 'Forholdet og kravene i saken' })
  );
  const knapper = fanene.getAllByRole('button');
  expect(knapper).toHaveLength(3);
  for (const k of knapper) expect(k.querySelectorAll('.ulestprikk')).toHaveLength(1);
  const medUleste = knapper.filter((k) => k.querySelector('.ulestprikk.synlig'));
  expect(medUleste.length).toBeGreaterThan(0);
  for (const k of medUleste) expect(k).toHaveAccessibleName(/, \d+ ulest$/);
  expect(document.querySelector('.saksrader')).not.toBeNull();
});

it('tittelen på et dokument lagt til åpner registreringene til høyre og merker den lest (U-16 i BF-49, #2561)', async () => {
  const vedlegg = { vedlegg_id: 'v-1', filnavn: 'plan.pdf', innhold_sha256: '0'.repeat(64) };
  const journal = skrevet(
    medVederlag,
    'BH',
    {
      type: 'registrert_brev',
      korrespondansetype: 'e_post',
      innhold: [{ avsender: 'BH', art: 'annet', spor: 'forhold' }],
      sendt: '2026-10-10',
      beskrivelse: 'Oppdatert fremdriftsplan',
      dokumentasjon: ['v-1'],
    },
    new Map([['v-1', vedlegg]])
  );
  const registrerLesing = vi.fn(async () => ({ success: true as const }));
  const kjernesak = lagKjernesak({
    sakId: SAK,
    prosjektId: 'demo',
    part: 'TE',
    hent: async () => ({
      versjon: journal.at(-1)!.versjon,
      part: 'TE',
      visning: null as never,
      journal: journal.map(linje),
      leveringsoppdrag: [],
      catenda_lenke: null,
      sakskode: null,
      kontraktsforkortelse: null,
      kan_foreslaa_sakskode: false,
      merking: MERKING,
      leste_brev: [],
    }),
    registrerLesing,
  });
  await kjernesak.last();
  render(Vardensak, { kjernesak, spor: 'forhold' });

  const registrert = brevene(kjernesak.utledning!).find((b) => b.avsender === 'BH' && !b.avsnitt)!;
  const rad = document.querySelector<HTMLElement>(`[data-brev-id="${registrert.id}"]`)!;
  expect(within(rad).getByText('ulest')).toBeVisible();
  await fireEvent.click(within(rad).getByRole('button', { name: TRAADEN.hva(registrert) }));
  await waitFor(() => expect(within(rad).queryByText('ulest')).toBeNull());
  expect(registrerLesing).toHaveBeenCalledWith(SAK, registrert.id, 'demo');
  expect(rad).toHaveAttribute('aria-current', 'true');
  const panel = within(screen.getByRole('region', { name: 'Lagt til korrespondanse' }));
  expect(
    panel.getByRole('region', { name: `Registreringene av ${TRAADEN.hva(registrert)}` })
  ).toBeVisible();
  // Arkhodet teller alle oppføringene i tråden som vises, og et registrert ark har ingen PDF.
  expect(panel.getByRole('heading', { level: 2 })).toHaveTextContent(
    /^Lagt til korrespondanse · \d+ av \d+$/
  );
  expect(panel.queryByRole('button', { name: 'Last ned brevet som PDF' })).toBeNull();
});

it('BF-04 har kort påberopelse i tråden, full tittel i brevet og piler som følger valgt rad', async () => {
  const demo = lagDemosak(finnForloep('BF-04')!, 'forholdet-er-avslaatt', 'TE');
  const kjernesak = lagKjernesak({
    sakId: demo.sakId,
    prosjektId: 'demo',
    part: 'TE',
    hent: demo.hent,
    send: demo.send,
  });
  await kjernesak.last();
  render(Vardensak, { kjernesak, spor: 'forhold' });
  const panel = within(await screen.findByRole('region', { name: 'Brevet' }));
  const rad = screen.getByText('Totalentreprenørens påberopelse').closest('li')!;
  expect(within(rad).queryByText('Beskrivelse av forholdet')).toBeNull();
  expect(panel.getByRole('heading', { level: 2, name: 'Brev 2 · 2 av 2' })).toBeVisible();
  await fireEvent.click(panel.getByRole('button', { name: 'Forrige oppføring' }));
  expect(rad).toHaveAttribute('aria-current', 'true');
  expect(panel.getByRole('heading', { level: 2, name: 'Brev 1 · 1 av 2' })).toBeVisible();
  expect(panel.getByRole('article')).toHaveAccessibleName(/^Påberopelse av manglende/);
  await fireEvent.click(panel.getByRole('button', { name: 'Neste oppføring' }));
  expect(rad).not.toHaveAttribute('aria-current');
  expect(panel.getByRole('heading', { level: 2, name: 'Brev 2 · 2 av 2' })).toBeVisible();
  const varslene = screen
    .getByRole('region', { name: 'Varsler og datoer' })
    .querySelector('details')!;
  expect(varslene.open).toBe(false);
  await fireEvent.click(varslene.querySelector('summary')!);
  expect(varslene.open).toBe(true);
  const tilknyttede = screen.getByRole('button', { name: 'Tilknyttede krav' });
  expect(tilknyttede).toHaveAttribute('aria-expanded', 'false');
  expect(screen.getByRole('heading', { level: 2, name: 'Tilknyttede krav' })).toContainElement(
    tilknyttede
  );
  await fireEvent.click(tilknyttede);
  expect(tilknyttede).toHaveAttribute('aria-expanded', 'true');
});

it('feilen ved nedlasting står bare under brevet den gjaldt, også når et annet brev velges i tråden', async () => {
  const demo = lagDemosak(finnForloep('BF-04')!, 'forholdet-er-avslaatt', 'TE');
  const kjernesak = lagKjernesak({
    sakId: demo.sakId,
    prosjektId: 'demo',
    part: 'TE',
    hent: demo.hent,
    send: demo.send,
  });
  await kjernesak.last();
  const [foerste, andre] = brevene(kjernesak.utledning!).filter((b) => b.avsnitt);
  const hentPdf = vi.fn().mockRejectedValue(new Error('nede'));
  const { rerender } = render(Brevpanel, {
    brev: andre!,
    journal: kjernesak.journal,
    lesbare: [foerste!, andre!],
    hentPdf,
  });
  await fireEvent.click(screen.getByRole('button', { name: TRAADEN.lastNed }));
  expect(await screen.findByRole('alert')).toHaveTextContent(TRAADEN.feilPdf);

  // Som når leseren åpner et annet brev fra tråden, uten pilene i panelet.
  await rerender({ brev: foerste! });
  expect(screen.queryByRole('alert')).toBeNull();
  await rerender({ brev: andre! });
  expect(screen.getByRole('alert')).toHaveTextContent(TRAADEN.feilPdf);
});
