/** Tekstene parten kan kopiere fra et utkast som ikke kan sendes lenger (svaret 24.12 i #3344). */
import { expect, it } from 'vitest';
import { tomtForholdssvar } from '../forholdssvar';
import { startvalg as fristvalg } from '../fristkrav';
import { medGrunnlag } from '#lib/kjernesak/__tests__/provejournal.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { tomtLagtTil } from '../korrespondansen';
import { nyKravpost, valgFraKravet } from '../vederlagskrav';
import { tekstene } from '../usendt';

it('begrunnelsen per punkt og forbeholdet i et svar', () => {
  expect(
    tekstene({
      ...tomtForholdssvar(),
      begrunnelser: {
        '32.2': 'Varselet kom for sent.',
        forhold: 'Byggherren har ikke risikoen.',
        annet: '',
      },
      forbehold: 'Forbeholdet.',
    })
  ).toEqual([
    { navn: 'Begrunnelse', tekst: 'Varselet kom for sent.' },
    { navn: 'Begrunnelse', tekst: 'Byggherren har ikke risikoen.' },
    { navn: 'Forbehold', tekst: 'Forbeholdet.' },
  ]);
});

it('kravpostene i et krav, uten nøkler, beløp og datoer', () => {
  const v = valgFraKravet(null);
  v.poster = [
    { ...nyKravpost(v), form: 'tilbud', beloep: '10 000', beskrivelse: 'Riving', pns: '02.1' },
  ];
  expect(tekstene(v)).toEqual([
    { navn: 'Beskrivelse', tekst: 'Riving' },
    { navn: 'PNS', tekst: '02.1' },
  ]);
});

it('beskrivelsen av korrespondansen svaret legges til fra, og ingenting i et tomt utkast', () => {
  const lagtTil = tomtLagtTil('forhold');
  expect(tekstene([lagtTil, tomtForholdssvar()])).toEqual([]);
  lagtTil.korrespondanse.beskrivelse = 'E-posten.';
  expect(tekstene([lagtTil, null])).toEqual([{ navn: 'Beskrivelse', tekst: 'E-posten.' }]);
});

it('navnet på en frist som ikke er registrert, og begrunnelsen i fristkravet', () => {
  const v = fristvalg(utledJournal(medGrunnlag, KJERNE));
  Object.assign(v.frister[0]!, { frist: 'annen', nummer: '3', navn: 'Tett bygg', dager: '10' });
  v.begrunnelse = 'Pelingen tar lenger tid.';
  expect(tekstene(v)).toEqual([
    { navn: 'Frist', tekst: '3 Tett bygg' },
    { navn: 'Begrunnelse', tekst: 'Pelingen tar lenger tid.' },
  ]);
});

it('en kravpost står én gang når brevet har vært åpnet (#3466)', () => {
  const post = { beskrivelse: 'Riving' };
  expect(tekstene({ poster: [post], iBrevet: [post] })).toEqual([
    { navn: 'Beskrivelse', tekst: 'Riving' },
  ]);
});
