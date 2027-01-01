import { describe, expect, it } from 'vitest';
import { datoVedFristkrav } from '../spor/frist/visning.ts';
import type { BestridtUtsagn, Postfrist } from '../typer.ts';
import type { Bestridelsen } from '../utledning/typer.ts';
import { utledJournal } from '../kommandoer/skriving.ts';
import { KJERNE } from '../versjon.ts';

const linje = (dager: number, nr = 1) => ({
  sakId: `sak-${nr}`,
  sakskode: { kode: 'eo' as const, loepenummer: nr },
  dager,
  gjelder: [[]],
});
const saken = (bestridelsen: Bestridelsen) => ({ ...utledJournal([], KJERNE), bestridelsen });
const post = (id: string, frister: Postfrist[]): BestridtUtsagn => ({
  id,
  spor: 'frist',
  staar: [{ id, navn: id, endringsordre: 'EO-1', spor: 'frist', frister }],
});
const frist = (dager: number) => ({ frist_id: 1, navn: 'Overtakelse', dager });
const tabell = {
  fristId: 1,
  dato: '2027-03-01',
  gjeldende: '2027-03-21',
  forlengelserIAndreSaker: [linje(6), linje(4), linje(4), linje(6, 2)],
};

describe('Ny dato ved bestridelse (FT-97, EO-U73 ledd 2, EO-U77 punkt 1)', () => {
  const begge = {
    endringsordre: 'sak-1',
    utsagn: [post('F1', [frist(6)]), post('F2', [frist(4)])],
  };

  it('14 erstatter 6 og 4 samlet. Like tillegg i samme og en annen endringsordre står', () => {
    expect(datoVedFristkrav(tabell, saken(begge), 14)).toMatchObject({
      erstatter: 10,
      nyDato: '2027-03-25',
    });
    expect(datoVedFristkrav(tabell, saken(begge), 2)?.nyDato).toBe('2027-03-13');
  });

  it('trekker bare fra dager som er med i tabellen for denne fristen (KA-U79)', () => {
    const utsagn = [
      post('F1', [frist(8)]),
      post('F2', [{ frist_id: 2, navn: 'Delfrist', dager: 4 }]),
      post('F3', [{ navn: 'Overtakelse', dager: 6 }]),
    ];
    expect(datoVedFristkrav(tabell, saken({ ...begge, utsagn }), 14)).toMatchObject({
      erstatter: 0,
      nyDato: '2027-04-04',
    });
  });

  it('finner posten bak et avslag i den opprinnelige endringsordren bare én gang (EO-U73 ledd 1)', () => {
    const avslag = { ...post('F1', [frist(6)]), id: 'A1' };
    const bestridelse = { endringsordre: 'sak-3', utsagn: [avslag, { ...avslag, id: 'A2' }] };
    expect(datoVedFristkrav(tabell, saken(bestridelse), 14)).toMatchObject({
      erstatter: 6,
      nyDato: '2027-03-29',
    });
  });

  it('viser ingen ny dato når gjeldende frist er ukjent (MM-U2)', () => {
    expect(datoVedFristkrav({ ...tabell, gjeldende: null }, saken(begge), 14)).toBeNull();
  });
});
