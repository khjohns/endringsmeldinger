/**
 * PDF-en av brevet (L-1c1, #371 del 2). Kilde: merknaden 12.10 i #371 og LV-U2: PDF-en
 * gjengir den frosne brevteksten tro, uten utelatelser ved sidebrekk eller skrift.
 */

import { describe, expect, it, vi } from 'vitest';
import { gjengirTro } from '../../kjerne/frosset/brevtekst.ts';
import { rammetekst } from '../../kjerne/frosset/brevhode.ts';
import type { Avsnitt, Brevhode } from '../../kjerne/typer.ts';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { tegnSomIkkeKanVises } from '../../kjerne/format/skjema.ts';
import { createHash } from 'node:crypto';
import * as brevpdf from '../brevpdf.ts';
import {
  brevprofil,
  type BrevhodePdf,
  fraWoff,
  lesBrevPdf,
  objekter,
  settBrevPdf,
  skriftFor,
  skriftnavn,
  skrivBrevPdf,
  TegnUtenforSkriften,
} from '../brevpdf.ts';
import { TEGNSETTFIL, tegnsettfil, utelatteTegn } from '../tegnsett.ts';
import { brevdokument, gjengiOppdrag, gjengirLedetekstene, UgjengivbartBrev } from '../levering.ts';

const TIDSSTEMPEL = '2026-10-01T10:00:00.000Z';

const oppdrag = (brevtekst: Avsnitt[] | null, part: 'TE' | 'BH' = 'TE') => ({
  brev: {
    tidsstempel: TIDSSTEMPEL,
    avsender: { part },
    brevtekst,
    merking: brevtekst ? 'K201-KOE-005-03' : null,
    brevprofil: brevtekst ? brevprofil(part) : null,
  },
  dokument: brevtekst ? { noekkel: 'noekkel-1', filnavn: 'K201-KOE-005-03.pdf' } : null,
});

/** Nok tekst til flere sider, med tegnene utenfor ASCII som brevene bruker. */
const LANG: Avsnitt[] = Array.from({ length: 40 }, (_, i) => ({
  gjelder: `a${i}`,
  laast: `Avsnitt ${i}: Totalentreprenøren krever endring etter NS 8407 § 33.4 – «varsel» om ÆØÅ æøå.`,
  utdypning: `Utdypning ${i}: ${'Byggherren har pålagt en annen fundamentering. '.repeat(6)}`,
}));

const FROSSET_HODE: Brevhode = {
  prosjektnavn:
    'Fornyelse av hovedanlegget for vannforsyning fra Nordmarka gjennom de nordlige bydelene i Oslo',
  kontraktsnavn:
    'Totalentreprise for prosjektering, bygging og idriftsetting av ny overføringstunnel med tilhørende tekniske anlegg',
  websak_saksnummer: '26/0042',
  avsender: { navn: 'Frida Foss', organisasjon: 'Foss Anlegg' },
  mottaker: { navn: 'Rita Røed', stilling: 'Prosjektleder', organisasjon: 'Røed Utbygging' },
  kopi: [
    { navn: 'Kim Moen', organisasjon: 'Kontraktsoppfølging' },
    { navn: 'Siv Lund', organisasjon: 'Prosjektarkivet' },
  ],
};

function oppdragMedHode(part: 'TE' | 'BH', deres_ref = ['K201-KOE-005-01', 'K201-KOE-005-02']) {
  const grunnlag = oppdrag([{ gjelder: 'a', laast: 'Første avsnitt i brevet.' }], part);
  return {
    ...grunnlag,
    brev: {
      ...grunnlag.brev,
      hendelsesformat: 2,
      dokument: {
        brevtittel: 'Svar på kravet i sak KOE-5',
        tittelopplysninger: { sak: { kode: 'koe', loepenummer: 5 } },
        deres_ref,
        brevhode: structuredClone(FROSSET_HODE),
      },
    },
  };
}

describe('det frosne brevhodet (#1173)', () => {
  const normaliser = (tekst: string) => tekst.replace(/\s+/g, ' ').trim();

  it.each([
    [
      'BH',
      'Byggherren\nRøed Utbygging\nv/ Rita Røed\nTotalentreprenøren',
      'Deres ref.:\nK201-KOE-005-01\nK201-KOE-005-02\nVår ref. (saksnr.):\nK201-KOE-005-03\n26/0042',
    ],
    [
      'TE',
      'Totalentreprenøren\nRøed Utbygging\nv/ Rita Røed\nByggherren',
      'Deres ref. (saksnr.):\nK201-KOE-005-01\nK201-KOE-005-02\n26/0042\nVår ref.:\nK201-KOE-005-03',
    ],
  ] as const)(
    'gjengir hodet for %s med Websak under riktig referanse',
    async (part, parter, ref) => {
      // LV-U88, LV-U2, #1173 kommentaren 6349599039, og referanselinjen fra oppdragsgiver 29.11.
      // Hilsenen over navnet: LV-U25, svar A 11.12 i #2857.
      const o = oppdragMedHode(part);
      const pdf = (await brevdokument(o, 'n')).innhold;
      const lest = lesBrevPdf(pdf);
      expect(
        lest.startsWith(`Foss Anlegg\n${parter}\n${ref}\nDato:\n1. oktober 2026\nProsjekt: `)
      ).toBe(true);
      // D.1.2.1: prosjektets navn, og deretter hva saken gjelder. Kontrakten og mottakerens
      // stilling vises ikke (oppdragsgiver 29.11), men fryses fortsatt med hodet.
      expect(normaliser(lest)).toContain(
        `Prosjekt: ${FROSSET_HODE.prosjektnavn} Svar på kravet i sak KOE-5`
      );
      expect(lest).not.toContain(FROSSET_HODE.kontraktsnavn!);
      expect(lest).not.toContain('Prosjektleder');
      expect(lest).toMatch(
        /Svar på kravet i sak KOE-5\nFørste avsnitt i brevet\.\nMed vennlig hilsen\nFrida Foss\nKopi:\nKim Moen, Kontraktsoppfølging\nSiv Lund, Prosjektarkivet$/
      );
      expect(normaliser(lest)).toBe(normaliser(gjengiOppdrag(o)!));
    }
  );

  it.each([
    [false, false],
    [false, true],
    [true, false],
    [true, true],
  ])(
    'holder Deres ref., Vår ref. og Dato på faste plasser i én linje med Deres ref. = %s og Websak = %s',
    async (medRef, medWebsak) => {
      // Oppdragsgiver 29.11: referanselinjen i én rad etter Oslo kommunes mal, Dato øverst til
      // høyre, og ledeteksten alene når Deres ref. mangler (LV-U91). Websak under Deres ref. hos
      // totalentreprenøren (#1173, kommentaren 6349599039). Kontroller plassene i sideinnholdet.
      const o = oppdragMedHode('TE', medRef ? ['K201-KOE-005-01', 'K201-KOE-005-02'] : []);
      if (!medWebsak) o.brev.dokument.brevhode.websak_saksnummer = null;
      const pdf = (await brevdokument(o, 'n')).innhold;
      const stroem = [...objekter(pdf).values()]
        .map(({ stroem }) => (stroem ? new TextDecoder().decode(stroem) : ''))
        .find((tekst) => tekst.includes('Tm'))!;
      const posisjoner = [...stroem.matchAll(/(-?[\d.]+) (-?[\d.]+) Tm/g)].map(([, x, y]) => [
        Number(x),
        Number(y),
      ]);
      const linjer = lesBrevPdf(pdf).split('\n');
      const posisjon = (forstavelse: string) =>
        posisjoner[linjer.findIndex((linje) => linje.startsWith(forstavelse))];
      const [vaarX, vaarY] = posisjon('Vår ref.');
      const [datoX, datoY] = posisjon('Dato:');
      const kolonne = (595.28 - 2 * 56) / 3;
      expect(vaarX).toBeGreaterThan(56 + kolonne);
      expect(datoX).toBeGreaterThan(56 + 2 * kolonne);
      expect(datoY).toBe(vaarY);
      // LV-U91: uten Deres ref. står ledeteksten alene på plassen.
      expect(posisjon('Deres ref.')).toEqual([56, vaarY]);
      if (medWebsak) {
        const [websakX, websakY] = posisjon('26/0042');
        expect(websakX).toBe(56);
        expect(websakY).toBeLessThan(vaarY);
      }
    }
  );

  it.each(['utelatt', 'byttet om'] as const)(
    'avviser et brevhode med hodelinje %s',
    async (avvik) => {
      // LV-U2 og #1173, kommentaren 6806023321. Lag en PDF med intakt brevtekst.
      const o = oppdragMedHode('BH');
      await expect(brevdokument(o, 'n')).resolves.toHaveProperty('innhold');
      const skriv = brevpdf.skrivBrevPdf;
      const feil = vi
        .spyOn(brevpdf, 'skrivBrevPdf')
        .mockImplementationOnce((innhold, tittel, tidspunkt, avsender, hode) => {
          const ordinaert = hode as BrevhodePdf;
          const [foerste, andre, ...resten] = ordinaert.avsender;
          return skriv(innhold, tittel, tidspunkt, avsender, {
            ...ordinaert,
            avsender: avvik === 'utelatt' ? [andre, ...resten] : [andre, foerste, ...resten],
          });
        });
      try {
        const svar = brevdokument(o, 'n');
        await expect(svar).rejects.toBeInstanceOf(UgjengivbartBrev);
        await expect(svar).rejects.toThrow('PDF-en gjengir ikke brevhodet og kopilisten tro');
      } finally {
        feil.mockRestore();
      }
    }
  );

  it('gjengir ordene rundt brevteksten og ledeteksten slik de ble frosset i format 3, ikke ordene i dag (LV-U100)', async () => {
    const o = oppdragMedHode('TE');
    const brevtekst: Avsnitt[] = [
      { gjelder: 'a', punkt: 'P1', laast: 'Første avsnitt i brevet.' },
      {
        gjelder: 'b',
        punkt: 'P2',
        laast: 'Andre avsnitt i brevet.',
        utdypning: 'Påslaget er regnet to ganger.',
        ledetekst: 'Grunnlaget',
      },
    ];
    const rammetekst = {
      avsender: [{ tekst: 'Røed Utbygging AS' }, { tekst: 'Entreprenøren', dempet: true }],
      mottaker: [{ tekst: 'Til byggherren' }],
      deres: { etikett: 'Deres referanse:', verdier: ['K201-KOE-005-01'] },
      vaar: { etikett: 'Vår referanse:', verdier: ['K201-KOE-005-03'] },
      dato: { etikett: 'Datert:', verdier: ['1. oktober 2026'] },
      prosjekt: 'Gjelder prosjekt: Nordmarka',
      hilsen: 'Vennlig hilsen',
      underskrift: ['Frida Foss'],
      kopi: { etikett: 'Kopi til:', verdier: ['Kim Moen (Kontraktsoppfølging)'] },
    };
    const brev = {
      ...o.brev,
      brevtekst,
      hendelsesformat: 3,
      dokument: { ...o.brev.dokument, rammetekst },
    };
    const lest = lesBrevPdf((await brevdokument({ ...o, brev }, 'n')).innhold);
    expect(
      lest.startsWith(
        'Røed Utbygging AS\nEntreprenøren\nTil byggherren\nDeres referanse:\nK201-KOE-005-01\n' +
          'Vår referanse:\nK201-KOE-005-03\nDatert:\n1. oktober 2026\nGjelder prosjekt: Nordmarka\n'
      )
    ).toBe(true);
    expect(lest).toContain('Grunnlaget\nPåslaget er regnet to ganger.');
    expect(lest).toMatch(
      /Vennlig hilsen\nFrida Foss\nKopi til:\nKim Moen \(Kontraktsoppfølging\)$/
    );
    expect(lest).not.toMatch(/Med vennlig hilsen|Begrunnelse|Dato:|Deres ref\.|Kopi:/);
    expect(normaliser(lest)).toBe(normaliser(gjengiOppdrag({ ...o, brev })!));
  });

  it('lesekontrollen avviser en tekst der ledeteksten over partens tekst mangler (LV-U100, LV-U87 punkt 4)', () => {
    const brevtekst: Avsnitt[] = [
      {
        gjelder: 'b',
        punkt: 'P2',
        laast: 'Andre avsnitt i brevet.',
        utdypning: 'Påslaget er regnet to ganger.',
        ledetekst: 'Grunnlaget',
      },
    ];
    const med = 'Andre avsnitt i brevet. Grunnlaget Påslaget er regnet to ganger.';
    const uten = 'Andre avsnitt i brevet. Påslaget er regnet to ganger.';
    expect(gjengirLedetekstene(med, brevtekst)).toBe(true);
    expect(gjengirTro(uten, brevtekst)).toBe(true);
    expect(gjengirLedetekstene(uten, brevtekst)).toBe(false);
  });

  it('avviser et brev i format 3 uten ordene rundt brevteksten, og gir det ikke ordene i dag (LV-U100, MM-U2)', async () => {
    const o = oppdragMedHode('TE');
    const brev = { ...o.brev, hendelsesformat: 3 };
    expect(() => gjengiOppdrag({ ...o, brev })).toThrow(UgjengivbartBrev);
    await expect(brevdokument({ ...o, brev }, 'n')).rejects.toBeInstanceOf(UgjengivbartBrev);
  });

  it('avviser et lagret brevhode med ugyldig form (MM-U2)', async () => {
    const o = oppdragMedHode('TE');
    const brev = {
      ...o.brev,
      dokument: { ...o.brev.dokument, brevhode: { ...FROSSET_HODE, kopi: null } },
    };
    await expect(brevdokument({ ...o, brev }, 'n')).rejects.toBeInstanceOf(UgjengivbartBrev);
  });

  it('avviser et brev i format 2 uten brevhode, og gir det ikke det gamle hodet (MM-U2)', async () => {
    const o = oppdragMedHode('BH');
    const utenHode: Record<string, unknown> = { ...o.brev.dokument };
    delete utenHode.brevhode;
    delete utenHode.rammetekst;
    const brev = { ...o.brev, dokument: utenHode };
    expect(() => gjengiOppdrag({ ...o, brev })).toThrow(UgjengivbartBrev);
    await expect(brevdokument({ ...o, brev }, 'n')).rejects.toBeInstanceOf(UgjengivbartBrev);
  });
});

describe('PDF-en av brevet (#371 del 2)', () => {
  it('gjengir en tekst over flere sider tro, med hodet først, og har navnet med dokumentnøkkelen', async () => {
    const dokument = await brevdokument(oppdrag(LANG), 'noekkel-1');
    const lest = lesBrevPdf(dokument.innhold);
    expect(dokument.navn).toBe('K201-KOE-005-03-noekkel-1.pdf');
    expect(lest.startsWith('Vår ref.: K201-KOE-005-03\n')).toBe(true);
    expect(lest).not.toContain('Deres ref.');
    expect(new TextDecoder().decode(dokument.innhold.subarray(0, 8))).toBe('%PDF-1.7');
    expect((lest.match(/\n/g) ?? []).length).toBeGreaterThan(60);
    expect(gjengirTro(lest, LANG)).toBe(true);
    expect(lest.replace(/\s+/g, ' ')).toBe(gjengiOppdrag(oppdrag(LANG))!.replace(/\s+/g, ' '));
  });

  it('gjengir tittelen og Deres ref. kjernen frøs, med én kode per linje (#1533 punkt 2, LV-U23, LV-U49, U-2 i BF-07)', async () => {
    const medHode = {
      ...oppdrag(LANG.slice(0, 2)),
      brev: {
        ...oppdrag(LANG.slice(0, 2)).brev,
        dokument: {
          brevtittel: 'Svar på krav om vederlagsjustering i sak KOE-5',
          deres_ref: ['K201-KOE-005-01', 'K201-KOE-005-02'],
        },
      },
    };
    const lest = lesBrevPdf((await brevdokument(medHode, 'n')).innhold);
    expect(lest.split('\n').slice(0, 5)).toEqual([
      'Svar på krav om vederlagsjustering i sak KOE-5',
      'Deres ref.: K201-KOE-005-01',
      'K201-KOE-005-02',
      'Vår ref.: K201-KOE-005-03',
      'Fra: Totalentreprenøren (TE)',
    ]);
  });

  it('gjengir punktene med overskriften som eget avsnitt og forbeholdet under sin overskrift (#1824)', async () => {
    const tekst: Avsnitt[] = [
      {
        gjelder: 'k',
        punkt: '34.1.2',
        overskrift: '1. Varselet om vederlagsjustering',
        laast: '1. Varselet om vederlagsjustering\n\nTotalentreprenøren varsler.',
      },
      {
        gjelder: 'k',
        punkt: 'P1',
        overskrift: '2. Vederlagsjustering',
        laast: '2. Vederlagsjustering\n\nP1 Graving.',
      },
      { gjelder: 'k', punkt: 'P2', laast: 'P2 Rør.' },
      {
        gjelder: 'k',
        punkt: 'forbehold',
        overskrift: '3. Forbehold',
        laast: '3. Forbehold',
        utdypning: 'Forbeholdet.',
      },
    ];
    const lest = lesBrevPdf((await brevdokument(oppdrag(tekst), 'n')).innhold);
    // Lesingen gir én linje per avsnitt; overskriften står på sin egen linje.
    expect(lest.split('\n').slice(-7)).toEqual([
      '1. Varselet om vederlagsjustering',
      'Totalentreprenøren varsler.',
      '2. Vederlagsjustering',
      'P1 Graving.',
      'P2 Rør.',
      '3. Forbehold',
      'Forbeholdet.',
    ]);
    expect(gjengirTro(lest, tekst)).toBe(true);
  });

  it('setter partens tekst under et punkt i margen som den låste teksten, under ledeteksten «Begrunnelse» når punktet har låst tekst (V4 og V11 i brevform C, #2857)', async () => {
    const tekst: Avsnitt[] = [
      {
        gjelder: 's',
        punkt: 'P1',
        overskrift: '1. P1 Graving (punkt 34.1.1)',
        laast: '1. P1 Graving (punkt 34.1.1)\n\nByggherren godkjenner oppgjør som fast sum.',
        utdypning: 'Påslaget er regnet to ganger.',
      },
      {
        gjelder: 's',
        punkt: 'forbehold',
        overskrift: '2. Forbehold',
        laast: '2. Forbehold',
        utdypning: 'Forbeholdet.',
      },
    ];
    const pdf = (await brevdokument(oppdrag(tekst), 'n')).innhold;
    const lest = lesBrevPdf(pdf);
    expect(lest.split('\n').slice(-6)).toEqual([
      '1. P1 Graving (punkt 34.1.1)',
      'Byggherren godkjenner oppgjør som fast sum.',
      'Begrunnelse',
      'Påslaget er regnet to ganger.',
      '2. Forbehold',
      'Forbeholdet.',
    ]);
    expect(gjengirTro(lest, tekst)).toBe(true);
    const stroem = [...objekter(pdf).values()]
      .map(({ stroem }) => (stroem ? new TextDecoder().decode(stroem) : ''))
      .find((t) => t.includes('Tm'))!;
    const x = [...stroem.matchAll(/(-?[\d.]+) (-?[\d.]+) Tm/g)].map(([, x]) => Number(x));
    const linjer = lest.split('\n');
    const plass = (linje: string) => x[linjer.indexOf(linje)];
    expect(plass('Byggherren godkjenner oppgjør som fast sum.')).toBe(56);
    expect(plass('Begrunnelse')).toBe(56);
    expect(plass('Påslaget er regnet to ganger.')).toBe(56);
    expect(plass('Forbeholdet.')).toBe(56);
  });

  it('setter oversiktstabellen i byggherrens svar i kolonner, og lesingen gir cellene tilbake med mellomrom (OV-U73)', async () => {
    const rader = [
      ['Post', 'Krevd', 'Prinsipalt', 'Subsidiært'],
      ['Vederlagsjustering', '150\u00a0000\u00a0kr', '0\u00a0kr', '100\u00a0000\u00a0kr'],
      ['Sum', '150\u00a0000\u00a0kr', '0\u00a0kr', '100\u00a0000\u00a0kr'],
    ];
    const tabell = rader.map((rad) => rad.join('\t')).join('\n');
    const tekst: Avsnitt[] = [
      {
        gjelder: 's',
        punkt: 'oversikt',
        overskrift: '3. Oversikt',
        laast: `3. Oversikt\n\n${tabell}`,
        oppbygning: { art: 'tabell', rader },
      },
    ];
    const lest = lesBrevPdf((await brevdokument(oppdrag(tekst), 'n')).innhold);
    expect(lest.split('\n').slice(-3)).toEqual(
      tabell.split('\n').map((r) => r.replace(/\t/g, ' '))
    );
    expect(gjengirTro(lest, tekst)).toBe(true);
  });

  it('setter tabulatorer og linjeskift i den låste oversiktsteksten som vanlig tekst i format 1 (#2547)', async () => {
    const gammel: Avsnitt = {
      gjelder: 's',
      punkt: 'oversikt',
      overskrift: 'Oversikt',
      laast: 'Oversikt\n\nPost\tBeløp\nP1\t10 kr\nSum\t10 kr',
    };
    const lagPdf = async (avsnitt: Avsnitt) =>
      Buffer.from((await brevdokument(oppdrag([avsnitt]), 'n')).innhold);
    const pdf = await lagPdf(gammel);
    const renTekst = await lagPdf({ ...gammel, laast: gammel.laast.replaceAll('\t', ' ') });
    const tabell = await lagPdf({
      ...gammel,
      oppbygning: {
        art: 'tabell',
        rader: [
          ['Post', 'Beløp'],
          ['P1', '10 kr'],
          ['Sum', '10 kr'],
        ],
      },
    });
    expect(pdf.equals(renTekst)).toBe(true);
    expect(pdf.equals(tabell)).toBe(false);
    expect(gjengirTro(lesBrevPdf(pdf), [gammel])).toBe(true);
  });

  it('en tabulator i partens tekst settes som mellomrom og leses ikke som en rad i tabellen (OV-U73)', async () => {
    const tekst: Avsnitt[] = [
      {
        gjelder: 's',
        punkt: 'P1',
        laast: 'Byggherren godkjenner 10 kr.',
        utdypning: 'Post\tMengde\tPris',
      },
    ];
    const lest = lesBrevPdf((await brevdokument(oppdrag(tekst), 'n')).innhold);
    expect(lest.split('\n').at(-1)).toBe('Post Mengde Pris');
    expect(gjengirTro(lest, tekst)).toBe(true);
  });

  it('en tabell som ikke får plass i bredden, settes som tekst, så ingen celle står over en annen (OV-U73)', async () => {
    const rad = ['Post', ...Array.from({ length: 8 }, () => 'Videre subsidiært')];
    const tekst: Avsnitt[] = [
      {
        gjelder: 's',
        punkt: 'oversikt',
        overskrift: '1. Oversikt',
        laast: `1. Oversikt\n\n${rad.join('\t')}`,
        oppbygning: { art: 'tabell', rader: [rad] },
      },
    ];
    const lest = lesBrevPdf((await brevdokument(oppdrag(tekst), 'n')).innhold);
    // Teksten brytes over flere linjer, som et vanlig avsnitt.
    expect(lest.split('\n').filter((l) => l.includes('Videre subsidiært')).length).toBeGreaterThan(
      1
    );
    expect(gjengirTro(lest, tekst)).toBe(true);
  });

  it('lesingen ser at en side mangler, så kontrollen ikke godtar en utelatelse ved sidebrekk', async () => {
    const tekst = gjengiOppdrag(oppdrag(LANG))!;
    const hel = await skrivBrevPdf(tekst, 'x', new Date(TIDSSTEMPEL), 'TE');
    const sider = (latin1(hel).match(/\/Type \/Page\b/g) ?? []).length;
    expect(sider).toBeGreaterThan(1);
    const utenSisteSide = latin1(hel).replace(/\/Kids \[ ((?:\d+ 0 R )+)\d+ 0 R \]/, '/Kids [ $1]');
    const kortere = lesBrevPdf(new Uint8Array(Buffer.from(utenSisteSide, 'latin1')));
    expect(gjengirTro(kortere, LANG)).toBe(false);
  });

  it('samme oppdrag gir samme fil, også med reserveskriften', async () => {
    const medPil = LANG.map((a) => ({ ...a, laast: a.laast.replace(' om ', ' → ') }));
    for (const tekst of [LANG, medPil]) {
      const [a, b] = await Promise.all([1, 2].map(() => brevdokument(oppdrag(tekst), 'n')));
      expect(a.innhold).toEqual(b.innhold);
    }
  }, 20_000);

  it('gjengir et ord som er lengre enn linjen, tro, når det deles over flere linjer', async () => {
    const tekst: Avsnitt[] = [
      {
        gjelder: 'a',
        laast: 'Se tegningen.',
        utdypning: `Se https://example.com/${'x'.repeat(300)} nå.`,
      },
    ];
    const lest = lesBrevPdf((await brevdokument(oppdrag(tekst), 'n')).innhold);
    expect(lest).toContain(`https://example.com/${'x'.repeat(300)} nå.`);
    expect(gjengirTro(lest, tekst)).toBe(true);
  });

  it('setter tab og CR som mellomrom og linjeskift og gjengir teksten tro', async () => {
    const tekst: Avsnitt[] = [{ gjelder: 'a', laast: 'Post\t1:\r\nMengde\r2' }];
    const lest = lesBrevPdf((await brevdokument(oppdrag(tekst), 'n')).innhold);
    expect(gjengirTro(lest, tekst)).toBe(true);
  });

  it('lager ingen tom side for tomme linjer over et sidebrekk', async () => {
    const tekst: Avsnitt[] = [
      { gjelder: 'a', laast: 'Tekst', utdypning: `Slutt${'\n'.repeat(80)}` },
    ];
    const pdf = (await brevdokument(oppdrag(tekst), 'n')).innhold;
    expect((latin1(pdf).match(/\/Type \/Page\b/g) ?? []).length).toBe(1);
    expect(gjengirTro(lesBrevPdf(pdf), tekst)).toBe(true);
  });

  it('setter sammen et ord som er delt over et sidebrekk, på neste side', async () => {
    const ord = `ref-${'y'.repeat(200)}`;
    const tekst: Avsnitt[] = [
      { gjelder: 'a', laast: 'Start', utdypning: `${'linje\n'.repeat(45)}${ord} slutt.` },
    ];
    const pdf = (await brevdokument(oppdrag(tekst), 'n')).innhold;
    expect((latin1(pdf).match(/\/Type \/Page\b/g) ?? []).length).toBe(2);
    expect(lesBrevPdf(pdf)).toContain(`${ord} slutt.`);
  });

  it('beholder hardt mellomrom, som skriften har', async () => {
    const tekst: Avsnitt[] = [{ gjelder: 'a', laast: 'Etter §\u00a033.8 gjelder 21\u00a0dager.' }];
    expect(lesBrevPdf((await brevdokument(oppdrag(tekst), 'n')).innhold)).toContain(
      'Etter §\u00a033.8 gjelder 21\u00a0dager.'
    );
  });

  // Kilde: #799 og oppdragsgiver 18.10 (#764): skriften er Noto Sans bygd inn, så tegn
  // utenfor WinAnsi leveres. Et tegn Noto Sans mangler, som →, settes med Noto Sans Math
  // (arbeidsvalget i #799). Emoji støttes ikke i første versjon og parkeres.
  it('gjengir gresk, hardt bindestrek (U+2011) og ligaturer tro med den innebygde skriften', async () => {
    const tekst: Avsnitt[] = [
      {
        gjelder: 'a',
        laast: 'Faktor α = 0,8 og Ω-profil i 2\u20113 etasje.',
        utdypning: 'Flere fiffige filer.',
      },
    ];
    const pdf = (await brevdokument(oppdrag(tekst), 'n')).innhold;
    expect(lesBrevPdf(pdf)).toContain('Faktor α = 0,8 og Ω-profil i 2\u20113 etasje.');
    expect(lesBrevPdf(pdf)).toContain('Flere fiffige filer.');
    expect(latin1(pdf)).toContain('/Encoding /Identity-H');
    expect(latin1(pdf)).not.toContain('Helvetica');
  });

  it('gjengir → og ⇒ med reserveskriften tro, også i et ord som deles over linjer', async () => {
    const langt = `A→B${'x→'.repeat(80)}`;
    const tekst: Avsnitt[] = [
      { gjelder: 'a', laast: 'Fristen er 3 uker → 21 dager, så ⇒ ny frist.', utdypning: langt },
    ];
    const pdf = (await brevdokument(oppdrag(tekst), 'n')).innhold;
    expect(lesBrevPdf(pdf)).toContain('Fristen er 3 uker → 21 dager, så ⇒ ny frist.');
    expect(lesBrevPdf(pdf).replace(/\n/g, '')).toContain(langt);
    expect(latin1(pdf)).toContain('/BaseFont /NotoSansMath-Regular');
  });

  // Kilde: #1672. → ≥ ≤ og № fra Noto-skriftene var blanke i poppler, selv om tekstlesingen
  // gav dem tilbake: i delmengden mistet en glyf med odde lengde den siste byten, og glyfene
  // etter den fikk feil start. Hver glyf skal stå hel i delmengden, med delene den er satt
  // sammen av.
  it.each([
    ['BH', ['', 'NotoSans-Regular.ttf', 'NotoSansMath-Regular.ttf']],
    ['TE', ['IBMPlexSans-Regular.woff', 'NotoSans-Regular.ttf', 'NotoSansMath-Regular.ttf']],
  ] as const)(
    'tar med hver glyf fra en TrueType-delmengde i brevet fra %s hel (#1672)',
    async (part, filer) => {
      /** Tabellen med merket i et TrueType-program. */
      const tabell = (b: Buffer, merke: string) => {
        for (let i = 0; i < b.readUInt16BE(4); i++)
          if (b.toString('latin1', 12 + 16 * i, 16 + 16 * i) === merke) {
            const fra = b.readUInt32BE(20 + 16 * i);
            return b.subarray(fra, fra + b.readUInt32BE(24 + 16 * i));
          }
        throw new Error(`skriftprogrammet har ingen ${merke}`);
      };
      /** Glyfene i et TrueType-program, avgrenset av `loca`. */
      const glyfer = (b: Buffer) => {
        const lang = tabell(b, 'head').readInt16BE(50) === 1;
        const [loca, glyf] = [tabell(b, 'loca'), tabell(b, 'glyf')];
        const fra = (i: number) => (lang ? loca.readUInt32BE(4 * i) : 2 * loca.readUInt16BE(2 * i));
        return Array.from({ length: loca.length / (lang ? 4 : 2) - 1 }, (_, i) =>
          glyf.subarray(fra(i), fra(i + 1))
        );
      };
      /** Glyf-ID-en for et tegn i planet BMP, fra delen i `cmap` med format 4 for Unicode. */
      const glyfIdFor = (b: Buffer, kode: number) => {
        const cmap = tabell(b, 'cmap');
        for (let i = 0; i < cmap.readUInt16BE(2); i++) {
          const [plattform, koding] = [cmap.readUInt16BE(4 + 8 * i), cmap.readUInt16BE(6 + 8 * i)];
          const t = cmap.subarray(cmap.readUInt32BE(8 + 8 * i));
          if (!(plattform === 3 && koding === 1) || t.readUInt16BE(0) !== 4) continue;
          const n = t.readUInt16BE(6) / 2;
          const felt = (start: number, j: number) => start + 2 * j;
          for (let j = 0; j < n; j++) {
            const slutt = t.readUInt16BE(felt(14, j));
            if (slutt < kode) continue;
            const start = t.readUInt16BE(felt(16 + 2 * n, j));
            if (start > kode) return 0;
            const delta = t.readInt16BE(felt(16 + 4 * n, j));
            const rangePlass = felt(16 + 6 * n, j);
            const range = t.readUInt16BE(rangePlass);
            if (range === 0) return (kode + delta) & 0xffff;
            const id = t.readUInt16BE(rangePlass + range + 2 * (kode - start));
            return id === 0 ? 0 : (id + delta) & 0xffff;
          }
        }
        throw new Error('skriftprogrammet har ingen cmap med format 4 for Unicode');
      };
      /** Glyf-ID-ene til delene i en sammensatt glyf, med plassen de står på. */
      const deler = (g: Buffer) => {
        const ut: { plass: number; id: number }[] = [];
        if (g.length === 0 || g.readInt16BE(0) >= 0) return ut;
        for (let p = 10, flagg = 0x20; flagg & 0x20; ) {
          flagg = g.readUInt16BE(p);
          ut.push({ plass: p + 2, id: g.readUInt16BE(p + 2) });
          p += 4 + (flagg & 1 ? 4 : 2) + (flagg & 8 ? 2 : flagg & 0x40 ? 4 : flagg & 0x80 ? 8 : 0);
        }
        return ut;
      };
      /** Glyfen med ID-ene til delene satt til 0, så en glyf fra delmengden kan sammenlignes. */
      const utenIder = (g: Buffer) => {
        const kopi = Buffer.from(g);
        for (const { plass } of deler(g)) kopi.writeUInt16BE(0, plass);
        return kopi;
      };
      const tegn = ['→', '≥', '≤', '№', '⇒', 'α', 'Ω', String.fromCodePoint(0xad), 'Æ', 'g'];
      const tekst = `Krav ${tegn.join(' ')} slutt.`;
      const pdf = (await brevdokument(oppdrag([{ gjelder: 'a', laast: tekst }], part), 'n'))
        .innhold;
      /**
       * Det som skiller skriftene i `head`: revisjonen av skriften, enhetene per em og datoene. Delmengden
       * beholder dem fra skriften den er laget av, så den kjennes igjen på dem (#1692).
       */
      const kjennetegn = (b: Buffer) => {
        const head = tabell(b, 'head');
        return Buffer.concat([head.subarray(4, 8), head.subarray(18, 36)]).toString('hex');
      };
      const delmengder = [...latin1(pdf).matchAll(/\/FlateDecode[^]*?stream\r?\n([^]*?)endstream/g)]
        .map((m) => inflateSync(Buffer.from(m[1], 'latin1')))
        .filter((b) => ['true', '\0\x01\0\0'].includes(b.subarray(0, 4).toString('latin1')))
        .map((b) => ({ kjennetegn: kjennetegn(b), glyfer: glyfer(b).map(utenIder) }));
      expect(delmengder.length, 'forutsetningen: brevet har en TrueType-delmengde').toBeGreaterThan(
        0
      );
      const brevskrift = part === 'BH' ? 'osloSans' : 'plexSans';
      let proevd = 0;
      for (const t of tegn) {
        const fil = filer[skriftFor(t, brevskrift)];
        if (!fil) continue;
        const fila = readFileSync(new URL(`../skrift/${fil}`, import.meta.url));
        const skrift = Buffer.from(fil.endsWith('.woff') ? fraWoff(fila) : fila);
        const iFila = glyfer(skrift);
        const fra = delmengder.filter((d) => d.kjennetegn === kjennetegn(skrift));
        expect(fra, `forutsetningen: brevet har én delmengde av ${fil}`).toHaveLength(1);
        const iBrevet = fra[0].glyfer;
        const kontroller = (id: number, hva: string) => {
          const glyf = iFila[id];
          expect(glyf.length, `forutsetningen: ${hva} har omriss i ${fil}`).toBeGreaterThan(0);
          const ventet = utenIder(glyf);
          expect(
            iBrevet.some((g) => g.subarray(0, ventet.length).equals(ventet)),
            `${hva} fra ${fil} står hel i delmengden av ${fil}`
          ).toBe(true);
          for (const del of deler(glyf)) kontroller(del.id, `en del av ${hva}`);
        };
        const id = glyfIdFor(skrift, t.codePointAt(0)!);
        // IBM Plex Sans setter myk bindestrek uten omriss, så det er ingenting å sammenligne.
        if (t === '\u00ad' && iFila[id].length === 0) continue;
        kontroller(id, t);
        proevd++;
      }
      expect(proevd, 'forutsetningen: tegn fra reserveskriftene er prøvd').toBeGreaterThan(3);
    }
  );

  it('bygger ikke inn reserveskriften når brevet ikke trenger den', async () => {
    const pdf = (await brevdokument(oppdrag([{ gjelder: 'a', laast: 'Tekst.' }]), 'n')).innhold;
    expect(latin1(pdf)).not.toContain('NotoSansMath');
  });

  it('avviser et tegn ingen av skriftene har, som emoji, og sier hvilket tegn', async () => {
    const svar = brevdokument(oppdrag([{ gjelder: 'a', laast: 'Bra → 😀' }]), 'n');
    await expect(svar).rejects.toBeInstanceOf(UgjengivbartBrev);
    await expect(svar).rejects.toThrow('U+1F600');
  });

  // Kilde: orkestratoren 18.10 (#802): hvert tegn i WinAnsi leveres, også U+00AD.
  it('leverer hvert tegn i WinAnsi, også mykt bindestrek, og leser teksten tilbake ordrett', async () => {
    const winAnsi = [
      ...new TextDecoder('windows-1252').decode(Uint8Array.from({ length: 224 }, (_, i) => i + 32)),
    ]
      .filter((t) => !/\p{Cc}/u.test(t))
      .join('');
    expect(winAnsi).toContain('\u00ad');
    const tekst: Avsnitt[] = [
      { gjelder: 'a', laast: 'Tekst.', utdypning: `${winAnsi} og myk\u00adbindestrek` },
    ];
    const lest = lesBrevPdf((await brevdokument(oppdrag(tekst), 'n')).innhold);
    expect(lest).toContain('myk\u00adbindestrek');
    expect(lest.replace(/\s+/g, ' ')).toContain(winAnsi.replace(/\s+/g, ' '));
    expect(gjengirTro(lest, tekst)).toBe(true);
  });

  it('avviser et usynlig tegn, som U+200B, i stedet for å sette det som mellomrom', async () => {
    for (const [laast, kode] of [
      ['null\u200bbredde', 'U+200B'],
      ['bom\ufeffmidt', 'U+FEFF'],
    ]) {
      const svar = brevdokument(
        oppdrag([{ gjelder: 'a', laast: 'Tekst.', utdypning: laast }]),
        'n'
      );
      await expect(svar).rejects.toBeInstanceOf(UgjengivbartBrev);
      await expect(svar).rejects.toThrow(kode);
    }
  });

  it('avviser ikke en feil som ikke gjelder skriften, som et tidsstempel som ikke kan tolkes, som skriftfeil (#795 punkt 3)', async () => {
    const o = oppdrag([{ gjelder: 'a', laast: 'Tekst.' }]);
    o.brev.tidsstempel = 'ikke en dato';
    const feil = await brevdokument(o, 'n').catch((f: unknown) => f);
    expect(feil).toBeInstanceOf(Error);
    expect(feil).not.toBeInstanceOf(UgjengivbartBrev);
  });

  it('avviser et oppdrag uten dokument, som et registrert brev (LV-U11)', async () => {
    const registrert = oppdrag(null);
    expect(gjengiOppdrag(registrert)).toBeNull();
    await expect(brevdokument(registrert, 'n')).rejects.toBeInstanceOf(UgjengivbartBrev);
  });
});

function latin1(b: Uint8Array): string {
  return Buffer.from(b).toString('latin1');
}

/**
 * #801: kjernen avviser et tegn PDF-en ikke kan vise, før brevet skrives, etter tabellen i
 * `kjerne/format/tegnsett.ts`. Tabellen og skriftene skal ikke gli fra hverandre.
 */
describe('tegnene kjernen godtar, er tegnene PDF-en kan sette (#801)', () => {
  it('tabellen i kjernen er den `node server/tegnsett.ts` lager av skriftene', async () => {
    expect(readFileSync(TEGNSETTFIL, 'utf8'), 'kjør `node server/tegnsett.ts`').toBe(
      await tegnsettfil()
    );
  }, 120000);

  it('kjernen og `skriftFor` for hver brevskrift er enige om hvert kodepunkt, utenom tegnene PDF-en ikke gjengir tro', async () => {
    const utelatt = await utelatteTegn();
    const settes = (tegn: string) => {
      try {
        return skriftnavn.every((navn) => skriftFor(tegn, navn) >= 0);
      } catch (feil) {
        if (feil instanceof TegnUtenforSkriften) return false;
        throw feil;
      }
    };
    const uenige: string[] = [];
    let godtatt = 0;
    // Skriftene har ingen tegn over plan 1; at tabellen heller ikke har det, prøves over.
    for (let kode = 0; kode <= 0x2ffff; kode++) {
      // Surrogatene er ikke tegn, og tab, LF, VT, FF og CR settes om før `skriftFor`.
      if ((kode >= 0xd800 && kode <= 0xdfff) || (kode >= 0x9 && kode <= 0xd)) continue;
      const tegn = String.fromCodePoint(kode);
      const kjernen = tegnSomIkkeKanVises(tegn, 'x') === null;
      if (kjernen) godtatt++;
      if (kjernen !== (settes(tegn) && !utelatt.has(kode))) uenige.push(kode.toString(16));
    }
    expect(uenige).toEqual([]);
    expect(godtatt, 'kontroll: skriftene har noen tusen tegn').toBeGreaterThan(4000);
  }, 120000);

  it.each(skriftnavn)(
    'hvert tegn kjernen godtar, kommer tilbake fra PDF-en som det ble skrevet, også sammen med de andre, med brevskriften %s',
    async (brevskrift) => {
      // Kilden er LV-U2: PDF-en skal gjengi brevteksten tro. Ett brev med alle tegnene, så et
      // tegn som deler glyf med et annet eller endres av en substitusjon, også blir funnet.
      const linjer = ['ﬁ og fi', 'i\u0301 og ı', 'Thị, ọ og ẹ', 'a\u0328 og ą', 'ö og o\u0308'];
      for (let kode = 0x21; kode <= 0x2ffff; kode++) {
        if (kode >= 0xd800 && kode <= 0xdfff) continue;
        const tegn = String.fromCodePoint(kode);
        if (
          tegnSomIkkeKanVises(tegn, 'x') !== null ||
          /\p{Default_Ignorable_Code_Point}/u.test(tegn)
        )
          continue;
        linjer.push(/\p{M}/u.test(tegn) ? `a a${tegn} b` : `a ${tegn} b`);
      }
      for (const linje of linjer.slice(0, 5))
        expect(tegnSomIkkeKanVises(linje, 'x'), linje).toBeNull();
      const tekst = linjer.join('\n');
      const tilbake = lesBrevPdf(
        await settBrevPdf(tekst, 'x', new Date(TIDSSTEMPEL), {
          skrift: brevskrift,
          medFet: false,
          medLogo: false,
        })
      ).split('\n');
      expect(tilbake.length, 'like mange linjer tilbake').toBe(linjer.length);
      expect(tilbake.filter((l, i) => l !== linjer[i])).toEqual([]);
      expect(linjer.length, 'kontroll: skriftene har noen tusen tegn').toBeGreaterThan(4000);
    },
    120000
  );

  it.each(skriftnavn)(
    'svake og nøytrale tegn fra høyre-mot-venstre-skrift ved siden av hverandre og av tall kommer tilbake i samme rekkefølge, med brevskriften %s (#1138 punkt 4)',
    async (brevskrift) => {
      // Kilden er LV-U2: PDF-en skal gjengi brevteksten tro. Arabisk komma (U+060C) er et
      // skilletegn i tall etter Unicode-bidi, og en leser som ordner om etter bidi, kunne
      // flytte det. De andre tegnene med arabisk skrift kjernen godtar, er U+204F og U+2E41.
      const linjer = [
        '1،2',
        '1،2،3',
        '1 ، 2',
        'a،b',
        '،،،',
        '(،)',
        '«،» og [،]',
        '-1،+2',
        '§ 33.8، 12 000،50 kr',
        'a ، ⁏ ⹁ b',
        '1⁏2⹁3',
        '، 1',
        '1 ،',
      ];
      for (const linje of linjer) expect(tegnSomIkkeKanVises(linje, 'x'), linje).toBeNull();
      const tekst = linjer.join('\n');
      const tilbake = lesBrevPdf(
        await settBrevPdf(tekst, 'x', new Date(TIDSSTEMPEL), {
          skrift: brevskrift,
          medFet: false,
          medLogo: false,
        })
      ).split('\n');
      expect(tilbake).toEqual(linjer);
    }
  );

  it('arabisk skrift, U+2028 og en matematisk bokstav som deler glyf med en lavere, avvises', () => {
    // `abc اب def` kommer tilbake som `abc با def`, og 𝗔 (U+1D5D4) som 𝐀 (U+1D400).
    for (const tegn of ['ب', '\u2028', '𝗔'])
      expect(tegnSomIkkeKanVises(`abc ${tegn} def`, 'x'), tegn).not.toBeNull();
    // Kilden er arbeidsvalg 2 og 22.10 i #801: norske bokstaver, pilen og myk bindestrek vises.
    expect(
      tegnSomIkkeKanVises('Nguyễn, ø, æ, å, Å, →, ∑, 𝐀 og myk\u00adbindestrek', 'x')
    ).toBeNull();
  });
});

// Kilde: LV-U26 for byggherrens skrift, LV-U58 for totalentreprenørens, LV-U59 for hodet
// (#1658, kravene i #1652) og `.interface-design/system.md`,
// «Typografi»: hele brevet står i avsenderens skrift, byggherrens i Oslo Sans i 11 pt og
// totalentreprenørens i Source Serif 4 i 16 px (12 pt), begge med linjehøyde 1,6. Oslo Sans
// brukes aldri i totalentreprenørens brev.
describe('brevskriften følger avsenderen (#1658, LV-U58, LV-U59)', () => {
  const tekst: Avsnitt[] = [
    { gjelder: 'a', laast: 'Første linje.', utdypning: 'Andre linje.\nTredje linje.' },
  ];
  /** Sideinnholdet, pakket ut av strømmene med FlateDecode. */
  const sideinnhold = (pdf: Uint8Array) =>
    [...latin1(pdf).matchAll(/\/FlateDecode[^]*?stream\r?\n([^]*?)endstream/g)]
      .map((m) => {
        try {
          return inflateSync(Buffer.from(m[1], 'latin1')).toString('latin1');
        } catch {
          return '';
        }
      })
      .join('\n');
  const linjeavstand = (pdf: Uint8Array) => {
    const hoeyder = [...sideinnhold(pdf).matchAll(/(-?[\d.]+) Tm/g)].map((m) => Number(m[1]));
    return Math.round((hoeyder[0] - hoeyder[1]) * 100) / 100;
  };

  it('setter byggherrens brev i Oslo Sans i 11 pt med linjehøyde 1,6', async () => {
    const pdf = (await brevdokument(oppdrag(tekst, 'BH'), 'n')).innhold;
    expect(latin1(pdf)).toMatch(/\/BaseFont \/OsloSans-Regular-/);
    expect(sideinnhold(pdf)).toMatch(/ 11 Tf/);
    expect(linjeavstand(pdf)).toBe(17.6);
    expect(gjengirTro(lesBrevPdf(pdf), tekst)).toBe(true);
  });

  it('setter totalentreprenørens brev i IBM Plex Sans i 11,5 pt med linjehøyde 1,6, uten Oslo Sans (LV-U101)', async () => {
    const pdf = (await brevdokument(oppdrag(tekst, 'TE'), 'n')).innhold;
    expect(latin1(pdf)).toMatch(/\/BaseFont \/IBMPlexSans-/);
    expect(sideinnhold(pdf)).toMatch(/ 11\.5 Tf/);
    expect(linjeavstand(pdf)).toBe(18.4);
    expect(latin1(pdf)).not.toContain('OsloSans');
    expect(gjengirTro(lesBrevPdf(pdf), tekst)).toBe(true);
  });

  const linje = 'Myk\u00adbindestrek, 2-3, 2\u20113, §\u00a033.8, 3 → 4, a ≥ b ≤ c, № 5.';

  it.each(['TE', 'BH'] as const)(
    'gjengir myk bindestrek, bindestrek, hardt mellomrom og → ≥ ≤ № tro i brevet fra %s',
    async (part) => {
      const pdf = (await brevdokument(oppdrag([{ gjelder: 'a', laast: linje }], part), 'n'))
        .innhold;
      expect(lesBrevPdf(pdf)).toContain(linje);
      // Oslo Sans har ikke myk bindestrek. IBM Plex Sans har den, og trenger ikke Noto Sans.
      if (part === 'BH')
        expect(latin1(pdf), 'myk bindestrek med Noto Sans').toMatch(
          /\/BaseFont \/NotoSans-Regular-/
        );
    }
  );

  it.each(skriftnavn)(
    'gjengir myk bindestrek, bindestrek, hardt mellomrom og → ≥ ≤ № tro med brevskriften %s',
    async (brevskrift) => {
      const pdf = await settBrevPdf(linje, 'x', new Date(TIDSSTEMPEL), {
        skrift: brevskrift,
        medFet: false,
        medLogo: false,
      });
      expect(lesBrevPdf(pdf)).toBe(linje);
    }
  );

  it('setter apostrofen og enkle anførselstegn med Source Serif 4 når brevet ikke har tegnet som deler glyfen (#1661)', async () => {
    // Source Serif 4 har samme glyf for U+2019 og U+02BC, og for U+2018 og U+02BB.
    const tekst = 'TE\u2019s krav om \u2018tillegg\u2019.';
    const pdf = await settBrevPdf(tekst, 'x', new Date(TIDSSTEMPEL), {
      skrift: 'sourceSerif4',
      medFet: false,
      medLogo: false,
    });
    expect(lesBrevPdf(pdf)).toBe(tekst);
    expect(latin1(pdf)).not.toMatch(/\/BaseFont \/NotoSans/);
  });

  it('gjengir hvert tegn med delt glyf i Source Serif 4 tro når brevet ikke har et lavere tegn med glyfen (#1661)', async () => {
    // De høyere kodepunktene i gruppene med delt glyf i Source Serif 4: U+0020/U+00A0,
    // U+002D/U+00AD/U+2010/U+2011, U+00B5/U+03BC, U+02BB/U+2018, U+02BC/U+2019,
    // U+0394/U+2206, U+03A9/U+2126, U+2009/U+202F og U+2044/U+2215.
    const delte = [
      0xa0, 0xad, 0x2010, 0x2011, 0x3bc, 0x2018, 0x2019, 0x2206, 0x2126, 0x202f, 0x2215,
    ];
    for (const kode of delte) {
      const tekst = `a${String.fromCodePoint(kode)}b`;
      const pdf = await settBrevPdf(tekst, 'x', new Date(TIDSSTEMPEL), {
        skrift: 'sourceSerif4',
        medFet: false,
        medLogo: false,
      });
      expect(lesBrevPdf(pdf), `U+${kode.toString(16)}`).toBe(tekst);
    }
  });

  it('gjengir apostrofen tro når brevet også har tegnet som deler glyfen (#1661)', async () => {
    const tekst = 'TE\u2019s og \u02bcokina\u02bc, \u2018a\u2019 og \u02bbb.';
    const pdf = await settBrevPdf(tekst, 'x', new Date(TIDSSTEMPEL), {
      skrift: 'sourceSerif4',
      medFet: false,
      medLogo: false,
    });
    expect(lesBrevPdf(pdf)).toBe(tekst);
    expect(latin1(pdf), 'forutsetningen: Source Serif 4 deler glyfen').toMatch(
      /\/BaseFont \/NotoSans-Regular-/
    );
  });

  it('avviser en avsender uten brevskrift', async () => {
    await expect(
      skrivBrevPdf('Tekst.', 'x', new Date(TIDSSTEMPEL), 'EO' as unknown as 'TE')
    ).rejects.toThrow('avsenderen EO');
  });
});

describe('logoen følger avsenderen (#1177, LV-U25, LV-U26)', () => {
  const tekst: Avsnitt[] = [{ gjelder: 'a', laast: 'Første linje.' }];
  const sideinnhold = (pdf: Uint8Array) =>
    [...latin1(pdf).matchAll(/\/FlateDecode[^]*?stream\r?\n([^]*?)endstream/g)]
      .map((m) => {
        try {
          return inflateSync(Buffer.from(m[1], 'latin1')).toString('latin1');
        } catch {
          return '';
        }
      })
      .join('\n');
  /** Elementene i SVG-en i pakken som fylles: stiene og rektangelet. */
  const svg = readFileSync(
    new URL(
      '../../node_modules/@oslokommune/punkt-assets/dist/logos/oslologo.svg',
      import.meta.url
    ),
    'utf8'
  );
  const elementer = (svg.match(/<(path|rect)\b/g) ?? []).length;

  it('setter Oslo kommunes logo fra pakken i byggherrens brev, i fargen fra SVG-en, over teksten og med høyrekanten i høyremargen (LV-U102)', async () => {
    const pdf = (await brevdokument(oppdrag(tekst, 'BH'), 'n')).innhold;
    const innhold = sideinnhold(pdf);
    expect(elementer, 'forutsetningen: SVG-en har stier').toBeGreaterThan(1);
    expect((innhold.match(/^f\*$/gm) ?? []).length).toBe(elementer);
    const [r, g, b] = /([\d.]+) ([\d.]+) ([\d.]+) rg/.exec(innhold)!.slice(1).map(Number);
    expect([r * 255, g * 255, b * 255].map(Math.round)).toEqual([0x2a, 0x28, 0x59]);
    const foersteLinje = Number(/(-?[\d.]+) Tm/.exec(innhold)![1]);
    const [logoensVenstre, logoensTopp] = /^1 0 0 1 ([\d.]+) ([\d.]+) cm$/m
      .exec(innhold)!
      .slice(1)
      .map(Number);
    const skala = Number(/^([\d.]+) 0 0 -[\d.]+ 0 0 cm$/m.exec(innhold)![1]);
    const [breddeISvg, hoeydeISvg] = /viewBox="0 0 ([\d.]+) ([\d.]+)"/
      .exec(svg)!
      .slice(1)
      .map(Number);
    expect(foersteLinje).toBeLessThan(logoensTopp - skala * hoeydeISvg);
    expect(logoensVenstre + skala * breddeISvg, 'høyremargen er 56 pt').toBeCloseTo(595.28 - 56, 1);
    expect(gjengirTro(lesBrevPdf(pdf), tekst)).toBe(true);
  });

  it('setter ingen logo i totalentreprenørens brev', async () => {
    const pdf = (await brevdokument(oppdrag(tekst, 'TE'), 'n')).innhold;
    expect(sideinnhold(pdf)).not.toMatch(/^f\*?$/m);
  });
});

describe('brevhodet og bunnteksten (LV-U102)', () => {
  const BROED = { BH: 11, TE: 11.5 } as const;
  const PARTEN = { BH: 'Byggherren', TE: 'Totalentreprenøren' } as const;
  const innhold = (pdf: Uint8Array) =>
    [...latin1(pdf).matchAll(/\/FlateDecode[^]*?stream\r?\n([^]*?)endstream/g)]
      .map((m) => {
        try {
          return inflateSync(Buffer.from(m[1], 'latin1')).toString('latin1');
        } catch {
          return '';
        }
      })
      .filter((t) => / Tf\n/.test(t));
  /** Skriften, størrelsen og plassen til hver tekst, i rekkefølgen den er satt. */
  const tekstene = (stroem: string) =>
    [
      ...stroem.matchAll(/\/([\w-]+) ([\d.]+) Tf\n(?:[\d.]+ TL\n)?1 0 0 1 ([\d.]+) ([\d.]+) Tm/g),
    ].map((m) => ({
      fet: /-Bold-/.test(m[1]),
      str: Number(m[2]),
      x: Number(m[3]),
      y: Number(m[4]),
    }));
  const utenBunnteksten = (stroem: string) => stroem.replace(/\/Artifact BMC[^]*?EMC/g, '');
  const streker = (stroem: string) =>
    [...stroem.matchAll(/[\d.]+ ([\d.]+) m\n[\d.]+ [\d.]+ l\nS/g)].map((m) => Number(m[1]));

  it.each(['BH', 'TE'] as const)(
    'setter avsenderens organisasjon fet og stor øverst til venstre, parten dempet og liten under, og mottakerens organisasjon fet, i brevet fra %s',
    async (part) => {
      const pdf = (await brevdokument(oppdragMedHode(part), 'n')).innhold;
      const motpart = PARTEN[part === 'BH' ? 'TE' : 'BH'];
      expect(lesBrevPdf(pdf)).toMatch(
        new RegExp(`^Foss Anlegg\n${PARTEN[part]}\nRøed Utbygging\nv/ Rita Røed\n${motpart}\n`)
      );
      const [avsender, parten, mottaker, navnet] = tekstene(innhold(pdf)[0]);
      const b = BROED[part];
      expect(avsender).toMatchObject({ fet: true, x: 56 });
      expect(avsender.str, '17 pt hos byggherren').toBeCloseTo((b * 17) / 11, 5);
      expect(parten).toMatchObject({ fet: false, x: 56 });
      expect(parten.str, 'ca. 10 pt').toBeCloseTo((b * 10) / 11, 5);
      expect(mottaker).toMatchObject({ fet: true, str: b, x: 56 });
      expect(navnet).toMatchObject({ fet: false, str: b });
    }
  );

  it('setter parten én gang, fet og stor, når avsenderen ikke har en organisasjon', async () => {
    const o = oppdragMedHode('BH');
    o.brev.dokument.brevhode.avsender.organisasjon = null;
    const pdf = (await brevdokument(o, 'n')).innhold;
    expect(lesBrevPdf(pdf)).toMatch(/^Byggherren\nRøed Utbygging\n/);
    expect(tekstene(innhold(pdf)[0])[0]).toMatchObject({ fet: true, str: 17 });
  });

  it('setter en tynn linje mellom referansene og prosjektet', async () => {
    const pdf = (await brevdokument(oppdragMedHode('TE'), 'n')).innhold;
    const stroem = utenBunnteksten(innhold(pdf)[0]);
    const [strek] = streker(stroem);
    expect(streker(stroem), 'én linje i hodet').toHaveLength(1);
    const foer = stroem.slice(0, stroem.search(/[\d.]+ [\d.]+ l\nS/));
    const etter = stroem.slice(foer.length);
    expect(tekstene(foer).every((t) => t.y > strek)).toBe(true);
    expect(tekstene(etter)[0].y).toBeLessThan(strek);
    expect(lesBrevPdf(pdf)).toMatch(/K201-KOE-005-03\n[^]*\nProsjekt: Fornyelse/);
  });

  it.each(['BH', 'TE'] as const)(
    'setter bunnteksten med avsenderen, referansen og «Side x av y» på hver side i brevet fra %s, utenfor teksten som leses tilbake',
    async (part) => {
      const o = oppdragMedHode(part);
      const pdf = (await brevdokument({ ...o, brev: { ...o.brev, brevtekst: LANG } }, 'n')).innhold;
      const sider = innhold(pdf);
      expect(sider.length, 'forutsetningen: brevet har flere sider').toBeGreaterThan(1);
      const medBunnteksten = lesBrevPdf(pdf, true);
      for (let i = 1; i <= sider.length; i++)
        expect(medBunnteksten).toContain(
          `Foss Anlegg\n${part === 'BH' ? 'Oslo kommune\n' : ''}K201-KOE-005-03\nSide ${i} av ${sider.length}`
        );
      expect(part === 'TE' && medBunnteksten.includes('Oslo kommune')).toBe(false);
      expect(lesBrevPdf(pdf)).not.toContain('Side 1 av');
      for (const stroem of sider) {
        const [fotlinja] = streker(stroem.slice(stroem.indexOf('/Artifact BMC')));
        expect(
          tekstene(utenBunnteksten(stroem)).every((t) => t.y > fotlinja),
          'teksten står over bunnteksten'
        ).toBe(true);
      }
    }
  );

  // LV-U102 og LV-U103: bunnteksten har avsenderens postadresse slik den ble frosset med hodet.
  it.each(['BH', 'TE'] as const)(
    'setter avsenderens frosne postadresse mellom avsenderen og referansen i bunnteksten i brevet fra %s',
    async (part) => {
      const o = oppdragMedHode(part);
      const hode: Brevhode = {
        ...o.brev.dokument.brevhode,
        avsender: {
          ...o.brev.dokument.brevhode.avsender,
          opplysninger: {
            organisasjonsnummer: '987654321',
            organisasjonsform: null,
            forretningsadresse: { adresse: 'Byggveien 1', postnummer: '0150', poststed: 'OSLO' },
            postadresse: { adresse: 'Postboks 9', postnummer: '0101', poststed: 'OSLO' },
            epost: null,
            telefon: null,
          },
        },
      };
      const dokument = {
        ...o.brev.dokument,
        brevhode: hode,
        rammetekst: rammetekst(
          hode,
          part,
          'K201-KOE-005-03',
          o.brev.dokument.deres_ref,
          '1. oktober 2026'
        ),
      };
      const pdf = (
        await brevdokument({ ...o, brev: { ...o.brev, hendelsesformat: 4, dokument } }, 'n')
      ).innhold;
      expect(lesBrevPdf(pdf, true)).toContain(
        `Foss Anlegg\n${part === 'BH' ? 'Oslo kommune\n' : ''}Postboks 9\n0101 OSLO\nK201-KOE-005-03\nSide 1 av 1`
      );
      expect(lesBrevPdf(pdf, true)).not.toContain('Byggveien 1');
    }
  );

  it('bryter en lang organisasjon i bunnteksten over flere linjer, over bunnmargen, i stedet for å kutte den', async () => {
    const navn = 'Byggmester Hansen og Sønner Totalentreprise og Anleggsdrift AS';
    const o = oppdragMedHode('TE');
    o.brev.dokument.brevhode.avsender.organisasjon = navn;
    const pdf = (await brevdokument({ ...o, brev: { ...o.brev, brevtekst: LANG } }, 'n')).innhold;
    const sider = innhold(pdf);
    const forekomster = (t: string) => t.replace(/\n/g, ' ').split(navn).length - 1;
    expect(forekomster(lesBrevPdf(pdf)), 'forutsetningen: navnet står i hodet').toBe(1);
    expect(forekomster(lesBrevPdf(pdf, true)), 'navnet helt i bunnteksten på hver side').toBe(
      1 + sider.length
    );
    for (const stroem of sider) {
      const bunnteksten = stroem.slice(stroem.indexOf('/Artifact BMC'));
      const [fotlinja] = streker(bunnteksten);
      const linjer = tekstene(bunnteksten);
      expect(linjer.length, 'forutsetningen: navnet står på to linjer').toBeGreaterThan(3);
      expect(linjer.every((t) => t.y >= 56 - 0.01 && t.y < fotlinja)).toBe(true);
      expect(tekstene(utenBunnteksten(stroem)).every((t) => t.y > fotlinja)).toBe(true);
    }
  });
});

describe('brevprofilen fryser skriften og logoen med brevet (#1177, LV-U26)', () => {
  // Kilde: LV-U26, «skriften og logoen … fryses med brevet, så den nedlastede PDF-en blir
  // lik den leverte», og oppdragsgiver 07.11 i #1177: navn og sha256 for hver fil, og
  // fail-closed ved avvik eller når profilen mangler.
  const tekst: Avsnitt[] = [{ gjelder: 'a', laast: 'Første linje.' }];
  const sum = (sti: string) =>
    createHash('sha256')
      .update(readFileSync(new URL(sti, import.meta.url)))
      .digest('hex');
  const PAKKE = '../../node_modules/@oslokommune/punkt-assets/dist/';

  it('byggherrens profil har Oslo Sans, også den fete, reserveskriftene og logoen fra pakken, med summen av filene', () => {
    expect(brevprofil('BH')).toEqual({
      skrift: 'osloSans',
      filer: {
        'OsloSans-Regular.woff': sum(`${PAKKE}fonts/OsloSans-Regular.woff`),
        'OsloSans-Bold.woff': sum(`${PAKKE}fonts/OsloSans-Bold.woff`),
        'NotoSans-Regular.ttf': sum('../skrift/NotoSans-Regular.ttf'),
        'NotoSansMath-Regular.ttf': sum('../skrift/NotoSansMath-Regular.ttf'),
        'oslologo.svg': sum(`${PAKKE}logos/oslologo.svg`),
      },
    });
  });

  it('totalentreprenørens profil har IBM Plex Sans, også den fete, og reserveskriftene, uten logo (LV-U101)', () => {
    expect(brevprofil('TE')).toEqual({
      skrift: 'plexSans',
      filer: {
        'IBMPlexSans-Regular.woff': sum('../skrift/IBMPlexSans-Regular.woff'),
        'IBMPlexSans-Bold.woff': sum('../skrift/IBMPlexSans-Bold.woff'),
        'NotoSans-Regular.ttf': sum('../skrift/NotoSans-Regular.ttf'),
        'NotoSansMath-Regular.ttf': sum('../skrift/NotoSansMath-Regular.ttf'),
      },
    });
  });

  // Profilene brevene ble frosset med før LV-U101 og LV-U102, slik `brevprofil` ga dem.
  const TIDLIGERE = {
    TE: {
      skrift: 'sourceSerif4',
      filer: {
        'SourceSerif4-Regular.ttf': sum('../skrift/SourceSerif4-Regular.ttf'),
        'NotoSans-Regular.ttf': sum('../skrift/NotoSans-Regular.ttf'),
        'NotoSansMath-Regular.ttf': sum('../skrift/NotoSansMath-Regular.ttf'),
      },
    },
    BH: {
      skrift: 'osloSans',
      filer: {
        'OsloSans-Regular.woff': sum(`${PAKKE}fonts/OsloSans-Regular.woff`),
        'NotoSans-Regular.ttf': sum('../skrift/NotoSans-Regular.ttf'),
        'NotoSansMath-Regular.ttf': sum('../skrift/NotoSansMath-Regular.ttf'),
        'oslologo.svg': sum(`${PAKKE}logos/oslologo.svg`),
      },
    },
  } as const;

  it('lager PDF-en av et brev fra totalentreprenøren frosset med Source Serif 4 i Source Serif 4, uten IBM Plex Sans', async () => {
    const o = oppdragMedHode('TE');
    const pdf = (await brevdokument({ ...o, brev: { ...o.brev, brevprofil: TIDLIGERE.TE } }, 'n'))
      .innhold;
    expect(latin1(pdf)).toMatch(/\/BaseFont \/SourceSerif4-Regular-/);
    expect(latin1(pdf)).not.toContain('IBMPlexSans');
  });

  it('lager PDF-en av et brev fra byggherren frosset uten den fete Oslo Sans uten den', async () => {
    const o = oppdragMedHode('BH');
    const pdf = (await brevdokument({ ...o, brev: { ...o.brev, brevprofil: TIDLIGERE.BH } }, 'n'))
      .innhold;
    expect(latin1(pdf)).toMatch(/\/BaseFont \/OsloSans-Regular-/);
    expect(latin1(pdf)).not.toContain('OsloSans-Bold');
    const naa = (await brevdokument(oppdragMedHode('BH'), 'n')).innhold;
    expect(latin1(naa), 'kontrollsaken: med profilen i dag').toContain('OsloSans-Bold');
  });

  it('lager ikke PDF-en av et brev fra totalentreprenøren frosset med Oslo Sans', async () => {
    const o = oppdragMedHode('TE');
    const feil = await brevdokument(
      { ...o, brev: { ...o.brev, brevprofil: TIDLIGERE.BH } },
      'n'
    ).catch((f: unknown) => f);
    expect(feil).toBeInstanceOf(UgjengivbartBrev);
  });

  it('lager ikke PDF-en når en fil har en annen sum enn den brevet ble sendt med', async () => {
    const o = oppdrag(tekst, 'BH');
    const profil = brevprofil('BH');
    const endret = { ...profil, filer: { ...profil.filer, 'oslologo.svg': '0'.repeat(64) } };
    const feil = await brevdokument({ ...o, brev: { ...o.brev, brevprofil: endret } }, 'n').catch(
      (f: unknown) => f
    );
    expect(feil).toBeInstanceOf(UgjengivbartBrev);
    expect((feil as Error).message).toContain('endret siden brevet ble sendt');
  });

  it('lager ikke PDF-en når brevet ble sendt med en annen brevskrift', async () => {
    const o = oppdrag(tekst, 'BH');
    await expect(
      brevdokument({ ...o, brev: { ...o.brev, brevprofil: brevprofil('TE') } }, 'n')
    ).rejects.toBeInstanceOf(UgjengivbartBrev);
  });

  it('lager ikke PDF-en av et oppdrag uten brevprofil', async () => {
    const o = oppdrag(tekst, 'BH');
    await expect(
      brevdokument({ ...o, brev: { ...o.brev, brevprofil: undefined } }, 'n')
    ).rejects.toThrow('ingen brevprofil');
  });
});

describe('Oslo Sans bygges inn hel, ikke som delmengde (#1670)', () => {
  /** `numGlyphs` i `maxp`, fra tabellkatalogen i et skriftprogram (OpenType). */
  const glyferISfnt = (b: Buffer) => {
    for (let i = 0; i < b.readUInt16BE(4); i++)
      if (b.toString('latin1', 12 + 16 * i, 16 + 16 * i) === 'maxp')
        return b.readUInt16BE(b.readUInt32BE(20 + 16 * i) + 4);
    throw new Error('skriftprogrammet har ingen maxp');
  };
  /** `numGlyphs` i `maxp`, fra tabellkatalogen i en woff-fil (WOFF 1.0). */
  const glyferIWoff = (b: Buffer) => {
    for (let i = 0; i < b.readUInt16BE(12); i++)
      if (b.toString('latin1', 44 + 20 * i, 48 + 20 * i) === 'maxp') {
        const [fra, lengde, utpakket] = [4, 8, 12].map((d) => b.readUInt32BE(44 + 20 * i + d));
        const tabell = b.subarray(fra, fra + lengde);
        return (lengde < utpakket ? inflateSync(tabell) : tabell).readUInt16BE(4);
      }
    throw new Error('woff-fila har ingen maxp');
  };
  // Kilde: #1670. Delmengden fontkit lager av CFF-skriften, kan ikke leses av poppler, så
  // byggherrens brev skal ha hele skriftprogrammet fra pakken, med alle glyfene.
  it('byggherrens brev har Oslo Sans som OpenType med like mange glyfer som skriften i pakken', async () => {
    const pdf = (await brevdokument(oppdrag([{ gjelder: 'a', laast: 'Æ, ø og å.' }], 'BH'), 'n'))
      .innhold;
    const programmer = [...latin1(pdf).matchAll(/\/FlateDecode[^]*?stream\r?\n([^]*?)endstream/g)]
      .map((m) => inflateSync(Buffer.from(m[1], 'latin1')))
      .filter((b) => b.subarray(0, 4).toString('latin1') === 'OTTO');
    expect(programmer, 'ett skriftprogram i OpenType med CFF').toHaveLength(1);
    const program = programmer[0];
    const woff = readFileSync(
      new URL(
        '../../node_modules/@oslokommune/punkt-assets/dist/fonts/OsloSans-Regular.woff',
        import.meta.url
      )
    );
    expect(glyferISfnt(program)).toBe(glyferIWoff(woff));
    expect(glyferIWoff(woff), 'forutsetningen: skriften har glyfer').toBeGreaterThan(100);
  });

  // Kilde: OpenType-spesifikasjonen, `head`: summen av hele skriftprogrammet, regnet som
  // uint32, er 0xB1B0AFBA når `checkSumAdjustment` er riktig.
  it('skriftprogrammet fra woff-fila har riktig sum for hele skriften', () => {
    const woff = readFileSync(
      new URL(
        '../../node_modules/@oslokommune/punkt-assets/dist/fonts/OsloSans-Regular.woff',
        import.meta.url
      )
    );
    const program = Buffer.from(fraWoff(woff));
    let sum = 0;
    for (let i = 0; i < program.length; i += 4) sum = (sum + program.readUInt32BE(i)) >>> 0;
    expect(sum.toString(16)).toBe('b1b0afba');
    // Bare checkSumAdjustment, bytene 8–11 i head, skal skille seg fra head-tabellen i woff-fila.
    const tabell = (b: Buffer, katalog: number, post: number, antall: number, merke: string) => {
      for (let i = 0; i < antall; i++)
        if (b.toString('latin1', katalog + post * i, katalog + post * i + 4) === merke) return i;
      throw new Error(`ingen ${merke}`);
    };
    const iProgram = tabell(program, 12, 16, program.readUInt16BE(4), 'head');
    const fraProgram = program.readUInt32BE(12 + 16 * iProgram + 8);
    const headIProgram = program.subarray(fraProgram, fraProgram + 54);
    const iWoff = tabell(woff, 44, 20, woff.readUInt16BE(12), 'head');
    const [fra, lengde, utpakket] = [4, 8, 12].map((d) => woff.readUInt32BE(44 + 20 * iWoff + d));
    const pakket = woff.subarray(fra, fra + lengde);
    const headIWoff = lengde < utpakket ? inflateSync(pakket) : pakket;
    expect(headIProgram.subarray(0, 8)).toEqual(headIWoff.subarray(0, 8));
    expect(headIProgram.subarray(12, 54)).toEqual(headIWoff.subarray(12, 54));
  });
});

describe('skriftobjektene har typen skriftprogrammet har (#1689)', () => {
  /** Hver CID-skrift med typen, `CIDToGIDMap`, nøkkelen for programmet og programmets merke. */
  const cidSkrifter = (pdf: Uint8Array) => {
    const alle = objekter(pdf);
    return [...alle.values()]
      .filter((o) => /\/Subtype \/CIDFontType/.test(o.ordbok))
      .map((o) => {
        const beskrivelse = alle.get(Number(/\/FontDescriptor (\d+) 0 R/.exec(o.ordbok)![1]))!;
        const [, nokkel, nr] = /\/(FontFile\d?) (\d+) 0 R/.exec(beskrivelse.ordbok)!;
        const program = alle.get(Number(nr))!;
        return {
          navn: /\/BaseFont \/([A-Za-z0-9]+)-/.exec(o.ordbok)![1],
          type: /\/Subtype \/(CIDFontType\d)/.exec(o.ordbok)![1],
          cidTilGid: o.ordbok.includes('/CIDToGIDMap'),
          nokkel,
          programtype: /\/Subtype \/(\w+)/.exec(program.ordbok)?.[1],
          merke: program.stroem && Buffer.from(program.stroem.subarray(0, 4)).toString('hex'),
        };
      })
      .sort((a, b) => a.navn.localeCompare(b.navn));
  };
  const TRUETYPE = expect.stringMatching(/^(00010000|74727565)$/);
  const MED_RESERVETEGN: Avsnitt[] = [
    { gjelder: 'a', laast: 'Fundamentering\u00adsarbeidet tar 3 uker → 21 dager.' },
  ];

  // Kilde: ISO 32000-1, 9.7.4 og tabell 126. Et OpenType-program med CFF står i `FontFile3`
  // med `/Subtype /OpenType` under en `CIDFontType0`, og `CIDToGIDMap` hører bare til
  // `CIDFontType2`. Et TrueType-program står i `FontFile2` under en `CIDFontType2`; merket er
  // 0x00010000, eller `true`, som fontkit skriver i delmengden. `OTTO` er 0x4f54544f.
  it('byggherrens brev har Oslo Sans som CIDFontType0 med OpenType i FontFile3, og Noto som TrueType', async () => {
    const pdf = (await brevdokument(oppdrag(MED_RESERVETEGN, 'BH'), 'n')).innhold;
    const trueType = {
      type: 'CIDFontType2',
      cidTilGid: true,
      nokkel: 'FontFile2',
      programtype: undefined,
      merke: TRUETYPE,
    };
    expect(cidSkrifter(pdf)).toEqual([
      { navn: 'NotoSans', ...trueType },
      { navn: 'NotoSansMath', ...trueType },
      {
        navn: 'OsloSans',
        type: 'CIDFontType0',
        cidTilGid: false,
        nokkel: 'FontFile3',
        programtype: 'OpenType',
        merke: '4f54544f',
      },
    ]);
  });

  it('totalentreprenørens brev har bare TrueType-skrifter, i FontFile2 under CIDFontType2', async () => {
    // IBM Plex Sans har myk bindestrek og →, men ikke ⇒.
    const medPil: Avsnitt[] = [{ gjelder: 'a', laast: 'Fundamentering tar 3 uker ⇒ 21 dager.' }];
    const pdf = (await brevdokument(oppdrag(medPil, 'TE'), 'n')).innhold;
    const skrifter = cidSkrifter(pdf);
    expect(skrifter.map((s) => s.navn)).toContain('IBMPlexSans');
    expect(skrifter.length, 'forutsetningen: brevet har en reserveskrift').toBeGreaterThan(1);
    for (const s of skrifter)
      expect(s).toMatchObject({
        type: 'CIDFontType2',
        cidTilGid: true,
        nokkel: 'FontFile2',
        merke: TRUETYPE,
      });
  });
});
