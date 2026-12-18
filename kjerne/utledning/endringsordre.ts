/**
 * Utledningen av en EO-sak (#2999). Saken har `sak_opprettet` med sakstypen `endringsordre` og
 * brevet med endringsordren fra byggherren, med postene og avslagene (EO-U49 punkt 1, 20, 21 og
 * 69). Totalentreprenørens svar og innleggene kommer i senere deler, så en annen hendelse gjør saken
 * ikke forstått (MM-U2). KOE-sporene er tomme, og ingen regel for en KOE-sak leser dem
 * (`forutsetninger` i `kommandoer/forutsetninger.ts`).
 */

import type { Regelsett } from '../regler/regelsett.ts';
import { ENDRINGSORDRE, type Domenehendelse, type Endringsordrepost } from '../typer.ts';
import type { Utledning } from './typer.ts';
import { ikkeForstaatt } from './utled.ts';

/** Hvorfor kjernen ikke forstår hendelsen i en EO-sak, eller `null`. */
function grunnen(h: Domenehendelse, i: number): string | null {
  if (i === 0)
    return h.art === 'sak' && h.sakstype === ENDRINGSORDRE
      ? null
      : 'EO-saken begynner ikke med sak_opprettet for en endringsordre';
  if (h.art === 'ukjent') return h.grunn;
  if (i > 1 || h.art !== 'dokument')
    return 'kjernen forstår bare endringsordren i en EO-sak, ennå ikke det som kommer etter';
  const d = h.dokument;
  return d.avsender === 'BH' &&
    d.utsagn[0]?.art === 'endringsordre' &&
    d.utsagn.slice(1).every((u) => u.art === 'post' || u.art === 'avslag') &&
    !d.krav.length &&
    !d.svar.length
    ? null
    : 'brevet i EO-saken er ikke endringsordren fra byggherren';
}

export function utledEndringsordre(journal: Domenehendelse[], regler: Regelsett): Utledning {
  const begrensninger = journal.flatMap((h, i) => {
    const grunn = grunnen(h, i);
    return grunn === null ? [] : [{ hendelse: h.id, grunn }];
  });
  if (!journal.length)
    begrensninger.push({ hendelse: '', grunn: 'journalen har ingen sak_opprettet' });
  const u = ikkeForstaatt(journal, regler, begrensninger);
  return begrensninger.length ? u : { ...u, forstaatt: true };
}

/** Postene i brevet med endringsordren i en EO-sak kjernen forstår (EO-U49 punkt 21). */
export function posteneIEndringsordren(u: Utledning): Endringsordrepost[] {
  if (!u.forstaatt) return [];
  return u.journal.flatMap((h) =>
    h.art === 'dokument'
      ? h.dokument.utsagn.filter((x): x is Endringsordrepost => x.art === 'post')
      : []
  );
}
