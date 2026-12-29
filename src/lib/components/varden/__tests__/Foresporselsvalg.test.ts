/** VS-U154, VS-U156, VS-U161, VS-U163 nr. 4 og 5 og VS-U167. */
import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { medGrunnlag, skrevet } from '#lib/kjernesak/__tests__/provejournal.ts';
import { foresporselsvalg } from '#lib/kjernesak/fristsvar.ts';
import type { TilBrevkontrollen } from '../Brevkontroll.svelte';
import Fristkrav from '../Fristkrav.svelte';
import Fristsvar from '../Fristsvar.svelte';
import { startvalg } from '../fristkrav';
import { tomtFristsvar } from '../fristsvar';
import { FILEN, eposten, tekst, visSaken } from './dokumentsak';
import { saken, sendtDen } from './skjemasak';
import { reaktiv } from './reaktiv.svelte';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
const klikk = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const velg = (name: RegExp, svar: string) =>
  fireEvent.click(within(screen.getByRole('group', { name })).getByRole('radio', { name: svar }));
const kryss = (name: RegExp) => screen.getByRole('checkbox', { name });
const skriv = (name: RegExp, value: string) =>
  fireEvent.input(screen.getByRole('textbox', { name }), { target: { value } });
const se = () => klikk('Se brevet før sending');
const epost = /e-post.*5\. oktober 2026/i;
const medEpost = (journal: typeof medGrunnlag) =>
  skrevet(
    journal,
    'BH',
    eposten([{ art: 'foresporsel', spor: 'frist', avsender: 'BH' }]),
    new Map([[FILEN.vedlegg_id, FILEN]]),
    [],
    '2026-10-25'
  );
const medBrev = skrevet(
  medGrunnlag,
  'BH',
  { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2', gjelder: 'Fasaden mot øst.' },
  new Map(),
  [],
  '2026-10-17'
);
const krev = (journal: typeof medGrunnlag) =>
  sendtDen(
    journal,
    {
      type: 'krav',
      spor: 'frist',
      innhold: { frister: [{ navn: 'Overtakelse', dager: 14 }] },
      utdypning: 'Pelingen tar to uker lenger.',
    },
    '2026-10-20'
  );

it('TE kan begrunne uten dager i ett svar på både brev og e-post. Et utkast som peker på besvarte forespørsler, krever et nytt valg', async () => {
  const journal = medEpost(medBrev);
  const kjernesak = await saken(journal, 'TE');
  const u = kjernesak.utledning!;
  const brev: TilBrevkontrollen[] = [];
  const valg = reaktiv(startvalg(u));
  const props = {
    valg,
    onforkast: () => {},
    onbrevkontroll: (b: TilBrevkontrollen) => brev.push(b),
  };
  render(Fristkrav, { kjernesak, u, ...props });
  await velg(/Svarer du på/, 'Ja');
  expect(kryss(epost)).not.toBeChecked();
  expect(kryss(/Fasaden mot øst/)).not.toBeChecked();
  await fireEvent.click(kryss(epost));
  await fireEvent.click(kryss(/Fasaden mot øst/));
  await velg(/Kan du beregne/, 'Nei, ikke ennå');
  await skriv(/Hvorfor du ennå/, '   ');
  await se();
  expect(brev).toHaveLength(0);
  await skriv(/Hvorfor du ennå/, 'Vi venter på tegningene.');
  await se();
  const kilder = foresporselsvalg(u).map((f) => f.valg);
  expect(kilder).toHaveLength(2);
  expect(brev[0].kommando).toEqual({
    type: 'foresporselssvar',
    svarer_paa: kilder,
    utdypning: 'Vi venter på tegningene.',
  });
  const etter = await saken(
    skrevet(journal, 'TE', brev[0].kommando, new Map(), [], '2026-10-26'),
    'TE'
  );
  cleanup();
  render(Fristkrav, { kjernesak: etter, u: etter.utledning!, ...props });
  expect(screen.getByText(/En valgt forespørsel er endret/)).toBeVisible();
  await se();
  expect(brev).toHaveLength(1);
  expect(screen.queryByRole('radio', { checked: true })).toBeNull();
  await klikk('Fjern det gamle valget');
  await klikk(/^Fyll ut/);
  expect(screen.getByLabelText('Antall dager du krever')).toBeVisible();
  expect(screen.queryByRole('textbox', { name: /Hvorfor du ennå/ })).toBeNull();
});

it('TE kan åpne skjemaet ved dokumentet. Åpning velger verken svar eller kilde', async () => {
  await visSaken(medEpost(medGrunnlag), 'TE', 'frist');
  const knapp = screen.getByRole('button', { name: 'Svar på forespørselen' });
  expect(tekst(knapp.closest('li'))).toMatch(/e-post/i);
  await fireEvent.click(knapp);
  const svar = within(screen.getByRole('group', { name: /Svarer du på/ }));
  expect(svar.queryByRole('radio', { checked: true })).toBeNull();
  await fireEvent.click(svar.getByRole('radio', { name: 'Ja' }));
  expect(kryss(epost)).not.toBeChecked();
});

it.each(['TE', 'BH'] as const)(
  '%s ser et etterfølgende krav uten at brevet regnes som svar (VS-U163 nr. 4)',
  async (part) => {
    const { kjernesak } = await visSaken(krev(medBrev), part, 'frist');
    expect(kjernesak.visning!.spor.frist.foresporsler).toMatchObject([
      { svar: null, venterPaaDagene: false },
    ]);
    const rad = screen
      .getByRole('button', { name: /Forespørsel om spesifisert krav/i })
      .closest('li');
    expect(tekst(rad)).toMatch(/krevde 14 dager for Overtakelse 20\. oktober 2026/);
    expect(tekst(rad)).not.toMatch(
      /venter på svar|ikke besvart|svaret mangler|svarte på forespørselen/i
    );
  }
);

it('C5: begge innsigelsene følger valgt e-post fra skjema til lesing og godtakelse', async () => {
  vi.setSystemTime(new Date('2026-10-25T15:00:00Z'));
  const journal = medEpost(krev(medGrunnlag));
  const kjernesak = await saken(journal, 'BH');
  const u = kjernesak.utledning!;
  const brev: TilBrevkontrollen[] = [];
  const valg = reaktiv(tomtFristsvar());
  render(Fristsvar, {
    kjernesak,
    u,
    valg,
    onforkast: () => {},
    onbrevkontroll: (b) => brev.push(b),
  });
  expect(tekst(document.body)).toMatch(/33\.6\.2 tredje ledd/);
  expect(tekst(document.body)).toContain(
    'Byggherren kan da ikke påberope at fristen i punkt 33.6.1 er oversittet.'
  );
  await velg(/Ble det varslet/, 'Ja');
  await velg(/Er fremdriften hindret/, 'Ja');
  await velg(/Ble kravet spesifisert/, 'Nei, dagene begrenses');
  await skriv(/Dagene du måtte forstå/, '8');
  await skriv(/^Godkjente dager/, '14');
  await fireEvent.click(screen.getByRole('radio', { name: 'Svaret mangler' }));
  await se();
  expect(brev).toHaveLength(0);
  expect(screen.getByRole('link', { name: /Velg forespørselen/ })).toBeVisible();
  await fireEvent.click(kryss(epost));
  expect(screen.getByRole('radio', { name: 'Svaret mangler' })).not.toBeChecked();
  await fireEvent.click(screen.getByRole('radio', { name: 'Svaret mangler' }));
  await se();
  expect(brev).toHaveLength(1);
  expect(brev[0].kommando).toMatchObject({
    svar: [
      {
        vurderinger: {
          foresporsler: foresporselsvalg(u).map((f) => f.valg),
          foresporsel_svar_ok: false,
          mener_om_svaret: 'mangler',
          spesifisert_krav_ok: false,
          frister: [{ dager: 14, dager_maatte_forstaa: 8 }],
        },
      },
    ],
  });
  const etter = skrevet(journal, 'BH', brev[0].kommando, new Map(), [], '2026-10-25');
  cleanup();
  await visSaken(etter, 'TE', 'frist');
  const rad = screen
    .getByRole('button', { name: /Svar på krav om fristforlengelse/i })
    .closest('li');
  const kontroller = (e: Element | null) => {
    expect(tekst(e)).toMatch(epost);
    expect(tekst(e)).toContain('14 dager for Overtakelse 20. oktober 2026');
    expect(tekst(e)).toContain('33.6.2 tredje ledd');
    expect(tekst(e)).toContain('33.6.2 fjerde ledd');
    expect(tekst(e)).toContain('Partene vurderer om dokumentet oppfyller kravet til brev.');
  };
  kontroller(rad);
  await klikk('Godta svaret');
  kontroller(screen.getByRole('region', { name: 'Sending' }));
});

it('BH må fornye en foreldet henvisning. Innsigelsen følger ikke med over til en annen forespørsel', async () => {
  const kjernesak = await saken(medEpost(krev(medBrev)), 'BH');
  const u = kjernesak.utledning!;
  const brev: TilBrevkontrollen[] = [];
  const kilder = foresporselsvalg(u);
  const epostvalg = kilder.find((k) => k.kilde === 'dokument')!.valg;
  const valg = reaktiv({
    ...tomtFristsvar(),
    foresporsler: [{ ...epostvalg, dato: '2026-10-06' }],
    foresporselITide: false,
  });
  render(Fristsvar, {
    kjernesak,
    u,
    valg,
    onforkast: () => {},
    onbrevkontroll: (b) => brev.push(b),
  });
  expect(kryss(epost)).not.toBeChecked();
  expect(kryss(/Fasaden mot øst/)).not.toBeChecked();
  await velg(/Ble det varslet/, 'Ja');
  await velg(/Er fremdriften hindret/, 'Ja');
  await velg(/Ble kravet spesifisert/, 'Ja');
  await skriv(/^Godkjente dager/, '14');
  await se();
  expect(brev).toHaveLength(0);
  expect(screen.getByRole('link', { name: /En valgt forespørsel er endret/ })).toBeVisible();
  await fireEvent.click(kryss(/Fasaden mot øst/));
  const sent = () => screen.getByRole('radio', { name: 'Svarte for sent' });
  expect(sent()).not.toBeChecked();
  await fireEvent.click(sent());
  await fireEvent.click(kryss(epost));
  expect(sent()).not.toBeChecked();
  await fireEvent.click(kryss(/Fasaden mot øst/));
  await fireEvent.click(sent());
  await se();
  expect(brev).toHaveLength(1);
  expect(brev[0].kommando).toMatchObject({
    svar: [
      {
        vurderinger: {
          foresporsler: [epostvalg],
          mener_om_svaret: 'for_sent',
          foresporsel_svar_ok: false,
        },
      },
    ],
  });
});
