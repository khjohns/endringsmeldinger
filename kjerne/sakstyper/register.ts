/**
 * Registeret for sakstypene (punkt 1 i anbefalingen 12.12 i #1423, #2997). Sakstypen i
 * `sak_opprettet` velger modulen med reglene for saken. Leseren godtar bare en sakstype som står
 * her (`SAKSTYPENE`).
 */

import type { Regelsett } from '../regler/regelsett.ts';
import { lesJournal } from '../format/leser.ts';
import type { Domenehendelse, Journalrad, Sakstype } from '../typer.ts';
import type { Utledning } from '../utledning/typer.ts';
import { utledEndringsordre } from '../utledning/endringsordre.ts';
import { ikkeForstaatt, utledKravOmEndringsordre } from '../utledning/utled.ts';
import type { Kjerne } from '../versjon.ts';

/** Reglene for én sakstype. */
export interface Sakstypemodul {
  utled(journal: Domenehendelse[], regler: Regelsett): Utledning;
}

const SAKSTYPER: Record<Sakstype, Sakstypemodul> = {
  krav_om_endringsordre: { utled: utledKravOmEndringsordre },
  endringsordre: { utled: utledEndringsordre },
};

/**
 * Utledningen av journalen med reglene for sakstypen i den. Uten en sak kjernen har lest, er
 * sakstypen ukjent og saken ikke forstått (MM-U2). Begrensningene og brevene som ikke er vurdert,
 * regnes da som for en KOE-sak, så en `sak_opprettet` leseren ikke forstår, for eksempel i et
 * nyere format, vises som før registeret (#2997).
 */
export function utled(journal: Domenehendelse[], regler: Regelsett): Utledning {
  const sak = journal.find((h) => h.art === 'sak');
  if (sak?.art === 'sak') return SAKSTYPER[sak.sakstype].utled(journal, regler);
  const u = utledKravOmEndringsordre(journal, regler);
  return u.forstaatt
    ? ikkeForstaatt(journal, regler, [
        { hendelse: journal[0]?.id ?? '', grunn: 'journalen har ingen sak_opprettet' },
      ])
    : u;
}

/** Utledningen av journalen i lagret form, lest med kjernens leserformat og regelsett. */
export function utledJournal(journal: Journalrad[], kjerne: Kjerne): Utledning {
  return utled(lesJournal(journal, kjerne.leserformat), kjerne.regler);
}
