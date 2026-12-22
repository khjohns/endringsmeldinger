/**
 * Telleregelen for kjedene av KOE og endringsordre (EO-U59, EO-U60, EO-U64, #3175): summen av
 * endringsordrene, summen av kravene, linja for uenigheten om endringsordrene og antallet for
 * fristen, regnet over sakene i prosjektet. Dette er beregningsregler og avgjør ikke hva partene
 * rettslig har avtalt (EO-U59). Rapporten (#3098) leser dem.
 */

import { beloep, type Oere } from '../regler/beloep.ts';
import {
  fasteBeloepIKravet,
  kravposterI,
  krevdIKravposten,
  krevdProduktivitet,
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
  /** Det endringsordren teller i summen: beløpene i `postene.medBeloep`, i øre. */
  telles: Oere;
  /** Postene om vederlag som ikke er erstattet (EO-U64). */
  postene: { medBeloep: string[]; utenBeloep: string[]; fradragUtenBeloep: string[] };
  /** Minst én post om fristen som ikke er erstattet, gir flere enn 0 dager (EO-U59 regel 5). */
  girFristforlengelse: boolean;
}

/**
 * Differansen mellom kravpostene og de bestridte utsagnene de står mot (EO-U59 regel 4). Lista i
 * `BestridendeKoe` har ett element per vederlagsgruppe (#3213).
 */
export interface Differansen {
  /** De bestridte postene og avslagene. */
  bestridt: string[];
  /** Kravpostene, eller vederlagskravet med `saerskilt` for den særskilte vederlagsjusteringen. */
  kravposter: { gjelder: string; saerskilt?: 'produktivitet' }[];
  /** I øre, eller `null` når differansen ikke kan regnes. */
  beloep: Oere | null;
}

/** En KOE som bestrider utsagn i en endringsordre, og står for seg (EO-U59 regel 3 og 4). */
export interface BestridendeKoe {
  sak: string;
  /** De bestridte utsagnene som virker. */
  bestridt: string[];
  differansene: Differansen[];
  /** KOE-en har et fristkrav som står. */
  fristkrav: boolean;
}

export interface Tellingen {
  /** EO-U59 regel 2 og EO-U64: i øre. */
  summenAvEndringsordrene: Oere;
  /** EO-U64: antallet poster om vederlag uten beløp, og antallet fradrag uten beløp for seg. */
  posterUtenBeloep: number;
  fradragUtenBeloep: number;
  endringsordrene: EndringsordrenITellingen[];
  /** MM-U45 punkt 5 og 6, EO-U59 regel 3: kravene med fast beløp i KOE-ene som ikke bestrider, i øre. */
  summenAvKravene: Oere;
  /** KOE-ene som ikke bestrider, med et krav uten fast beløp (MM-U45 punkt 2). */
  kravUtenBeloep: string[];
  /** Kravpostene uten fast beløp i de samme KOE-ene, også når kravet har et fast beløp i tillegg. */
  kravposterUtenBeloep: number;
  /** EO-U59 regel 4: summen av differansene, og antallet KOE-er med en som ikke kan regnes. */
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

/** En kravpost i en vederlagsgruppe, med det krevde beløpet i øre, eller `null` uten fast beløp. */
interface KrevdPost {
  post: Differansen['kravposter'][number];
  krevd: Oere | null;
}

/** Kravpostene i gruppen i det gjeldende vederlagskravet. */
function kravetIGruppen(u: Utledning, g: Exclude<Bestridelsesgruppe, 'frist'>): KrevdPost[] {
  const krav = u.spor.vederlag.gjeldendeKrav;
  if (!krav || u.spor.vederlag.trukket) return [];
  if (g === 'produktivitet')
    return produktivitetspostI(krav)
      ? [
          {
            post: { gjelder: krav.id, saerskilt: 'produktivitet' },
            krevd: krevdProduktivitet(krav),
          },
        ]
      : [];
  return kravposterI(krav).map((p) => ({
    post: { gjelder: p.id },
    krevd: krevdIKravposten(krav, p),
  }));
}

/** Differansen mellom kravpostene og utsagnene de bestrider, etter EO-U59 regel 4 og EO-U64. */
function differansen(
  kravposter: readonly KrevdPost[],
  bestridt: readonly string[],
  alle: ReadonlyMap<string, UtsagnIEndringsordren>
): Differansen {
  let sum: Oere | null = kravposter.length ? 0n : null;
  for (const { krevd } of kravposter) sum = sum === null || krevd === null ? null : sum + krevd;
  for (const id of bestridt) {
    const x = alle.get(id);
    if (sum === null || !x || (x.art === 'post' && !harBeloep(x))) sum = null;
    // Et avslag teller som 0 kr, og et krav mot et fradrag teller med hele beløpet (EO-U58).
    else if (x.art === 'post' && !erFradrag(x)) sum -= oere(x);
  }
  return {
    bestridt: [...bestridt],
    kravposter: kravposter.map((k) => k.post),
    beloep: sum,
  };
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
  for (const b of brevene)
    for (const [id, x] of b.utsagn) {
      alle.set(id, x);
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
    const medBeloep = vederlag.filter(harBeloep);
    const utenBeloep = vederlag.filter((p) => !harBeloep(p));
    const ider = (poster: readonly PostIEndringsordren[]) => poster.map((p) => p.id);
    return {
      sak,
      blad,
      erstattetAv: Object.fromEntries(
        [...utsagn.keys()].flatMap((id) => (erBlad(id) ? [] : [[id, erstattetAv.get(id)!]]))
      ),
      telles: medBeloep.reduce((sum, p) => sum + oere(p), 0n),
      postene: {
        medBeloep: ider(medBeloep),
        utenBeloep: ider(utenBeloep.filter((p) => !erFradrag(p))),
        fradragUtenBeloep: ider(utenBeloep.filter(erFradrag)),
      },
      girFristforlengelse: bladposter.some(
        (p) => p.spor === 'frist' && p.frister.some((f) => f.dager > 0)
      ),
    };
  });

  let summenAvKravene = 0n;
  const kravUtenBeloep: string[] = [];
  let kravposterUtenBeloep = 0;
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
        const { sum, utenFastBeloep } = fasteBeloepIKravet(vederlag);
        kravposterUtenBeloep += utenFastBeloep;
        if (sum === null) kravUtenBeloep.push(s.sakId);
        else summenAvKravene += sum;
      }
      if (fristStaar) fristkrav += 1;
      continue;
    }
    // EO-U59 regel 3 og 4: KOE-en står for seg så lenge en bestridelse virker, og differansen
    // regnes per vederlagsgruppe.
    const virker = virksommeBestridelser(u);
    if (!virker.length) continue;
    bestridende.push({
      sak: s.sakId,
      bestridt: virker.map((b) => b.id),
      differansene: (['vederlagsjustering', 'produktivitet'] as const).flatMap((g) => {
        const iGruppen = virker.filter((b) => gruppen(b) === g).map((b) => b.id);
        return iGruppen.length ? [differansen(kravetIGruppen(u, g), iGruppen, alle)] : [];
      }),
      fristkrav: fristStaar,
    });
  }
  const antallet = (hvilke: 'utenBeloep' | 'fradragUtenBeloep') =>
    endringsordrene.reduce((n, e) => n + e.postene[hvilke].length, 0);
  return {
    summenAvEndringsordrene: endringsordrene.reduce((sum, e) => sum + e.telles, 0n),
    posterUtenBeloep: antallet('utenBeloep'),
    fradragUtenBeloep: antallet('fradragUtenBeloep'),
    endringsordrene,
    summenAvKravene,
    kravUtenBeloep,
    kravposterUtenBeloep,
    uenigheten: {
      sum: bestridende
        .flatMap((b) => b.differansene)
        .reduce((sum, d) => sum + (d.beloep ?? 0n), 0n),
      kanIkkeRegnes: bestridende.filter((b) => b.differansene.some((d) => d.beloep === null))
        .length,
    },
    bestridende,
    fristen: {
      krav: fristkrav,
      endringsordrer: endringsordrene.filter((e) => e.girFristforlengelse).length,
    },
  };
}
