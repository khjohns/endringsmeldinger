/** Endringene i brevet som venter på godkjenning, delt som i brevet (GFK-U49). */
import { describe, expect, it } from 'vitest';
import type { ForhaandsvistBrev } from '#kjerne/kommandoer/kommando.ts';
import type { Blankettledd, Blankettrute } from '#kjerne/typer.ts';
import type { Kravendring } from '#lib/api/godkjenning.ts';
import { brevAvFeltene } from '#lib/kjernesak/brevtekst.ts';
import { svaretNaa } from '../svaretnaa.ts';

const tekst = (t: string): Blankettledd[] => [{ art: 'tekst', tekst: t }];
const dager = (n: number): Blankettledd[] => [{ art: 'dager', dager: n, tekst: `${n} dager` }];
const beloep = (n: number): Blankettledd[] => [{ art: 'beloep', beloep: n, tekst: `${n} kr` }];

const brevet = (ruter: Blankettrute[]): ForhaandsvistBrev => ({
  brevtittel: 'Svar',
  merking: null,
  deres_ref: [],
  brevtekst: ['Den låste teksten'],
  inndeling: [{ gjelder: 'k', overskrift: '1 Svaret', oppbygning: { art: 'blankett', ruter } }],
});

function endringen(foer: Blankettrute[], naa: Blankettrute[]) {
  const pakke = { handling: null, kravendring: null, saksbehandler: 'Kari Lund' };
  return svaretNaa({ ...pakke, brev: brevet(foer) }, brevAvFeltene(brevet(naa))).tekstendring;
}

describe('delene som er endret i brevet', () => {
  it.each<[string, Blankettrute, { etikett: string | null; tekst: string }]>([
    [
      'ledeteksten i et felt',
      { art: 'felt', ledetekst: 'Byggherrens svar', tekst: tekst('Byggherren avslår kravet.') },
      { etikett: 'Byggherrens svar', tekst: 'Byggherren avslår kravet.' },
    ],
    [
      'tallet i en svarrad',
      { art: 'tallrad', ledetekst: 'Godkjent fristforlengelse', verdi: dager(5) },
      { etikett: 'Godkjent fristforlengelse', tekst: '5 dager' },
    ],
    [
      'fristen og tallene i en tabell',
      {
        art: 'tabell',
        gjelder: 'frist',
        kolonner: ['Frist', 'Krevd', 'Godkjent'].map((overskrift) => ({ overskrift })),
        rader: [
          {
            noekkel: '2',
            celler: [{ tekst: tekst('Overtakelse') }, { tekst: dager(9) }, { tekst: dager(5) }],
          },
        ],
      },
      { etikett: 'Overtakelse', tekst: 'Krevd 9 dager\nGodkjent 5 dager' },
    ],
    [
      'nummeret og navnet på en kravpost',
      {
        art: 'post',
        gjelder: 'kravpost',
        rad: {
          noekkel: 'P1',
          celler: [
            { tekst: tekst('P1') },
            { tekst: tekst('Graving') },
            { ledetekst: 'Krevd', tekst: beloep(900) },
          ],
        },
      },
      { etikett: 'P1 Graving', tekst: 'Krevd 900 kr' },
    ],
    [
      'summen, som ikke har noe nummer',
      {
        art: 'tabell',
        gjelder: 'kravpost',
        kolonner: ['Nr.', 'Kravpost', 'Godkjent'].map((overskrift) => ({ overskrift })),
        rader: [],
        sum: [{ tekst: [] }, { tekst: tekst('Sum') }, { tekst: beloep(900) }],
      },
      { etikett: 'Sum', tekst: 'Godkjent 900 kr' },
    ],
    [
      'partens egen tekst',
      {
        art: 'utdypning',
        ledetekst: 'Byggherrens begrunnelse',
        tekster: [{ noekkel: 'a', navn: 'Overtakelse', tekst: 'Arbeidet kan gå samtidig.' }],
      },
      { etikett: 'Byggherrens begrunnelse, Overtakelse', tekst: 'Arbeidet kan gå samtidig.' },
    ],
  ])('%s står for seg', (_, rute, del) => {
    expect(endringen([], [rute])).toEqual({ foer: [], naa: [del] });
    expect(endringen([rute], [])).toEqual({ foer: [del], naa: [] });
    expect(endringen([rute], [rute])).toBeNull();
  });
});

it.each<[Kravendring, string]>([
  [
    { spor: 'vederlag', varsel: false, hva: 'godtatt_svar' },
    'Totalentreprenøren har godtatt det tidligere svaret på kravet om vederlagsjustering etter at Kari Lund la fram brevet.',
  ],
  [
    { spor: 'vederlag', varsel: true, hva: 'endret' },
    'Totalentreprenøren har brukt varselet i et krav om vederlagsjustering etter at Kari Lund la fram brevet.',
  ],
  [
    { spor: 'frist', varsel: true, hva: 'endret' },
    'Totalentreprenøren har brukt varselet i et krav om fristforlengelse etter at Kari Lund la fram brevet.',
  ],
  [
    { spor: 'frist', varsel: false, hva: 'falt_bort' },
    'Kravet om fristforlengelse er falt bort etter at Kari Lund la fram brevet.',
  ],
  [
    { spor: 'frist', varsel: true, hva: 'falt_bort' },
    'Varselet om fristforlengelse er falt bort etter at Kari Lund la fram brevet.',
  ],
  [
    { spor: 'forhold', varsel: false, hva: 'ny_dato' },
    'Totalentreprenøren har endret en dato for påberopelsen etter at Kari Lund la fram brevet.',
  ],
  [
    { spor: 'vederlag', varsel: false, hva: 'trukket' },
    'Totalentreprenøren har trukket kravet om vederlagsjustering etter at Kari Lund la fram brevet.',
  ],
])('siden sier hva som hindrer sendingen: %o', (kravendring, hindring) => {
  const pakke = { handling: null, kravendring, saksbehandler: 'Kari Lund', brev: brevet([]) };
  expect(svaretNaa(pakke, null)).toMatchObject({ hindring, tekstendring: null });
});
