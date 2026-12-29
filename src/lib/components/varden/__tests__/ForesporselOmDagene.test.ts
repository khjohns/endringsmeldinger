/**
 * Steg 4 i #3629, resultat 3–6 og C5. VS-U161, VS-U163 punkt 4 og 5, VS-U167 og OV-U150.
 * Knappetekster og plassering i tråden er arbeidsvalg.
 */
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/svelte';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import type { Part } from '#kjerne/typer.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import {
  MERKING,
  SAK,
  linje,
  medFristvarsel,
  medGrunnlag,
  skrevet,
} from '#lib/kjernesak/__tests__/provejournal.ts';
import Vardensak from '../Vardensak.svelte';
import { FILEN, eposten, tekst, visSaken } from './dokumentsak';
import { sendtDen } from './skjemasak';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const gjelder = 'Forsinket levering av tegninger til fasaden.';
const krav = (journal = medGrunnlag) =>
  sendtDen(
    journal,
    {
      type: 'krav',
      spor: 'frist',
      innhold: { frister: [{ navn: 'Overtakelse', dager: 14 }] },
      utdypning: 'Fasaden må vente i to uker på tegningene.',
    },
    '2026-10-20'
  );

const beOmDagene = () =>
  skrevet(
    medFristvarsel,
    'BH',
    { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2', gjelder },
    new Map(),
    [],
    '2026-10-17'
  );
const knapp = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const traad = () => screen.getByRole('list', { name: /^Brevene,/ });
const les = async (name: RegExp) => {
  await fireEvent.click(within(traad()).getByRole('button', { name }));
  return tekst(await screen.findByTestId('laast-tekst'));
};
const radMed = (navn: RegExp) => within(traad()).getByRole('button', { name: navn }).closest('li')!;

it('D-7: BH kan be om dagene etter et krav på 14 dager, og sier hva forespørselen gjelder (VS-U163 punkt 4, NS 8407 punkt 33.6.2 og 33.7)', async () => {
  vi.setSystemTime(new Date('2026-10-25T10:00:00Z'));
  const vist = await visSaken(krav(), 'BH', 'frist');
  expect(screen.getByRole('button', { name: 'Svar på kravet' })).toBeVisible();
  await knapp('Be om antall dager');
  await fireEvent.input(screen.getByRole('textbox', { name: /Hva gjelder forespørselen/ }), {
    target: { value: gjelder },
  });
  await knapp('Se brevet før sending');
  const brev = tekst(await screen.findByTestId('laast-tekst'));
  expect(brev).toContain(gjelder);
  expect(brev).toMatch(/Totalentreprenøren har [^.]*krevd 14 dager[^.]*\./);
  expect(brev).toContain('33.6.2');
  expect(brev).toContain(
    'Svarer ikke totalentreprenøren innen denne fristen, tapes kravet på fristforlengelse.'
  );
  expect(tekst(document.body)).not.toContain(
    'Du kan ikke sende en ny forespørsel herfra etter denne.'
  );
  await fireEvent.click(screen.getByRole('checkbox', { name: 'Jeg har kontrollert brevet' }));
  await knapp('Send til totalentreprenøren');
  await waitFor(() => expect(vist.tilServeren).toHaveLength(1));
  expect(vist.tilServeren[0]).toMatchObject({
    type: 'foresporsel',
    spor: 'frist',
    hjemmel: '33.6.2',
    gjelder,
  });
});

describe('Forespørselen sendt fra løsningen 17. oktober (#1604, VS-U161, VS-U163 punkt 4 og 5)', () => {
  it.each(['TE', 'BH'] as const)(
    '%s ser sendetiden og får leveringstiden først etter kvittering',
    async (part: Part) => {
      const journal = beOmDagene();
      const f = journal.at(-1)!;
      expect(f.tidsstempel).toBe('2026-10-17T11:00:00.000Z');
      let levert: string | null = null;
      const kjernesak = lagKjernesak({
        sakId: SAK,
        prosjektId: 'p-1',
        part,
        hent: async () => ({
          versjon: f.versjon,
          part,
          visning: null as never,
          journal: journal.map(linje),
          merking: MERKING,
          leveringsoppdrag: [
            {
              id: 'l-1',
              event_id: f.event_id,
              dokumentnoekkel: 'd-1',
              filnavn: 'foresporsel.pdf',
              innhold_sha256: 'a'.repeat(64),
              opprettet: f.tidsstempel,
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
      const rad = () => tekst(radMed(/Forespørsel om spesifisert krav/i));
      expect.soft(rad()).toContain('17. oktober 2026');
      expect.soft(rad()).toMatch(/sendt[^\d]{0,15}(?:17\. oktober 2026 )?(?:kl\. )?13[.:]00/i);
      expect(rad()).not.toMatch(/18\. oktober|10[.:]10/);
      levert = '2026-10-18T08:10:00.000Z';
      await kjernesak.last();
      expect.soft(rad()).toMatch(/sendt[^\d]{0,15}(?:17\. oktober 2026 )?(?:kl\. )?13[.:]00/i);
      expect(rad()).toMatch(/levert[^\d]*18\. oktober 2026 (?:kl\. )?10[.:]10/i);
      expect(rad()).not.toMatch(/mottatt (?:den )?18\. oktober/i);
    }
  );

  it('BH kan velge begge innsigelsene når dagene er krevd etter brevet (#1745, VS-U167)', async () => {
    await visSaken(krav(beOmDagene()), 'BH', 'frist');
    await knapp('Svar på kravet');
    await fireEvent.click(screen.getByRole('radio', { name: /Svarte for sent/ }));
    await fireEvent.click(screen.getByRole('radio', { name: /Nei, dagene begrenses/ }));
    expect(screen.getByRole('radio', { name: /Svarte for sent/ })).toBeChecked();
    expect(screen.getByRole('radio', { name: /Nei, dagene begrenses/ })).toBeChecked();
  });
});

function medDokumentet() {
  const journal = krav();
  const brev = journal.at(-1)!;
  const med = skrevet(
    journal,
    'BH',
    eposten([{ avsender: 'BH', art: 'foresporsel', spor: 'frist' }], {
      beskrivelse: 'Forespørsel om dagene for fasaden',
    }),
    new Map([[FILEN.vedlegg_id, FILEN]]),
    [],
    '2026-10-25'
  );
  const dokument = med.at(-1)!;
  expect(dokument.tidsstempel.slice(0, 10)).toBe('2026-10-25');
  expect(brev.tidsstempel.slice(0, 10)).toBe('2026-10-20');
  const [punkt] = dokument.data.innhold as { id: string }[];
  const henvisning = { hendelse: dokument.event_id, element: punkt.id, dato: '2026-10-05' };
  return { med, henvisning };
}

describe('C5: BH viser 25. oktober til e-posten av 5. oktober (VS-U163 punkt 4 og 5, OV-U150 punkt 1 og 3, MM-U50)', () => {
  it('dokumentet er ingen innsigelse. BH kan velge e-posten i svaret på kravet', async () => {
    const { med } = medDokumentet();
    const vist = await visSaken(med, 'BH', 'frist');
    expect(vist.kjernesak.utledning!.spor.frist.gjeldendeSvar).toBeNull();
    await knapp('Svar på kravet');
    const epost = screen.getByRole('checkbox', { name: /e-post.*\b5\. oktober 2026/i });
    expect(epost).not.toBeChecked();
    await fireEvent.click(epost);
    expect(screen.getByRole('radio', { name: /Svarte for sent/ })).toBeEnabled();
    expect(screen.getByRole('radio', { name: /Svaret mangler/ })).toBeEnabled();
  });

  it.each(['TE', 'BH'] as const)(
    '%s ser 14 dager ved forespørselen, mens brev 2 av 20. oktober fortsatt ikke sier at det var et svar',
    async (part) => {
      const { med, henvisning } = medDokumentet();
      const [k] = med.at(-2)!.data.krav as { id: string; frister: { id: string }[] }[];
      const medSvar = skrevet(
        med,
        'BH',
        {
          type: 'brev',
          svar: [
            {
              spor: 'frist',
              gjelder: k.id,
              regelversjon: KJERNE.regler.versjon,
              vurderinger: {
                frist_varsel_ok: true,
                vilkar_oppfylt: true,
                spesifisert_krav_ok: true,
                foresporsel_svar_ok: false,
                foresporsler: [henvisning],
                frister: [{ dager: 14 }],
              },
              resultat: {
                frister: [{ gjelder: k.frister[0]!.id, resultat: 'avslaatt', godkjent_dager: 0 }],
              },
            },
          ],
        },
        new Map(),
        [],
        '2026-10-25'
      );
      expect(utledJournal(medSvar, KJERNE).forstaatt).toBe(true);
      await visSaken(medSvar, part, 'frist');
      const rad = tekst(radMed(/Forespørsel om dagene for fasaden/i));
      expect(rad).toMatch(/\b5\. oktober 2026/);
      expect(rad).toContain('20. oktober 2026');
      expect(rad).toMatch(/14\s+dager/);
      expect(rad).not.toMatch(/svaret mangler|ikke besvart|venter på svar/i);
      const svarbrev = await les(/Svar på krav om fristforlengelse/i);
      expect(svarbrev).toContain('33.6.2');
      expect(svarbrev).toMatch(/e-post.*\b5\. oktober 2026/i);
      const kravbrev = await les(/brev 2, Krav om fristforlengelse/i);
      expect(kravbrev).toContain('14 dager');
      expect(kravbrev).not.toMatch(/forespørsel|33\.6\.2|\b5\. oktober 2026/i);
    }
  );
});
