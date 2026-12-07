/**
 * MM-U69 (#2751): innsigelsene et svar ble lest med, lagres i beslutningsgrunnlaget, og merknaden om
 * endrede regler (`regelenErEndret` i `utledning/visning.ts`) leser dem derfra. Sammenligningen
 * nedenfor viser at merknaden gir samme resultat som da den samlet innsigelsene på nytt med
 * `kjentFoer`, for hvert svar i startjournalene og brukerforløpene, også de registrerte.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { dagenSendt, erRegistrert, lesJournal } from '../format/leser.ts';
import { innsigelserSvaretLesesMed, ulikeVirkninger, virkninger } from '../frosset/standpunkt.ts';
import { utledJournal } from '../kommandoer/skriving.ts';
import { forskyvningIBrevet } from '../spor/vederlag/visning.ts';
import { innsigelseneFoer } from '../utledning/innsigelser.ts';
import { paaberopelseFor } from '../utledning/utled.ts';
import { visning } from '../utledning/visning.ts';
import { SPOR, type Journalrad } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import { kjoerBrukerforloep, kjoerbare, MAPPE } from './brukerforloep.ts';

interface Avvik {
  brev: string;
  svar: string;
  gammelt: unknown;
  nytt: unknown;
}

interface Telling {
  svar: number;
  registrerte: number;
  lestMed: number;
}

const tekst = (liste: readonly { gjelder: string; hjemmel: string }[]) =>
  liste.map((x) => `${x.hjemmel} ${x.gjelder}`).sort();

/**
 * For hvert svar på vederlaget i `journal`: innsigelsene den gamle merknaden samlet med `kjentFoer`,
 * mot dem som er lagret, og merknaden med hver av dem.
 */
function sammenlign(journal: Journalrad[], telling: Telling): Avvik[] {
  const avvik: Avvik[] = [];
  const lik = (brev: string, svar: string, gammelt: unknown, nytt: unknown) => {
    if (JSON.stringify(gammelt) !== JSON.stringify(nytt)) avvik.push({ brev, svar, gammelt, nytt });
  };
  const u = utledJournal(journal, KJERNE);
  for (let i = 0; i < journal.length; i++) {
    const rad = journal[i]!;
    if (!((rad.data.svar ?? []) as unknown[]).length) continue;
    const h = lesJournal(journal.slice(0, i + 1), KJERNE.leserformat).at(-1)!;
    if (h.art !== 'dokument') continue;
    const d = h.dokument;
    const registrert = erRegistrert(d.opplysninger);
    const foer = utledJournal(journal.slice(0, i), KJERNE);
    for (const g of d.svar.filter((s) => s.spor === 'vederlag')) {
      if (!u.svar[g.id]) continue;
      telling.svar++;
      if (registrert) telling.registrerte++;
      const lagret = g.beslutningsgrunnlag.innsigelser_lest_med;
      if (lagret.length) telling.lestMed++;
      const sporet = u.spor.vederlag;
      const krav = [...sporet.krav, ...sporet.kravUtenforRekken].find((k) => k.id === g.gjelder);
      const dag = dagenSendt(g, d) ?? null;
      const gammelt = innsigelserSvaretLesesMed(
        g,
        krav,
        innsigelseneFoer(u, 'vederlag', { sendt: dag, medSammeDag: true, kjentFoer: d.id })
      );
      // Saken før brevet, som skrivingen leser den.
      const saken = innsigelserSvaretLesesMed(
        g,
        krav,
        innsigelseneFoer(foer, 'vederlag', { sendt: registrert ? dag : null, medSammeDag: true })
      );
      const merknad = (staar: readonly { gjelder: string; hjemmel: string }[]) =>
        ulikeVirkninger(
          u.svar[g.id].virkninger,
          virkninger(
            g,
            paaberopelseFor(g, u),
            KJERNE.regler,
            forskyvningIBrevet(g, u),
            staar as never
          )
        );
      lik(d.id, g.id, tekst(gammelt), tekst(lagret));
      lik(d.id, g.id, tekst(gammelt), tekst(saken));
      lik(d.id, g.id, merknad(gammelt), merknad(lagret));
      lik(d.id, g.id, merknad(gammelt), false);
    }
  }
  return avvik;
}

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

describe('merknaden om endrede regler leser innsigelsene svaret ble lest med (MM-U69, #2751)', () => {
  it('gir samme resultat som da innsigelsene ble samlet på nytt, for hvert svar i startjournalene', () => {
    const telling: Telling = { svar: 0, registrerte: 0, lestMed: 0 };
    const avvik = STARTJOURNALENE.flatMap((f) =>
      sammenlign(f.journal, telling).map((a) => ({ forloep: f.id, ...a }))
    );
    expect(avvik).toEqual([]);
    expect(telling.lestMed, 'forutsetning: et svar ble lest med en innsigelse').toBeGreaterThan(0);
    expect(telling.registrerte, 'forutsetning: et registrert svar').toBeGreaterThan(0);
  });

  it('gir samme resultat som da innsigelsene ble samlet på nytt, for hvert svar i brukerforløpene', async () => {
    const telling: Telling = { svar: 0, registrerte: 0, lestMed: 0 };
    const avvik: unknown[] = [];
    for (const b of kjoerbare()) {
      const { bane } = await kjoerBrukerforloep(b);
      avvik.push(
        ...sammenlign(await bane.journal(), telling).map((a) => ({ forloep: b.id, ...a }))
      );
    }
    expect(avvik).toEqual([]);
    expect(telling.lestMed, 'forutsetning: et svar ble lest med en innsigelse').toBeGreaterThan(0);
    expect(telling.registrerte, 'forutsetning: et registrert svar').toBeGreaterThan(0);
  }, 120_000);

  it('vises ikke etter noen rad i startjournalene, med reglene journalene er skrevet med', () => {
    expect(
      STARTJOURNALENE.flatMap((f) => merknadene(f.journal).map((m) => `${f.id} ${m}`))
    ).toEqual([]);
  }, 120_000);
});
