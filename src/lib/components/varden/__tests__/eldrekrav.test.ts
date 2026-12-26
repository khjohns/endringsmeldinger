/**
 * Kravskjemaene for et krav lagt til, sendt før totalentreprenørens siste krav i sporet (OV-U118,
 * OV-U119), med kjernen i minnet. Journalen: påberopelsen 01.10, et vederlagskrav lagt til, sendt
 * 10.10, med P1 Riving og P2 Stillas, og kravet fra løsningen 16.10, som tar med P1, trekker P2 og
 * har P3 Montering. Kravet som legges til, er sendt 12.10.
 */

import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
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
import Vardensak from '#lib/components/varden/Vardensak.svelte';
import { utkastgrensen } from './utkastgrensen.ts';
import { oppdatertVederlagskrav } from '../oppdatertkrav';
import { startvalg as fristvalg, type Fristkravvalg } from '../fristkrav';
import { nyKravpost, startvalg } from '../vederlagskrav';
import { reaktiv } from './reaktiv.svelte.ts';
import Vederlagskrav from '#lib/components/varden/Vederlagskrav.svelte';
import Fristkrav from '#lib/components/varden/Fristkrav.svelte';
import type { Korrespondansevalg } from '#lib/components/varden/korrespondansen.ts';
import type { Kravvalg } from '#lib/components/varden/vederlagskrav.ts';
import { FRISTKRAV, LEGG_TIL } from '#lib/components/varden/tekster/index.ts';
import { eldreKrav } from '#lib/kjernesak/eldrekrav.ts';
import { varslenePerKravpost } from '#lib/kjernesak/vederlagskrav.ts';

afterEach(cleanup);

const BREVET = { vedlegg_id: 'v-1', filnavn: 'brevet.pdf', innhold_sha256: '0'.repeat(64) };
const VEDLEGG = new Map([['v-1', BREVET]]);
const lagtTilDen = (sendt: string) => ({
  sendt,
  korrespondansetype: 'e_post',
  beskrivelse: 'Kravet.',
  dokumentasjon: ['v-1'],
});

/** Påberopelsen sendt 01.10, så kravene kan legges til med datoer før kravet fra løsningen 16.10. */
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

const medFoersteVederlagskrav = skrevet(
  medPaaberopelsen,
  'TE',
  {
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: [
        { beskrivelse: 'Riving', oppgjoersform: 'tilbud', beloep: 60000 },
        { beskrivelse: 'Stillas', oppgjoersform: 'tilbud', beloep: 10000 },
      ],
    },
    ...lagtTilDen('2026-10-10'),
  },
  VEDLEGG
);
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
const montering = kravposterI(
  utledJournal(medVederlagskravene, KJERNE).spor.vederlag.gjeldendeKrav!
)[1]!;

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
    ...lagtTilDen('2026-10-10'),
  },
  VEDLEGG,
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

const korrespondansen = (dato: string): Korrespondansevalg => ({
  type: 'e_post',
  sendemaate: null,
  dato,
  vedlegg: [{ ...BREVET, stoerrelse: 8 }],
  beskrivelse: 'Kravet.',
});
const ingenKontroll = () => {
  throw new Error('Et krav lagt til går ikke til brevkontrollen');
};
const leggTil = () =>
  fireEvent.click(screen.getAllByRole('button', { name: LEGG_TIL.leggTilKravet })[0]!);

describe('vederlagskravet sendt før det siste kravet i sporet (OV-U118, OV-U119)', () => {
  async function skjemaet(dato: string, valg: Kravvalg | null = null) {
    const { kjernesak, tilServeren } = await saken(medVederlagskravene);
    render(Vederlagskrav, {
      kjernesak,
      grense: utkastgrensen(kjernesak),
      u: kjernesak.utledning!,
      ...(valg ? { valg } : {}),
      onbrevkontroll: ingenKontroll,
      onforkast: () => {},
      lagtTil: korrespondansen(dato),
      onlagttil: () => {},
    });
    return { tilServeren };
  }
  const postene = () => screen.getByRole('region', { name: /^Vederlagsjustering/ });
  const betegnelsene = () =>
    within(postene())
      .getAllByRole('heading', { level: 4 })
      .map((h) => h.textContent?.replace(/\s+/g, ' ').trim());

  it('tar utgangspunkt i kravet sendt før det, og trekker bare en post derfra', async () => {
    const { tilServeren } = await skjemaet('2026-10-12');
    expect(
      screen.getByText(
        /^Kravpostene er hentet fra totalentreprenørens e-post av 10\. oktober 2026, det siste kravet sendt før 12\. oktober 2026\./
      )
    ).toBeInTheDocument();
    // Montering står bare i kravet sendt etter, så skjemaet har den ikke, og trekker den ikke.
    expect(betegnelsene()).toEqual(['P1 Riving', 'P2 Stillas']);
    expect(screen.queryByRole('button', { name: /Ta med igjen/ })).not.toBeInTheDocument();
    await fireEvent.click(screen.getByRole('button', { name: 'Endre P2' }));
    await fireEvent.click(screen.getByRole('button', { name: 'Trekk P2' }));
    await leggTil();
    expect(tilServeren).toHaveLength(1);
    expect(tilServeren[0]).toMatchObject({
      type: 'krav',
      spor: 'vederlag',
      sendt: '2026-10-12',
      innhold: { trekker: [stillas!.id] },
    });
    const innhold = tilServeren[0]!.innhold as { kravposter: { id?: string }[] };
    expect(innhold.kravposter.map((p) => p.id)).toEqual([riving!.id]);
  });

  it('en ny post kan oppgis som samme kravpost som en post i kravet sendt etter', async () => {
    const { tilServeren } = await skjemaet('2026-10-12');
    await fireEvent.click(screen.getByRole('button', { name: 'Legg til kravpost' }));
    const sporsmaal = screen.getByRole('group', {
      name: /Er dette en kravpost i et annet krav i saken\?/,
    });
    // Kjernen gir en ny post neste betegnelse i sporet, også med kravene utenfor rekken (KA-U53).
    expect(betegnelsene().at(-1)).toBe('P4');
    // P1 og P2 står alt i skjemaet, så bare P3 kan velges.
    const valgene = within(sporsmaal)
      .getAllByRole('radio')
      .map((r) => r.closest('label')?.textContent?.trim());
    expect(valgene).toEqual(['Nei, en ny kravpost', 'Ja, P3 · Montering']);
    // #3338: den nye betegnelsen i overskriften leses opp, og ingenting før TE har valgt.
    const opplest = () =>
      [...document.querySelectorAll('[aria-live="polite"].visually-hidden')].map((e) =>
        e.textContent!.trim()
      );
    expect(opplest()).toEqual(['']);
    await fireEvent.click(within(sporsmaal).getByRole('radio', { name: 'Ja, P3 · Montering' }));
    expect(opplest()).toEqual(['Kravposten heter nå P3.']);
    await fireEvent.click(within(sporsmaal).getByRole('radio', { name: 'Nei, en ny kravpost' }));
    expect(opplest()).toEqual(['Kravposten heter nå P4.']);
    await fireEvent.click(within(sporsmaal).getByRole('radio', { name: 'Ja, P3 · Montering' }));
    expect(screen.getByRole('textbox', { name: /Beskrivelse av posten/ })).toHaveValue('Montering');
    await fireEvent.click(screen.getByRole('radio', { name: /Fast sum/ }));
    await fireEvent.input(screen.getByRole('textbox', { name: /Beløpet du krever/ }), {
      target: { value: '30000' },
    });
    await leggTil();
    const innhold = tilServeren[0]!.innhold as { kravposter: { id?: string }[] };
    expect(innhold.kravposter.map((p) => p.id)).toEqual([riving!.id, stillas!.id, montering.id]);
    expect(innhold).not.toHaveProperty('trekker');
  });

  it('et krav sendt før alle kravene i sporet har ingen poster å trekke', async () => {
    const { tilServeren } = await skjemaet('2026-10-05');
    expect(screen.getByText(/^Ingen krav var sendt før 5\. oktober 2026/)).toBeInTheDocument();
    const sporsmaal = screen.getByRole('group', {
      name: /Er dette en kravpost i et annet krav i saken\?/,
    });
    expect(within(sporsmaal).getAllByRole('radio')).toHaveLength(4);
    await fireEvent.click(within(sporsmaal).getByRole('radio', { name: 'Ja, P1 · Riving' }));
    await fireEvent.click(screen.getByRole('radio', { name: /Fast sum/ }));
    await fireEvent.input(screen.getByRole('textbox', { name: /Beløpet du krever/ }), {
      target: { value: '60000' },
    });
    await leggTil();
    expect(tilServeren).toHaveLength(1);
    const innhold = tilServeren[0]!.innhold as { kravposter: { id?: string }[] };
    expect(innhold.kravposter.map((p) => p.id)).toEqual([riving!.id]);
  });

  it('TEs utkast til neste krav står, og skjemaet tar utgangspunkt i kravet sendt før, også etter et bytte av spor', async () => {
    const { kjernesak } = await saken(medVederlagskravene);
    render(Vardensak, { kjernesak, spor: 'vederlag' });
    const trykk = async (navn: string | RegExp) =>
      fireEvent.click((await screen.findAllByRole('button', { name: navn }))[0]!);
    const beskrivelsen = () => screen.getByRole('textbox', { name: /Beskrivelse av posten/ });
    const beskriv = async (tekst: string) => {
      await trykk('Endre P1');
      await fireEvent.input(beskrivelsen(), { target: { value: tekst } });
    };
    const vederlaget = /^Vederlagsjustering/;

    await trykk(/^Oppdater kravet|^Krev /);
    expect(betegnelsene()).toEqual(['P1 Riving', 'P3 Montering']);
    await beskriv('Riving i neste krav');
    await trykk(vederlaget);

    await trykk(LEGG_TIL.tittel);
    for (const valg of ['E-post', 'Totalentreprenøren', LEGG_TIL.merke.krav])
      await fireEvent.click(screen.getByRole('radio', { name: valg }));
    await fireEvent.input(screen.getByLabelText('Datoen det ble sendt'), {
      target: { value: '2026-10-12' },
    });
    await fireEvent.change(document.querySelector('input[type=file]')!, {
      target: { files: [new File(['%PDF-1.4'], 'kravet.pdf')] },
    });
    await fireEvent.input(screen.getByRole('textbox', { name: /Kort beskrivelse/ }), {
      target: { value: 'Kravet.' },
    });
    await fireEvent.click(screen.getByRole('radio', { name: LEGG_TIL.merke.krav }));
    await vi.waitFor(() => expect(document.querySelector('.filer .navn')).not.toBeNull());
    await trykk(LEGG_TIL.gaaVidere);
    expect(betegnelsene()).toEqual(['P1 Riving', 'P2 Stillas']);
    await beskriv('Riving av vegg');

    await trykk(/^Fristforlengelse/);
    await trykk(vederlaget);
    const utkastet = (navn: RegExp) =>
      within(
        screen
          .getAllByRole('region', { name: 'Utkast' })
          .find((x) => within(x).queryByRole('heading', { name: navn }))!
      ).getByRole('button', { name: 'Fortsett utkastet' });
    await fireEvent.click(utkastet(/ i totalentreprenørens e-post av 12\./));
    expect(betegnelsene()).toEqual(['P1 Riving av vegg', 'P2 Stillas']);
    await trykk(vederlaget);
    await fireEvent.click(utkastet(/^Krav om vederlagsjustering$/));
    expect(betegnelsene()).toEqual(['P1 Riving i neste krav', 'P3 Montering']);
  });

  it('endres datoen, følger postene TE ikke har rørt, kravversjonen den nye datoen tar utgangspunkt i, også når den forrige er utenfor rekken', () => {
    const journal = skrevet(
      medVederlagskravene,
      'TE',
      {
        type: 'krav',
        spor: 'vederlag',
        innhold: {
          kravposter: [
            { id: riving!.id, beskrivelse: 'Riving', oppgjoersform: 'tilbud', beloep: 70000 },
            { id: stillas!.id, beskrivelse: 'Stillas', oppgjoersform: 'tilbud', beloep: 15000 },
          ],
        },
        ...lagtTilDen('2026-10-12'),
      },
      VEDLEGG
    );
    const u = utledJournal(journal, KJERNE);
    const den = (dag: string) => eldreKrav(u, 'vederlag', dag);
    const beloepene = (v: Kravvalg) => v.poster.map((p) => p.beloep.replace(/\s/g, ' '));
    const etter = startvalg(u, den('2026-10-13'));
    expect(beloepene(etter)).toEqual(['70 000', '15 000']);
    const foer = startvalg(u, den('2026-10-11'));
    expect(beloepene(foer)).not.toEqual(beloepene(etter));
    expect(beloepene(oppdatertVederlagskrav(etter, u, den('2026-10-11')))).toEqual(beloepene(foer));
  });

  it('endres datoen til før det første kravet, står en tom kravpost, og en ny får sin egen nøkkel', () => {
    const u = utledJournal(medVederlagskravene, KJERNE);
    const v = oppdatertVederlagskrav(startvalg(u), u, eldreKrav(u, 'vederlag', '2026-10-09'));
    expect(v.poster.map((p) => p.id)).toEqual([null]);
    expect(nyKravpost(v).noekkel).not.toBe(v.poster[0]!.noekkel);
  });

  it('et krav som legges til, følger TEs eget krav sendt mens utkastet sto (code-review på #3342)', async () => {
    const { kjernesak } = await saken(medVederlagskravene);
    render(Vederlagskrav, {
      kjernesak,
      grense: utkastgrensen(kjernesak),
      u: kjernesak.utledning!,
      lagtTil: korrespondansen('2026-10-20'),
      valg: startvalg(utledJournal(medFoersteVederlagskrav, KJERNE)),
      onbrevkontroll: ingenKontroll,
      onforkast: () => {},
    });
    expect(betegnelsene()).toEqual(['P1 Riving', 'P3 Montering']);
  });

  it('et krav lagt til, sendt etter det siste, følger gjeldende krav som før', async () => {
    await skjemaet('2026-10-20');
    expect(screen.queryByText(/er hentet fra/)).not.toBeInTheDocument();
    expect(betegnelsene()).toEqual(['P1 Riving', 'P3 Montering']);
  });
});

describe('varselet for en kravpost i et krav sendt før det siste (OV-U118)', () => {
  // K-v2 fra løsningen 16.10 har P3 med regningsarbeid, så K-v2 er varselet etter § 34.4 for P3.
  const medRegningsarbeid = skrevet(medFoersteVederlagskrav, 'TE', {
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: [
        { id: riving!.id, beskrivelse: 'Riving', oppgjoersform: 'tilbud', beloep: 60000 },
        { beskrivelse: 'Montering', oppgjoersform: 'regningsarbeid' },
      ],
      trekker: [stillas!.id],
    },
  });
  const u = utledJournal(medRegningsarbeid, KJERNE);
  const p3 = kravposterI(u.spor.vederlag.gjeldendeKrav!)[1]!;
  const posten = [{ id: p3.id, oppgjoersform: 'regningsarbeid' as const }];

  it('prøves mot kravene sendt før det, så kravet gis som varselet for posten', () => {
    const eldre = eldreKrav(u, 'vederlag', '2026-10-12')!;
    expect(varslenePerKravpost(u, eldre.tidligere, posten, '2026-10-12')).toEqual([
      { art: 'kravet', hjemmel: '34.4' },
    ]);
  });

  it('kontrollsak: prøvd mot hele rekken er varselet gitt i K-v2', () => {
    expect(varslenePerKravpost(u, u.spor.vederlag.krav, posten, null)[0]).toMatchObject({
      art: 'foer',
    });
  });
});

describe('fristkravet sendt før det siste kravet i sporet (OV-U118)', () => {
  it('tar utgangspunkt i kravet sendt før det, og trekker bare en frist derfra', async () => {
    const { kjernesak, tilServeren } = await saken(medFristkravene);
    render(Fristkrav, {
      kjernesak,
      grense: utkastgrensen(kjernesak),
      u: kjernesak.utledning!,
      onbrevkontroll: ingenKontroll,
      onforkast: () => {},
      onregistrert: () => {},
      lagtTil: korrespondansen('2026-10-12'),
      onlagttil: () => {},
    });
    expect(
      screen.getByText(
        /^Fristene er hentet fra totalentreprenørens e-post av 10\. oktober 2026, det siste kravet sendt før 12\. oktober 2026\./
      )
    ).toBeInTheDocument();
    await fireEvent.click(screen.getByRole('button', { name: /^Endre 5/ }));
    await fireEvent.click(screen.getByRole('button', { name: 'Trekk fristen' }));
    await leggTil();
    expect(tilServeren).toHaveLength(1);
    expect(tilServeren[0]).toMatchObject({
      type: 'krav',
      spor: 'frist',
      sendt: '2026-10-12',
      innhold: { frister: [{ id: sjette!.id, frist_id: 2, dager: 5 }], trekker: [femte!.id] },
    });
  });
});

describe('totalentreprenørens påbegynte krav når det nye kravet ikke har en post som er endret (svaret 23.12 i #3342)', () => {
  const setningen = () =>
    screen.queryByText(/men står i utkastet fordi du har endret/)?.textContent;

  async function vederlaget(journal: Journalrad[], valg: Kravvalg) {
    const { kjernesak } = await saken(journal);
    render(Vederlagskrav, {
      kjernesak,
      grense: utkastgrensen(kjernesak),
      u: kjernesak.utledning!,
      valg: reaktiv(valg),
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

  it('nevner alle kravpostene, og den særskilte vederlagsjusteringen', async () => {
    const saerskilt = { produktivitet: { oppgjoersform: 'tilbud', beloep: 5000 } };
    const foer = skrevet(medPaaberopelsen, 'TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: {
        kravposter: [
          { beskrivelse: 'Riving', oppgjoersform: 'tilbud', beloep: 60000 },
          { beskrivelse: 'Stillas', oppgjoersform: 'tilbud', beloep: 10000 },
        ],
        saerskilt,
      },
    });
    const u = utledJournal(foer, KJERNE);
    const naa = skrevet(foer, 'TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: {
        kravposter: [{ beskrivelse: 'Montering', oppgjoersform: 'tilbud', beloep: 40000 }],
        trekker: kravposterI(u.spor.vederlag.gjeldendeKrav!).map((p) => p.id),
        trekker_saerskilt: ['produktivitet'],
      },
    });
    const v = startvalg(u);
    for (const p of v.poster) p.beloep = '12 000';
    v.saerskilt!.beloep = '7 000';
    await vederlaget(naa, v);
    expect(setningen()).toMatch(
      /P1, P2 og den særskilte vederlagsjusteringen er ikke med i kravet i brev \d+, men står i utkastet fordi du har endret dem\.$/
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
      grense: utkastgrensen(kjernesak),
      u: kjernesak.utledning!,
      valg: reaktiv(v),
      onbrevkontroll: () => {},
      onforkast: () => {},
      onregistrert: () => {},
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
