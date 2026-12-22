/**
 * Telleregelen for kjedene av KOE og endringsordre (EO-U59, EO-U60, EO-U64, #3175): summen av
 * endringsordrene, summen av kravene, linja for uenigheten om endringsordrene og antallet for
 * fristen, regnet over sakene i prosjektet. Dette er beregningsregler og avgjør ikke hva partene
 * rettslig har avtalt (EO-U59). Rapporten (#3098) leser dem.
 */

import { beloep, tilTall, type Oere } from '../regler/beloep.ts';
import { fristkravetErAvslaatt } from '../spor/frist/format.ts';
import {
  fasteBeloepIKravet,
  kravposterI,
  krevdIKravposten,
  krevdProduktivitet,
  produktivitetspostI,
  vederlagskravetErAvslaatt,
} from '../spor/vederlag/format.ts';
import {
  ENDRINGSORDRE,
  type Bestridelsesgruppe,
  type BestridtUtsagn,
  type Domenehendelse,
  type Kravspor,
} from '../typer.ts';
import { gjortOpp, gruppen, virksommeBestridelser } from './bestridelsen.ts';
import {
  endringsordrebrevet,
  gjeldendeKravene,
  utsagneneIEndringsordren,
  type UtsagnIEndringsordren,
} from './endringsordre.ts';
import {
  beloepetSomStaar,
  erFradrag,
  kravetMotDetSomStaar,
  somStaar,
  summenAv,
} from './oppgjoeret.ts';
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
  /** Postene og avslagene ingen post erstatter (EO-U59 regel 1, EO-U73 ledd 1). */
  blad: string[];
  /** Det som erstatter hvert utsagn som er erstattet, etter ID-en (EO-U59 regel 8). */
  erstattetAv: Record<string, string[]>;
  /** Det endringsordren teller i summen: beløpene i `postene.medBeloep`, i øre. */
  telles: Oere;
  /** Postene om vederlag som ikke er erstattet (EO-U64). */
  postene: { medBeloep: string[]; utenBeloep: string[]; fradragUtenBeloep: string[] };
  /** Overslagene i `postene.utenBeloep` (EO-U49 punkt 24), i øre. */
  overslagene: Oere[];
  /** Tilleggene (EO-U61), etter ID-en til posten tillegget står ved. */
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
  /** Beløpet som står bak de bestridte utsagnene, i øre, eller `null` når en post er uten beløp. */
  iEndringsordren: Oere | null;
  /**
   * Det totalentreprenøren krever mer enn det som står, i øre: 0 når partene er enige om svaret på
   * kravet (EO-U74), og `null` når differansen ikke kan regnes.
   */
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
  /** Når KOE-en står for seg (EO-U59 regel 3 og 4). */
  bestridelse: {
    /** Utsagnene som er bestridt, unntatt der totalentreprenøren har godtatt avslaget (EO-U74). */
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

/** En post i gruppen for tillegget: den som erstatter, eller den som er erstattet. */
export interface IGruppenForTillegget {
  spor: 'vederlag' | 'frist';
  oppgjoersform?: string;
  justert?: true;
  beloep?: number;
}

type Tilleggsregnestykket = Pick<TilleggetIGruppen, 'nye' | 'erstattede' | 'tillegg'>;

const UTEN_TILLEGG: Tilleggsregnestykket = { nye: null, erstattede: null, tillegg: null };

/**
 * Tillegget for gruppen etter EO-U61, eller `UTEN_TILLEGG` når det ikke regnes. Gruppen er postene som
 * erstatter, og postene de erstatter, med grupper som overlapper slått sammen. Hver post i gruppen er
 * om vederlag og har samlet beløp og samme oppgjørsform. `sammeOmfang` er at postene som erstatter,
 * bare gjelder kravpostene i KOE-ene som bestrider (EO-U57).
 */
function tilleggetForGruppen(
  nye: readonly IGruppenForTillegget[],
  erstattede: readonly IGruppenForTillegget[],
  sammeOmfang: boolean
): Tilleggsregnestykket {
  if (!sammeOmfang) return UTEN_TILLEGG;
  const poster = [...nye, ...erstattede];
  const [forste] = poster;
  for (const p of poster)
    if (
      p.spor !== 'vederlag' ||
      p.beloep === undefined ||
      p.oppgjoersform !== forste.oppgjoersform ||
      Boolean(p.justert) !== Boolean(forste.justert)
    )
      return UTEN_TILLEGG;
  const sum = (xs: readonly IGruppenForTillegget[]) => xs.reduce((s, x) => s + oere(x), 0n);
  const [avDeNye, avDeErstattede] = [sum(nye), sum(erstattede)];
  return { nye: avDeNye, erstattede: avDeErstattede, tillegg: avDeNye - avDeErstattede };
}

/** En post i endringsordren, med det den gjelder og det den erstatter. */
export type NyPost = IGruppenForTillegget & {
  gjelder: readonly string[];
  erstatter?: readonly string[];
};

/** Tillegget for en gruppe (EO-U61): de erstattede utsagnene og antallet som erstatter dem. */
export interface TilleggetIGruppen {
  /** I øre, eller `null` når tillegget ikke kan regnes. */
  tillegg: Oere | null;
  /** Summen av postene som erstatter, i øre, eller `null` som for `tillegg`. */
  nye: Oere | null;
  /** Summen av postene som er erstattet, i øre, eller `null` som for `tillegg`. */
  erstattede: Oere | null;
  erstattet: string[];
  antallNye: number;
}

/** Posten svarer på minst ett krav, og bare på krav i `kravene` (EO-U57). */
const gjelderBare = (kravene: ReadonlySet<string>, { gjelder }: NyPost): boolean =>
  gjelder.length > 0 && gjelder.every((k) => kravene.has(k));

/** Et bestridt utsagn, med kravene og kravpostene i KOE-en som bestrider det. */
export interface BestridtMedKravene {
  b: BestridtUtsagn;
  kravene: readonly string[];
}

/** Det en post som svarer på kravet mot de bestridte utsagnene, erstatter: utsagnene og postene bak dem. */
export const erstattesMed = (bestridt: readonly BestridtUtsagn[]): string[] => [
  ...new Set(bestridt.flatMap((b) => [b.id, ...b.staar.map((p) => p.id)])),
];

/**
 * Tilleggene i endringsordren etter EO-U61, etter plassen til posten tillegget står ved: den siste i
 * gruppen (EO-U59 regel 8). Postene som erstatter, og det de erstatter, står i grupper, og grupper
 * som overlapper, slås sammen.
 */
export function tilleggeneIEndringsordren(
  nye: readonly NyPost[],
  bestridt: readonly BestridtMedKravene[]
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
    const erstattede = bestridt.filter(({ b }) => g.erstattet.has(b.id));
    const kravene = new Set(erstattede.flatMap((e) => e.kravene));
    const postene = g.nye.map((i) => nye[i]);
    tilleggene.set(g.nye.at(-1)!, {
      ...tilleggetForGruppen(
        postene,
        somStaar(erstattede.map((e) => e.b)),
        postene.every((x) => gjelderBare(kravene, x))
      ),
      erstattet: [...g.erstattet],
      antallNye: g.nye.length,
    });
  }
  return tilleggene;
}

/** Det KOE-ene bestred før en endringsordre gjorde det opp, etter saken til endringsordren. */
function bestridelseneGjortOpp(koene: readonly SakITellingen[]): Map<string, BestridtMedKravene[]> {
  const etterSak = new Map<string, BestridtMedKravene[]>();
  for (const { u } of koene) {
    const eo = u.inngaarIEndringsordre?.sak;
    if (!eo) continue;
    const kravene = gjeldendeKravene(u).map((k) => k.gjelder);
    etterSak.set(eo, [...(etterSak.get(eo) ?? []), ...gjortOpp(u).map((b) => ({ b, kravene }))]);
  }
  return etterSak;
}

/** Postene i brevet med endringsordren. */
const posteneI = (utsagn: Iterable<UtsagnIEndringsordren>): PostIEndringsordren[] =>
  [...utsagn].flatMap((x) => (x.art === 'post' ? [x] : []));

const tilleggeneEtterPost = (
  poster: readonly PostIEndringsordren[],
  bestridt: readonly BestridtMedKravene[]
) => new Map([...tilleggeneIEndringsordren(poster, bestridt)].map(([i, t]) => [poster[i].id, t]));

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

/** Differansen mellom kravpostene og det som står, etter EO-U59 regel 4, EO-U64 og EO-U74. */
function differansen(
  kravposter: readonly KrevdPost[],
  bestridt: readonly BestridtUtsagn[],
  enige: boolean
): Differansen {
  const krevd = krevdSamlet(kravposter.map((k) => k.krevd));
  const staar = somStaar(bestridt);
  return {
    bestridt: bestridt.map((b) => b.id),
    kravposter: kravposter.map((k) => k.post),
    krevd,
    iEndringsordren: beloepetSomStaar(staar),
    beloep: enige ? 0n : kravetMotDetSomStaar(krevd, staar).forskjellen,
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

/**
 * EO-U74: totalentreprenøren har godtatt et svar som avslår hele kravet mot det bestridte utsagnet,
 * så det ikke lenger er bestridt.
 */
function avslagetErGodtatt(u: Utledning, b: BestridtUtsagn): boolean {
  const { enighet, gjeldendeSvar } = u.spor[b.spor];
  const kravene = gjeldendeKravene(u).filter((k) => k.bestrider?.includes(b.id));
  return (
    enighet !== null &&
    kravene.length > 0 &&
    kravene.every((k) =>
      k.spor === 'frist'
        ? fristkravetErAvslaatt(gjeldendeSvar!)
        : vederlagskravetErAvslaatt(gjeldendeSvar!, k)
    )
  );
}

/** KOE-en i telleregelen. */
function koen({ sakId: sak, u }: SakITellingen): KoenITellingen {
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
  const bestridt = virker.filter((b) => !avslagetErGodtatt(u, b));
  return {
    sak,
    vederlag,
    frist,
    telles: sum ?? 0n,
    kravposterUtenBeloep: utenFastBeloep,
    bestridelse: virker.length
      ? {
          bestridt: bestridt.map((b) => b.id),
          differansene: (['vederlagsjustering', 'produktivitet'] as const).flatMap((g) => {
            const iGruppen = bestridt.filter((b) => gruppen(b) === g);
            return iGruppen.length
              ? [differansen(kravetIGruppen(u, g), iGruppen, u.spor.vederlag.enighet !== null)]
              : [];
          }),
          fristkrav:
            bestridt.some((b) => b.spor === 'frist') &&
            !u.spor.frist.trukket &&
            u.spor.frist.gjeldendeKrav !== null,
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
  // EO-U59 regel 1: hvert utsagn og postene som erstatter det, i alle endringsordrene.
  const brevene = eoSaker.flatMap((s) => {
    const brevet = endringsordrebrevet(s.lest);
    return brevet ? [{ sak: s.sakId, utsagn: utsagneneIEndringsordren(brevet) }] : [];
  });
  const erstattetAv = new Map<string, string[]>();
  for (const b of brevene)
    for (const { id, erstatter = [] } of posteneI(b.utsagn.values()))
      for (const e of erstatter) erstattetAv.set(e, [...(erstattetAv.get(e) ?? []), id]);
  const erBlad = (id: string) => !erstattetAv.has(id);
  const forstaatteKoer = saker.filter((s) => s.u.forstaatt && !erEoSak(s));
  const gjortOppI = bestridelseneGjortOpp(forstaatteKoer);

  const endringsordrene: EndringsordrenITellingen[] = brevene.map(({ sak, utsagn }) => {
    const blad = [...utsagn.keys()].filter(erBlad);
    const bladposter = posteneI(blad.map((id) => utsagn.get(id)!));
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
      tilleggene: tilleggeneEtterPost(posteneI(utsagn.values()), gjortOppI.get(sak) ?? []),
      girFristforlengelse: bladposter.some(
        (p) => p.spor === 'frist' && p.frister.some((f) => f.dager > 0)
      ),
    };
  });

  const koene = forstaatteKoer.map(koen);
  return { ...summene(koene, endringsordrene), koene, endringsordrene };
}
