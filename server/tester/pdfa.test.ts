/**
 * Brevene er PDF/A-2u (#3318), kontrollert med veraPDF, som ikke deler kode med `pdfa.ts`.
 * Krever Java og `VERAPDF_JAR` (`scripts/ci/hent_verapdf.sh`), og hoppes over uten variabelen.
 */

import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Avsnitt, Journalrad } from '../../kjerne/typer.ts';
import { settet } from '../../kjerne/tester/journalsett.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { settBrevPdf, skriftnavn } from '../brevpdf.ts';
import { brevdokument, lagOppdrag } from '../levering.ts';
import { fargeprofil } from '../pdfa.ts';
import { BLANKETTENE } from './blankettbrev.ts';

const JAR = process.env.VERAPDF_JAR;
const TIDSPUNKT = new Date('2026-10-01T10:00:00.000Z');

const pdfAv = async (rad: Journalrad) =>
  (
    await brevdokument(
      lagOppdrag(rad, {} as never, 'sendt' as never, KJERNE, () => 'o1').innhold,
      'n'
    )
  ).innhold;

/** Formen på hvert avsnitt i brevet: avsenderen, brevformen og rutene. */
const formene = (rad: Journalrad): string[] =>
  (rad.data.brevtekst as Avsnitt[]).map((a) =>
    [
      rad.aktor_rolle,
      rad.data.blankettramme ? 'blankett' : 'ordinær',
      a.oppbygning?.art ?? 'uten oppbygning',
      ...(a.oppbygning?.art === 'blankett' ? a.oppbygning.ruter.map((r) => r.art) : []),
    ].join(' ')
  );

/** Brev fra de faste journalene, så hver form kommer med minst én gang. */
function brevMedHverForm(): Journalrad[] {
  const sett = new Set<string>();
  return settet()
    .flatMap((f) => Object.values(f.saker).flat())
    .filter((rad) => {
      if (!rad.data.brevtekst || !rad.data.merking) return false;
      const nye = formene(rad).filter((form) => !sett.has(form));
      nye.forEach((form) => sett.add(form));
      return nye.length > 0;
    });
}

/** Reglene i PDF/A-2u hver fil bryter, etter filnavnet. En godkjent fil har ingen. */
function bruddene(filer: string[]): Promise<Record<string, string[]>> {
  return new Promise((ferdig, feilet) =>
    execFile(
      'java',
      [
        ...['-cp', JAR!, 'org.verapdf.apps.GreenfieldCliWrapper'],
        ...['--flavour', '2u', '--format', 'xml', '--maxfailuresdisplayed', '1', ...filer],
      ],
      { maxBuffer: 1 << 28 },
      (feil, ut) => {
        // Koden er 1 når en fil bryter en regel.
        if (feil && feil.code !== 1) return feilet(feil);
        const svar: Record<string, string[]> = {};
        for (const jobb of ut.split('<job>').slice(1)) {
          const navn = basename(/<name>([^<]+)<\/name>/.exec(jobb)![1]);
          const godkjent = /<validationReport [^>]*isCompliant="(true|false)"/.exec(jobb)?.[1];
          const regler = [
            ...jobb.matchAll(/<rule [^>]*clause="([^"]+)" testNumber="(\d+)" status="failed"/g),
          ].map(([, punkt, nr]) => `${punkt}-${nr}`);
          svar[navn] = godkjent === 'true' ? [] : regler.length ? regler : ['ikke kontrollert'];
        }
        ferdig(svar);
      }
    )
  );
}

describe.skipIf(!JAR)('brevene er PDF/A-2u etter veraPDF (#3318)', () => {
  let mappe: string;
  beforeAll(() => {
    mappe = mkdtempSync(join(tmpdir(), 'pdfa-'));
  });
  afterAll(() => rmSync(mappe, { recursive: true, force: true }));
  const lagre = (navn: string, pdf: Uint8Array) => {
    const fil = join(mappe, navn);
    writeFileSync(fil, pdf);
    return fil;
  };

  it('godkjenner hver brevform, hver skrift og tegnene fra reserveskriftene', async () => {
    const brev = brevMedHverForm();
    const avsendere = new Set(brev.flatMap(formene).map((f) => f.split(' ', 2).join(' ')));
    expect(avsendere, 'forutsetningen: begge partene har begge brevformene').toEqual(
      new Set(['TE ordinær', 'BH ordinær', 'TE blankett', 'BH blankett'])
    );
    const filer: string[] = [];
    for (const [i, rad] of brev.entries()) filer.push(lagre(`brev-${i}.pdf`, await pdfAv(rad)));
    for (const [i, [, lag]] of BLANKETTENE.entries())
      filer.push(lagre(`blankett-${i}.pdf`, await pdfAv(lag())));
    for (const skrift of skriftnavn)
      filer.push(
        lagre(
          `${skrift}.pdf`,
          await settBrevPdf(
            `«Ærlig» øving på åsen → ≥ ⇒ № og Fundamentering\u00adsarbeid. ${'x'.repeat(300)}`,
            'Svar <1> & 2.pdf',
            TIDSPUNKT,
            { skrift, medFet: false, medLogo: skrift === 'osloSans' }
          )
        )
      );
    const svar = await bruddene(filer);
    expect(svar).toEqual(Object.fromEntries(filer.map((f) => [basename(f), []])));
  }, 120_000);

  // Reglene er punktene i ISO 19005-2 med nummeret veraPDF gir hver kontroll.
  it('avviser et brev der metadataene, fargeprofilen, identiteten eller nivået mangler', async () => {
    const [[, lag]] = BLANKETTENE;
    const brevet = Buffer.from(await pdfAv(lag())).toString('latin1');
    const avvik: [fil: string, fra: string, til: string, regel: string][] = [
      ['metadata.pdf', '/Metadata ', '/Metadat_ ', '6.6.2.1-1'],
      ['fargeprofil.pdf', '/OutputIntents ', '/OutputIntent_ ', '6.2.4.3-2'],
      ['identitet.pdf', '/ID [', '/I_ [', '6.1.3-1'],
      ['nivaa.pdf', '<pdfaid:part>2<', '<pdfaid:part>1<', '6.6.4-2'],
    ];
    const svar = await bruddene(
      avvik.map(([fil, fra, til]) => {
        expect(brevet.split(fra), `forutsetningen: brevet har ${fra} én gang`).toHaveLength(2);
        return lagre(fil, Buffer.from(brevet.replace(fra, til), 'latin1'));
      })
    );
    for (const [fil, , , regel] of avvik) expect(svar[fil], fil).toContain(regel);
  }, 60_000);
});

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
