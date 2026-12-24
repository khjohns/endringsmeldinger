/**
 * De faste journalene lest med kjernen slik den er nå (#1058, B-10, MM-U43 punkt 1). Verktøyet
 * og settet står i `journalsett.ts`.
 */

import { describe, expect, it } from 'vitest';
import type { Regelsett } from '../regler/regelsett.ts';
import { utledJournal } from '../sakstyper/register.ts';
import { visning } from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';
import { filene, forloepeneI, lagretLesning, lesningeneI } from './journalsett.ts';

const FORLOEPENE = filene().flatMap((fil) =>
  forloepeneI(fil).map((f) => [`${f.forloep} i ${fil}.jsonl`, f] as const)
);

describe('de faste journalene (#1058)', () => {
  it('settet har journaler, og hvert forløp står én gang i fila', () => {
    expect(FORLOEPENE.length).toBeGreaterThan(0);
    expect(new Set(FORLOEPENE.map(([navn]) => navn)).size).toBe(FORLOEPENE.length);
  });

  it.each(FORLOEPENE)('%s blir forstått og vist', (_navn, f) => {
    for (const journal of Object.values(f.saker)) {
      const u = utledJournal(journal, KJERNE);
      expect(u.begrensninger).toEqual([]);
      expect(u.forstaatt).toBe(true);
      expect(visning(u, KJERNE.regler).journal.every((j) => j.tolket)).toBe(true);
    }
  });

  it.each(filene())(
    '%i.jsonl: utledningen sier det samme om sakene som før (ellers: journalsett.ts --les-paa-nytt, og si i PR-en hvilke saker som leses annerledes og hvorfor)',
    (fil) => {
      expect(lesningeneI(fil)).toEqual(lagretLesning(fil));
    }
  );
});

describe('en endret regel gjør ikke en gammel sak uforståelig (MM-U60 punkt 1 og 2, #3434)', () => {
  const svarene = (u: ReturnType<typeof utledJournal>) =>
    Object.values(u.svar).map((s) => [s.svar.id, s.virkninger]);

  it.each<[string, Omit<Partial<Regelsett>, 'versjon'>]>([
    ['punkt 32.2 krever aldri varsel', { gjelderVarslingsplikten: () => false }],
    ['punkt 32.2 krever alltid varsel', { gjelderVarslingsplikten: () => true }],
    ['ingen svar på forholdet er gyldige', { gyldigeForholdsresultater: () => [] }],
    ['punkt 34.1.2 krever aldri varsel', { gjelderVarslingspliktenForVederlag: () => false }],
    ['punkt 34.1.2 krever alltid varsel', { gjelderVarslingspliktenForVederlag: () => true }],
  ])('når %s', (_navn, endret) => {
    const regler = { ...KJERNE.regler, ...endret, versjon: KJERNE.regler.versjon + 1 };
    for (const [navn, { saker }] of FORLOEPENE)
      for (const journal of Object.values(saker)) {
        const u = utledJournal(journal, { ...KJERNE, regler });
        expect(u.begrensninger, navn).toEqual([]);
        expect(svarene(u), navn).toEqual(svarene(utledJournal(journal, KJERNE)));
        expect(visning(u, regler).journal.every((j) => j.tolket)).toBe(true);
      }
  });
});
