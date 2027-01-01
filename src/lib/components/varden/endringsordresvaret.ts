/** Endringsordren som byggherrens svar i saken den omfatter (EO-U49 punkt 15, 19, 21, 23 og 69, #3720). */
import { kraveneISaken } from '#kjerne/innganger/endringsordre.ts';
import type { Spor } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';

/** Endringsordren saken inngår i, når nummeret er kjent. */
export interface EndringsordrenISaken {
  kode: string;
  href: string | null;
}

/**
 * Hva endringsordren er for påberopelsen eller kravet i sporet: byggherrens svar, eller bare en
 * endringsordre som omfatter saken, som ved svikt (punkt 19). Hvert krav i saken har en post eller et
 * avslag i den (punkt 69), unntatt kravet der totalentreprenøren har godtatt avslaget (EO-U74).
 */
export function endringsordrenFor(u: Utledning, spor: Spor): 'svaret' | 'omfatter' | null {
  if (!u.inngaarIEndringsordre || !u.spor[spor].gjeldendeKrav) return null;
  if (spor === 'forhold') return u.avklartVedEndringsordren ? 'svaret' : 'omfatter';
  // Kjernen avviser en sak endringsordren ikke kan gjøre opp, så den inngår ikke i noen.
  const kravene = kraveneISaken(u, 'saken');
  return Array.isArray(kravene) && kravene.some((k) => k.spor === spor) ? 'svaret' : null;
}
