/**
 * Søket i brevtråden (#3088): et treff i tittelen markeres der, og utdraget hentes fra én tekstdel
 * om gangen, aldri fra tittelen og aldri sammen med filnavnet. Forventningene er de forventede
 * resultatene i issuet.
 */

import { describe, expect, it } from 'vitest';
import { finnBrev } from '#lib/components/varden/brevsoek.ts';
import type { Brevet } from '#lib/components/varden/lesing.ts';

const brevet = (felt: Partial<Brevet>): Brevet =>
  ({
    id: 'b1',
    art: 'krav',
    avsender: 'TE',
    nummer: 3,
    spor: ['frist'],
    registrert: '2026-10-01T08:00:00Z',
    traadtittel: 'Krav om fristforlengelse',
    vedlegg: [],
    ogsaaLagtTil: [],
    ...felt,
  }) as Brevet;

describe('finnBrev (#3088)', () => {
  it('et treff i tittelen gir tittelen delt rundt ordet og ingen utdragslinje, også når teksten har ordet', () => {
    const b = brevet({ avsnitt: [{ gjelder: 'frist', laast: 'Kravet om forlengelse gjelder' }] });
    expect(finnBrev([b], 'forlengelse').get('b1')).toEqual({
      tittel: { foer: 'Krav om frist', ord: 'forlengelse', etter: '' },
    });
  });

  it('utdraget hentes fra én tekstdel og tar ikke med teksten i delen foran', () => {
    const b = brevet({
      avsnitt: [{ gjelder: 'frist', overskrift: 'Fristen', laast: 'Pelingen tok tolv dager.' }],
    });
    expect(finnBrev([b], 'peling').get('b1')).toEqual({
      utdrag: { foer: '', ord: 'Peling', etter: 'en tok tolv dager.' },
    });
  });

  it('et treff i et filnavn står med filnavnet alene', () => {
    const b = brevet({
      avsnitt: [{ gjelder: 'frist', laast: 'Se vedlagt rapport.' }],
      vedlegg: [{ vedlegg_id: 'v', filnavn: 'Pelingsrapport.pdf' }],
    });
    expect(finnBrev([b], 'peling').get('b1')).toEqual({
      utdrag: { foer: '', ord: 'Peling', etter: 'srapport.pdf', vedlegg: true },
    });
  });

  it('et treff over to tekstdeler teller uten utdrag, så brevet ikke faller ut av treffene', () => {
    const b = brevet({
      avsnitt: [{ gjelder: 'frist', overskrift: 'Varsel om', laast: 'endring etter punkt 32.2' }],
    });
    expect(finnBrev([b], 'om endring').get('b1')).toEqual({});
  });

  it('kontrollsak: uten treff står brevet ikke i treffene', () => {
    expect(finnBrev([brevet({})], 'peling').has('b1')).toBe(false);
  });
});
