/**
 * Svaret fra ruten for rapporten (#3099), regnet av kjernen fra journalene. Serveren og demoruta
 * (#3101) lager det her, så demoen har de samme tallene for de samme journalene.
 */

import { kalenderdag, lesJournal } from '../../../kjerne/format/leser.ts';
import { utled } from '../../../kjerne/sakstyper/register.ts';
import type { Journalrad, Sakskode } from '../../../kjerne/typer.ts';
import { rapporten } from '../../../kjerne/utledning/rapport.ts';
import type { Kjerne } from '../../../kjerne/versjon.ts';
import type { Rapportsvaret } from './rapport.ts';

/** En sak med journalen, slik lagringen gir den. */
export interface SakTilRapporten {
  sakId: string;
  opprettet: string;
  /** `null` før sakens første brev fra løsningen (LV-U47). */
  sakskode: Sakskode | null;
  journal: Journalrad[];
}

/**
 * Versjonen av beregningen (S-7 i BF-53): regelsettet, og resten av kjernen etter punktumet. Er den
 * lik i to filer, er tallene regnet med de samme reglene.
 */
const regelversjonen = (kjerne: Kjerne) => `${kjerne.regler.versjon}.${kjerne.projeksjonsversjon}`;

export function rapportsvaret(
  saker: readonly SakTilRapporten[],
  tidspunkt: Date,
  kjerne: Kjerne
): Rapportsvaret {
  const regnetUt = tidspunkt.toISOString();
  return {
    regnet_ut: regnetUt,
    regelversjon: regelversjonen(kjerne),
    saker: saker.map((s) => ({
      sak_id: s.sakId,
      opprettet: s.opprettet,
      kode: s.sakskode?.kode ?? null,
      loepenummer: s.sakskode?.loepenummer ?? null,
    })),
    ...rapporten(
      saker.map((s) => {
        const u = utled(lesJournal(s.journal, kjerne.leserformat), kjerne.regler);
        return { sakId: s.sakId, lest: u.journal, u };
      }),
      kalenderdag(regnetUt)!
    ),
  };
}
