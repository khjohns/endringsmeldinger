/**
 * Forlengelsene av fristene i fristtabellen i sakene i prosjektet (EO-U77), for fristtabellen
 * (`server/kontraktsfrister.ts`). Sakene leses med kjernen (`forlengelseneISakene`), og grupperingen
 * og datoen står i kjernen (`fristtabellsvaret` i `kjerne/spor/frist/visning.ts`).
 */
import { utledJournal } from '../kjerne/kommandoer/skriving.ts';
import { forlengelseneISakene } from '../kjerne/utledning/forlengelsene.ts';
import type { Utledning } from '../kjerne/utledning/typer.ts';
import type { Forlengelsene } from '../kjerne/spor/frist/visning.ts';
import type { Sakskode } from '../kjerne/typer.ts';
import type { Kjerne } from '../kjerne/versjon.ts';
import type { Foresp } from './datalag.ts';
import { lesAlleSakene } from './saksliste.ts';

/** Forlengelsene i sakene i prosjektet i konteksten. */
export async function lesForlengelsene(foresp: Foresp, kjerne: Kjerne): Promise<Forlengelsene> {
  const sakskoder = new Map<string, Sakskode | null>();
  const ikkeForstaatt: string[] = [];
  const forstaatt: { sakId: string; u: Utledning }[] = [];
  for (const { sakId, sakskode, journal } of await lesAlleSakene(foresp)) {
    sakskoder.set(sakId, sakskode);
    const u = utledJournal(journal, kjerne);
    // MM-U2: kjernen gjør en rad den ikke har skrevet, ukjent (`lesJournal`).
    if (u.forstaatt) forstaatt.push({ sakId, u });
    else ikkeForstaatt.push(sakId);
  }
  return { ...forlengelseneISakene(forstaatt), ikkeForstaatt, sakskoder };
}
