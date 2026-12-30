/**
 * Formene kjernen skriver nå, mot formene de faste journalene har (#1058). Uten en fast journal med
 * formen kan en senere utgave slutte å lese den uten at en test blir rød.
 */

import { describe, expect, it } from 'vitest';
import type { Journalrad } from '../typer.ts';
import { parallelleForloep } from './parallelleForloep.ts';
import { kjoeringene, formerSomMangler, settet, type FastForloep } from './journalsett.ts';

/** Et forløp med én rad, for prøvene av formene. */
const medData = (data: Record<string, unknown>): FastForloep => ({
  forloep: 'F',
  saker: { 'KOE-1': [{ event_type: 'x', format: 1, data } as Journalrad] },
});

describe('formene i de faste journalene (#1058)', () => {
  it('hver form kjernen skriver nå, står i en fast journal (ellers: journalsett.ts --legg-til <issuenummer>)', async () => {
    const ider = [...kjoeringene().keys()];
    const svar = await parallelleForloep<{ id: string; forloep: FastForloep | null }>(
      new URL('./journaler-arbeider.ts', import.meta.url),
      ider
    );
    expect(svar.map((s) => s.id)).toEqual(ider);
    const dagens = svar.map((s) => s.forloep).filter((f) => f !== null);
    const mangler = formerSomMangler(settet(), dagens);
    expect([...mangler].map(([form, f]) => `${form} (${f.forloep})`)).toEqual([]);
  });
});

describe('formene et forløp mangler i settet', () => {
  const fast = medData({ art: 'krav', dager: 3, id: '1', grunn: 'for_sent' });
  const mangler = (data: Record<string, unknown>) => [
    ...formerSomMangler([fast], [medData(data)]).keys(),
  ];

  it('en tekst på ett ord og summen av et vedlegg gir ingen ny form', () => {
    const med = (tekst: string, sum: string) =>
      medData({ tekst, vedlegg: [{ innhold_sha256: sum }] });
    expect(
      formerSomMangler([med('En setning.', '1'.repeat(64))], [med('varselet', 'a1'.repeat(32))])
        .size
    ).toBe(0);
  });

  it('samme felt med andre tall og tekster gir ingen ny form', () => {
    expect(mangler({ art: 'krav', dager: 7, id: '2', grunn: 'for_sent' })).toEqual([]);
  });

  it.each([
    [
      'et nytt felt',
      { art: 'krav', dager: 3, id: '1', grunn: 'for_sent', nytt: 1 },
      'x/1 $<krav>.nytt = tall',
    ],
    [
      'et felt som ikke står',
      { art: 'krav', id: '1', grunn: 'for_sent' },
      'x/1 $<krav> uten dager',
    ],
    ['en ny kode', { art: 'krav', dager: 3, id: '1', grunn: 'uenig' }, 'x/1 $<krav>.grunn = uenig'],
    [
      'en tom verdi',
      { art: 'krav', dager: null, id: '1', grunn: 'for_sent' },
      'x/1 $<krav>.dager = null',
    ],
  ])('%s er en ny form', (_navn, data, form) => {
    expect(mangler(data)).toEqual([form]);
  });
});
