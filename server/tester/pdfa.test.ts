/**
 * Identiteten og fargeprofilen i PDF-en av brevet (#3318). Nivået kontrolleres av
 * `verapdf.test.ts`.
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { settBrevPdf } from '../brevpdf.ts';
import { fargeprofil } from '../pdfa.ts';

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
