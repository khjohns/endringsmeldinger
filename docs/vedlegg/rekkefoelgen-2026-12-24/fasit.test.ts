/** PRØVE (#3425). Fasiten mot eksempler der svaret står i kilden. Kjernen er ikke med. */
import { expect, it } from 'vitest';
import { type Brev, fasiten } from './fasit.ts';

const b = (navn: string, dag: number, art: Brev['art'], spor: Brev['spor'], gjelder: string | null = null, rest: Partial<Brev> = {}): Brev => ({
  navn, dag, art, spor, gjelder, utenfor: true, part: art === 'svar' ? 'BH' : 'TE', ...rest,
});
const krav = b('K', 3, 'krav', 'vederlag', null, { tall: 100 });
const svar = b('S', 4, 'svar', 'vederlag', 'K', { tall: 80 });
const avslag = b('A', 5, 'svar', 'forhold', 'start', { resultat: 'avslått' });
const godtatt = b('G', 7, 'aksept', 'forhold', 'A');
const INGEN = { krav: null, krevd: null, svart: null, enige: null };

it('OV-U144 punkt 2: kravet faller bort når avslaget godtas', () => {
  const f = fasiten([krav, svar, avslag, godtatt]);
  expect([f.vederlag, f.bortfalt, f.forhold.avslagetGodtatt]).toEqual([INGEN, ['K'], true]);
});
it('OV-U144 punkt 4: et krav sendt en senere dag, står', () => {
  expect(fasiten([avslag, godtatt, { ...krav, dag: 8 }]).vederlag.krevd).toBe(100);
});
it('OV-U144 punkt 3: påberopes forholdet på nytt, er den nye ubesvart, og kravet må sendes på nytt', () => {
  const f = fasiten([krav, avslag, godtatt, b('P', 10, 'påberopelse', 'forhold')]);
  expect([f.forhold, f.vederlag, f.bortfalt]).toEqual([{ krav: 'P', svar: null, avslagetGodtatt: false }, INGEN, ['K', 'start']]);
});
it('KA-U88 punkt 6: beløpet kan godtas selv om forholdet er avslått', () => {
  const f = fasiten([krav, { ...avslag, dag: 4 }, { ...svar, dag: 5 }, b('E', 6, 'aksept', 'vederlag', 'S')]);
  expect([f.vederlag.enige, f.subsidiaert]).toEqual([80, { S: true }]);
});
it('U9 punkt 3: en ny versjon må besvares på nytt', () => {
  const f = fasiten([krav, svar, b('E', 6, 'aksept', 'vederlag', 'S'), b('K2', 8, 'krav', 'vederlag', null, { tall: 120 })]);
  expect(f.vederlag).toEqual({ krav: 'K2', krevd: 120, svart: null, enige: null });
});
it('U9 punkt 4: endrer byggherren svaret, må det godtas på nytt', () => {
  const f = fasiten([krav, svar, b('E', 6, 'aksept', 'vederlag', 'S'), { ...svar, navn: 'S2', dag: 8, tall: 60 }]);
  expect(f.vederlag).toEqual({ krav: 'K', krevd: 100, svart: 60, enige: null });
});
it('U9 punkt 5: partene er enige når svaret er det som er krevd', () => {
  expect(fasiten([krav, { ...svar, tall: 100 }]).vederlag.enige).toBe(100);
});
it('eksempel 37 i U9: hele kravet er godkjent, men varselet kom for sent, så kravet er ikke avklart', () => {
  const f = fasiten([{ ...krav, spor: 'frist' }, { ...svar, spor: 'frist', tall: 100, varselet: 'for sent' }]);
  expect([f.frist.enige, f.aapent]).toEqual([null, []]);
});
it('eksempel 34 i U9 og KA-U88 punkt 7 gir ulikt svar, så forløpet er åpent', () => {
  const f = fasiten([{ ...krav, spor: 'frist' }, { ...svar, spor: 'frist', varselet: 'for sent' }, b('E', 6, 'aksept', 'frist', 'S')]);
  expect(f.aapent).toHaveLength(1);
});
it('#3449: et nytt avslag på en nyere påberopelse er ikke godtatt', () => {
  const f = fasiten([avslag, godtatt, b('P', 10, 'påberopelse', 'forhold'), { ...avslag, navn: 'A2', dag: 11, gjelder: 'P' }]);
  expect(f.forhold).toEqual({ krav: 'P', svar: 'avslått', avslagetGodtatt: false });
});
it('SL-12: byggherren svarer etter at avslaget er godtatt, og OV-U146 punkt 1 følger rekkefølgen', () => {
  expect(fasiten([krav, avslag, godtatt, { ...svar, dag: 9 }]).aapent).toHaveLength(1);
});
