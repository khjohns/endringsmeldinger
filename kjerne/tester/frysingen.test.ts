/**
 * #2764, rad 8: påberopelsen et svar fryses mot. Skrivingen fryser svaret i en kommando mot
 * påberopelsen kommandoen viser til (`kravversjonenPaaDagen` i nyttelasten, lagret som
 * `paaberopelse` og slått opp med `paaberopelseFor`). `frysBrev` fryser en rad som er skrevet uten
 * kommandoen, og slår opp blant alle kravene i journalen, også når saken ikke er forstått (MM-U9).
 * Testen holder de to veiene like for hvert svar en kommando har skrevet i startjournalene: den
 * fastholder dagens atferd og har ingen kilde utenfor koden.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { frysBrev } from '../kommandoer/skriving.ts';
import type { Journalrad } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import { MAPPE } from './brukerforloep.ts';

type Svardata = { id: string; beslutningsgrunnlag?: Record<string, unknown> };

/** Startjournalene står med regelversjon 0 (`brukerforloep.ts --skriv`). */
const uten = (s: Svardata) => ({ ...s.beslutningsgrunnlag, regelversjon: undefined });

const STARTJOURNALENE = (
  JSON.parse(readFileSync(join(MAPPE, 'startjournaler.json'), 'utf8')) as {
    forlop: { id: string; journal: Journalrad[] }[];
  }
).forlop;

describe('påberopelsen svaret fryses mot (#2764, rad 8)', () => {
  it('en rad fryst av frysBrev får samme beslutningsgrunnlag som kommandoen ga, for hvert svar i startjournalene', () => {
    const avvik: unknown[] = [];
    let svar = 0;
    for (const f of STARTJOURNALENE)
      f.journal.forEach((rad, i) => {
        const lagret = (rad.data.svar ?? []) as Svardata[];
        if (!lagret.length) return;
        const kopi = structuredClone(rad);
        for (const s of kopi.data.svar as Svardata[]) delete s.beslutningsgrunnlag;
        frysBrev(kopi, f.journal.slice(0, i), KJERNE);
        (kopi.data.svar as Svardata[]).forEach((s, n) => {
          svar++;
          if (JSON.stringify(uten(s)) !== JSON.stringify(uten(lagret[n])))
            avvik.push({ forloep: f.id, rad: i, nytt: uten(s), gammelt: uten(lagret[n]) });
        });
      });
    expect(avvik).toEqual([]);
    expect(svar, 'forutsetning: startjournalene har svar').toBeGreaterThan(20);
  });
});
