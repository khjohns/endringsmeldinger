/**
 * Utledningen av en EO-sak (#2999). Saken har `sak_opprettet` med sakstypen `endringsordre` og
 * brevet med endringsordren fra byggherren, med postene og avslagene (EO-U49 punkt 1, 20, 21 og
 * 69). Etter brevet kan saken ha henvisningsrader fra KOE-er som bestrider utsagn i den (EO-U54,
 * #3175). Totalentreprenørens svar og innleggene kommer i senere deler, så en annen hendelse gjør
 * saken ikke forstått (MM-U2). KOE-sporene er tomme, og ingen regel for en KOE-sak leser dem
 * (`forutsetninger` i `kommandoer/forutsetninger.ts`).
 */

import { etterEndringsordren } from '../format/brevet.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import { ENDRINGSORDRE, type Dokument, type Domenehendelse, type Utsagn } from '../typer.ts';
import type { Utledning } from './typer.ts';
import { ikkeForstaatt } from './utled.ts';

/** Brevet med endringsordren i EO-saken, eller `null` når saken ikke har det. */
export function endringsordrebrevet(journal: readonly Domenehendelse[]): Dokument | null {
  const h = journal[1];
  return h?.art === 'dokument' && h.dokument.utsagn[0]?.art === 'endringsordre' ? h.dokument : null;
}

/** En post eller et avslag i endringsordren. */
export type UtsagnIEndringsordren = Extract<Utsagn, { art: 'post' | 'avslag' }>;

/** Postene og avslagene i brevet med endringsordren, etter ID. */
export const utsagneneIEndringsordren = (d: Dokument): Map<string, UtsagnIEndringsordren> =>
  new Map(
    d.utsagn.flatMap((u) => (u.art === 'post' || u.art === 'avslag' ? [[u.id, u] as const] : []))
  );

/** En KOE som bestrider utsagn i endringsordren, etter henvisningsraden i EO-saken (EO-U54). */
export interface BestridtI {
  sak: string;
  hendelse: string;
  utsagn: string[];
}

/** KOE-ene som har bestridt utsagn i endringsordren, i rekkefølgen i journalen. */
export const bestridelseneIEndringsordren = (journal: readonly Domenehendelse[]): BestridtI[] =>
  journal.flatMap((h) =>
    h.art === 'henvisning' && h.henvisning.art === 'bestridt_i_krav_om_endringsordre'
      ? [
          {
            sak: h.henvisning.fraSak,
            hendelse: h.henvisning.fraHendelse,
            utsagn: h.henvisning.utsagn ?? [],
          },
        ]
      : []
  );

/** Hvorfor kjernen ikke forstår hendelsen i en EO-sak, eller `null`. */
function grunnen(h: Domenehendelse, i: number, journal: readonly Domenehendelse[]): string | null {
  if (i === 0)
    return h.art === 'sak' && h.sakstype === ENDRINGSORDRE
      ? null
      : 'EO-saken begynner ikke med sak_opprettet for en endringsordre';
  if (h.art === 'ukjent') return h.grunn;
  if (i > 1) {
    const brevet = endringsordrebrevet(journal);
    if (h.art !== 'henvisning' || h.henvisning.art !== 'bestridt_i_krav_om_endringsordre')
      return 'kjernen forstår bare endringsordren og bestridelsene av den i en EO-sak, ennå ikke det andre som kommer etter';
    const utsagnene = brevet ? utsagneneIEndringsordren(brevet) : new Map();
    return (h.henvisning.utsagn ?? []).every((id) => utsagnene.has(id))
      ? null
      : 'bestridelsen gjelder et utsagn som ikke er en post eller et avslag i endringsordren';
  }
  if (h.art !== 'dokument')
    return 'den andre hendelsen i EO-saken er ikke brevet med endringsordren';
  const d = h.dokument;
  return d.avsender === 'BH' &&
    d.utsagn[0]?.art === 'endringsordre' &&
    d.utsagn.slice(1).every((u) => etterEndringsordren(u.art)) &&
    !d.krav.length &&
    !d.svar.length
    ? null
    : 'brevet i EO-saken er ikke endringsordren fra byggherren';
}

export function utledEndringsordre(journal: Domenehendelse[], regler: Regelsett): Utledning {
  const begrensninger = journal.flatMap((h, i) => {
    const grunn = grunnen(h, i, journal);
    return grunn === null ? [] : [{ hendelse: h.id, grunn }];
  });
  if (!journal.length)
    begrensninger.push({ hendelse: '', grunn: 'journalen har ingen sak_opprettet' });
  const u = ikkeForstaatt(journal, regler, begrensninger);
  return begrensninger.length ? u : { ...u, forstaatt: true };
}
