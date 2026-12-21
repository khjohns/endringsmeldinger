import { describe, expect, it } from 'vitest';
import { rammen } from '#kjerne/tester/blankettbrev.ts';
import type { Brevhode } from '#kjerne/typer.ts';
import { detSomKontrolleres } from '../Brevkontroll.svelte';
import type { Kontrollbrev } from '../nysak';

const brevhode: Brevhode = {
  prosjektnavn: 'Frosset prosjekt',
  kontraktsnavn: 'Frosset kontrakt',
  websak_saksnummer: '26/12345',
  avsender: { organisasjon: 'Frosset entreprenør', navn: 'Per Moen' },
  mottaker: { organisasjon: 'Frosset byggherre', navn: 'Kari Lund', stilling: 'Prosjektleder' },
  kopi: [{ navn: 'Anne Berg', organisasjon: 'Byggherre KF' }],
};

const brevet: Kontrollbrev = {
  avsnitt: [{ gjelder: 'k', laast: 'Vi påberoper en irregulær endring.' }],
  inndeling: [{ gjelder: '#1' }],
  brevhode,
  merking: 'K201-KOE-017-01',
  deresRef: [],
  tittel: 'Påberopelse av irregulær endring',
};

describe('det avsenderen godkjenner i brevet (LV-U2, LV-U46, #1892)', () => {
  it('det samme brevet, laget på nytt, gir det samme', () => {
    const igjen: Kontrollbrev = {
      avsnitt: [{ gjelder: 'k', laast: 'Vi påberoper en irregulær endring.' }],
      inndeling: [{ gjelder: '#1' }],
      brevhode: structuredClone(brevhode),
      merking: 'K201-KOE-017-01',
      deresRef: [],
      tittel: 'Påberopelse av irregulær endring',
    };
    expect(detSomKontrolleres(igjen)).toBe(detSomKontrolleres(brevet));
  });

  it('delene blandes ikke: en Deres ref. er ikke det samme som tittelen', () => {
    const a: Kontrollbrev = {
      avsnitt: [],
      inndeling: [],
      merking: null,
      deresRef: ['A'],
      tittel: 'B',
    };
    const b: Kontrollbrev = {
      avsnitt: [{ gjelder: 'k', laast: 'B' }],
      inndeling: [],
      merking: null,
      deresRef: [],
      tittel: 'A',
    };
    expect(detSomKontrolleres(a)).not.toBe(detSomKontrolleres(b));
  });

  it.each([
    ['teksten', { avsnitt: [{ gjelder: 'k', laast: 'En annen tekst.' }] }],
    ['Vår ref.', { merking: 'K201-KOE-018-01' }],
    ['Deres ref.', { deresRef: ['BH-12'] }],
    ['hvilket krav teksten gjelder', { inndeling: [{ gjelder: '#2' }] }],
    ['ordene rundt blanketten', { blankettramme: rammen('K201-KOE-017-01', []) }],
    ['tittelen', { tittel: 'Varsel om irregulær endring' }],
    [
      'brevhodet',
      {
        brevhode: {
          ...brevhode,
          mottaker: { ...brevhode.mottaker, organisasjon: 'Annen mottaker' },
        },
      },
    ],
  ])('endres bare %s, er brevet et annet', (_del, endring) => {
    expect(detSomKontrolleres({ ...brevet, ...endring })).not.toBe(detSomKontrolleres(brevet));
  });
});
