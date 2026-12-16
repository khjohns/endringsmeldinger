/**
 * Registeret for sakstypene (punkt 1 i anbefalingen 12.12 i #1423, #2997). Sakstypen i
 * `sak_opprettet` velger modulen med reglene for saken. Leseren godtar bare en sakstype som står
 * her (`SAKSTYPENE`), og en journal uten en sak kjernen har lest, er ikke forstått (MM-U2).
 */

import type { Regelsett } from '../regler/regelsett.ts';
import { lesJournal } from '../format/leser.ts';
import type { Domenehendelse, Journalrad, Sakstype } from '../typer.ts';
import type { Utledning } from '../utledning/typer.ts';
import { ikkeForstaatt, utledKravOmEndringsordre } from '../utledning/utled.ts';
import type { Kjerne } from '../versjon.ts';

/** Reglene for én sakstype. */
export interface Sakstypemodul {
  utled(journal: Domenehendelse[], regler: Regelsett): Utledning;
}

const SAKSTYPER: Record<Sakstype, Sakstypemodul> = {
  krav_om_endringsordre: { utled: utledKravOmEndringsordre },
};

/**
 * Utledningen av journalen med reglene for sakstypen i den. Uten en sak kjernen har lest, er
 * saken ikke forstått, med hendelsene leseren ikke forsto som det som hindrer.
 */
export function utled(journal: Domenehendelse[], regler: Regelsett): Utledning {
  const sak = journal.find((h) => h.art === 'sak');
  if (sak?.art === 'sak') return SAKSTYPER[sak.sakstype].utled(journal, regler);
  return ikkeForstaatt(
    journal,
    regler,
    journal.flatMap((h) => (h.art === 'ukjent' ? [{ hendelse: h.id, grunn: h.grunn }] : []))
  );
}

/** Utledningen av journalen i lagret form, lest med kjernens leserformat og regelsett. */
export function utledJournal(journal: Journalrad[], kjerne: Kjerne): Utledning {
  return utled(lesJournal(journal, kjerne.leserformat), kjerne.regler);
}
