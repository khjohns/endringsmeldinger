/**
 * Forlengelsene av fristene i fristtabellen i sakene i prosjektet (GFK-U19, GFK-U26, KA-U77).
 * Fullmakten (`server/fullmakt.ts`) og fristtabellen (`server/kontraktsfrister.ts`) leser dem
 * herfra. Sakene leses med kjernen (`forlengelseneISakene`), og grupperingen og datoen står i
 * kjernen (`fristtabellsvaret` og `datoenEtterForlengelsene` i `kjerne/spor/frist/visning.ts`).
 */
import { utledJournal } from '../kjerne/kommandoer/skriving.ts';
import { forlengelseneISakene } from '../kjerne/spor/frist/utledning.ts';
import type { Utledning } from '../kjerne/utledning/typer.ts';
import type { Forlengelsene } from '../kjerne/spor/frist/visning.ts';
import type { Sakskode } from '../kjerne/typer.ts';
import type { Kjerne } from '../kjerne/versjon.ts';
import type { Foresp } from './datalag.ts';
import { lesAlleSakene, type LestSak } from './saksliste.ts';

/** En sak i prosjektet med utledningen av journalen. */
export type UtledetSak = Pick<LestSak, 'sakId' | 'sakskode' | 'journal'> & { u: Utledning };

/** Sakene i prosjektet i konteksten, utenom saken `utenom`. */
export async function lesUtledeteSaker(
  foresp: Foresp,
  kjerne: Kjerne,
  utenom?: string
): Promise<UtledetSak[]> {
  return (await lesAlleSakene(foresp))
    .filter((sak) => sak.sakId !== utenom)
    .map((sak) => ({ ...sak, u: utledJournal(sak.journal, kjerne) }));
}

/** Forlengelsene i sakene i prosjektet i konteksten, utenom saken `utenom`. */
export const lesForlengelsene = async (
  foresp: Foresp,
  kjerne: Kjerne,
  utenom?: string
): Promise<Forlengelsene> => forlengelseneI(await lesUtledeteSaker(foresp, kjerne, utenom));

/** Forlengelsene i `saker`. */
export function forlengelseneI(saker: readonly UtledetSak[]): Forlengelsene {
  const sakskoder = new Map<string, Sakskode | null>();
  const lest: Forlengelsene = { tattMed: [], ikkeTattMed: [], ikkeForstaatt: [], sakskoder };
  const forstaatt: { sakId: string; u: Utledning }[] = [];
  for (const { sakId, sakskode, u } of saker) {
    sakskoder.set(sakId, sakskode);
    // MM-U2: kjernen gjør en rad den ikke har skrevet, ukjent (`lesJournal`).
    if (!u.forstaatt) lest.ikkeForstaatt.push(sakId);
    else forstaatt.push({ sakId, u });
  }
  const sakene = forlengelseneISakene(forstaatt);
  lest.tattMed.push(...sakene.tattMed);
  lest.ikkeTattMed.push(...sakene.ikkeTattMed);
  return lest;
}
