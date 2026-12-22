/**
 * Telleregelen for kjedene av KOE og endringsordre (EO-U59, EO-U60, EO-U64, #3175): summen av
 * endringsordrene, summen av kravene, linja for uenigheten om endringsordrene og antallet for
 * fristen, regnet over sakene i prosjektet. Dette er beregningsregler og avgjør ikke hva partene
 * rettslig har avtalt (EO-U59). Rapporten (#3098) leser dem.
 */

import { beloep, tilTall, type Oere } from '../regler/beloep.ts';
import {
  fasteBeloepIKravet,
  kravposterI,
  krevdIKravposten,
  krevdProduktivitet,
  produktivitetspostI,
} from '../spor/vederlag/format.ts';
import {
  ENDRINGSORDRE,
  type Bestridelsesgruppe,
  type Domenehendelse,
  type Kravspor,
} from '../typer.ts';
import { gjortOpp, gruppen, virksommeBestridelser } from './bestridelsen.ts';
import {
  endringsordrebrevet,
  erFradrag,
  gjeldendeKravene,
  utsagneneIEndringsordren,
  type UtsagnIEndringsordren,
} from './endringsordre.ts';
import { harVarsel } from './predikater.ts';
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
  /** Overslagene i `postene.utenBeloep` (EO-U49 punkt 24), i øre. */
  overslagene: Oere[];
  /** Tilleggene (EO-U61), etter ID-en til posten eller avslaget tillegget står ved. */
  tilleggene: Map<string, TilleggetIGruppen>;
  /** Minst én post om fristen som ikke er erstattet, gir flere enn 0 dager (EO-U59 regel 5). */
  girFristforlengelse: boolean;
}

/**
 * Differansen mellom kravpostene og de bestridte utsagnene de står mot (EO-U59 regel 4). Lista i
 * `KoenITellingen` har ett element per vederlagsgruppe (#3213).
 */
export interface Differansen {
  /** De bestridte postene og avslagene. */
  bestridt: string[];
  /** Kravpostene, eller vederlagskravet med `saerskilt` for den særskilte vederlagsjusteringen. */
  kravposter: { gjelder: string; saerskilt?: 'produktivitet' }[];
  /** Kravet i gruppen i øre, eller `null` når en kravpost er uten fast beløp eller kravet mangler. */
  krevd: Oere | null;
  /**
   * Det som trekkes fra kravet, i øre: beløpene i de bestridte postene. Et avslag og et fradrag
   * teller som 0 kr (EO-U58). `null` når en bestridt post er uten beløp.
   */
  iEndringsordren: Oere | null;
  /** Kravet minus det som trekkes fra, i øre, eller `null` når differansen ikke kan regnes. */
  beloep: Oere | null;
}

/**
 * Hvordan sporet i en KOE teller. `krevd`, `uten_beloep` og `varslet` telles, og et krav som
 * bestrider, står for seg. De andre er ikke med i summene.
 */
export type Stilling =
  | 'krevd'
  | 'uten_beloep'
  | 'varslet'
  | 'bestrider'
  | 'inngaar_i_endringsordre'
  | 'trukket'
  | 'paaberopelsen_trukket'
  | 'avslaget_paa_forholdet_godtatt'
  | 'ikke_krevd';

/** En KOE i telleregelen. */
export interface KoenITellingen {
  sak: string;
  vederlag: Stilling;
  /** Aldri `uten_beloep`. */
  frist: Stilling;
  /** Det KOE-en teller i summen av kravene: de faste beløpene i kravet, i øre. */
  telles: Oere;
  /** Kravpostene uten fast beløp når kravet telles, også når det har et fast beløp i tillegg. */
  kravposterUtenBeloep: number;
  /** De bestridte utsagnene som virker, når KOE-en står for seg (EO-U59 regel 3 og 4). */
  bestridelse: {
    bestridt: string[];
    differansene: Differansen[];
    /** KOE-en har et fristkrav som står. */
    fristkrav: boolean;
  } | null;
}

/** Summene og antallene for prosjektet, eller for en del av KOE-ene og endringsordrene. */
export interface Summene {
  /** EO-U59 regel 2 og EO-U64: i øre. */
  summenAvEndringsordrene: Oere;
  /**
   * EO-U64: antallet poster om vederlag med beløp og endringsordrene de står i, antallet uten beløp,
   * og antallet fradrag uten beløp for seg.
   */
  posterMedBeloep: number;
  endringsordrerMedBeloep: number;
  posterUtenBeloep: number;
  fradragUtenBeloep: number;
  /** Overslagene i postene uten beløp, som ikke er med i summene (EO-U49 punkt 24). */
  overslagene: { sum: Oere; poster: number };
  /** MM-U45 punkt 5 og 6, EO-U59 regel 3: kravene med fast beløp i KOE-ene som ikke bestrider, i øre. */
  summenAvKravene: Oere;
  /** De samme KOE-ene: antallet krav med et fast beløp, og antallet uten (MM-U45 punkt 2). */
  kravMedBeloep: number;
  kravUtenBeloep: number;
  kravposterUtenBeloep: number;
  /** MM-U45 punkt 2: antallet varsler uten krav i KOE-ene som ikke bestrider. */
  varsler: { vederlag: number; frist: number };
  /**
   * EO-U59 regel 4: summen av differansene, og antallet KOE-er med en som er regnet, og med en som
   * ikke kan regnes. En KOE som bestrider i begge vederlagsgruppene, kan være med i begge antallene.
   * `bestrider` er antallet KOE-er som bestrider et utsagn om vederlag.
   */
  uenigheten: { sum: Oere; regnet: number; kanIkkeRegnes: number; bestrider: number };
  /**
   * EO-U59 regel 5: antallet fristkrav i KOE-ene som ikke bestrider, i KOE-ene som bestrider, og
   * antallet endringsordrer som gir fristforlengelse.
   */
  fristen: { krav: number; bestrider: number; endringsordrer: number };
}

export interface Tellingen extends Summene {
  /** KOE-ene kjernen forstår, og endringsordrene, i rekkefølgen sakene kom i. */
  koene: KoenITellingen[];
  endringsordrene: EndringsordrenITellingen[];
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

type Tilleggsregnestykket = Pick<TilleggetIGruppen, 'nye' | 'erstattede' | 'tillegg'>;

const UTEN_TILLEGG: Tilleggsregnestykket = { nye: null, erstattede: null, tillegg: null };

/**
 * Tillegget for gruppen etter EO-U61, eller `UTEN_TILLEGG` når det ikke regnes. Gruppen er postene og
 * avslagene som erstatter, og utsagnene de erstatter, med grupper som overlapper slått sammen. Hver
 * post i gruppen er om vederlag og har samlet beløp og samme oppgjørsform, og et avslag teller som
 * 0 kr. `sammeOmfang` er at postene som erstatter, bare gjelder kravpostene i KOE-ene som bestrider
 * (EO-U57).
 */
function tilleggetForGruppen(
  nye: readonly IGruppenForTillegget[],
  erstattede: readonly IGruppenForTillegget[],
  sammeOmfang: boolean
): Tilleggsregnestykket {
  if (!sammeOmfang || !erstattede.length) return UTEN_TILLEGG;
  const poster = [...nye, ...erstattede].flatMap((x) => (x.art === 'post' ? [x] : []));
  const [forste] = poster;
  for (const p of poster)
    if (
      p.spor !== 'vederlag' ||
      p.beloep === undefined ||
      p.oppgjoersform !== forste.oppgjoersform ||
      Boolean(p.justert) !== Boolean(forste.justert)
    )
      return UTEN_TILLEGG;
  const sum = (xs: readonly IGruppenForTillegget[]) =>
    xs.reduce((s, x) => s + (x.art === 'post' ? oere(x) : 0n), 0n);
  const [avDeNye, avDeErstattede] = [sum(nye), sum(erstattede)];
  return { nye: avDeNye, erstattede: avDeErstattede, tillegg: avDeNye - avDeErstattede };
}

/** En post eller et avslag i endringsordren, med det det gjelder og det det erstatter. */
export type NyttUtsagn = IGruppenForTillegget & {
  gjelder: string | readonly string[];
  erstatter?: readonly string[];
};

/** Tillegget for en gruppe (EO-U61): de erstattede utsagnene og antallet som erstatter dem. */
export interface TilleggetIGruppen {
  /** I øre, eller `null` når tillegget ikke kan regnes. */
  tillegg: Oere | null;
  /** Summen av postene og avslagene som erstatter, i øre, eller `null` som for `tillegg`. */
  nye: Oere | null;
  /** Summen av postene og avslagene som er erstattet, i øre, eller `null` som for `tillegg`. */
  erstattede: Oere | null;
  erstattet: string[];
  antallNye: number;
}

/** Utsagnet svarer på minst ett krav, og bare på krav i `kravene` (EO-U57). */
function gjelderBare(kravene: ReadonlySet<string>, { gjelder }: NyttUtsagn): boolean {
  const ider = [gjelder].flat();
  return ider.length > 0 && ider.every((k) => kravene.has(k));
}

/** De bestridte utsagnene etter ID-en, med kravene og kravpostene i KOE-en som bestred dem. */
type Bestridt = ReadonlyMap<string, { utsagn: IGruppenForTillegget; kravene: readonly string[] }>;

/**
 * Tilleggene i endringsordren etter EO-U61, etter plassen til utsagnet tillegget står ved: den siste
 * posten i gruppen, eller det siste avslaget når bare avslag erstatter en post om vederlag (EO-U59
 * regel 8). Utsagnene som erstatter, og det de erstatter, står i grupper, og grupper som overlapper,
 * slås sammen.
 */
export function tilleggeneIEndringsordren(
  nye: readonly NyttUtsagn[],
  bestridt: Bestridt
): Map<number, TilleggetIGruppen> {
  const grupper: { nye: number[]; erstattet: Set<string> }[] = [];
  nye.forEach(({ erstatter = [] }, i) => {
    if (!erstatter.length) return;
    const treff = grupper.filter((g) => erstatter.some((id) => g.erstattet.has(id)));
    for (const g of treff) grupper.splice(grupper.indexOf(g), 1);
    grupper.push({
      nye: [...treff.flatMap((g) => g.nye), i].sort((a, b) => a - b),
      erstattet: new Set([...treff.flatMap((g) => [...g.erstattet]), ...erstatter]),
    });
  });
  const tilleggene = new Map<number, TilleggetIGruppen>();
  for (const g of grupper) {
    const erstattede = [...g.erstattet].flatMap((id) => bestridt.get(id) ?? []);
    const erstatterVederlag = erstattede.some(
      ({ utsagn: x }) => x.art === 'post' && x.spor === 'vederlag'
    );
    const siste =
      g.nye.filter((i) => nye[i].art === 'post').at(-1) ??
      (erstatterVederlag ? g.nye.at(-1) : undefined);
    if (siste === undefined) continue;
    const kravene = new Set(erstattede.flatMap((e) => e.kravene));
    const utsagnene = g.nye.map((i) => nye[i]);
    tilleggene.set(siste, {
      ...(erstattede.length === g.erstattet.size
        ? tilleggetForGruppen(
            utsagnene,
            erstattede.map((e) => e.utsagn),
            utsagnene.every((x) => x.art === 'avslag' || gjelderBare(kravene, x))
          )
        : UTEN_TILLEGG),
      erstattet: [...g.erstattet],
      antallNye: g.nye.length,
    });
  }
  return tilleggene;
}

/** Det KOE-ene bestred før en endringsordre gjorde det opp, etter saken til endringsordren. */
function bestridelseneGjortOpp(
  koene: readonly SakITellingen[],
  alle: ReadonlyMap<string, UtsagnIEndringsordren>
): Map<string, Bestridt> {
  const etterSak = new Map<
    string,
    [string, { utsagn: UtsagnIEndringsordren; kravene: string[] }][]
  >();
  for (const { u } of koene) {
    const eo = u.inngaarIEndringsordre?.sak;
    if (!eo) continue;
    const kravene = gjeldendeKravene(u).map((k) => k.gjelder);
    for (const { id } of gjortOpp(u)) {
      const utsagn = alle.get(id);
      if (utsagn) etterSak.set(eo, [...(etterSak.get(eo) ?? []), [id, { utsagn, kravene }]]);
    }
  }
  return new Map([...etterSak].map(([eo, bestridt]) => [eo, new Map(bestridt)]));
}

const tilleggeneEtterPost = (utsagnene: readonly UtsagnIEndringsordren[], bestridt: Bestridt) =>
  new Map(
    [...tilleggeneIEndringsordren(utsagnene, bestridt)].map(([i, t]) => [utsagnene[i].id, t])
  );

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
  const krevd = krevdSamlet(kravposter.map((k) => k.krevd));
  const iEndringsordren = summenAv(
    bestridt.map((id) => {
      const x = alle.get(id);
      if (!x || (x.art === 'post' && !harBeloep(x))) return null;
      // Et avslag teller som 0 kr, og et krav mot et fradrag teller med hele beløpet (EO-U58).
      return x.art === 'post' && !erFradrag(x) ? oere(x) : 0n;
    })
  );
  return {
    bestridt: [...bestridt],
    kravposter: kravposter.map((k) => k.post),
    krevd,
    iEndringsordren,
    beloep: krevd === null || iEndringsordren === null ? null : krevd - iEndringsordren,
  };
}

/** Summen av det krevde, eller `null` når ingenting er krevd eller et av beløpene er ukjent. */
const krevdSamlet = (krevd: readonly (Oere | null)[]): Oere | null =>
  krevd.length ? summenAv(krevd) : null;

/** Det krevde for kravpostene og den særskilte vederlagsjusteringen med ID-ene i `gjelder`. */
export function krevdFor(u: Utledning, gjelder: readonly string[]): Oere | null {
  const krevd = new Map(
    (['vederlagsjustering', 'produktivitet'] as const).flatMap((g) =>
      kravetIGruppen(u, g).map((k) => [k.post.gjelder, k.krevd] as const)
    )
  );
  return krevdSamlet(gjelder.map((id) => krevd.get(id) ?? null));
}

/** Beløpet i kroner for en rad, eller `null` når det er ukjent. */
export const kroner = (oere: Oere | null): number | null => (oere === null ? null : tilTall(oere));

/** Summen, eller `null` når et av beløpene er ukjent. */
const summenAv = (beloepene: readonly (Oere | null)[]): Oere | null =>
  beloepene.reduce<Oere | null>((sum, b) => (sum === null || b === null ? null : sum + b), 0n);

/**
 * Hvordan sporet i en KOE teller, eller hvorfor det ikke teller (MM-U45 punkt 2, 8 og 9, EO-U59
 * regel 3). Et trukket krav var ikke med i endringsordren saken inngår i.
 */
function stillingen(u: Utledning, spor: Kravspor, bestrider: boolean): Stilling {
  const s = u.spor[spor];
  const { gjeldendeKrav: krav } = s;
  if (!krav && !harVarsel(u, spor)) return 'ikke_krevd';
  if (u.spor.forhold.trukket) return 'paaberopelsen_trukket';
  if (u.forholdAvvist) return 'avslaget_paa_forholdet_godtatt';
  if (s.trukket) return 'trukket';
  if (u.inngaarIEndringsordre) return 'inngaar_i_endringsordre';
  if (bestrider) return 'bestrider';
  if (!krav) return 'varslet';
  return spor === 'vederlag' && fasteBeloepIKravet(krav).sum === null ? 'uten_beloep' : 'krevd';
}

/** KOE-en i telleregelen. `alle` er utsagnene i endringsordrene, etter ID-en. */
function koen(
  { sakId: sak, u }: SakITellingen,
  alle: ReadonlyMap<string, UtsagnIEndringsordren>
): KoenITellingen {
  // EO-U59 regel 3, 4 og 6: KOE-en står for seg så lenge en bestridelse virker, og differansen
  // regnes per vederlagsgruppe.
  const virker = virksommeBestridelser(u);
  const vederlag = stillingen(u, 'vederlag', virker.length > 0);
  const frist = stillingen(u, 'frist', virker.length > 0);
  const krav = u.spor.vederlag.gjeldendeKrav;
  const { sum, utenFastBeloep } =
    krav && (vederlag === 'krevd' || vederlag === 'uten_beloep')
      ? fasteBeloepIKravet(krav)
      : { sum: null, utenFastBeloep: 0 };
  return {
    sak,
    vederlag,
    frist,
    telles: sum ?? 0n,
    kravposterUtenBeloep: utenFastBeloep,
    bestridelse: virker.length
      ? {
          bestridt: virker.map((b) => b.id),
          differansene: (['vederlagsjustering', 'produktivitet'] as const).flatMap((g) => {
            const iGruppen = virker.filter((b) => gruppen(b) === g).map((b) => b.id);
            return iGruppen.length ? [differansen(kravetIGruppen(u, g), iGruppen, alle)] : [];
          }),
          fristkrav: frist === 'bestrider' && u.spor.frist.gjeldendeKrav !== null,
        }
      : null,
  };
}

/** Summene over KOE-ene og endringsordrene, for prosjektet eller en del av det. */
export function summene(
  koene: readonly KoenITellingen[],
  endringsordrene: readonly EndringsordrenITellingen[]
): Summene {
  const antall = <T>(xs: readonly T[], f: (x: T) => number) => xs.reduce((n, x) => n + f(x), 0);
  const oerene = <T>(xs: readonly T[], f: (x: T) => Oere) => xs.reduce((n, x) => n + f(x), 0n);
  const differansene = koene.map((k) => k.bestridelse?.differansene ?? []);
  return {
    summenAvEndringsordrene: oerene(endringsordrene, (e) => e.telles),
    posterMedBeloep: antall(endringsordrene, (e) => e.postene.medBeloep.length),
    endringsordrerMedBeloep: endringsordrene.filter((e) => e.postene.medBeloep.length).length,
    posterUtenBeloep: antall(endringsordrene, (e) => e.postene.utenBeloep.length),
    fradragUtenBeloep: antall(endringsordrene, (e) => e.postene.fradragUtenBeloep.length),
    overslagene: {
      sum: oerene(
        endringsordrene.flatMap((e) => e.overslagene),
        (o) => o
      ),
      poster: antall(endringsordrene, (e) => e.overslagene.length),
    },
    summenAvKravene: oerene(koene, (k) => k.telles),
    kravMedBeloep: koene.filter((k) => k.vederlag === 'krevd').length,
    kravUtenBeloep: koene.filter((k) => k.vederlag === 'uten_beloep').length,
    kravposterUtenBeloep: antall(koene, (k) => k.kravposterUtenBeloep),
    varsler: {
      vederlag: koene.filter((k) => k.vederlag === 'varslet').length,
      frist: koene.filter((k) => k.frist === 'varslet').length,
    },
    uenigheten: {
      sum: oerene(differansene.flat(), (d) => d.beloep ?? 0n),
      regnet: differansene.filter((ds) => ds.some((d) => d.beloep !== null)).length,
      kanIkkeRegnes: differansene.filter((ds) => ds.some((d) => d.beloep === null)).length,
      bestrider: differansene.filter((ds) => ds.length).length,
    },
    fristen: {
      krav: koene.filter((k) => k.frist === 'krevd').length,
      bestrider: koene.filter((k) => k.bestridelse?.fristkrav).length,
      endringsordrer: endringsordrene.filter((e) => e.girFristforlengelse).length,
    },
  };
}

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
  const forstaatteKoer = saker.filter((s) => s.u.forstaatt && !erEoSak(s));
  const gjortOppI = bestridelseneGjortOpp(forstaatteKoer, alle);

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
      overslagene: utenBeloep.flatMap((p) => beloep(p.overslag) ?? []),
      tilleggene: tilleggeneEtterPost([...utsagn.values()], gjortOppI.get(sak) ?? new Map()),
      girFristforlengelse: bladposter.some(
        (p) => p.spor === 'frist' && p.frister.some((f) => f.dager > 0)
      ),
    };
  });

  const koene = forstaatteKoer.map((s) => koen(s, alle));
  return { ...summene(koene, endringsordrene), koene, endringsordrene };
}
