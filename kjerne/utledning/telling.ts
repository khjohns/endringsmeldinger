/**
 * Telleregelen for kjedene av KOE og endringsordre (EO-U59, EO-U60, #3175): summen av
 * endringsordrene, summen av kravene, linja for uenigheten om endringsordrene og antallet for
 * fristen, regnet over sakene i prosjektet. Dette er beregningsregler og avgjør ikke hva partene
 * rettslig har avtalt (EO-U59). Rapporten (#3098) leser dem.
 */

import { beloep, type Oere } from '../regler/beloep.ts';
import {
  fasteBeloepIKravet,
  kravposterI,
  krevdIKravposten,
  produktivitetspostI,
} from '../spor/vederlag/format.ts';
import { ENDRINGSORDRE, type Bestridelsesgruppe, type Domenehendelse } from '../typer.ts';
import { gruppen, virksommeBestridelser } from './bestridelsen.ts';
import {
  endringsordrebrevet,
  erFradrag,
  utsagneneIEndringsordren,
  type UtsagnIEndringsordren,
} from './endringsordre.ts';
import type { Utledning } from './typer.ts';

type PostIEndringsordren = Extract<UtsagnIEndringsordren, { art: 'post' }>;
type Vederlagspost = Extract<PostIEndringsordren, { spor: 'vederlag' }>;

/** En sak i prosjektet, lest og utledet. */
export interface SakITellingen {
  sakId: string;
  lest: readonly Domenehendelse[];
  u: Utledning;
}

/** En endringsordre i telleregelen. */
export interface EndringsordrenITellingen {
  sak: string;
  /** Postene og avslagene som ikke er erstattet (EO-U59 regel 1). */
  blad: string[];
  /** Det som erstatter hvert utsagn som er erstattet, etter ID-en (EO-U59 regel 8). */
  erstattetAv: Record<string, string[]>;
  /** Med i summen av endringsordrene (EO-U59 regel 2 og 7, MM-U76), eller står for seg. */
  medISummen: boolean;
  /** Det endringsordren teller i summen: postene om vederlag som ikke er erstattet, i øre. */
  telles: Oere;
  /** Minst én post om fristen som ikke er erstattet, gir flere enn 0 dager (EO-U59 regel 5). */
  girFristforlengelse: boolean;
}

/** En KOE som bestrider utsagn i en endringsordre, og står for seg (EO-U59 regel 3 og 4). */
export interface BestridendeKoe {
  sak: string;
  /** De bestridte utsagnene som virker. */
  bestridt: string[];
  /** Differansen i øre for hver vederlagsgruppe der den kan regnes. */
  differanse: Partial<Record<Bestridelsesgruppe, Oere>>;
  /** Differansen kan ikke regnes for minst én gruppe. */
  kanIkkeRegnes: boolean;
  /** KOE-en har et fristkrav som står. */
  fristkrav: boolean;
}

export interface Tellingen {
  /** EO-U59 regel 2: i øre. */
  summenAvEndringsordrene: Oere;
  endringsordrene: EndringsordrenITellingen[];
  /** MM-U45 punkt 5 og 6, EO-U59 regel 3: kravene med fast beløp i KOE-ene som ikke bestrider, i øre. */
  summenAvKravene: Oere;
  /** KOE-ene som ikke bestrider, med et krav uten fast beløp (MM-U45 punkt 2). */
  kravUtenBeloep: string[];
  /** EO-U59 regel 4. */
  uenigheten: { sum: Oere; kanIkkeRegnes: number };
  bestridende: BestridendeKoe[];
  /** EO-U59 regel 5: antallet fristkrav i KOE-ene som ikke bestrider, og antallet endringsordrer. */
  fristen: { krav: number; endringsordrer: number };
}

const harBeloep = (p: PostIEndringsordren): p is Vederlagspost & { beloep: number } =>
  p.spor === 'vederlag' && p.beloep !== undefined;

const oere = (p: { beloep?: number }): Oere => beloep(p.beloep)!;

/** En post eller et avslag i gruppen for tillegget: det som erstatter, eller det som er erstattet. */
export type IGruppenForTillegget =
  | { art: 'avslag' }
  | {
      art: 'post';
      spor: 'vederlag' | 'frist';
      oppgjoersform?: string;
      justert?: true;
      beloep?: number;
    };

/**
 * Tillegget for gruppen i øre etter EO-U61, eller `null` når det ikke regnes. Gruppen er postene og
 * avslagene som erstatter, og utsagnene de erstatter, med grupper som overlapper slått sammen. Hver
 * post i gruppen er om vederlag og har samlet beløp og samme oppgjørsform, og et avslag teller som
 * 0 kr. `sammeOmfang` er at postene som erstatter, bare gjelder kravpostene i KOE-ene som bestrider
 * (EO-U57).
 */
export function tilleggetForGruppen(
  nye: readonly IGruppenForTillegget[],
  erstattede: readonly IGruppenForTillegget[],
  sammeOmfang: boolean
): Oere | null {
  if (!sammeOmfang || !erstattede.length || !nye.some((x) => x.art === 'post')) return null;
  const poster = [...nye, ...erstattede].flatMap((x) => (x.art === 'post' ? [x] : []));
  const [forste] = poster;
  for (const p of poster)
    if (
      p.spor !== 'vederlag' ||
      p.beloep === undefined ||
      p.oppgjoersform !== forste.oppgjoersform ||
      Boolean(p.justert) !== Boolean(forste.justert)
    )
      return null;
  const sum = (xs: readonly IGruppenForTillegget[]) =>
    xs.reduce((s, x) => s + (x.art === 'post' ? oere(x) : 0n), 0n);
  return sum(nye) - sum(erstattede);
}

/** Postene om vederlag i hver gruppe, med fast beløp, eller `null` når en mangler det. */
function kravetIGruppen(u: Utledning, g: Bestridelsesgruppe): Oere | null {
  const krav = u.spor.vederlag.gjeldendeKrav;
  if (!krav || u.spor.vederlag.trukket || g === 'frist') return null;
  if (g === 'produktivitet') {
    const p = produktivitetspostI(krav);
    return p && p.oppgjoersform === 'tilbud' ? beloep(p.beloep) : null;
  }
  const poster = kravposterI(krav);
  if (!poster.length) return null;
  let sum = 0n;
  for (const p of poster) {
    const b = krevdIKravposten(krav, p);
    if (b === null) return null;
    sum += b;
  }
  return sum;
}

/** Saken teller i summene: forstått, ikke avsluttet av totalentreprenøren og ikke gjort opp (MM-U45 punkt 8, 11). */
const staar = (u: Utledning): boolean =>
  u.forstaatt && !u.forholdAvvist && !u.spor.forhold.trukket && u.inngaarIEndringsordre === null;

/** Telleregelen over sakene i prosjektet (EO-U59). */
export function telling(saker: readonly SakITellingen[]): Tellingen {
  const erEoSak = (s: SakITellingen) =>
    s.lest.some((h) => h.art === 'sak' && h.sakstype === ENDRINGSORDRE);
  const eoSaker = saker.filter((s) => s.u.forstaatt && erEoSak(s));
  // EO-U59 regel 1: hvert utsagn og det som erstatter det, i alle endringsordrene.
  const brevene = eoSaker.flatMap((s) => {
    const brevet = endringsordrebrevet(s.lest);
    return brevet ? [{ sak: s.sakId, utsagn: utsagneneIEndringsordren(brevet) }] : [];
  });
  const erstattetAv = new Map<string, string[]>();
  const alle = new Map<string, UtsagnIEndringsordren>();
  const eoFor = new Map<string, string>();
  for (const b of brevene)
    for (const [id, x] of b.utsagn) {
      alle.set(id, x);
      eoFor.set(id, b.sak);
      for (const e of x.erstatter ?? []) {
        const av = erstattetAv.get(e);
        if (av) av.push(id);
        else erstattetAv.set(e, [id]);
      }
    }
  const erBlad = (id: string) => !erstattetAv.has(id);

  const endringsordrene: EndringsordrenITellingen[] = brevene.map(({ sak, utsagn }) => {
    const blad = [...utsagn.keys()].filter(erBlad);
    const bladposter = blad
      .map((id) => utsagn.get(id)!)
      .filter((x): x is PostIEndringsordren => x.art === 'post');
    const vederlag = bladposter.filter((p) => p.spor === 'vederlag');
    // EO-U59 regel 2 (BM-2 A, MM-U76): en post om vederlag uten samlet beløp gjør at endringsordren
    // står for seg. Regel 7 (BM-5 B): et fradrag med beløp som er erstattet av et fradrag uten beløp
    // som ikke er erstattet, gjør det også.
    const fradragUtenBeloep = [...utsagn.values()].some(
      (x) =>
        x.art === 'post' &&
        harBeloep(x) &&
        erFradrag(x) &&
        (erstattetAv.get(x.id) ?? []).some((e) => {
          const ny = alle.get(e);
          return ny?.art === 'post' && erFradrag(ny) && !harBeloep(ny) && erBlad(e);
        })
    );
    const medISummen = vederlag.every(harBeloep) && !fradragUtenBeloep;
    return {
      sak,
      blad,
      erstattetAv: Object.fromEntries(
        [...utsagn.keys()].flatMap((id) => (erBlad(id) ? [] : [[id, erstattetAv.get(id)!]]))
      ),
      medISummen,
      telles: medISummen ? vederlag.reduce((sum, p) => sum + oere(p), 0n) : 0n,
      girFristforlengelse: bladposter.some(
        (p) => p.spor === 'frist' && p.frister.some((f) => f.dager > 0)
      ),
    };
  });
  const iSummen = new Set(endringsordrene.filter((e) => e.medISummen).map((e) => e.sak));

  let summenAvKravene = 0n;
  const kravUtenBeloep: string[] = [];
  let fristkrav = 0;
  const bestridende: BestridendeKoe[] = [];
  for (const s of saker) {
    const u = s.u;
    if (!staar(u) || erEoSak(s)) continue;
    const vederlag = u.spor.vederlag.gjeldendeKrav;
    const vederlagStaar = vederlag !== null && !u.spor.vederlag.trukket;
    const fristStaar = u.spor.frist.gjeldendeKrav !== null && !u.spor.frist.trukket;
    if (!u.bestridelsen) {
      if (vederlagStaar) {
        const { sum } = fasteBeloepIKravet(vederlag);
        if (sum === null) kravUtenBeloep.push(s.sakId);
        else summenAvKravene += sum;
      }
      if (fristStaar) fristkrav += 1;
      continue;
    }
    // EO-U59 regel 3 og 4: KOE-en står for seg, og differansen regnes per vederlagsgruppe.
    const virker = virksommeBestridelser(u);
    const differanse: Partial<Record<Bestridelsesgruppe, Oere>> = {};
    let kanIkkeRegnes = false;
    for (const g of ['vederlagsjustering', 'produktivitet'] as const) {
      const iGruppen = virker.filter((b) => gruppen(b) === g);
      if (!iGruppen.length) continue;
      const kravet = vederlagStaar ? kravetIGruppen(u, g) : null;
      let bestridt = 0n;
      let regnes = kravet !== null;
      for (const b of iGruppen) {
        const x = alle.get(b.id);
        if (!x || !iSummen.has(eoFor.get(b.id)!)) regnes = false;
        else if (x.art === 'post') {
          if (!harBeloep(x)) regnes = false;
          // Et krav mot et fradrag teller med hele beløpet (EO-U58).
          else if (!erFradrag(x)) bestridt += oere(x);
        }
      }
      if (regnes) differanse[g] = kravet! - bestridt;
      else kanIkkeRegnes = true;
    }
    bestridende.push({
      sak: s.sakId,
      bestridt: virker.map((b) => b.id),
      differanse,
      kanIkkeRegnes,
      fristkrav: fristStaar,
    });
  }
  return {
    summenAvEndringsordrene: endringsordrene.reduce((sum, e) => sum + e.telles, 0n),
    endringsordrene,
    summenAvKravene,
    kravUtenBeloep,
    uenigheten: {
      sum: bestridende.reduce(
        (sum, b) => sum + Object.values(b.differanse).reduce((x, d) => x + d, 0n),
        0n
      ),
      kanIkkeRegnes: bestridende.filter((b) => b.kanIkkeRegnes).length,
    },
    bestridende,
    fristen: {
      krav: fristkrav,
      endringsordrer: endringsordrene.filter((e) => e.girFristforlengelse).length,
    },
  };
}
