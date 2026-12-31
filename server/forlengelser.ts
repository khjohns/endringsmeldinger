/**
 * Forlengelsene av fristene i fristtabellen i sakene i prosjektet (GFK-U19, GFK-U26, KA-U77).
 * Fullmakten (`server/fullmakt.ts`) og fristtabellen (`server/kontraktsfrister.ts`) leser dem
 * herfra. Sakene leses med kjernen (`forlengelseneISakene`), og grupperingen og datoen står i
 * kjernen (`fristtabellsvaret` og `datoenEtterForlengelsene` i `kjerne/spor/frist/visning.ts`).
 */
import type { Kommando } from '../kjerne/kommandoer/kommando.ts';
import { utledJournal } from '../kjerne/kommandoer/skriving.ts';
import { forlengelseneISakene } from '../kjerne/spor/frist/utledning.ts';
import type { Utledning } from '../kjerne/utledning/typer.ts';
import type { Forlengelsene } from '../kjerne/spor/frist/visning.ts';
import type { Sakskode } from '../kjerne/typer.ts';
import type { Kjerne } from '../kjerne/versjon.ts';
import type { Foresp } from './datalag.ts';
import { lesAlleSakene, type LestSak } from './saksliste.ts';

/**
 * Kommandoene som er vurdert til aldri å endre forlengelsene i saken (#3635). En ny type settes inn her
 * først når `dagenestaar.test.ts` prøver den.
 */
export const UTEN_VIRKNING_FOR_DAGENE: ReadonlySet<unknown> = new Set<Kommando['type']>([
  'innlegg',
  'registrert_brev',
  'ikke_i_saken',
  'send_varsel',
  'foresporsel',
  'korrigering',
  'kunnskapsdato',
]);

/**
 * Om kommandoen fra klienten lar forlengelsene i saken stå, så den ikke trenger å vente på
 * godkjenningene. En type som ikke er vurdert, venter.
 */
export function dageneStaar(kommando: unknown): boolean {
  const { type, spor } = (kommando ?? {}) as { type?: unknown; spor?: unknown };
  return type === 'krav' ? spor === 'vederlag' : UTEN_VIRKNING_FOR_DAGENE.has(type);
}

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
