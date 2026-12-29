/**
 * Et nytt svar har innsigelsene i seg selv, så det lagres ikke lest med noen fra svarene før
 * (`innsigelser_lest_med`, MM-U69 slik VS-U146 punkt 12 endrer det), og merknaden om endrede regler
 * (`regelenErEndret` i `utledning/visning.ts`) vises ikke.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { utledJournal } from '../kommandoer/skriving.ts';
import { visning } from '../utledning/visning.ts';
import { SPOR, type Journalrad } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import type { Data } from './brevsak.ts';
import { MAPPE } from './brukerforloep.ts';
import { idene, kravet, medVarsler, svaretPaaKravet } from './innsigelsessak.ts';
import { forSent } from './innsigelsestilfeller.ts';

/** Merknaden om endrede regler i hvert spor etter hver rad i `journal`. */
function merknadene(journal: Journalrad[]): string[] {
  const ut: string[] = [];
  for (let i = 1; i <= journal.length; i++) {
    const v = visning(utledJournal(journal.slice(0, i), KJERNE), KJERNE.regler);
    for (const spor of SPOR)
      for (const e of v.spor[spor].etiketter)
        if (e.startsWith('regel_endret')) ut.push(`${i} ${spor} ${e}`);
  }
  return ut;
}

const STARTJOURNALENE = (
  JSON.parse(readFileSync(join(MAPPE, 'startjournaler.json'), 'utf8')) as {
    forlop: { id: string; journal: Journalrad[] }[];
  }
).forlop;

describe('merknaden om endrede regler (MM-U69, #2751)', () => {
  it('vises ikke etter noen rad i startjournalene, med reglene journalene er skrevet med', () => {
    expect(
      STARTJOURNALENE.flatMap((f) => merknadene(f.journal).map((m) => `${f.id} ${m}`))
    ).toEqual([]);
  }, 120_000);
});

describe('innsigelsene et svar ble lest med (MM-U69)', () => {
  /** Beslutningsgrunnlaget i det siste svaret i journalen. */
  const grunnlaget = (journal: Journalrad[]) =>
    (journal.at(-1)!.data.svar as Data[])[0]!.beslutningsgrunnlag as Data;

  it('lagres ikke i et nytt svar, og saken er forstått', () => {
    const { s, varsler } = medVarsler('34.3.3');
    s.send('TE', kravet('34.3.3', [{ varsel: varsler[0] }]));
    s.send('BH', svaretPaaKravet(s, ['for sent']));
    s.send('TE', kravet('34.3.3', [{ id: idene(s)[0], varsel: varsler[0] }]));
    s.send('BH', svaretPaaKravet(s, ['for sent']));
    const lagret = (s.journal.at(-1)!.data.svar as Data[])[0];
    expect(lagret).not.toHaveProperty('innsigelser_lest_med');
    expect(lagret).not.toHaveProperty('beslutningsgrunnlag');
    expect(s.u().spor.vederlag.gjeldendeSvar!.beslutningsgrunnlag).not.toHaveProperty(
      'innsigelser_lest_med'
    );
    expect(s.u().forstaatt).toBe(true);
  });

  it('gjør saken uforstått i et lagret svar på fristen (MM-U2)', () => {
    const { s } = forSent('33.4');
    const journal = structuredClone(s.journal);
    expect(utledJournal(journal, KJERNE).forstaatt, 'kontrollsak').toBe(true);
    grunnlaget(journal).innsigelser_lest_med = [{ gjelder: s.krav('frist'), hjemmel: '34.3.3' }];
    expect(utledJournal(journal, KJERNE).begrensninger.map((b) => b.grunn)).toEqual([
      expect.stringContaining('innsigelser_lest_med'),
    ]);
  });
});
