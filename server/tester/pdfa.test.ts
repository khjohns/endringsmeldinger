/**
 * Identiteten, fargeprofilen, språket og tittelen i PDF-en av brevet (#3318, #3332). Nivået kontrolleres av
 * `verapdf.test.ts`.
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { settBrevPdf } from '../brevpdf.ts';
import { brevdokument, lagOppdrag } from '../levering.ts';
import { fargeprofil, harIdentifikator } from '../pdfa.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { kravMedPoster } from './blankettbrev.ts';

const TIDSPUNKT = new Date('2026-10-01T10:00:00.000Z');

describe('merkingen av brevet som PDF/A (#3318)', () => {
  const settes = (tittel: string, tekst = 'Brevet.') =>
    settBrevPdf(tekst, tittel, TIDSPUNKT, { skrift: 'plexSans', medFet: false, medLogo: false });
  const identiteten = (pdf: Uint8Array) =>
    /\/ID \[ ?<([0-9a-f]{32})> <\1> ?\]/i.exec(Buffer.from(pdf).toString('latin1'))?.[1];

  // Kilde: resultat 4 i #3318, samme brev gir samme fil, og ISO 32000-1, 14.4: identiteten
  // skiller en fil fra en annen.
  it('har samme identitet for samme brev og en annen for et annet brev', async () => {
    const [a, b, c] = [await settes('a.pdf'), await settes('a.pdf'), await settes('a.pdf', 'Nei.')];
    expect(b).toEqual(a);
    expect(identiteten(a)).toBeDefined();
    expect(identiteten(c)).toBeDefined();
    expect(identiteten(c)).not.toBe(identiteten(a));
  });

  // Fargeprofilen er en del av fila, så en endret profil gir andre filer for samme brev.
  it('bruker den fargeprofilen som ligger i repoet', () => {
    expect(createHash('sha256').update(fargeprofil()).digest('hex')).toBe(
      'b5a4b2aa0c168e3e0c4159e8934a8869afb0d6e4994791dfa0738004e5671010'
    );
    expect(readFileSync(new URL('../farge/sRGB.icc', import.meta.url), 'utf8')).toContain(
      'N\0o\0 \0c\0o\0p\0y\0r\0i\0g\0h\0t'
    );
  });
});

// Kilde: oppdragsgiver 24.12 i #3437: ID-en ligger i metadataene i PDF-en.
describe('dokumentnøkkelen i metadataene (#3437)', () => {
  const brevet = async (noekkel: string) => {
    const { innhold } = lagOppdrag(
      kravMedPoster(),
      {} as never,
      'sendt' as never,
      KJERNE,
      () => 'o1'
    );
    return brevdokument(innhold, noekkel);
  };

  it('står som dc:identifier i brevet, og brevet heter bare merkingen', async () => {
    const { navn, innhold } = await brevet('4f0a8c1e-0000-4000-8000-000000000001');
    expect(navn).toBe('K201-KOE-017-03.pdf');
    expect(Buffer.from(innhold).toString('utf8')).toContain(
      '<dc:identifier>4f0a8c1e-0000-4000-8000-000000000001</dc:identifier>'
    );
  });

  it('skilles fra en annen nøkkel, en del av nøkkelen og en fil uten nøkkel', async () => {
    const { innhold } = await brevet('a<b>&1');
    expect(harIdentifikator(innhold, 'a<b>&1')).toBe(true);
    for (const annen of ['a<b>&', 'b', '']) expect(harIdentifikator(innhold, annen)).toBe(false);
    const uten = await settBrevPdf('Brevet.', 'x', TIDSPUNKT, {
      skrift: 'plexSans',
      medFet: false,
      medLogo: false,
    });
    expect(harIdentifikator(uten, 'a<b>&1')).toBe(false);
  });
});

// Kilde: #3332, og ISO 32000-1, 14.9.2 om `Lang` og tabell 150 om `DisplayDocTitle`.
describe('språket og tittelen i PDF-en (#3332)', () => {
  const lest = async (brevtittel: string | undefined) => {
    const rad = kravMedPoster();
    const { innhold } = lagOppdrag(rad, {} as never, 'sendt' as never, KJERNE, () => 'o1');
    (innhold.brev as { dokument: object }).dokument = { ...rad.data, brevtittel };
    const pdf = Buffer.from((await brevdokument(innhold, 'n')).innhold);
    const raa = pdf.toString('latin1');
    const heks = /\/Title <FEFF([0-9A-F]+)>/i.exec(raa)![1];
    return {
      spraak: /\/Lang \(([^)]*)\)/.exec(raa)?.[1],
      viserTittelen: raa.includes('/DisplayDocTitle true'),
      info: Buffer.from(heks, 'hex').swap16().toString('utf16le'),
      xmp: /<dc:title>.*?<rdf:li [^>]*>(.*?)<\/rdf:li>/.exec(pdf.toString('utf8'))?.[1],
    };
  };

  it('har bokmål som språk og brevets tittel, og visningsprogrammet viser tittelen', async () => {
    const tittel = 'Krav om vederlagsjustering i sak KOE-17';
    expect(await lest(tittel)).toEqual({
      spraak: 'nb',
      viserTittelen: true,
      info: tittel,
      xmp: tittel,
    });
  });

  it('har filnavnet som tittel når brevet ikke har noen', async () => {
    expect(await lest(undefined)).toMatchObject({
      info: 'K201-KOE-017-03.pdf',
      xmp: 'K201-KOE-017-03.pdf',
    });
  });
});
