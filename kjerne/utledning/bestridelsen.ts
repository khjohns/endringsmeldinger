/**
 * Bestridelsen av utsagn i en endringsordre i en ny KOE (EO-U54–EO-U59, #3175): hvilke grupper
 * bestridelsen er opphevet i, hvilke bestridte utsagn som virker, og hvilke en ny endringsordre
 * har gjort opp. Alt leses av KOE-saken alene. Utsagnene og deres spor står i bestridelsen, frosset
 * da den ble sendt (`BestridtUtsagn`).
 */

import { innholdIVederlaget } from '../spor/vederlag/format.ts';
import type { Bestridelsesgruppe, BestridtUtsagn } from '../typer.ts';
import type { Utledning } from './typer.ts';

/** Gruppen det bestridte utsagnet hører til (EO-U49 punkt 23, EO-U59 regel 6). */
export const gruppen = (b: Pick<BestridtUtsagn, 'spor' | 'saerskilt'>): Bestridelsesgruppe =>
  b.spor === 'frist' ? 'frist' : b.saerskilt ? 'produktivitet' : 'vederlagsjustering';

/**
 * Gruppene der totalentreprenøren har trukket kravet (EO-U56, EO-U59 regel 6): sporet er trukket,
 * eller en tidligere versjon av vederlagskravet hadde kravposter eller den særskilte
 * vederlagsjusteringen, og den gjeldende har dem ikke. «Ingen krav» er ikke med i første versjon
 * (OV-U7).
 */
function trukkedeGrupper(u: Utledning): Set<Bestridelsesgruppe> {
  const trukket = new Set<Bestridelsesgruppe>();
  if (u.spor.frist.trukket) trukket.add('frist');
  const v = u.spor.vederlag;
  if (v.trukket) {
    trukket.add('vederlagsjustering');
    trukket.add('produktivitet');
    return trukket;
  }
  const versjonene = v.krav.map(innholdIVederlaget);
  const naa = v.gjeldendeKrav ? innholdIVederlaget(v.gjeldendeKrav) : null;
  if (naa && versjonene.some((i) => i.kravposter.length) && !naa.kravposter.length)
    trukket.add('vederlagsjustering');
  if (naa && versjonene.some((i) => i.saerskilt.produktivitet) && !naa.saerskilt.produktivitet)
    trukket.add('produktivitet');
  return trukket;
}

/**
 * Gruppene bestridelsen er opphevet i (EO-U56, EO-U59 regel 6): alle når totalentreprenøren har
 * trukket påberopelsen eller godtatt avslaget på forholdet, og ellers gruppene der kravet er
 * trukket.
 */
export function opphevedeGrupper(u: Utledning): Set<Bestridelsesgruppe> {
  if (u.spor.forhold.trukket || u.forholdAvvist)
    return new Set(['vederlagsjustering', 'produktivitet', 'frist']);
  return trukkedeGrupper(u);
}

/**
 * De bestridte utsagnene der bestridelsen ikke er opphevet. Når saken inngår i en ny endringsordre,
 * har den gjort dem opp (EO-U59 regel 6), og ingenting i saken kan endre dem etterpå (EO-U49
 * punkt 9 og 12).
 */
export function ikkeOpphevet(u: Utledning): BestridtUtsagn[] {
  if (!u.bestridelsen) return [];
  const opphevet = opphevedeGrupper(u);
  return u.bestridelsen.utsagn.filter((b) => !opphevet.has(gruppen(b)));
}

/** De bestridte utsagnene som virker: ikke opphevet, og ikke gjort opp av en ny endringsordre. */
export const virksommeBestridelser = (u: Utledning): BestridtUtsagn[] =>
  u.inngaarIEndringsordre ? [] : ikkeOpphevet(u);

/** De bestridte utsagnene en ny endringsordre har gjort opp, og som den derfor har erstattet. */
export const gjortOpp = (u: Utledning): BestridtUtsagn[] =>
  u.inngaarIEndringsordre ? ikkeOpphevet(u) : [];
