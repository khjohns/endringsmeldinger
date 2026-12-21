/**
 * Radene i `LESBART` for området: brevet i blankettform (`format/blanketten.ts`, #3160).
 * Klassene og formen står i `klasse.ts`, og testen i `../arkitektur.test.ts`.
 */

import type { Lesbar } from './klasse.ts';

const BLANKETTEN = ['format/blanketten.ts'];

export const BLANKETTENE: Lesbar[] = [
  // Leserekkefølgen og det leseren prøver i den frosne oppbygningen (MM-U2, MM-U57).
  [
    'Avsnitt',
    'brevtekst',
    'oppbygning punkt utdypning ledetekst poster overskrift gjelder',
    BLANKETTEN,
  ],
  ['Blankett', 'brevtekst', 'ruter del', BLANKETTEN],
  [
    'Blankett',
    'brevtekst',
    'art',
    [
      'format/blanketten.ts',
      'format/brevet.ts:laastMedOppbygning',
      'format/leser.ts',
      'frosset/tekst.ts:punkteneMed',
      'frosset/brevtekst.ts:deleneTilGjengivelse',
      'frosset/brevtekst.ts:deler',
    ],
  ],
  ['Blankettledd', 'brevtekst', 'art del tekst beloep dager kilde erklaering', BLANKETTEN],
  ['Blankettkolonne', 'brevtekst', 'overskrift merke vilkaar', BLANKETTEN],
  ['Blankettcelle', 'brevtekst', 'ledetekst tekst merke tillegg', BLANKETTEN],
  ['Blankettrad', 'brevtekst', 'celler ruter noekkel', BLANKETTEN],
  ['Blankettrute', 'brevtekst', 'kolonner rader sum fotnoter tekst rad gjelder deler', BLANKETTEN],
  ['Blankettrute.fotnoter', 'brevtekst', 'merke tekst', BLANKETTEN],
  ['Blankettradrute', 'brevtekst', 'art ledetekst tillegg tekst verdi vilkaar tekster', BLANKETTEN],
  ['Blankettutdypning', 'brevtekst', 'navn tekst noekkel', BLANKETTEN],
  [
    'format/blanketten.ts',
    'brevtekst',
    'laastIBlanketten',
    ['format/brevet.ts:laastMedOppbygning'],
  ],
  [
    'format/blanketten.ts',
    'brevtekst',
    'avvikMellomDelene avvikIBlankettdelen SAMMENDRAGET',
    ['format/leser.ts'],
  ],
  [
    'format/blanketten.ts',
    'brevtekst',
    'deleneIBlanketten',
    ['frosset/brevtekst.ts:deleneTilGjengivelse'],
  ],
  [
    'format/blanketten.ts',
    'brevtekst',
    'tabelltekst',
    ['format/brevet.ts:laastMedOppbygning', 'frosset/brevtekst.ts:gjengi'],
  ],
  // BL-20, #3168: henvisningene i brevet har en kilde i saken, ellers er saken ikke forstått.
  ['Blankettramme', 'brevtekst', 'viser_til', BLANKETTEN],
  ['Blankettramme.viser_til', 'brevtekst', 'linjer', BLANKETTEN],
  ['Dokument', 'brevtekst', 'brevtekst blankettramme', BLANKETTEN],
  ['Kilde', 'relasjon', 'dokument element', BLANKETTEN],
  ['format/blanketten.ts', 'relasjon', 'avvikIKildene', ['utledning/utled.ts']],
  // Formatet og ordene rundt blanketten.
  ['format/format.ts', 'skjema', 'FORMAT_MED_BLANKETT', ['format/leser.ts']],
  [
    'format/format.ts',
    'skjema',
    'BLANKETTRAMME',
    ['format/leser.ts:blankettrammeI', 'kommandoer/kommando.ts'],
  ],
  ['format/format.ts', 'skjema', 'AVSNITTSOPPBYGNING', ['kommandoer/kommando.ts']],
  [
    'Journalrad.data',
    'rad',
    'blankettramme',
    ['format/leser.ts:blankettrammeI', 'format/leser.ts:kontrollerBrevteksten'],
  ],
  [
    'Dokumentdata',
    'rad',
    'blankettramme',
    ['format/leser.ts:lesInnholdet', 'format/leser.ts:kontrollerBrevfeltene'],
  ],
  // MM-U58, #3164: brevkontrollen sammenlikner inndelingen med den avsenderen så.
  ['format/leser.ts', 'rad', 'blankettrammeI', ['kommandoer/skriving.ts:forhaandsvistBrev']],
  ['Journalrad.data', 'rad', 'krav utsagn opplysninger', ['kommandoer/skriving.ts:inndelingen']],
  [
    'Avsnitt',
    'brevtekst',
    'gjelder punkt overskrift poster oppbygning utdypning',
    ['kommandoer/skriving.ts:inndelingen'],
  ],
  ['Avsnitt', 'brevtekst', 'oppbygning', ['frosset/brevtekst.ts:deler']],
  [
    'ForhaandsvistBrev',
    'kommando',
    'blankettramme inndeling',
    ['kommandoer/skriving.ts:tekstavvik'],
  ],
  ['Blankettramme', 'brevtekst', 'dato', ['kommandoer/skriving.ts:utenDato']],
];
