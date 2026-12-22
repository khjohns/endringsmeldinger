/**
 * De faste journalene lest med kjernen slik den er nå (#1058, B-10, MM-U43 punkt 1). Verktøyet
 * og settet står i `journalsett.ts`.
 */

import { describe, expect, it } from 'vitest';
import { utledJournal } from '../sakstyper/register.ts';
import { visning } from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';
import { lagretLesning, lesningene, navnet, settet } from './journalsett.ts';

const SETTET = settet();

describe('de faste journalene (#1058)', () => {
  it('settet har journaler, og hvert forløp har sitt eget navn', () => {
    expect(SETTET.length).toBeGreaterThan(0);
    expect(new Set(SETTET.map(navnet)).size).toBe(SETTET.length);
  });

  it.each(SETTET.map((f) => [navnet(f), f] as const))('%s blir forstått og vist', (_navn, f) => {
    for (const journal of Object.values(f.saker)) {
      const u = utledJournal(journal, KJERNE);
      expect(u.begrensninger).toEqual([]);
      expect(u.forstaatt).toBe(true);
      expect(visning(u, KJERNE.regler).journal.every((j) => j.tolket)).toBe(true);
    }
  });

  it('utledningen sier det samme om sakene som før (ellers: journalsett.ts --les-paa-nytt, og si i PR-en hvilke saker som leses annerledes og hvorfor)', () => {
    expect(lesningene(SETTET)).toEqual(lagretLesning());
  });
});
