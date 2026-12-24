/** Tekstene parten kan kopiere fra et utkast som ikke kan sendes lenger (svaret 24.12 i #3344). */
import { expect, it } from 'vitest';
import { tomtForholdssvar } from '../forholdssvar';
import { tomtLagtTil } from '../korrespondansen';
import { nyKravpost, valgFraKravet } from '../vederlagskrav';
import { tekstene } from '../usendt';

it('begrunnelsen per punkt og forbeholdet i et svar', () => {
  expect(
    tekstene({
      ...tomtForholdssvar(),
      begrunnelser: { '32.2': 'Varselet kom for sent.', forholdet: '' },
      forbehold: 'Forbeholdet.',
    })
  ).toEqual([
    { navn: 'Begrunnelse', tekst: 'Varselet kom for sent.' },
    { navn: 'Forbehold', tekst: 'Forbeholdet.' },
  ]);
});

it('kravpostene i et krav, uten nøkler, beløp og datoer', () => {
  const v = valgFraKravet(null);
  v.poster = [{ ...nyKravpost(v), form: 'tilbud', beloep: '10 000', beskrivelse: 'Riving' }];
  expect(tekstene(v)).toEqual([{ navn: 'Beskrivelse', tekst: 'Riving' }]);
});

it('beskrivelsen av korrespondansen svaret legges til fra, og ingenting i et tomt utkast', () => {
  const lagtTil = tomtLagtTil('forhold');
  expect(tekstene([lagtTil, tomtForholdssvar()])).toEqual([]);
  lagtTil.korrespondanse.beskrivelse = 'E-posten.';
  expect(tekstene([lagtTil, null])).toEqual([{ navn: 'Beskrivelse', tekst: 'E-posten.' }]);
});
