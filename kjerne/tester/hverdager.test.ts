/**
 * Hverdagene etter GFK-U24. Fridagene er dem i lov om helligdager og
 * helligdagsfred § 2 og høytidsdagene 1. og 17. mai, og påskedagene er slått opp i almanakken
 * (2026: 5. april, 2027: 28. mars).
 */
import { describe, expect, it } from 'vitest';
import { erHverdag, forlengetFrist } from '../regler/hverdager.ts';

describe('hverdagene etter NS 8407 punkt 40.3 (GFK-U24)', () => {
  it.each([
    ['2026-11-14', 'lørdag', true],
    ['2026-11-15', 'søndag', false],
    ['2026-11-16', 'mandag', true],
    ['2026-01-01', 'nyttårsdag', false],
    ['2026-04-02', 'skjærtorsdag', false],
    ['2026-04-03', 'langfredag', false],
    ['2026-04-04', 'påskeaften, en lørdag', true],
    ['2026-04-06', 'andre påskedag', false],
    ['2026-05-14', 'Kristi himmelfartsdag', false],
    ['2026-05-25', 'andre pinsedag', false],
    ['2027-05-01', '1. mai på en lørdag', false],
    ['2027-05-17', '17. mai på en mandag', false],
    ['2027-05-06', 'Kristi himmelfartsdag 2027', false],
    ['2027-03-29', 'andre påskedag 2027', false],
    ['2026-12-24', 'julaften', true],
    ['2026-12-26', 'andre juledag', false],
  ])('%s (%s) er hverdag: %s', (dato, _hva, hverdag) => {
    expect(erHverdag(dato)).toBe(hverdag);
  });
});

describe('fristen etter forlengelsene (NS 8407 punkt 1.2)', () => {
  it('forlenger med kalenderdager, også over et årsskifte og en skuddag', () => {
    expect(forlengetFrist('2026-12-20', 15)).toBe('2027-01-04');
    expect(forlengetFrist('2028-02-28', 1)).toBe('2028-02-29');
    expect(forlengetFrist('2026-11-16', 0)).toBe('2026-11-16');
  });

  it('avviser en dato som ikke finnes', () => {
    expect(() => erHverdag('2026-02-30')).toThrow('finnes ikke');
    expect(() => erHverdag('16.11.2026')).toThrow('ÅÅÅÅ-MM-DD');
  });

  it('avviser et antall som ikke er kalenderdager', () => {
    expect(() => forlengetFrist('2026-11-16', -1)).toThrow('kalenderdager');
    expect(() => forlengetFrist('2026-11-16', 1.5)).toThrow('kalenderdager');
  });
});
