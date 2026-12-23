/**
 * TEs krav om fristforlengelse i Varden (G-3 i BF-20), med kjernen i minnet og fristtabellen for
 * prosjektet i merkingen: én rad per frist med dagene for den (U-1, KA-U74), en frist fra
 * fristtabellen eller en som ikke er registrert (KA-U79), et krav på 0 dager avvises (D-1, KA-U8),
 * og en ny versjon trekker en frist uttrykkelig (U-10). Skjemaet sender også varselet etter punkt
 * 33.4 alene eller registrerer det (U-13, VS-U15, VS-U16), tar et varsel gitt før utenfor
 * løsningen med datoen og brevet (U-6, OV-U5) og svarer på forespørselen etter punkt 33.6.2
 * (U-11, VS-U17).
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { readFileSync } from 'node:fs';
import { partensTekster } from '#kjerne/format/blanketten.ts';
import { minnebane } from '#kjerne/tester/bane.ts';
import { START } from '#kjerne/tester/brukerforloep.ts';
import {
  FRISTTABELLEN as FRISTTABELLEN_I_FORLOEPENE,
  kjoer,
  type Forloep,
} from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { testklokke } from '#kjerne/tester/testmiljoe.ts';
import type { Journalrad } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import {
  MERKING,
  SAK,
  linje,
  medFristvarsel,
  medGrunnlag,
  opprettet,
  skrevet,
} from '#lib/kjernesak/__tests__/provejournal.ts';
import type { TilBrevkontrollen } from '#lib/components/varden/Brevkontroll.svelte';
import Fristkrav from '#lib/components/varden/Fristkrav.svelte';
import { utkastgrensen } from './utkastgrensen.ts';
import { nyFristpost, startvalg, type Fristkravvalg } from '#lib/components/varden/fristkrav.ts';
import { reaktiv } from './reaktiv.svelte.ts';
import {
  tomKorrespondanse,
  type Korrespondansevalg,
} from '#lib/components/varden/korrespondansen.ts';
import { FRISTKRAV } from '#lib/components/varden/tekster/index.ts';
import type { Fristdato } from '#lib/kjernesak/brevtekst.ts';

const FRISTTABELLEN = [
  { fristId: 1, nummer: '5', navn: 'Mekanisk ferdigstillelse' },
  { fristId: 2, nummer: null, navn: 'Overtakelse' },
];

const BREVET = { vedlegg_id: 'v-1', filnavn: 'varsel.pdf', innhold_sha256: '0'.repeat(64) };

/** Datoene i fristtabellen (`dato` i `server/kontraktsfrister.ts`), til U-4 og U-5. */
const FRISTDATOENE = [
  { fristId: 1, dato: '2027-03-01', dagmulktbelagt: false },
  { fristId: 2, dato: '2027-06-01', dagmulktbelagt: true },
];

async function kravskjemaet(
  journal: Journalrad[],
  fristdatoer: readonly Fristdato[] = [],
  sakerIkkeForstaatt: string[] = [],
  fristtabell: typeof FRISTTABELLEN | null = FRISTTABELLEN,
  /** Skjemaet for varselet alene, som åpnes fra blokken på siden for kravet (svar 1 A i #2697). */
  hva: 'krav' | 'varsel' = 'krav',
  /** Et utkast skjemaet åpnes med, i stedet for et nytt. */
  utkast: ((u: Utledning) => Fristkravvalg) | null = null,
  /** Korrespondansen kravet legges til fra (OV-U80). */
  lagtTil: Korrespondansevalg | null = null
) {
  const sendtTilServeren: unknown[] = [];
  let registrert = false;
  let tilSporet = false;
  const kjernesak = lagKjernesak({
    sakId: SAK,
    prosjektId: 'p-1',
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
      merking: {
        ...MERKING,
        kontraktsfrister: fristtabell ?? undefined,
        fristdatoer,
        sakerIkkeForstaatt,
      },
    }),
    send: async (_sak, versjon, _id, kommando) => {
      sendtTilServeren.push(kommando);
      return { event_id: 'e-1', leveringsoppdrag: 'l-1', versjon: versjon + 1 };
    },
    lastOppVedlegg: async () => ({ ...BREVET, stoerrelse: 8 }),
  });
  await kjernesak.last();
  const sendt: TilBrevkontrollen[] = [];
  render(Fristkrav, {
    kjernesak,
    grense: utkastgrensen(kjernesak),
    u: kjernesak.utledning!,
    onbrevkontroll: (k: TilBrevkontrollen) => sendt.push(k),
    onforkast: () => {},
    onregistrert: () => (registrert = true),
    ontilSporet: () => (tilSporet = true),
    lagtTil,
    valg: utkast
      ? reaktiv(utkast(kjernesak.utledning!))
      : hva === 'varsel'
        ? reaktiv({ ...startvalg(kjernesak.utledning!), hva })
        : null,
  });
  return Object.assign(sendt, {
    sendtTilServeren,
    registrert: () => registrert,
    tilSporet: () => tilSporet,
  });
}

/** Fristen i panelet «Punktene i brevet», som lenke med nummeret, navnet og dagene (#2944). */
const iPanelet = (navn: RegExp) =>
  within(screen.getByRole('heading', { name: 'Punktene i brevet' }).closest('section')!).getByRole(
    'link',
    { name: navn }
  );

/** Forbeholdet i fristkravet er foldet sammen til TE åpner det (arbeidsvalget 14.12 i #2944). */
const aapneForbeholdet = async () => {
  const knappen = screen.getByRole('button', { name: /^Forbehold/ });
  if (knappen.getAttribute('aria-expanded') === 'false') await fireEvent.click(knappen);
};

const leggVed = async () => {
  const fil = new File(['%PDF-1.4'], 'varsel.pdf', { type: 'application/pdf' });
  await fireEvent.change(document.querySelector('input[type=file]')!, {
    target: { files: [fil] },
  });
  await screen.findByText('varsel.pdf');
};

/** Byggherren ber om dagene etter punkt 33.6.2 etter varselet (VS-U19). */
const medForesporsel = skrevet(medFristvarsel, 'BH', {
  type: 'foresporsel',
  spor: 'frist',
  hjemmel: '33.6.2',
});

/** Datoradene ved varselet, med teksten i hver rad (#3019). */
const datorader = () =>
  [...document.querySelectorAll('.datorader .rad')].map((r) =>
    r.textContent!.replace(/\s+/g, ' ').trim()
  );
const seBrevet = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
const skriv = (felt: HTMLElement, verdi: string) =>
  fireEvent.input(felt, { target: { value: verdi } });

afterEach(cleanup);

describe('TEs krav om fristforlengelse i Varden (G-3 i BF-20)', () => {
  it('kravskjemaet sender kravet og sier hvor varselet sendes, med en lenke til siden for kravet (U-13 i BF-20, svar 1 A i #2697)', async () => {
    const sendt = await kravskjemaet(medGrunnlag);
    expect(screen.queryByRole('group', { name: 'Hva sender du?' })).toBeNull();
    expect(
      screen.getByText(/^Et varsel uten krav sender du fra siden for kravet om fristforlengelse\./)
    ).toBeInTheDocument();
    await fireEvent.click(
      screen.getByRole('button', { name: 'Gå til siden for kravet om fristforlengelse' })
    );
    expect(sendt.tilSporet()).toBe(true);
    expect(screen.getByLabelText('Antall dager du krever')).toBeInTheDocument();
  });

  it('#2185: tabellhodet vises først når en frist er ferdig', async () => {
    await kravskjemaet(medGrunnlag);
    expect(document.querySelector('.kolonner')).toBeNull();
    await fireEvent.click(screen.getByRole('radio', { name: '5 Mekanisk ferdigstillelse' }));
    await skriv(screen.getByLabelText('Antall dager du krever'), '10');
    await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
    expect(document.querySelector('.kolonner')).toBeInTheDocument();
    await fireEvent.click(screen.getByRole('button', { name: 'Endre 5 Mekanisk ferdigstillelse' }));
    expect(document.querySelector('.kolonner')).toBeNull();
  });

  it('#2185: uten fristtabell fylles fristen direkte og sendes med navn og dager', async () => {
    const sendt = await kravskjemaet(medGrunnlag, [], [], null);
    expect(screen.queryByRole('radio', { name: 'En frist som ikke er registrert' })).toBeNull();
    // Tabellen kunne ikke hentes, så løsningen vet ikke om fristen er registrert.
    expect(screen.queryByText(/ikke er registrert for prosjektet/)).toBeNull();
    await skriv(await screen.findByLabelText('Navnet i kontrakten'), 'Sluttfristen');
    await skriv(screen.getByLabelText('Antall dager du krever'), '10');
    await skriv(screen.getByRole('textbox', { name: 'Begrunnelse' }), 'Pelingen tar lenger tid.');
    // Skjemaet har sin egen rekkefølge, så seksjonene og panelet har ikke brevets numre (U-6 og
    // U-8 i BF-20, svar 2 A og 3 A i #2697).
    const seksjonene = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(seksjonene.filter((t) => /^\d+\./.test(t ?? ''))).toEqual([]);
    const rekkefoelgen = ['Fristforlengelse', 'Varselet om fristforlengelse', 'Begrunnelse'].map(
      (t) => seksjonene.indexOf(t)
    );
    expect(rekkefoelgen).toEqual([...rekkefoelgen].sort((a, b) => a - b));
    expect(rekkefoelgen).not.toContain(-1);
    const panel = within(screen.getByRole('region', { name: 'Punktene i brevet' }));
    expect(panel.getByText('Fristforlengelse')).toBeVisible();
    expect(panel.queryByText(/^\d+\./)).toBeNull();
    // #2696: panelet er det samme som i vederlagskravet, og dagene leses fortsatt opp (WCAG 4.1.3).
    expect(iPanelet(/^Sluttfristen\s*,\s*10 dager$/).closest('[aria-live]')).toHaveAttribute(
      'aria-live',
      'polite'
    );
    await seBrevet();
    expect(sendt).toHaveLength(1);
    // Brevet har fortsatt numrene, med varselet først.
    expect(sendt[0]!.avsnitt.flatMap((a) => (a.overskrift ? [a.overskrift] : []))).toEqual(
      expect.arrayContaining([expect.stringMatching(/^\d+\s+Fristforlengelse$/u)])
    );
    expect(sendt[0]!.kommando).toMatchObject({
      type: 'krav',
      spor: 'frist',
      innhold: { frister: [{ navn: 'Sluttfristen', dager: 10 }] },
    });
  });

  it('det første kravet er varselet etter punkt 33.4, og brevet lages ikke før fristen, dagene og begrunnelsen er fylt ut (U-6, D-1)', async () => {
    const sendt = await kravskjemaet(medGrunnlag);
    const skjema = within(screen.getByRole('form'));
    expect(skjema.getByText('Gis i dette brevet.')).toBeInTheDocument();
    // #3019 punkt 3: virkningen står når varselet gis i brevet.
    expect(skjema.getByText('Kravet kan tapes hvis varselet kommer for sent.')).toBeInTheDocument();
    await seBrevet();
    expect(sendt).toHaveLength(0);
    const oppsummering = screen.getByRole('group', { name: 'Dette mangler før brevet kan lages:' });
    expect(
      within(oppsummering).getByText('Ny frist: Velg fristen kravet gjelder.')
    ).toBeInTheDocument();
    expect(within(oppsummering).getByText('Skriv begrunnelsen for kravet.')).toBeInTheDocument();
  });

  it('skjemaet har én kort hjelpetekst for dagene og én for begrunnelsen, uten henvisningene, rigg og drift og kulepunktene (#3019 punkt 1, 2, 5 og 7)', async () => {
    await kravskjemaet(medGrunnlag);
    const skjema = screen.getByRole('form');
    expect(
      within(skjema).getByText('Oppgi kalenderdager for hver frist. Dagene legges ikke sammen.')
    ).toBeInTheDocument();
    expect(skjema).not.toHaveTextContent(/E\.1|punkt\u00a01\.2|Kalenderdager\.|rigg og drift/);
    expect(
      within(skjema).getByText(
        'Skriv i begrunnelsen hvilke deler av arbeidene forlengelsen gjelder, hvis den ikke gjelder alle.'
      )
    ).toBeInTheDocument();
    expect(skjema.querySelector('ul.hensyn')).toBeNull();
    expect(skjema).not.toHaveTextContent('nødvendig avbrudd');
    expect(screen.getByRole('textbox', { name: /^Begrunnelse/ })).toHaveAccessibleDescription(
      'Vis virkningen forholdet har hatt på fremdriften, gjerne med fremdriftsplanen.'
    );
    // Valget av frist er fortsatt en liste (punkt 7).
    expect(within(skjema).getAllByRole('radio').length).toBeGreaterThan(1);
  });

  it('en frist fra fristtabellen og en som ikke er registrert gir én frist hver i kommandoen, med dagene for hver (KA-U74, KA-U79)', async () => {
    const sendt = await kravskjemaet(medGrunnlag);
    await fireEvent.click(screen.getByRole('radio', { name: '5 Mekanisk ferdigstillelse' }));
    await skriv(screen.getByLabelText('Antall dager du krever'), '25');
    await fireEvent.click(screen.getByRole('button', { name: 'Legg til frist' }));
    // Ingenting er valgt i den nye fristen, så fokus står på det første valget (#2149).
    const valgene = within(
      screen
        .getByRole('radio', { name: 'En frist som ikke er registrert' })
        .closest<HTMLElement>('fieldset')!
    ).getAllByRole('radio');
    expect(valgene.filter((r) => (r as HTMLInputElement).checked)).toEqual([]);
    await vi.waitFor(() => expect(valgene[0]).toHaveFocus());
    // Den første fristen lukkes til en linje i tabellen, og den nye står åpen.
    expect(
      screen.getByRole('button', { name: 'Endre 5 Mekanisk ferdigstillelse' })
    ).toBeInTheDocument();
    await fireEvent.click(screen.getByRole('radio', { name: 'En frist som ikke er registrert' }));
    await skriv(screen.getByLabelText('Navnet i kontrakten'), 'Sluttfristen');
    await skriv(screen.getByLabelText('Antall dager du krever'), '10');
    await skriv(
      screen.getByRole('textbox', { name: 'Begrunnelse' }),
      'Pelingen tar fire uker lenger.'
    );
    // Panelet har én post per frist, uten sum (U-1, #2944).
    expect(iPanelet(/^5\s+Mekanisk ferdigstillelse\s*,\s*25 dager$/)).toBeInTheDocument();
    expect(iPanelet(/^Sluttfristen\s*,\s*10 dager$/)).toBeInTheDocument();
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(sendt[0]!.kommando).toEqual({
      type: 'krav',
      spor: 'frist',
      innhold: {
        frister: [
          { frist_id: 1, dager: 25 },
          { navn: 'Sluttfristen', dager: 10 },
        ],
      },
      utdypning: 'Pelingen tar fire uker lenger.',
    });
  });

  it('valget viser datoen i kontrakten og dagmulkten, og snarveien krever like mange dager for de senere fristene, hver i sin rad (U-4, U-5)', async () => {
    const sendt = await kravskjemaet(medGrunnlag, FRISTDATOENE);
    await fireEvent.click(
      screen.getByRole('radio', { name: '5 Mekanisk ferdigstillelse · 1. mars 2027' })
    );
    expect(
      screen.getByRole('radio', { name: 'Overtakelse · 1. juni 2027 · dagmulkt' })
    ).toBeInTheDocument();
    await skriv(screen.getByLabelText('Antall dager du krever'), '20');
    // Tidslinja har fristene i kontrakten, og den krevde fristen sier dagene (U-5).
    const tidslinja = within(screen.getByRole('region', { name: 'Tidslinje' }));
    expect(tidslinja.getByText('Fristene i kontrakten')).toBeInTheDocument();
    expect(tidslinja.getByText('krevd forlenget 20 dager fra 1. mars 2027')).toBeInTheDocument();
    expect(tidslinja.getByText('dagmulkt')).toBeInTheDocument();
    await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
    await fireEvent.click(
      screen.getByRole('button', {
        name: 'Krev også 20 dager for overtakelse, som for frist 5 (mekanisk ferdigstillelse)',
      })
    );
    expect(screen.getByRole('button', { name: 'Endre Overtakelse' })).toHaveFocus();
    expect(screen.queryByRole('button', { name: /^Krev også/ })).not.toBeInTheDocument();
    await skriv(screen.getByRole('textbox', { name: 'Begrunnelse' }), 'Begrunnelse.');
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect((sendt[0]!.kommando as { innhold: { frister: unknown[] } }).innhold.frister).toEqual([
      { frist_id: 1, dager: 20 },
      { frist_id: 2, dager: 20 },
    ]);
  });

  it('lenken i «Dette mangler» åpner fristen som mangler dagene, og flytter fokus til feltet (MM-U32)', async () => {
    await kravskjemaet(medGrunnlag, FRISTDATOENE);
    await fireEvent.click(
      screen.getByRole('radio', { name: '5 Mekanisk ferdigstillelse · 1. mars 2027' })
    );
    await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
    expect(document.querySelector('li.frist .dager-celle')).toHaveTextContent('Ikke oppgitt');
    await seBrevet();
    await fireEvent.click(
      screen.getByRole('link', { name: /^5 Mekanisk ferdigstillelse: Skriv et helt antall dager/ })
    );
    expect(screen.getByLabelText('Antall dager du krever')).toHaveFocus();
  });

  it('et krav på 0 dager er ikke et krav, og feltet sier det (D-1, KA-U8)', async () => {
    const sendt = await kravskjemaet(medGrunnlag);
    await fireEvent.click(screen.getByRole('radio', { name: 'Overtakelse' }));
    await skriv(screen.getByLabelText('Antall dager du krever'), '0');
    await skriv(screen.getByRole('textbox', { name: 'Begrunnelse' }), 'Begrunnelse.');
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(
      screen.getAllByText(/Overtakelse: Et krav på 0 dager er ikke et krav/).length
    ).toBeGreaterThan(0);
  });

  it('en ny versjon har fristene fra forrige versjon, og en frist som tas ut, trekkes med ID-en (U-10)', async () => {
    const medKrav = skrevet(medGrunnlag, 'TE', {
      type: 'krav',
      spor: 'frist',
      innhold: {
        frister: [
          { nummer: '5', navn: 'Mekanisk ferdigstillelse', dager: 25 },
          { navn: 'Sluttfristen', dager: 10 },
        ],
      },
      utdypning: 'Pelingen tar fire uker lenger.',
    });
    const sendt = await kravskjemaet(medKrav);
    // #3019 punkt 3: varselet i saken står som en rad med datoen og brevet, uten regelen.
    expect(datorader()).toContainEqual(expect.stringMatching(/^Varslet \d+\. \w+ \d{4} brev \d+$/));
    expect(screen.queryByText(/uten ugrunnet opphold/)).not.toBeInTheDocument();
    // Fristene fra forrige versjon står som linjer i tabellen, og én åpnes om gangen.
    expect(screen.queryByLabelText('Antall dager du krever')).not.toBeInTheDocument();
    await fireEvent.click(screen.getByRole('button', { name: 'Endre Sluttfristen' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Trekk fristen' }));
    expect(iPanelet(/^Sluttfristen\s*,\s*Trekkes$/).closest('li')).toHaveClass('trukket');
    expect(screen.getByText(/^Kravet om forlengelse av sluttfristen trekkes/)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Angre trekket av Sluttfristen' })
    ).toBeInTheDocument();
    await fireEvent.click(screen.getByRole('button', { name: 'Endre 5 Mekanisk ferdigstillelse' }));
    await skriv(screen.getByLabelText('Antall dager du krever'), '30');
    await skriv(
      screen.getByRole('textbox', { name: 'Begrunnelse' }),
      'Pelingen tar seks uker lenger.'
    );
    await seBrevet();
    expect(sendt).toHaveLength(1);
    const innhold = (sendt[0]!.kommando as { innhold: { frister: unknown[]; trekker: string[] } })
      .innhold;
    expect(innhold.frister).toEqual([
      { id: expect.any(String), nummer: '5', navn: 'Mekanisk ferdigstillelse', dager: 30 },
    ]);
    expect(innhold.trekker).toHaveLength(1);
  });

  it('en registrert frist fra forrige versjon står fast med ID-en og fristen i tabellen, og en ny post kan ikke velge den (U-10, KA-U79, #2700)', async () => {
    const medKrav = skrevet(
      medGrunnlag,
      'TE',
      {
        type: 'krav',
        spor: 'frist',
        innhold: { frister: [{ frist_id: 1, dager: 25 }] },
        utdypning: 'Pelingen tar fire uker lenger.',
      },
      new Map(),
      FRISTTABELLEN
    );
    const sendt = await kravskjemaet(medKrav);
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    // Den faste fristen har ikke valget, så «Endre» gir fokus til dagene.
    await fireEvent.click(screen.getByRole('button', { name: 'Endre 5 Mekanisk ferdigstillelse' }));
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(screen.getByLabelText('Antall dager du krever')).toHaveFocus();
    await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Legg til frist' }));
    // Kjernen avviser samme frist to ganger i en kravversjon (`fristeneStrider`).
    expect(
      screen.getAllByRole('radio').map((r) => r.closest('label')?.textContent?.trim())
    ).toEqual(['Overtakelse', 'En frist som ikke er registrert']);
    await fireEvent.click(screen.getByRole('radio', { name: 'Overtakelse' }));
    await skriv(screen.getByLabelText('Antall dager du krever'), '5');
    await skriv(screen.getByRole('textbox', { name: 'Begrunnelse' }), 'Begrunnelse.');
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect((sendt[0]!.kommando as { innhold: { frister: unknown[] } }).innhold.frister).toEqual([
      { id: expect.any(String), frist_id: 1, dager: 25 },
      { frist_id: 2, dager: 5 },
    ]);
  });

  it('#2700: en frist som står i en annen post, er ikke et valg, og posten som har den, kan fortsatt bytte den', async () => {
    await kravskjemaet(medGrunnlag);
    await fireEvent.click(screen.getByRole('radio', { name: '5 Mekanisk ferdigstillelse' }));
    await skriv(screen.getByLabelText('Antall dager du krever'), '10');
    await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Legg til frist' }));
    expect(
      screen.queryByRole('radio', { name: '5 Mekanisk ferdigstillelse' })
    ).not.toBeInTheDocument();
    await fireEvent.click(screen.getByRole('radio', { name: 'Overtakelse' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Endre 5 Mekanisk ferdigstillelse' }));
    expect(screen.getByRole('radio', { name: '5 Mekanisk ferdigstillelse' })).toBeChecked();
    expect(screen.queryByRole('radio', { name: 'Overtakelse' })).not.toBeInTheDocument();
    expect(
      screen.getByRole('radio', { name: 'En frist som ikke er registrert' })
    ).toBeInTheDocument();
  });

  // Kilde: oppdragsgiver 19.12 i #3143 («Fyll ut» på poster som ikke er fylt ut).
  it('en frist uten dager har «Fyll ut», og en utfylt frist har «Endre»', async () => {
    await kravskjemaet(medGrunnlag, [], [], FRISTTABELLEN, 'krav', (u) => ({
      ...startvalg(u),
      frister: [
        { ...nyFristpost(), frist: 1, dager: '5' },
        { ...nyFristpost(), frist: 2, dager: '' },
      ],
    }));
    expect(screen.getAllByRole('button', { name: /^Endre / })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /^Fyll ut / })).toHaveLength(1);
  });

  it('#2700: et utkast med samme frist i to poster viser fristen som valgt i posten, og sendes ikke før den ene er fjernet', async () => {
    const sendt = await kravskjemaet(medGrunnlag, [], [], FRISTTABELLEN, 'krav', (u) => ({
      ...startvalg(u),
      frister: [
        { ...nyFristpost(), frist: 1, dager: '5' },
        { ...nyFristpost(), frist: 1, dager: '6' },
      ],
    }));
    await fireEvent.click(
      screen.getAllByRole('button', { name: 'Endre 5 Mekanisk ferdigstillelse' })[0]!
    );
    expect(screen.getByRole('radio', { name: '5 Mekanisk ferdigstillelse' })).toBeChecked();
    await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
    await skriv(screen.getByRole('textbox', { name: 'Begrunnelse' }), 'Begrunnelse.');
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(screen.getAllByText(/Fristen står allerede i kravet/).length).toBeGreaterThan(0);
  });

  it('#2700: når valget har datoen, sier den åpne fristen den ikke en gang til under valget', async () => {
    await kravskjemaet(medGrunnlag, FRISTDATOENE);
    await fireEvent.click(
      screen.getByRole('radio', { name: '5 Mekanisk ferdigstillelse · 1. mars 2027' })
    );
    expect(screen.queryByText(/etter kontrakten\./)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Antall dager du krever')).not.toHaveAttribute(
      'aria-describedby',
      expect.stringMatching(/-gjeldende/)
    );
  });

  it('merket ved spørsmålet om varselet sier «pkt. 33.4», fordi henvisningen står alene (OV-U75)', async () => {
    await kravskjemaet(medGrunnlag);
    const varselet = screen.getByRole('heading', { name: 'Varselet om fristforlengelse' });
    expect(varselet.parentElement).toHaveTextContent(/pkt\. 33\.4$/);
    expect(varselet.parentElement).not.toHaveTextContent('punkt 33.4');
  });

  it('TE kan bare varsle etter punkt 33.4, uten dager, og «Når du sender» sier virkningen (U-13, VS-U15)', async () => {
    const sendt = await kravskjemaet(medGrunnlag, [], [], FRISTTABELLEN, 'varsel');
    expect(screen.queryByLabelText('Antall dager du krever')).not.toBeInTheDocument();
    expect(
      screen.getByText('Varselet etter punkt 33.4. Antall dager er ikke oppgitt.')
    ).toBeInTheDocument();
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(sendt[0]!.kommando).toEqual({ type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    expect(sendt[0]!.virkninger[0]).toMatch(/^Varselet etter punkt\u00a033\.4 sendes i dag/);
  });

  it('varselet alene har radene og virkningen og ingen regeltekst, og et varsel som legges til, har ikke virkningen (#3044)', async () => {
    const klarOver = skrevet([opprettet], 'TE', {
      type: 'krav',
      spor: 'forhold',
      innhold: {
        hovedkategori: 'svikt',
        underkategori: 'grunnforhold',
        klar_over_forholdet: '2026-10-01',
      },
      utdypning: 'Leire der rapporten sa fjell.',
    });
    await kravskjemaet(klarOver, [], [], FRISTTABELLEN, 'varsel');
    const varselet = screen
      .getByRole('heading', { name: 'Varselet om fristforlengelse' })
      .closest('section')!;
    expect(datorader()).toEqual([
      'Klar over forholdet 1. oktober 2026 oppgitt i brev 1',
      expect.stringMatching(/^Varsles /),
      expect.stringMatching(/^Tid brukt \d+ kalenderdager$/),
    ]);
    expect(
      within(varselet).getByText('Kravet kan tapes hvis varselet kommer for sent.')
    ).toBeVisible();
    expect(varselet).not.toHaveTextContent(/punkt\s33\.6\.1|angi og begrunne/);
    await fireEvent.click(
      screen.getByRole('button', { name: 'Legg til et varsel du har sendt før' })
    );
    expect(
      within(varselet).queryByText('Kravet kan tapes hvis varselet kommer for sent.')
    ).toBeNull();
  });

  it('et varsel som registreres, har stempelet «Utkast · ikke lagt til» i panelet, som ved tittelen, ikke «ikke sendt» (#2942 punkt 5)', async () => {
    await kravskjemaet(medGrunnlag, [], [], FRISTTABELLEN, 'varsel');
    expect(screen.getByText('Utkast · ikke sendt')).toBeInTheDocument();
    await fireEvent.click(
      screen.getByRole('button', { name: 'Legg til et varsel du har sendt før' })
    );
    expect(screen.getAllByText('Utkast · ikke lagt til')).toHaveLength(1);
    expect(screen.queryByText('Utkast · ikke sendt')).toBeNull();
  });

  it('«Hvordan varsler du?» er ikke et valg: lenken åpner feltene for korrespondansen, og «Send varselet nå» tømmer dem (#3082 punkt 3)', async () => {
    await kravskjemaet(medGrunnlag, [], [], FRISTTABELLEN, 'varsel');
    expect(screen.queryByRole('group', { name: 'Hvordan varsler du?' })).toBeNull();
    expect(screen.queryByLabelText('Datoen det ble sendt')).toBeNull();
    await fireEvent.click(
      screen.getByRole('button', { name: 'Legg til et varsel du har sendt før' })
    );
    // Lenken står før feltene, så Tab går fra lenken inn i dem (WCAG 2.4.3).
    expect(
      screen
        .getByRole('button', { name: 'Send varselet nå' })
        .compareDocumentPosition(screen.getByLabelText('Datoen det ble sendt'))
    ).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    await skriv(screen.getByLabelText('Datoen det ble sendt'), '2026-10-05');
    await fireEvent.click(screen.getByRole('button', { name: 'Send varselet nå' }));
    expect(screen.queryByLabelText('Datoen det ble sendt')).toBeNull();
    expect(screen.getByRole('button', { name: 'Se brevet før sending' })).toBeInTheDocument();
    await fireEvent.click(
      screen.getByRole('button', { name: 'Legg til et varsel du har sendt før' })
    );
    expect(screen.getByLabelText<HTMLInputElement>('Datoen det ble sendt').value).toBe('');
  });

  it('et varsel sendt utenfor løsningen registreres med typen, sendemåten, datoen, dokumentet og beskrivelsen, uten brevkontroll (U-13, VS-U16, LV-U45, OV-U79)', async () => {
    const sendt = await kravskjemaet(medGrunnlag, [], [], FRISTTABELLEN, 'varsel');
    await fireEvent.click(
      screen.getByRole('button', { name: 'Legg til et varsel du har sendt før' })
    );
    const registrer = () =>
      fireEvent.click(screen.getByRole('button', { name: 'Registrer varselet' }));
    await registrer();
    const mangler = within(
      screen.getByRole('group', { name: 'Dette mangler før brevet kan lages:' })
    );
    expect(mangler.getByText('Oppgi datoen varselet ble sendt.')).toBeInTheDocument();
    expect(mangler.getByText('Legg ved dokumentet du varslet i.')).toBeInTheDocument();
    expect(mangler.getByText('Beskriv varselet.')).toBeInTheDocument();
    // VS-U72: opplysningen fra kapittel B står ved registreringen, som ved punkt 32.2 (VS-U39).
    expect(
      screen.getByText(/^Etter kapittel B i kontraktsgrunnlaget skal varsel om endring sendes/)
    ).toBeInTheDocument();
    // Skjermleseren leser opplysningen når spørsmålet om typen får fokus (uu-sjekk).
    expect(
      screen.getByRole('group', { name: 'Hvordan ble varselet gitt?' })
    ).toHaveAccessibleDescription(/^Etter kapittel B i kontraktsgrunnlaget/);
    const gitt = within(screen.getByRole('group', { name: 'Hvordan ble varselet gitt?' }));
    // Etiketten for vedlegget gjelder alle typene (#2056, oppdragsgiver 16.11).
    expect(screen.getByText('Dokumentet du varslet i')).toBeInTheDocument();
    await fireEvent.click(gitt.getByRole('radio', { name: 'E-post' }));
    expect(screen.getByText('Dokumentet du varslet i')).toBeInTheDocument();
    await fireEvent.click(gitt.getByRole('radio', { name: 'Brev' }));
    expect(screen.getByText('Dokumentet du varslet i')).toBeInTheDocument();
    // OV-U79: sendemåten oppgis for et brev.
    await registrer();
    expect(mangler.getByText('Velg hvordan brevet ble sendt.')).toBeInTheDocument();
    await fireEvent.click(screen.getByRole('radio', { name: 'Per post' }));
    await skriv(screen.getByLabelText('Datoen det ble sendt'), '2026-10-05');
    await leggVed();
    await skriv(
      screen.getByLabelText('Kort beskrivelse av varselet'),
      'Varsel om forsinket tegning.'
    );
    await registrer();
    expect(sendt).toHaveLength(0);
    expect(sendt.sendtTilServeren).toEqual([
      {
        type: 'varsel',
        varsler: [{ hjemmel: '33.4' }],
        sendt: '2026-10-05',
        korrespondansetype: 'brev',
        sendemaate: 'post',
        beskrivelse: 'Varsel om forsinket tegning.',
        dokumentasjon: ['v-1'],
      },
    ]);
    await vi.waitFor(() => expect(sendt.registrert()).toBe(true));
  });

  it('det som mangler, står i skjemaets rekkefølge: fristen før varselet gitt før og begrunnelsen (U-6 i BF-20, #2697)', async () => {
    await kravskjemaet(medGrunnlag);
    await fireEvent.click(screen.getByRole('button', { name: 'Varselet er gitt før' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Se brevet før sending' }));
    const lenkene = within(
      screen.getByRole('group', { name: 'Dette mangler før brevet kan lages:' })
    )
      .getAllByRole('link')
      .map((l) => l.textContent ?? '');
    const foerste = (m: RegExp) => lenkene.findIndex((t) => m.test(t));
    expect(foerste(/frist/i)).toBeGreaterThanOrEqual(0);
    expect(foerste(/frist/i)).toBeLessThan(foerste(/dato/i));
    expect(foerste(/dato/i)).toBeLessThan(foerste(/begrunnelse/i));
  });

  it('et varsel gitt før, utenfor løsningen, står i kravet med datoen og brevet som vedlegg (U-6, OV-U5)', async () => {
    const sendt = await kravskjemaet(medGrunnlag);
    await fireEvent.click(screen.getByRole('button', { name: 'Varselet er gitt før' }));
    await fireEvent.click(screen.getByRole('radio', { name: 'Overtakelse' }));
    await skriv(screen.getByLabelText('Antall dager du krever'), '20');
    await skriv(screen.getByRole('textbox', { name: 'Begrunnelse' }), 'Begrunnelse.');
    await seBrevet();
    expect(sendt).toHaveLength(0);
    await skriv(screen.getByLabelText('Datoen det ble sendt'), '2026-10-05');
    await leggVed();
    const gitt = within(screen.getByRole('group', { name: 'Hvordan ble varselet gitt?' }));
    await fireEvent.click(gitt.getByRole('radio', { name: 'Brev' }));
    await fireEvent.click(screen.getByRole('radio', { name: 'Som PDF i e-post' }));
    await skriv(
      screen.getByLabelText('Kort beskrivelse av varselet'),
      'Varsel om forsinket tegning.'
    );
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(sendt[0]!.kommando).toMatchObject({
      type: 'krav',
      varsel: {
        sendt: '2026-10-05',
        korrespondansetype: 'brev',
        sendemaate: 'pdf_e_post',
        beskrivelse: 'Varsel om forsinket tegning.',
        dokumentasjon: ['v-1'],
      },
    });
    // Brevet sier når varselet ble gitt (OV-U5).
    expect(JSON.stringify(sendt[0]!.avsnitt)).toMatch(/5\. oktober 2026/);
  });

  it('varselet gitt før kan oppgis som samme korrespondanse som byggherren har lagt til, og kravet sender henvisningen (OV-U131, #2609)', async () => {
    const bhsBrev = skrevet(
      medGrunnlag,
      'BH',
      {
        type: 'registrert_brev',
        spor: ['frist'],
        sendt: '2026-10-06',
        korrespondansetype: 'e_post',
        beskrivelse: 'Varsel om fristforlengelse fra totalentreprenøren.',
        dokumentasjon: ['v-1'],
        avsender: 'TE',
      },
      new Map([['v-1', BREVET]])
    );
    const sendt = await kravskjemaet(bhsBrev);
    await fireEvent.click(screen.getByRole('button', { name: 'Varselet er gitt før' }));
    await fireEvent.click(screen.getByRole('radio', { name: 'Overtakelse' }));
    await skriv(screen.getByLabelText('Antall dager du krever'), '20');
    await skriv(screen.getByRole('textbox', { name: 'Begrunnelse' }), 'Begrunnelse.');
    await skriv(screen.getByLabelText('Datoen det ble sendt'), '2026-10-05');
    await leggVed();
    const gitt = within(screen.getByRole('group', { name: 'Hvordan ble varselet gitt?' }));
    await fireEvent.click(gitt.getByRole('radio', { name: 'E-post' }));
    await skriv(screen.getByLabelText('Kort beskrivelse av varselet'), 'Varsel på e-post.');
    const samme = within(
      screen.getByRole('group', { name: /^Har byggherren lagt til varselet\?/ })
    );
    await fireEvent.click(
      samme.getByRole('radio', { name: /Varsel om fristforlengelse fra totalentreprenøren\./ })
    );
    await seBrevet();
    expect(sendt).toHaveLength(1);
    const bh = bhsBrev.at(-1)!.event_id;
    expect(sendt[0]!.kommando).toMatchObject({ varsel: { samme_korrespondanse: bh } });
  });

  it('kontrollsak: uten korrespondanse byggherren har lagt til, spør kravskjemaet ikke om den (OV-U131)', async () => {
    await kravskjemaet(medGrunnlag);
    await fireEvent.click(screen.getByRole('button', { name: 'Varselet er gitt før' }));
    expect(screen.queryByText(/^Har byggherren lagt til/)).toBeNull();
  });

  it('VS-U34, LV-U45: et varsel gitt før i kravet krever typen, og kravet sender den (C1 i #2056)', async () => {
    const sendt = await kravskjemaet(medGrunnlag);
    await fireEvent.click(screen.getByRole('button', { name: 'Varselet er gitt før' }));
    await fireEvent.click(screen.getByRole('radio', { name: 'Overtakelse' }));
    await skriv(screen.getByLabelText('Antall dager du krever'), '20');
    await skriv(screen.getByRole('textbox', { name: 'Begrunnelse' }), 'Begrunnelse.');
    await skriv(screen.getByLabelText('Datoen det ble sendt'), '2026-10-05');
    await leggVed();
    await skriv(screen.getByLabelText('Kort beskrivelse av varselet'), 'Varsel på e-post.');
    await seBrevet();
    expect(sendt, 'uten typen sendes ingenting').toHaveLength(0);
    const mangler = within(
      screen.getByRole('group', { name: 'Dette mangler før brevet kan lages:' })
    );
    expect(mangler.getByText('Velg hvordan varselet ble gitt.')).toBeInTheDocument();
    const gitt = within(screen.getByRole('group', { name: 'Hvordan ble varselet gitt?' }));
    await fireEvent.click(gitt.getByRole('radio', { name: 'E-post' }));
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(sendt[0]!.kommando).toMatchObject({
      varsel: { korrespondansetype: 'e_post', beskrivelse: 'Varsel på e-post.' },
    });
    // OV-U79: bare et brev har sendemåten.
    expect((sendt[0]!.kommando as { varsel: object }).varsel).not.toHaveProperty('sendemaate');
  });

  it('et varsel gitt før har raden for tiden fra datoen TE ble klar over forholdet først når datoen for varselet er oppgitt (U-6, #3019)', async () => {
    const klarOver = skrevet([opprettet], 'TE', {
      type: 'krav',
      spor: 'forhold',
      innhold: {
        hovedkategori: 'svikt',
        underkategori: 'grunnforhold',
        klar_over_forholdet: '2026-10-01',
      },
      utdypning: 'Leire der rapporten sa fjell.',
    });
    await kravskjemaet(klarOver);
    // #3019 punkt 4: datoen står som en rad, ikke som et spørsmål.
    expect(screen.queryByText(/^Når ble totalentreprenøren klar over forholdet/)).toBeNull();
    expect(datorader()).toEqual([
      'Klar over forholdet 1. oktober 2026 oppgitt i brev 1',
      expect.stringMatching(/^Varsles /),
      expect.stringMatching(/^Tid brukt \d+ kalenderdager$/),
    ]);
    await fireEvent.click(screen.getByRole('button', { name: 'Varselet er gitt før' }));
    expect(datorader()).toEqual(['Klar over forholdet 1. oktober 2026 oppgitt i brev 1']);
    await skriv(screen.getByLabelText('Datoen det ble sendt'), '2026-10-05');
    expect(datorader()).toEqual([
      'Klar over forholdet 1. oktober 2026 oppgitt i brev 1',
      'Varslet 5. oktober 2026',
      'Tid brukt 4 kalenderdager',
    ]);
  });

  it('tiden brukt regnes i kalenderdager i Oslo, også for et varsel sendt like etter midnatt (#3019)', async () => {
    const forholdet = skrevet([opprettet], 'TE', {
      type: 'krav',
      spor: 'forhold',
      innhold: {
        hovedkategori: 'svikt',
        underkategori: 'grunnforhold',
        klar_over_forholdet: '2026-10-16',
      },
      utdypning: 'Leire der rapporten sa fjell.',
    });
    // Det første kravet i sporet er varselet etter punkt 33.4 (`varselVedKravet`).
    const varselet = skrevet(forholdet, 'TE', {
      type: 'krav',
      spor: 'frist',
      innhold: { frister: [{ navn: 'Sluttfristen', dager: 10 }] },
      utdypning: 'Pelingen tar fire uker lenger.',
    });
    // 00.30 16. oktober i Oslo.
    varselet[varselet.length - 1] = {
      ...varselet.at(-1)!,
      tidsstempel: '2026-10-15T22:30:00.000Z',
    };
    await kravskjemaet(varselet);
    expect(datorader()).toEqual([
      'Klar over forholdet 16. oktober 2026 oppgitt i brev 1',
      'Varslet 16. oktober 2026 brev 2',
      'Tid brukt 0 kalenderdager',
    ]);
  });

  it('byggherrens forespørsel etter punkt 33.6.2 vises, og bokstav b sender begrunnelsen som svar på den (U-11, VS-U17)', async () => {
    const sendt = await kravskjemaet(medForesporsel);
    expect(
      screen.getByText(/^Byggherren ber deg angi og begrunne antall dager/)
    ).toBeInTheDocument();
    // #2178: Brevhodet viser kjernens tittel for kravet etter bokstav a.
    const hode = screen
      .getByRole('heading', { name: /^Krav om fristforlengelse/ })
      .closest('header')!;
    expect(hode.querySelector('.gjelder')).toHaveTextContent(/^i brev \d+ av /);
    expect(hode).not.toHaveTextContent(/Vår ref\./);
    // #3019 punkt 6: hodet sier ikke at kravet er det første.
    expect(hode).not.toHaveTextContent('Dette er det første kravet');
    // #3082 punkt 2: spørsmålet med «Ja» og «Nei, ikke ennå», og henvisningen uten «bokstav».
    const beregne = screen.getByRole('group', { name: /^Kan du beregne dagene nå\?/ });
    expect(beregne.querySelector('legend')).toHaveTextContent(
      'Kan du beregne dagene nå?, pkt. 33.6.2 annet ledd'
    );
    expect(
      within(beregne)
        .getAllByRole('radio')
        .map((r) => r.closest('label')!.textContent!.trim())
    ).toEqual(['Ja', 'Nei, ikke ennå']);
    // #3338: ingen av svarene er valgt på forhånd, og skjemaet sier fra når svaret mangler.
    expect(within(beregne).queryByRole('radio', { checked: true })).toBeNull();
    expect(screen.queryByRole('region', { name: /^Begrunnelse/ })).not.toBeInTheDocument();
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(within(beregne).getByText('Svar på om du kan beregne dagene nå.')).toBeVisible();
    expect(
      screen.getByRole('link', { name: 'Svar på om du kan beregne dagene nå.' })
    ).toHaveAttribute('href', `#${beregne.id}`);
    await fireEvent.click(within(beregne).getByRole('radio', { name: 'Ja' }));
    expect(screen.getByRole('region', { name: /^Begrunnelse/ })).toBeInTheDocument();
    expect(within(beregne).queryByText('Svar på om du kan beregne dagene nå.')).toBeNull();
    // Feltene som vises først nå, har ingen feil før neste forsøk.
    expect(screen.queryByText('Skriv begrunnelsen for kravet.')).toBeNull();
    await seBrevet();
    expect(sendt).toHaveLength(0);
    expect(screen.getAllByText('Skriv begrunnelsen for kravet.').length).toBeGreaterThan(0);
    await fireEvent.click(within(beregne).getByRole('radio', { name: 'Nei, ikke ennå' }));
    expect(screen.queryByLabelText('Antall dager du krever')).not.toBeInTheDocument();
    await seBrevet();
    expect(sendt).toHaveLength(0);
    await skriv(
      screen.getByRole('textbox', { name: 'Hvorfor du ennå ikke kan beregne dagene' }),
      'Omfanget av omprosjekteringen er ikke kjent.'
    );
    await seBrevet();
    expect(sendt).toHaveLength(1);
    expect(sendt[0]!.kommando).toEqual({
      type: 'foresporselssvar',
      gjelder: expect.any(String),
      utdypning: 'Omfanget av omprosjekteringen er ikke kjent.',
    });
    expect(sendt[0]!.virkninger).toEqual([
      'Svaret er en begrunnelse etter punkt\u00a033.6.2 annet ledd b. For kravet du sender senere, gjelder punkt\u00a033.6.1 (punkt\u00a033.6.2 femte ledd).',
    ]);
  });

  it('et utkast der TE har svart på om dagene kan beregnes, beholder svaret (#3338)', async () => {
    await kravskjemaet(medForesporsel, [], [], FRISTTABELLEN, 'krav', (u) => ({
      ...startvalg(u),
      bokstav: 'b',
    }));
    const beregne = screen.getByRole('group', { name: /^Kan du beregne dagene nå\?/ });
    expect(within(beregne).getByRole('radio', { name: 'Nei, ikke ennå' })).toBeChecked();
    expect(
      screen.getByRole('textbox', { name: 'Hvorfor du ennå ikke kan beregne dagene' })
    ).toBeInTheDocument();
  });

  describe('Gjeldende frist og ny dato (U-2, U-5, D-9, KA-U77, KA-U79)', () => {
    /** Frist 1 er forlenget 10 dager i en annen sak og 5 dager i denne saken (KA-U77). */
    const FORLENGET: Fristdato[] = [
      {
        fristId: 1,
        dato: '2027-03-01',
        dagmulktbelagt: false,
        forlengelser: [
          { sakId: 'sak-a', sakskode: null, dager: 10 },
          { sakId: SAK, sakskode: null, dager: 5 },
        ],
      },
      { fristId: 2, dato: '2027-03-20', dagmulktbelagt: false },
    ];

    it('gjeldende frist har forlengelsen i den andre saken, ikke i saken selv, og ny dato er regnet fra den, også i raden (D-9, KA-U77, HF-U5)', async () => {
      await kravskjemaet(medGrunnlag, FORLENGET);
      await fireEvent.click(
        screen.getByRole('radio', { name: '5 Mekanisk ferdigstillelse · 11. mars 2027' })
      );
      const gjeldende = screen.getByText(/^Fristen er 11\. mars 2027/);
      expect(gjeldende).toHaveTextContent('Sak sak-a forlenget fristen med 10 dager.');
      expect(gjeldende).not.toHaveTextContent(SAK);
      expect(gjeldende).toHaveTextContent(
        'Den nye datoen forutsetter at dagene kommer i tillegg til den avtalte forlengelsen.'
      );
      const feltet = screen.getByLabelText('Antall dager du krever');
      expect(feltet.getAttribute('aria-describedby')).toContain(gjeldende.id);
      await skriv(feltet, '20');
      expect(screen.getByText('Ny dato: 31. mars 2027.')).toBeInTheDocument();
      await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
      const raden = screen.getByRole('listitem', { name: '5 Mekanisk ferdigstillelse' });
      expect(raden).toHaveTextContent(/Dato før kravet:\s*Dato før kravet11\. mars 2027/);
      expect(raden).toHaveTextContent(/Ny dato:\s*Ny dato31\. mars 2027/);
      expect(raden).toHaveTextContent('forlenget 10 dager i sak sak-a');
      expect(raden).not.toHaveTextContent(`i sak ${SAK}`);
    });

    it('tidslinja har den krevde fristen på den nye datoen, i rekkefølgen fristene får hvis kravet godtas (U-5)', async () => {
      await kravskjemaet(medGrunnlag, FORLENGET);
      await fireEvent.click(
        screen.getByRole('radio', { name: '5 Mekanisk ferdigstillelse · 11. mars 2027' })
      );
      await skriv(screen.getByLabelText('Antall dager du krever'), '20');
      const tidslinja = within(screen.getByRole('region', { name: 'Tidslinje' }));
      const fristene = within(tidslinja.getByRole('list', { name: 'Fristene i kontrakten' }));
      expect(fristene.getAllByRole('listitem').map((li) => li.textContent?.trim())).toEqual([
        expect.stringMatching(/^20\. mars 2027\s*Overtakelse/),
        expect.stringMatching(
          /^31\. mars 2027\s*5 Mekanisk ferdigstillelse\s*krevd forlenget 20 dager fra 11\. mars 2027/
        ),
      ]);
    });

    it('saken selv i sakene kjernen ikke forstår, gjør ikke gjeldende frist ukjent (MM-U2, KA-U77)', async () => {
      await kravskjemaet(medGrunnlag, FORLENGET, [SAK]);
      await fireEvent.click(
        screen.getByRole('radio', { name: '5 Mekanisk ferdigstillelse · 11. mars 2027' })
      );
      expect(screen.getByText(/^Fristen er 11\. mars 2027/)).toBeInTheDocument();
    });

    it('en annen sak kjernen ikke forstår, gjør gjeldende frist ukjent, og skjemaet viser ingen ny dato (MM-U2)', async () => {
      await kravskjemaet(medGrunnlag, FORLENGET, ['sak-b']);
      await fireEvent.click(
        screen.getByRole('radio', { name: '5 Mekanisk ferdigstillelse · 1. mars 2027' })
      );
      expect(
        screen.getByText(
          'Fristen er 1. mars 2027 i kontrakten. Forlengelsene i andre saker kan ikke regnes med, fordi en annen sak i prosjektet ikke kan leses.'
        )
      ).toBeInTheDocument();
      await skriv(screen.getByLabelText('Antall dager du krever'), '20');
      expect(screen.queryByText(/^Ny dato: /)).not.toBeInTheDocument();
      // Tidslinja viser ikke datoen i kontrakten som en ny dato.
      const tidslinja = within(screen.getByRole('region', { name: 'Tidslinje' }));
      expect(
        tidslinja.getByText('krevd forlenget 20 dager · ny dato kan ikke regnes nå')
      ).toBeInTheDocument();
      await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
      const raden = screen.getByRole('listitem', { name: '5 Mekanisk ferdigstillelse' });
      expect(raden).toHaveTextContent(/Dato før kravet:\s*Dato før kravet–/);
      expect(raden).toHaveTextContent(/Ny dato:\s*Ny datoKan ikke regnes nå/);
    });

    it('en frist som ikke er registrert, har ingen ny dato, og skjemaet sier hvorfor (KA-U79)', async () => {
      await kravskjemaet(medGrunnlag, FORLENGET);
      await fireEvent.click(screen.getByRole('radio', { name: 'En frist som ikke er registrert' }));
      // Før fristen har et navn, heter den «Ny frist», også når den ikke er registrert (U-1).
      expect(screen.queryByText(/Ny frist 0/)).toBeNull();
      expect(screen.getByRole('heading', { name: 'Ny frist' })).toBeInTheDocument();
      const hvorfor = screen.getByText('Fristen er ikke registrert for prosjektet.');
      expect(
        screen.getByLabelText('Antall dager du krever').getAttribute('aria-describedby')
      ).toContain(hvorfor.id);
      await skriv(screen.getByLabelText('Antall dager du krever'), '20');
      expect(screen.queryByText(/^Ny dato: /)).not.toBeInTheDocument();
      await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
      expect(
        screen.getAllByRole('listitem').find((li) => li.classList.contains('frist'))
      ).toHaveTextContent(/Ny dato:\s*Ny datoIkke registrert/);
    });
  });
});

describe('veiledningen ved forespørselen etter punkt 33.6.2 regner fra datoen brevet ble sendt (#2485)', () => {
  // Kjernen tar i dag ikke imot forespørselen lagt til (OV-U113), så tilfellet prøves i teksten.
  const brevet = { nummer: null, omtale: 'byggherrens brev av 1. oktober 2026' };

  it('et brev lagt til viser datoen det ble sendt og datoen det ble lagt til, uten «mottatt» (designdelen i VS-U97, LV-U86 punkt 1)', () => {
    const tekst = FRISTKRAV.foresporsel(brevet as never, '2026-10-01', 10, '2026-10-11T08:00:00Z');
    expect(tekst).toContain('sendt 1. oktober 2026, for 10 dager siden, lagt til 11. oktober 2026');
    expect(tekst).not.toContain('mottatt');
  });

  it('kontrollsak: et brev sendt herfra har bare datoen det ble sendt', () => {
    const tekst = FRISTKRAV.foresporsel(brevet as never, '2026-10-01', 0, null);
    expect(tekst).toContain('sendt 1. oktober 2026, i dag)');
    expect(tekst).not.toContain('lagt til');
  });
});

describe('forbeholdet sist i fristkravet, med standpunktet til svaret i en ny versjon (LV-U74, LV-U95, #2720)', () => {
  const STANDPUNKTET = 'Totalentreprenøren er ikke enig i at hindringen er for liten.';

  it('en ny versjon har ikke feltet for standpunktet, og forbeholdet nevner svaret og står sist i brevet', async () => {
    // BF-45 til byggherrens svar på fristkravet (D4).
    const steg = (
      JSON.parse(readFileSync('docs/domenetabell/brukerforlop/BF-45.json', 'utf8')) as {
        steg: Handling[];
      }
    ).steg.slice(0, 4);
    const bane = minnebane({ sakstittel: 'Pelingen' });
    const forloep: Forloep = { id: 'standpunkt', rader: [], start: null, steg, kontroller: [] };
    await kjoer(forloep, bane, { valg: { klokke: testklokke(START) } });
    const sendt = await kravskjemaet(await bane.journal(), [], [], FRISTTABELLEN_I_FORLOEPENE);
    expect(screen.queryByRole('textbox', { name: /standpunkt/i })).toBeNull();
    await aapneForbeholdet();
    const feltet = screen.getByRole('textbox', { name: /^Forbehold/ });
    expect(feltet).toHaveAccessibleDescription(
      'Skriv forbehold som ikke står andre steder i skjemaet.'
    );
    await skriv(feltet, ` ${STANDPUNKTET} `);
    // En ny versjon som bare gjentar kravet, avvises (#1376), så dagene endres.
    await fireEvent.click(screen.getAllByRole('button', { name: /^Endre / })[0]!);
    await skriv(screen.getByLabelText('Antall dager du krever'), '30');
    await skriv(screen.getByRole('textbox', { name: /Begrunnelse/ }), 'Pelingen tar lenger.');
    await seBrevet();
    expect(sendt[0]!.kommando.forbehold).toBe(STANDPUNKTET);
    expect(sendt[0]!.kommando).not.toHaveProperty('utdypninger');
    expect(sendt[0]!.avsnitt.at(-1)).toMatchObject({ punkt: 'forbehold' });
    expect(partensTekster(sendt[0]!.avsnitt.at(-1)!)).toEqual([
      { noekkel: 'forbehold', tekst: STANDPUNKTET },
    ]);
    expect(partensTekster(sendt[0]!.avsnitt[0]!)).toEqual([]);
  });

  it('brevkontrollen sier fra når en frist i den nye versjonen har dagene byggherren godkjente, ellers ikke (KA-U90, U-20 i BF-14)', async () => {
    const steg = (
      JSON.parse(readFileSync('docs/domenetabell/brukerforlop/BF-45.json', 'utf8')) as {
        steg: Handling[];
      }
    ).steg.slice(0, 4);
    for (const [dagene, varsles] of [
      ['14', true],
      ['30', false],
    ] as const) {
      const bane = minnebane({ sakstittel: 'Pelingen' });
      const forloep: Forloep = { id: 'samme', rader: [], start: null, steg, kontroller: [] };
      await kjoer(forloep, bane, { valg: { klokke: testklokke(START) } });
      const sendt = await kravskjemaet(await bane.journal(), [], [], FRISTTABELLEN_I_FORLOEPENE);
      await fireEvent.click(screen.getAllByRole('button', { name: /^Endre / })[1]!);
      await skriv(screen.getByLabelText('Antall dager du krever'), dagene);
      await skriv(screen.getByRole('textbox', { name: /Begrunnelse/ }), 'Pelingen tar lenger.');
      await seBrevet();
      const virkninger = sendt[0]!.virkninger.join(' ');
      expect(virkninger).toMatch(/Du kan ikke godta svaret i brev \d+ etter at brevet er sendt\./);
      expect(/samme antall dager som byggherren godkjente i brev \d+\./.test(virkninger)).toBe(
        varsles
      );
      cleanup();
    }
  });

  it('et første krav har forbeholdet sist, uten noe om et svar (LV-U74)', async () => {
    const sendt = await kravskjemaet(medGrunnlag);
    await aapneForbeholdet();
    const feltet = screen.getByRole('textbox', { name: /^Forbehold/ });
    expect(feltet).toHaveAccessibleDescription(
      'Skriv forbehold som ikke står andre steder i skjemaet.'
    );
    await fireEvent.click(screen.getByRole('radio', { name: 'Overtakelse' }));
    await skriv(screen.getByLabelText('Antall dager du krever'), '30');
    await skriv(screen.getByRole('textbox', { name: /Begrunnelse/ }), 'Pelingen tar lenger.');
    await skriv(feltet, 'Kravet forutsetter at pelearbeidet kan gjøres på dagtid.');
    await seBrevet();
    expect(sendt[0]!.avsnitt.at(-1)).toMatchObject({ punkt: 'forbehold' });
    expect(partensTekster(sendt[0]!.avsnitt.at(-1)!)).toEqual([
      {
        noekkel: 'forbehold',
        tekst: 'Kravet forutsetter at pelearbeidet kan gjøres på dagtid.',
      },
    ]);
  });

  it('bare varselet har ikke forbeholdet (kontrollsak)', async () => {
    await kravskjemaet(medGrunnlag, [], [], FRISTTABELLEN, 'varsel');
    expect(screen.queryByRole('region', { name: /^Forbehold/ })).toBeNull();
  });
});

describe('fristene som poster i panelet «Punktene i brevet», som åpner fristen og flytter fokus dit (#2944)', () => {
  const MED_TO_FRISTER = skrevet(medGrunnlag, 'TE', {
    type: 'krav',
    spor: 'frist',
    innhold: {
      frister: [
        { nummer: '5', navn: 'Mekanisk ferdigstillelse', dager: 25 },
        { navn: 'Sluttfristen', dager: 10 },
      ],
    },
    utdypning: 'Pelingen tar fire uker lenger.',
  });

  it('klikk på den andre av to lukkede frister åpner den, med fokus på det valgte i «Fristen», som etter «Endre» (kommentar 1 i #2944)', async () => {
    await kravskjemaet(MED_TO_FRISTER);
    expect(screen.queryByLabelText('Antall dager du krever')).toBeNull();
    expect(iPanelet(/^5\s+Mekanisk ferdigstillelse\s*,\s*25 dager$/)).toBeInTheDocument();

    expect(await fireEvent.click(iPanelet(/^Sluttfristen\s*,\s*10 dager$/))).toBe(false);
    const valgt = screen.getByRole('radio', { name: 'En frist som ikke er registrert' });
    expect(valgt).toBeChecked();
    await vi.waitFor(() => expect(valgt).toHaveFocus());
    expect(screen.getByLabelText('Navnet i kontrakten')).toHaveValue('Sluttfristen');
    expect(
      screen.getByRole('button', { name: 'Endre 5 Mekanisk ferdigstillelse' })
    ).toBeInTheDocument();
  });

  it('en trukket frist åpnes ikke, og fokus står på «Angre» for fristen (tabellen i #2944)', async () => {
    await kravskjemaet(MED_TO_FRISTER);
    await fireEvent.click(screen.getByRole('button', { name: 'Endre Sluttfristen' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Trekk fristen' }));

    // Trekket gir fokus til «Angre»; fokus flyttes bort, så klikket i panelet må flytte det tilbake.
    screen.getByRole('textbox', { name: 'Begrunnelse' }).focus();
    await fireEvent.click(iPanelet(/^Sluttfristen\s*,\s*Trekkes$/));
    await vi.waitFor(() =>
      expect(screen.getByRole('button', { name: 'Angre trekket av Sluttfristen' })).toHaveFocus()
    );
    expect(screen.queryByLabelText('Antall dager du krever')).toBeNull();
  });

  it('en frist uten dager sier i panelet at dagene mangler, og de nye dagene står i den levende regionen (kommentar 1 i #2944)', async () => {
    await kravskjemaet(medGrunnlag);
    await fireEvent.click(screen.getByRole('radio', { name: 'Overtakelse' }));
    expect(iPanelet(/^Overtakelse\s*,\s*Ikke oppgitt$/)).toBeInTheDocument();
    await skriv(screen.getByLabelText('Antall dager du krever'), '12');
    const lenken = iPanelet(/^Overtakelse\s*,\s*12 dager$/);
    expect(lenken.closest('[aria-live]')).toHaveAttribute('aria-live', 'polite');
  });

  it('første mangel i en åpen, tom frist flytter fokus til første valg i «Fristen», ikke til gruppen (tabellen i #2944)', async () => {
    await kravskjemaet(medGrunnlag);
    await seBrevet();
    await fireEvent.click(screen.getByRole('link', { name: /^Ny frist: Velg fristen/ }));
    const valgene = within(screen.getByRole('group', { name: /^Fristen/ })).getAllByRole('radio');
    await vi.waitFor(() => expect(valgene[0]).toHaveFocus());
  });
});

describe('navnet på en lukket frist uten valgt frist (#2952)', () => {
  const synlig = (rad: HTMLElement) => rad.querySelector('[aria-hidden="true"]')?.textContent;

  it('en frist lukket med «Ferdig» før fristen er valgt, viser «Ny frist», som skjermleseren får', async () => {
    await kravskjemaet(medGrunnlag);
    await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
    const rad = screen.getByRole('heading', { level: 4, name: 'Ny frist' });
    expect(synlig(rad)).toBe('Ny frist');
  });

  it('to frister uten valgt frist kan skilles fra hverandre, som i oppsummeringen av det som mangler', async () => {
    await kravskjemaet(medGrunnlag);
    await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
    await fireEvent.click(screen.getByRole('button', { name: FRISTKRAV.leggTil }));
    await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
    const radene = [1, 2].map((n) =>
      screen.getByRole('heading', { level: 4, name: `Ny frist ${n}` })
    );
    expect(radene.map(synlig)).toEqual(['Ny frist 1', 'Ny frist 2']);
  });
});

describe('«Fjern fristen» og «Trekk fristen» heter det de viser (WCAG 2.5.3, #2954)', () => {
  it('en ny, åpen frist med flere frister i kravet har knappen «Fjern fristen» uten et annet navn, og knappen fjerner den', async () => {
    await kravskjemaet(medGrunnlag);
    await fireEvent.click(screen.getByRole('radio', { name: '5 Mekanisk ferdigstillelse' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Ferdig' }));
    await fireEvent.click(screen.getByRole('button', { name: FRISTKRAV.leggTil }));
    const knappen = screen.getByRole('button', { name: 'Fjern fristen' });
    expect(knappen).not.toHaveAttribute('aria-label');
    await fireEvent.click(knappen);
    expect(screen.queryByRole('button', { name: 'Fjern fristen' })).toBeNull();
    expect(screen.queryByRole('heading', { level: 4, name: /^Ny frist/ })).toBeNull();
  });

  it('en åpen frist fra forrige versjon har knappen «Trekk fristen» uten et annet navn', async () => {
    await kravskjemaet(
      skrevet(medGrunnlag, 'TE', {
        type: 'krav',
        spor: 'frist',
        innhold: { frister: [{ navn: 'Sluttfristen', dager: 10 }] },
        utdypning: 'Pelingen tar fire uker lenger.',
      })
    );
    await fireEvent.click(screen.getByRole('button', { name: 'Endre Sluttfristen' }));
    expect(screen.getByRole('button', { name: 'Trekk fristen' })).not.toHaveAttribute('aria-label');
  });
});

describe('forbeholdet i fristkravet er foldet sammen, som i vederlagskravet (kommentar 2 i #2944)', () => {
  const knappen = () => screen.getByRole('button', { name: /^Forbehold/ });

  it('uten tekst står forbeholdet foldet sammen med «Ikke skrevet»', async () => {
    await kravskjemaet(medGrunnlag);
    expect(knappen()).toHaveAttribute('aria-expanded', 'false');
    expect(
      within(screen.getByRole('region', { name: /^Forbehold/ })).getByText('Ikke skrevet')
    ).toBeVisible();
    expect(screen.queryByRole('textbox', { name: /^Forbehold/ })).toBeNull();
  });

  it('«Forbehold» i panelet åpner forbeholdet', async () => {
    await kravskjemaet(medGrunnlag);
    const panelet = within(
      screen.getByRole('heading', { name: 'Punktene i brevet' }).closest('section')!
    );
    await fireEvent.click(panelet.getByRole('link', { name: 'Forbehold' }));
    expect(knappen()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('textbox', { name: /^Forbehold/ })).toBeInTheDocument();
  });

  it('et utkast med tekst i forbeholdet åpnes med forbeholdet åpent', async () => {
    await kravskjemaet(medGrunnlag, [], [], FRISTTABELLEN, 'krav', (u) => ({
      ...startvalg(u),
      forbehold: 'Kravet forutsetter dagtid.',
    }));
    expect(knappen()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('textbox', { name: /^Forbehold/ })).toHaveValue(
      'Kravet forutsetter dagtid.'
    );
  });

  it('et krav lagt til fra korrespondansen har ikke noe forbehold, verken i skjemaet eller panelet (OV-U80)', async () => {
    await kravskjemaet(medGrunnlag, [], [], FRISTTABELLEN, 'krav', null, {
      ...tomKorrespondanse(),
      type: 'brev',
      dato: '2026-10-16',
    });
    expect(screen.queryByRole('region', { name: /^Forbehold/ })).toBeNull();
    const panelet = within(
      screen.getByRole('heading', { name: 'Punktene i brevet' }).closest('section')!
    );
    expect(panelet.queryByRole('link', { name: 'Forbehold' })).toBeNull();
  });
});
