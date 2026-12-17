import type { Utledning } from '#kjerne/utledning/typer.ts';
import { brevene } from './lesing';

/**
 * Hodet på utkastet: tittelen uten saksnummeret og nummeret brevet får (#3020). Kjernen fastsetter
 * og fryser brevhodet ved sending, og brevkontrollen viser det.
 */
export function utkastetsHode(
  u: Utledning | null,
  tittel: string,
  foerste = false
): { tittel: string; nummer: number | null } {
  const nummer = foerste ? 1 : u ? Math.max(0, ...brevene(u).map((b) => b.nummer ?? 0)) + 1 : null;
  return { tittel, nummer };
}
