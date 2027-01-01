/**
 * Forlengelsene av fristene i fristtabellen i sakene i prosjektet (GFK-U29, EO-U77).
 * Fullmakten (`server/fullmakt.ts`) og fristtabellen (`server/kontraktsfrister.ts`) leser dem
 * herfra. Sakene leses med kjernen (`forlengelseneISakene`), og grupperingen og datoen står i
 * kjernen (`fristtabellsvaret` og `datoenEtterForlengelsene` i `kjerne/spor/frist/visning.ts`).
 */
import type { Kommando } from '../kjerne/kommandoer/kommando.ts';
import { utledJournal } from '../kjerne/kommandoer/skriving.ts';
import { forlengelseneISakene } from '../kjerne/utledning/forlengelsene.ts';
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

/** Sakene i prosjektet i konteksten. */
export const lesUtledeteSaker = async (foresp: Foresp, kjerne: Kjerne): Promise<UtledetSak[]> =>
  (await lesAlleSakene(foresp)).map((sak) => ({ ...sak, u: utledJournal(sak.journal, kjerne) }));

/** Forlengelsene i sakene i prosjektet i konteksten (`forlengelseneI`). */
export const lesForlengelsene = async (
  foresp: Foresp,
  kjerne: Kjerne,
  verdsettes?: string
): Promise<Forlengelsene> => forlengelseneI(await lesUtledeteSaker(foresp, kjerne), verdsettes);

/** Forlengelsene i `saker`. `verdsettes` er saken fullmakten regnes i (`forlengelseneISakene`). */
export function forlengelseneI(saker: readonly UtledetSak[], verdsettes?: string): Forlengelsene {
  const sakskoder = new Map<string, Sakskode | null>();
  const ikkeForstaatt: string[] = [];
  const forstaatt: { sakId: string; u: Utledning }[] = [];
  for (const { sakId, sakskode, u } of saker) {
    sakskoder.set(sakId, sakskode);
    // MM-U2: kjernen gjør en rad den ikke har skrevet, ukjent (`lesJournal`).
    if (u.forstaatt) forstaatt.push({ sakId, u });
    else if (sakId !== verdsettes) ikkeForstaatt.push(sakId);
  }
  return { ...forlengelseneISakene(forstaatt, verdsettes), ikkeForstaatt, sakskoder };
}
