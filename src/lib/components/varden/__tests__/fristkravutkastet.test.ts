/** Varselet gitt før i utkastet til fristkravet, mens skjemaet har varselet alene (#3223). */

import { expect, it } from 'vitest';
import { tilKravet, tilVarselet, type Fristkravvalg } from '#lib/components/varden/fristkrav.ts';
import { tomKorrespondanse } from '#lib/components/varden/korrespondansen.ts';

const gittFoer = { ...tomKorrespondanse(), dato: '2026-09-18' };
const kravet: Fristkravvalg = {
  hva: 'krav',
  utenfor: gittFoer,
  bokstav: 'a',
  frister: [],
  begrunnelse: 'Tegningene kom sent.',
  grunnB: '',
  forbehold: '',
};

it('varselet som sendes, registrerer ikke varselet gitt før, og kravet har det igjen etterpå', () => {
  const varselet = tilVarselet(kravet, false);
  expect(varselet.utenfor).toBeNull();
  expect(tilKravet(varselet)).toMatchObject({ hva: 'krav', utenfor: gittFoer });
});

it('åpnes varselet to ganger, står varselet gitt før fortsatt i kravet', () => {
  expect(tilKravet(tilVarselet(tilVarselet(kravet, false), false)).utenfor).toEqual(gittFoer);
});

it('en endring i registreringen endrer ikke varselet gitt før i utkastet til kravet', () => {
  const varselet = tilVarselet(structuredClone(kravet), true);
  varselet.utenfor!.dato = '2026-10-01';
  expect(varselet.utenforIKravet).toEqual(gittFoer);
});

it('en registrering TE ikke har fylt ut, blir ikke et varsel gitt før i kravet', () => {
  const varselet = tilVarselet({ ...kravet, utenfor: null }, true);
  expect(varselet.utenfor).toEqual(tomKorrespondanse());
  expect(tilKravet(varselet).utenfor).toBeNull();
});
