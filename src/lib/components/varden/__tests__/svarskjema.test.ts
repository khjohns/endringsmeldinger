/**
 * Punktene i panelet følger brevet (#2190). Med flere kravposter har bare den første posten
 * overskriften i brevet (KA-U53), og de andre står under den.
 */
import { describe, expect, it } from 'vitest';
import type { Avsnitt } from '#kjerne/typer.ts';
import {
  medHenvisningen,
  panelpunktene,
  punktoverskriftene,
  utenNavn,
  utenNumrene,
} from '../svarskjema';

const avsnitt = (punkt: string, overskrift?: string): Avsnitt => ({
  gjelder: 'svar-1',
  punkt,
  overskrift,
  laast: '',
});

describe('punktene i panelet med flere kravposter (KA-U53)', () => {
  const brevet = [
    avsnitt('metode', '3. Beregningsmetode'),
    avsnitt('P1', '4. Vederlagsjustering (punkt 34.1.2)'),
    avsnitt('P2'),
    avsnitt('P3'),
    avsnitt('forbeholdet', '5. Forbehold'),
  ];
  const skjemaet = [
    { punkt: 'P2', navn: 'P2: Beløp' },
    { punkt: 'metode', navn: 'Beregningsmetode' },
    { punkt: 'P3', navn: 'P3: Beløp' },
    { punkt: 'P1', navn: 'P1: Beløp' },
    { punkt: 'forbeholdet', navn: 'Forbehold' },
  ];

  it('postene uten egen overskrift står rett etter den første posten, i brevets rekkefølge', () => {
    const panelet = panelpunktene(skjemaet, punktoverskriftene(brevet));
    expect(panelet.map((p) => p.navn)).toEqual([
      '3. Beregningsmetode',
      '4. Vederlagsjustering (punkt 34.1.2)',
      'P2: Beløp',
      'P3: Beløp',
      '5. Forbehold',
    ]);
  });

  it('bare punktene med overskrift har brevets navn', () => {
    const overskriftene = punktoverskriftene(brevet);
    expect(overskriftene.get('P1')).toBe('4. Vederlagsjustering (punkt 34.1.2)');
    expect(overskriftene.get('P2')).toBeUndefined();
  });
});

// Overskriften i en blankett gjelder hele delen (BL-17), og numrene står i brevet, ikke i skjemaet
// (svar A i #2719).
it('punktene i en del av en blankett har skjemaets navn når delen har flere, og aldri nummeret', () => {
  const iBlankett = (punkt: string, overskrift?: string): Avsnitt => ({
    ...avsnitt(punkt, overskrift),
    oppbygning: { art: 'blankett', ruter: [] },
  });
  const panelet = panelpunktene(
    [
      { punkt: '32.2', navn: 'Varselet om endring' },
      { punkt: 'forhold', navn: 'Forholdet' },
    ],
    utenNumrene(
      punktoverskriftene([
        iBlankett('32.2', '1 Forholdet'),
        iBlankett('forhold'),
        iBlankett('forbeholdet', '2 Forbehold'),
        iBlankett('forbeholdet'),
      ])
    )
  );
  expect(panelet.map((p) => p.navn)).toEqual(['Varselet om endring', 'Forholdet', 'Forbehold']);
});

// #3163: delen med fristene har én overskrift og ett svar per frist, og skjemaet har ett punkt per frist.
it('fristene i tabellen står på plassen tabellen har i brevet, med skjemaets navn', () => {
  const rad = (noekkel: string) => ({ noekkel, celler: [] });
  const panelet = panelpunktene(
    [
      { punkt: 'forbeholdet', navn: 'Forbehold' },
      { punkt: 'hindring', navn: 'Hindringen' },
      { punkt: 'a', navn: 'Frist A' },
      { punkt: 'b', navn: 'Frist B' },
    ],
    utenNavn(
      punktoverskriftene([
        {
          ...avsnitt('hindring', '1 Vilkår for fristforlengelse'),
          oppbygning: { art: 'blankett', del: 1, ruter: [] },
        },
        {
          ...avsnitt('frister', '2 Fristforlengelse'),
          oppbygning: {
            art: 'blankett',
            del: 2,
            ruter: [{ art: 'tabell', gjelder: 'frist', kolonner: [], rader: [rad('b'), rad('a')] }],
          },
        },
        avsnitt('forbeholdet', '3 Forbehold'),
      ])
    )
  );
  expect(panelet.map((p) => p.navn)).toEqual(['Hindringen', 'Frist B', 'Frist A', 'Forbehold']);
});

describe('henvisningen ved punktet i panelet (#3021)', () => {
  it('står for seg, også når kravposten står etter den, og tittelen har ikke parentesen', () => {
    expect(medHenvisningen('Varselet om vederlagsjustering (punkt 34.1.2)')).toEqual({
      tittel: 'Varselet om vederlagsjustering',
      hjemmel: ['34.1.2'],
    });
    expect(medHenvisningen('Vederlagsjustering (punkt 34.1.2) · P2')).toEqual({
      tittel: 'Vederlagsjustering · P2',
      hjemmel: ['34.1.2'],
    });
    expect(medHenvisningen('Varselet om regningsarbeid (punkt 34.4): Omlegging av grøfta')).toEqual(
      { tittel: 'Varselet om regningsarbeid: Omlegging av grøfta', hjemmel: ['34.4'] }
    );
    expect(medHenvisningen('Forbehold')).toEqual({ tittel: 'Forbehold', hjemmel: undefined });
  });
});
