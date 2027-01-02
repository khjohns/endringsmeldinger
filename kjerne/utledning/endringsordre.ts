/**
 * Utledningen av en EO-sak (#2999). Saken har `sak_opprettet` med sakstypen `endringsordre` og
 * brevet med endringsordren fra byggherren, med postene og avslagene (EO-U49 punkt 1, 20, 21 og
 * 69). Etter brevet kan saken ha henvisningsrader fra KOE-er som bestrider utsagn i den (EO-U54,
 * #3175). Totalentreprenørens svar og innleggene kommer i senere deler, så en annen hendelse gjør
 * saken ikke forstått (MM-U2). KOE-sporene er tomme, og ingen regel for en KOE-sak leser dem
 * (`forutsetninger` i `kommandoer/forutsetninger.ts`).
 */

import { etterEndringsordren } from '../format/brevet.ts';
import { ENDRINGSORDRENS_ORD } from '../frosset/ordlyd.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import {
  ENDRINGSORDRE,
  KRAVSPOR,
  type BestridtUtsagn,
  type Dokument,
  type Domenehendelse,
  type Krav,
  type Kravet,
  type Utsagn,
} from '../typer.ts';
import { bestridtAvFristkravet, bestridtAvKravet } from './oppgjoeret.ts';
import type { Utledning } from './typer.ts';
import { ikkeForstaatt } from './utled.ts';

/** Brevet med endringsordren i EO-saken, eller `null` når saken ikke har det. */
export function endringsordrebrevet(journal: readonly Domenehendelse[]): Dokument | null {
  const h = journal[1];
  return h?.art === 'dokument' && h.dokument.utsagn[0]?.art === 'endringsordre' ? h.dokument : null;
}

/** En post eller et avslag i endringsordren. */
export type UtsagnIEndringsordren = Extract<Utsagn, { art: 'post' | 'avslag' }>;

/** Det utsagnet erstatter. Et avslag erstatter ingenting (EO-U73 ledd 1). */
export const erstatter = (x: UtsagnIEndringsordren): string[] =>
  x.art === 'post' ? (x.erstatter ?? []) : [];

/** Postene og avslagene i brevet med endringsordren, etter ID. */
export const utsagneneIEndringsordren = (d: Dokument): Map<string, UtsagnIEndringsordren> =>
  new Map(
    d.utsagn.flatMap((u) => (u.art === 'post' || u.art === 'avslag' ? [[u.id, u] as const] : []))
  );

/** Navnet posten har i brevet med endringsordren: V1, F2 (EO-U49 punkt 21). */
export function postensNavn(
  brevet: Iterable<UtsagnIEndringsordren>,
  post: Extract<UtsagnIEndringsordren, { art: 'post' }>
): string {
  const iSporet = [...brevet].filter((x) => x.art === 'post' && x.spor === post.spor);
  return ENDRINGSORDRENS_ORD.poster.navn(post.spor, iSporet.indexOf(post) + 1);
}

/**
 * Kravene og kravpostene i KOE-en en endringsordre tar stilling til (EO-U49 punkt 69): kravpostene
 * i vederlagskravet, og fristkravet, med de
 * bestridte utsagnene hvert krav står mot (EO-U75).
 */
export const gjeldendeKravene = (u: Utledning): Kravet[] =>
  KRAVSPOR.flatMap((n) => {
    const { gjeldendeKrav } = u.spor[n];
    return gjeldendeKrav ? kraveneIVersjonen(u, gjeldendeKrav) : [];
  });

/** Kravene i én versjon av kravet, med de bestridte utsagnene hvert av dem står mot (EO-U75). */
export function kraveneIVersjonen(u: Utledning, krav: Krav): Kravet[] {
  const kravene: Kravet[] = [];
  const utsagnene = u.bestridelsen?.utsagn ?? [];
  const legg = (kravet: Kravet, mot: readonly BestridtUtsagn[]) => {
    const bestridt = mot.map((b) => b.id);
    kravene.push({ ...kravet, ...(bestridt.length ? { bestrider: bestridt } : {}) });
  };
  if (krav.spor === 'vederlag') {
    for (const p of kravposterI(krav)) {
      const kravet: Kravet = {
        spor: 'vederlag',
        gjelder: p.id,
        ...(p.saerskilt ? { saerskilt: p.saerskilt } : {}),
        betegnelse: p.betegnelse,
      };
      legg(kravet, bestridtAvKravet(utsagnene, kravet, p.bestrider));
    }
  }
  if (krav.spor === 'frist')
    legg({ spor: 'frist', gjelder: krav.id }, bestridtAvFristkravet(utsagnene, krav));
  return kravene;
}

/** En KOE som bestrider utsagn i endringsordren, etter henvisningsraden i EO-saken (EO-U54). */
export interface BestridtI {
  sak: string;
  utsagn: string[];
}

/** KOE-ene som har bestridt utsagn i endringsordren, i rekkefølgen i journalen. */
export const bestridelseneIEndringsordren = (journal: readonly Domenehendelse[]): BestridtI[] =>
  journal.flatMap((h) =>
    h.art === 'henvisning' && h.henvisning.art === 'bestridt_i_krav_om_endringsordre'
      ? [
          {
            sak: h.henvisning.fraSak,
            utsagn: h.henvisning.utsagn ?? [],
          },
        ]
      : []
  );

/** KOE-ene endringsordren omfatter, og dem som har bestridt utsagn i den. Brevene i KOE-ene kan nevne dem. */
export function sakeneIEndringsordren(journal: readonly Domenehendelse[]): string[] {
  const utsagnet = endringsordrebrevet(journal)?.utsagn[0];
  return [
    ...new Set([
      ...(utsagnet?.art === 'endringsordre' ? utsagnet.omfatter : []),
      ...bestridelseneIEndringsordren(journal).map((b) => b.sak),
    ]),
  ];
}

/** Hvorfor kjernen ikke forstår hendelsen i en EO-sak, eller `null`. */
function grunnen(
  h: Domenehendelse,
  i: number,
  utsagnene: ReadonlyMap<string, UtsagnIEndringsordren>
): string | null {
  if (i === 0)
    return h.art === 'sak' && h.sakstype === ENDRINGSORDRE
      ? null
      : 'EO-saken begynner ikke med sak_opprettet for en endringsordre';
  if (h.art === 'ukjent') return h.grunn;
  if (i > 1) {
    if (h.art !== 'henvisning' || h.henvisning.art !== 'bestridt_i_krav_om_endringsordre')
      return 'kjernen forstår bare endringsordren og bestridelsene av den i en EO-sak, ennå ikke det andre som kommer etter';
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
  const brevet = endringsordrebrevet(journal);
  const utsagnene = brevet ? utsagneneIEndringsordren(brevet) : new Map();
  const begrensninger = journal.flatMap((h, i) => {
    const grunn = grunnen(h, i, utsagnene);
    return grunn === null ? [] : [{ hendelse: h.id, grunn }];
  });
  if (!journal.length)
    begrensninger.push({ hendelse: '', grunn: 'journalen har ingen sak_opprettet' });
  const u = ikkeForstaatt(journal, regler, begrensninger);
  return begrensninger.length ? u : { ...u, forstaatt: true };
}
