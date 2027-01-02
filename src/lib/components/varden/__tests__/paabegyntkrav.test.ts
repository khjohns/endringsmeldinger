/**
 * Totalentreprenørens påbegynte krav når et nytt krav er sendt imens, med kjernen i minnet.
 * Journalen: påberopelsen 01.10, et vederlagskrav med P1 Riving og P2 Stillas, og det neste kravet,
 * som tar med P1, trekker P2 og har P3 Montering.
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import type { Journalrad } from '#kjerne/typer.ts';
import {
  MERKING,
  SAK,
  linje,
  medGrunnlag,
  skrevet,
} from '#lib/kjernesak/__tests__/provejournal.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { innholdIFristen } from '#kjerne/spor/frist/format.ts';
import { startvalg as fristvalg, type Fristkravvalg } from '../fristkrav';
import { oppdatertFristkrav, oppdatertVederlagskrav } from '../oppdatertkrav';
import { startvalg } from '../vederlagskrav';
import { reaktiv } from './reaktiv.svelte.ts';
import Vederlagskrav from '#lib/components/varden/Vederlagskrav.svelte';
import Fristkrav from '#lib/components/varden/Fristkrav.svelte';
import type { Kravvalg } from '#lib/components/varden/vederlagskrav.ts';
import { FRISTKRAV } from '#lib/components/varden/tekster/index.ts';

afterEach(cleanup);

const BREVET = { vedlegg_id: 'v-1', filnavn: 'brevet.pdf', innhold_sha256: '0'.repeat(64) };

const medPaaberopelsen: Journalrad[] = [
  ...medGrunnlag.slice(0, -1),
  {
    // Påberopelsen er selv varselet, så henvisningen i den har samme dato.
    ...JSON.parse(
      JSON.stringify(medGrunnlag.at(-1)!).replaceAll('"dato":"2026-10-16"', '"dato":"2026-10-01"')
    ),
    tidsstempel: '2026-10-01T09:00:00.000Z',
  },
];

const medFoersteVederlagskrav = skrevet(medPaaberopelsen, 'TE', {
  type: 'krav',
  spor: 'vederlag',
  innhold: {
    kravposter: [
      { beskrivelse: 'Riving', oppgjoersform: 'tilbud', beloep: 60000 },
      { beskrivelse: 'Stillas', oppgjoersform: 'tilbud', beloep: 10000 },
    ],
  },
});
const [riving, stillas] = kravposterI(
  utledJournal(medFoersteVederlagskrav, KJERNE).spor.vederlag.gjeldendeKrav!
);
const medVederlagskravene = skrevet(medFoersteVederlagskrav, 'TE', {
  type: 'krav',
  spor: 'vederlag',
  innhold: {
    kravposter: [
      { id: riving!.id, beskrivelse: 'Riving', oppgjoersform: 'tilbud', beloep: 60000 },
      { beskrivelse: 'Montering', oppgjoersform: 'tilbud', beloep: 40000 },
    ],
    trekker: [stillas!.id],
  },
});

const FRISTER = [
  { fristId: 1, nummer: '5', navn: 'Mekanisk ferdigstillelse' },
  { fristId: 2, nummer: '6', navn: 'Overtakelse' },
];
const medFoersteFristkrav = skrevet(
  medPaaberopelsen,
  'TE',
  {
    type: 'krav',
    spor: 'frist',
    innhold: {
      frister: [
        { frist_id: 1, dager: 10 },
        { frist_id: 2, dager: 5 },
      ],
    },
    utdypning: 'Arbeidene ble forsinket.',
  },
  new Map(),
  FRISTER
);
const [femte, sjette] = innholdIFristen(
  utledJournal(medFoersteFristkrav, KJERNE).spor.frist.gjeldendeKrav!
).frister;
const medFristkravene = skrevet(
  medFoersteFristkrav,
  'TE',
  {
    type: 'krav',
    spor: 'frist',
    innhold: { frister: [{ id: femte!.id, frist_id: 1, dager: 20 }], trekker: [sjette!.id] },
    utdypning: 'Fristen for overtakelsen trekkes.',
  },
  new Map(),
  FRISTER
);

async function saken(journal: Journalrad[]) {
  const tilServeren: Record<string, unknown>[] = [];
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
      merking: { ...MERKING, kontraktsfrister: FRISTER },
    }),
    send: async (_sak, versjon, _id, kommando) => {
      tilServeren.push(kommando as Record<string, unknown>);
      return { event_id: 'e-x', leveringsoppdrag: 'l-1', versjon: versjon + 1 };
    },
    lastOppVedlegg: async () => ({ ...BREVET, stoerrelse: 8 }),
  });
  await kjernesak.last();
  return { kjernesak, tilServeren };
}

describe('totalentreprenørens påbegynte krav når det nye kravet ikke har en post som er endret (svaret 23.12 i #3342)', () => {
  const setningen = () =>
    screen.queryByText(/men står i utkastet fordi du har endret/)?.textContent;

  async function vederlaget(journal: Journalrad[], valg: Kravvalg) {
    const { kjernesak } = await saken(journal);
    render(Vederlagskrav, {
      kjernesak,
      u: kjernesak.utledning!,
      valg: reaktiv(oppdatertVederlagskrav(valg, kjernesak.utledning!, null)),
      onbrevkontroll: () => {},
      onforkast: () => {},
    });
  }
  const paabegynt = () => {
    const v = startvalg(utledJournal(medFoersteVederlagskrav, KJERNE));
    v.poster[1]!.beloep = '12 000';
    return v;
  };

  it('sier hvilken kravpost det er, til posten er fjernet, og ikke om den når den tas med igjen', async () => {
    await vederlaget(medVederlagskravene, paabegynt());
    expect(setningen()).toMatch(
      /^P2 er ikke med i kravet i brev \d+, men står i utkastet fordi du har endret den\.$/
    );
    await fireEvent.click(screen.getByRole('button', { name: 'Endre P2' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Fjern posten' }));
    expect(setningen()).toBeUndefined();
    await fireEvent.click(screen.getByRole('button', { name: /^Ta med igjen P2/ }));
    expect(setningen()).toBeUndefined();
  });

  it('nevner alle kravpostene, også den særskilte vederlagsjusteringen (OV-U152)', async () => {
    const foer = skrevet(medPaaberopelsen, 'TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: {
        kravposter: [
          { beskrivelse: 'Riving', oppgjoersform: 'tilbud', beloep: 60000 },
          { beskrivelse: 'Stillas', oppgjoersform: 'tilbud', beloep: 10000 },
          {
            beskrivelse: 'Nedsatt produktivitet',
            saerskilt: 'produktivitet',
            oppgjoersform: 'tilbud',
            beloep: 5000,
          },
        ],
      },
    });
    const u = utledJournal(foer, KJERNE);
    const naa = skrevet(foer, 'TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: {
        kravposter: [{ beskrivelse: 'Montering', oppgjoersform: 'tilbud', beloep: 40000 }],
        trekker: kravposterI(u.spor.vederlag.gjeldendeKrav!).map((p) => p.id),
      },
    });
    const v = startvalg(u);
    for (const p of v.poster) p.beloep = '12 000';
    await vederlaget(naa, v);
    expect(setningen()).toMatch(
      /P1, P2 og P3 er ikke med i kravet i brev \d+, men står i utkastet fordi du har endret dem\.$/
    );
  });

  it('sier ingenting når ingen slik post står', async () => {
    await vederlaget(medVederlagskravene, startvalg(utledJournal(medFoersteVederlagskrav, KJERNE)));
    expect(screen.getByText(/^Utkastet er oppdatert med kravet i/)).toBeInTheDocument();
    expect(setningen()).toBeUndefined();
  });

  it('sier hvilken frist det er, og fristen fjernes i stedet for å trekkes, for den er ikke i det nye kravet (KA-U76)', async () => {
    const { kjernesak } = await saken(medFristkravene);
    const v: Fristkravvalg = fristvalg(utledJournal(medFoersteFristkrav, KJERNE));
    v.frister[1]!.dager = '8';
    render(Fristkrav, {
      kjernesak,
      u: kjernesak.utledning!,
      valg: reaktiv(oppdatertFristkrav(v, kjernesak.utledning!, null)),
      onbrevkontroll: () => {},
      onforkast: () => {},
    });
    expect(setningen()).toMatch(
      /Frist 6 \(overtakelse\) er ikke med i kravet i brev \d+, men står i utkastet fordi du har endret den\.$/
    );
    await fireEvent.click(screen.getByRole('button', { name: /^Endre 6/ }));
    expect(screen.queryByRole('button', { name: 'Trekk fristen' })).not.toBeInTheDocument();
    await fireEvent.click(screen.getByRole('button', { name: FRISTKRAV.fjern }));
    expect(setningen()).toBeUndefined();
    expect(screen.queryByRole('button', { name: /^Endre 6/ })).not.toBeInTheDocument();
    // Fristen i det nye kravet trekkes fortsatt.
    await fireEvent.click(screen.getByRole('button', { name: /^Endre 5/ }));
    expect(screen.getByRole('button', { name: 'Trekk fristen' })).toBeInTheDocument();
  });
});
