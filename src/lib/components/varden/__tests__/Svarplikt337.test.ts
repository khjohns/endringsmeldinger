/**
 * NS 8407 punkt 33.7 og 5, VS-U97 (særlig E6), VS-U89, #3417 og #3629.
 * Tiden siden utsagnet kan vises. Partene avgjør når brevet kom fram og om svaret kom i tide.
 */
import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/svelte';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { dagsvarene, innholdIFristen } from '#kjerne/spor/frist/format.ts';
import type { Journalrad, Part } from '#kjerne/typer.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import {
  MERKING,
  SAK,
  linje,
  medFristvarsel,
  skrevet,
} from '#lib/kjernesak/__tests__/provejournal.ts';
import Vardensak from '../Vardensak.svelte';
import { tekst, visSaken } from './dokumentsak';
import { sendtDen } from './skjemasak';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const fristen = (journal: Journalrad[]) => utledJournal(journal, KJERNE).spor.frist;
const rad = (brev: Journalrad) =>
  document.querySelector<HTMLElement>(`li[data-brev-id="${brev.event_id}"]`)!;

function begrunnelsen() {
  const f = skrevet(
    medFristvarsel,
    'BH',
    {
      type: 'foresporsel',
      gjelder: 'Hvor mange dager tar pelingen?',
      spor: 'frist',
      hjemmel: '33.6.2',
    },
    new Map(),
    [],
    '2026-10-17'
  );
  return sendtDen(
    f,
    {
      type: 'foresporselssvar',
      svarer_paa: [
        {
          hendelse: f.at(-1)!.event_id,
          element: fristen(f).foresporsler[0]!.foresporsel,
          dato: '2026-10-17',
        },
      ],
      utdypning: 'Vi venter på tegningene og vet ennå ikke hvor lang tid pelingen vil ta.',
    },
    '2026-10-18'
  );
}

const medKrav = (journal = medFristvarsel) =>
  sendtDen(
    journal,
    {
      type: 'krav',
      spor: 'frist',
      innhold: { frister: [{ navn: 'Overtakelse', dager: 14 }] },
      utdypning: 'Den nye tegningen krever to uker ekstra til peling før overtakelse.',
    },
    '2026-10-20'
  );

it.each(['BH', 'TE'] as const)(
  '%s ser ingen svarfrist etter 33.7 ved bare varsel eller svar uten dager etter 33.6.2 bokstav b',
  async (part) => {
    for (const journal of [medFristvarsel, begrunnelsen()]) {
      expect(fristen(journal).gjeldendeKrav).toBeNull();
      await visSaken(journal, part, 'frist');
      expect(rad(journal.at(-1)!)).toBeVisible();
      expect(tekst(document.body)).not.toContain('33.7');
      cleanup();
    }
  }
);

it.each(['BH', 'TE'] as const)(
  '%s ser at svarfristen etter 33.7 løper fra mottak av begrunnet krav med dager. Kvitteringen gjelder bare leveringen',
  async (part: Part) => {
    vi.setSystemTime(new Date('2026-10-25T11:00:00Z'));
    const journal = medKrav(begrunnelsen());
    const krav = journal.at(-1)!;
    let levert: string | null = null;
    const kjernesak = lagKjernesak({
      sakId: SAK,
      prosjektId: 'p-1',
      part,
      hent: async () => ({
        versjon: krav.versjon,
        part,
        visning: null as never,
        journal: journal.map(linje),
        merking: MERKING,
        leveringsoppdrag: [
          {
            id: 'l-1',
            event_id: krav.event_id,
            dokumentnoekkel: 'd-1',
            filnavn: 'fristkrav.pdf',
            innhold_sha256: 'a'.repeat(64),
            opprettet: krav.tidsstempel,
            levert,
            vedlegg: [],
            stanset: false,
          },
        ],
        catenda_lenke: null,
        sakskode: null,
        kontraktsforkortelse: null,
        kan_foreslaa_sakskode: false,
      }),
    });
    await kjernesak.last();
    render(Vardensak, { kjernesak, spor: 'frist' });
    const vedKravet = () => tekst(rad(krav));
    expect(vedKravet()).toMatch(/ikke bekreftet levert/i);
    expect(vedKravet()).not.toMatch(/mottatt (?:den )?20\. oktober/i);
    levert = '2026-10-21T08:10:00.000Z';
    await kjernesak.last();
    expect(kjernesak.sak?.leveringsoppdrag).toMatchObject([{ event_id: krav.event_id, levert }]);
    expect(vedKravet()).not.toMatch(/ikke bekreftet levert/i);
    expect(vedKravet()).not.toMatch(
      /mottatt (?:den )?(20|21)\. oktober|svarfrist(?:en er)? \d|fristen er (?:ute|oversittet)/i
    );
    expect(vedKravet()).toMatch(/20\. (?:okt\.|oktober) 2026/);
    if (part === 'BH') expect(screen.getByRole('button', { name: 'Svar på kravet' })).toBeEnabled();
    expect(vedKravet()).toContain('33.7');
    expect(vedKravet()).toMatch(/uten ugrunnet opphold/i);
    expect(vedKravet()).toMatch(/mott(?:ak|att)/i);
    expect(vedKravet()).toMatch(/begrunnet/i);
    expect(vedKravet()).toMatch(/antall(?:et)? dager/i);
    expect(vedKravet()).toContain('5 dager siden');
    expect(vedKravet()).toMatch(/innsigelser.*(?:tap|mist)/i);
  }
);

function medSvar() {
  const journal = medKrav();
  const krav = fristen(journal).gjeldendeKrav!;
  const gjelder = innholdIFristen(krav).frister[0]!.id;
  return skrevet(
    journal,
    'BH',
    {
      type: 'brev',
      svar: [
        {
          spor: 'frist',
          gjelder: krav.id,
          regelversjon: KJERNE.regler.versjon,
          vurderinger: {
            frist_varsel_ok: true,
            spesifisert_krav_ok: true,
            vilkar_oppfylt: true,
            frister: [{ dager: 8 }],
          },
          resultat: { frister: [{ gjelder, resultat: 'delvis_godkjent', godkjent_dager: 8 }] },
          utdypning: 'Pelingen hindret framdriften i åtte dager.',
        },
      ],
    },
    new Map(),
    [],
    '2026-10-30'
  );
}

it('Ved svaret ser TE begge datoene og hva punkt 5 krever, og kan skrive innlegg om nettopp det svaret', async () => {
  vi.setSystemTime(new Date('2026-10-31T11:00:00Z'));
  const journal = medSvar();
  const svar = journal.at(-1)!;
  // Et annet brev ligger øverst. Det er svaret på kravet som skal være valgt.
  const medNyttBrev = sendtDen(
    journal,
    {
      type: 'innlegg',
      gjelder: journal[1]!.event_id,
      tittel: 'Tegningene',
      utdypning: 'Tegningene er oppdatert.',
    },
    '2026-10-31'
  );
  await visSaken(medNyttBrev, 'TE', 'frist');
  const vedSvaret = rad(svar);
  expect(tekst(vedSvaret)).toMatch(/30\. (?:okt\.|oktober) 2026/);
  expect(tekst(vedSvaret)).toMatch(/20\. (?:okt\.|oktober) 2026/);
  expect(tekst(vedSvaret)).toMatch(/punkt 5/);
  expect(tekst(vedSvaret)).toMatch(/skriftlig/i);
  expect(tekst(vedSvaret)).toMatch(/uten ugrunnet opphold/i);
  await fireEvent.click(within(vedSvaret).getByRole('button', { name: /innlegg/i }));
  expect(screen.getByRole('combobox', { name: 'Brevet innlegget viser til' })).toHaveValue(
    svar.event_id
  );
});

it('Etter ti dager kan BH fortsatt svare. Et innlegg om sent svar endrer verken dagene eller svaret (VS-U89, VS-U97)', () => {
  const journal = medSvar();
  const svar = fristen(journal).gjeldendeSvar!;
  expect(dagsvarene(fristen(journal).gjeldendeKrav!, svar)).toMatchObject([{ dager: 8 }]);
  const etter = sendtDen(
    journal,
    {
      type: 'innlegg',
      gjelder: journal.at(-1)!.event_id,
      tittel: 'Svar på fristkravet',
      utdypning: 'Vi mener svaret av 30. oktober kom for sent og krever fortsatt 14 dager.',
    },
    '2026-10-31'
  );
  expect(fristen(etter).gjeldendeSvar).toEqual(svar);
  expect(fristen(etter).enighet).toBeNull();
});
