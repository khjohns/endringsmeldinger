/**
 * Tallene i en kropp slik de er skrevet, mot verdien `JSON.parse` gir (`eksakte_tall.ts`).
 * Forventningene er OV-U58, som OV-U89 samler: kontrollen gjøres på verdien parten sendte,
 * beløpet rundes ikke av, og avsluttende nuller godtas. Eksemplene står i #3508.
 */

import { describe, expect, it } from 'vitest';
import { harTallSomEndres } from '../eksakte_tall.ts';

describe('et tall som endres når kroppen leses (OV-U58, #3508)', () => {
  it.each([
    '100.000000000000001',
    '99999999999999.999',
    '99999999999999.99',
    '-100.000000000000001',
    '100000000000000000001',
    '1.00000000000000000001e2',
    '1e400',
    '1e-400',
  ])('%s oppdages, også inne i en liste i kroppen', (tall) => {
    expect(harTallSomEndres(tall)).toBe(true);
    expect(harTallSomEndres(`{"kravposter":[{"beloep":1},{"beloep":${tall}}]}`)).toBe(true);
  });

  it.each([
    '0',
    '-0',
    '0.00',
    '0e5',
    '100',
    '100.4',
    '100.40',
    '1e2',
    '1E+2',
    '1.5e-7',
    '-0.10',
    '100.001',
    '9999999999999.99',
    '1e21',
    '1000000000000000000000',
  ])('%s er det samme etter lesingen', (tall) => {
    expect(harTallSomEndres(tall)).toBe(false);
    expect(harTallSomEndres(`{"kravposter":[{"beloep":${tall}}]}`)).toBe(false);
  });

  it('en tekst med sifre er ikke et tall', () => {
    expect(harTallSomEndres('{"beskrivelse":"100.000000000000001"}')).toBe(false);
  });
});
