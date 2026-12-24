/**
 * Byggherrens svar på vederlagskravet, NS 8407 § 34, over postene i kravet. Beløp regnes i
 * hele øre (`beloep.ts`).
 */

import { beloep, BroekdelAvOere, heleOere, NULL_OERE, UgyldigBeloep, type Oere } from './beloep.ts';
import {
  BELOEPSVURDERINGER,
  mangler,
  type Beloepsvurdering,
  type Vederlagsresultat,
} from './typer.ts';
import { UgyldigVurdering } from './feil.ts';
import {
  beloepILaget,
  denAndreRegelen,
  justerteEnhetspriser,
  METODER,
} from '../spor/vederlag/format.ts';
import {
  etterBeregningsregel,
  type Oppgjoersform,
  type Varselhjemmel,
  type Vederlagsvarselhjemmel,
} from '../typer.ts';
import type { Regelsett } from './regelsett.ts';

type Tall = number | string;

/** VS-U98: disse varslene kan også gjelde etter § 34.1.2. */
export const varslerOgsaaEtter3412 = (hjemmel: Varselhjemmel): boolean =>
  hjemmel === '34.1.3' || hjemmel === '34.3.3' || hjemmel === '34.4';

/** Byggherrens vurdering av beløpet i én post, og det krevde beløpet (KA-U57 (c)). */
interface Postbeloep {
  krevd: Tall;
  vurdering?: Beloepsvurdering | null;
  godkjent_beloep?: Tall | null;
  /** 0 kr er det posten skal bli, og ikke et avslag (EO-U73 ledd 2). */
  blir_null?: boolean;
}

/**
 * En kravpost. `gjelder` er kravpostens `id`; `aksepterer` er standpunktet etter § 34.2.2
 * (KA-U57 (d)). Uten aksept står kravposten uten vurdering av beløpet (KA-U72).
 */
export interface Kravpostsvar extends Postbeloep {
  gjelder: string;
  aksepterer?: boolean | null;
  /**
   * Kravposten følger en beregningsregel, og svaret tar ikke stilling til et beløp (OV-U115
   * punkt 5). `varselForSent` er innsigelsen etter § 34.3.3 første ledd (VS-U4, VS-U56), og
   * `justering` standpunktet etter § 34.3.2, `null` uten standpunkt (KA-U68).
   */
  beregningsregel?: { varselForSent: boolean; justering: boolean | null };
}

/**
 * Posten etter § 34.1.3 annet ledd, med påberopelsen etter § 34.1.3 og beløpet etter begrensningen
 * (VS-U5, OV-U22), og standpunktet til oppgjørsformen som for en kravpost (OV-U106).
 */
export interface Produktivitetssvar extends Postbeloep {
  saerskilt: 'produktivitet';
  varslet_i_tide?: boolean | null;
  begrenset_beloep?: Tall | null;
  /**
   * Et svar lagt til som ikke sier noe om varselet etter § 34.1.3, leses med påberopelsen fra et
   * svar før. Begrensningen står da uten beløp (VS-U120).
   */
  paaberopt_foer?: boolean;
  aksepterer?: boolean | null;
  /** Som for en kravpost, uten varselet etter § 34.3.3 og justeringen, som ikke er bygget (#1294). */
  beregningsregel?: { varselForSent: false; justering: null };
}

/** Rigg og drift. `varslet_i_tide` avvises, se `kontroller` (OV-U89 punkt 9). */
export interface RiggOgDriftsvar extends Postbeloep {
  saerskilt: 'rigg_og_drift';
  varslet_i_tide?: unknown;
}

export type Postsvar = Kravpostsvar | Produktivitetssvar | RiggOgDriftsvar;

/**
 * Byggherrens svar på vederlagskravet, én post per post i kravet (OV-U23, KA-U57 (c)).
 * `hovedkategori` er kategorien i påberopelsen, og `varslet_i_tide` er påberopelsen etter
 * § 34.1.2, som gjelder hele kravet (OV-U27).
 */
export interface Vederlagssvar {
  hovedkategori: string | null;
  varslet_i_tide?: boolean | null;
  poster: Postsvar[];
  /** Varslene for hele kravet et svar lagt til kan la være å si noe om (`paakrevd`, VS-U119). */
  kan_tie_om?: readonly ('34.1.2' | '34.1.3')[];
}

/** Feltene i en feil: `<post>.<felt>`, der posten er `gjelder` eller `saerskilt`. */
export const postnoekkel = (p: Postsvar): string => ('gjelder' in p ? p.gjelder : p.saerskilt);

/**
 * Det byggherren godkjenner for posten i ett lag i sporet, fra 1 (OV-U32). `beloep` er `null` når
 * posten ikke har et fast beløp i laget, fordi byggherren ikke aksepterer tilbudet (KA-U72).
 */
export interface Postlag {
  lag: number;
  beloep: Oere | null;
}

/** Det byggherren godkjenner for én post, i øre. */
export interface Postresultat {
  post: Postsvar;
  krevd: Oere;
  /**
   * Ett element per lag i sporet, i rekkefølge. Det siste er det byggherren godkjenner uten
   * begrensningen etter § 34.1.3 (OV-U26). Arbeidsvalg 1 i spørsmålsfila 09.11 for #1663.
   * Uten beløp for en kravpost der tilbudet ikke er akseptert (KA-U72).
   */
  lag: Postlag[];
}

export interface Vederlagsberegning {
  beregnings_resultat: Vederlagsresultat;
  total_godkjent_beloep: Oere;
  total_krevd_beloep: Oere;
  poster: Postresultat[];
  subsidiaer_resultat: Vederlagsresultat | null;
  subsidiaer_godkjent_beloep: Oere | null;
  /** § 34.1.2 og § 34.1.3 påberopt med virkning. */
  preklusjon: Preklusjon;
}

export interface Preklusjon {
  hovedkrav: boolean;
  produktivitet: boolean;
}

export function gjelderVarslingspliktenForVederlag(hovedkategori: string | null): boolean {
  return hovedkategori === 'svikt' || hovedkategori === 'andre_forhold';
}

/** Predikatet for § 34.1.2 leses av regelsettet, som i standpunktene (#490). */
type Varslingsplikt = Pick<Regelsett, 'gjelderVarslingspliktenForVederlag'>;

const erProduktivitet = (p: Postsvar): p is Produktivitetssvar =>
  'saerskilt' in p && p.saerskilt === 'produktivitet';

const produktivitetsposten = (svar: Vederlagssvar): Produktivitetssvar | undefined =>
  svar.poster.find(erProduktivitet);

/** Begrensningen etter § 34.1.3 er påberopt i svaret, eller i et svar før (VS-U120). */
const begrensningPaaberopt = (p: Produktivitetssvar | undefined): boolean =>
  p?.varslet_i_tide === false || (!!p?.paaberopt_foer && mangler(p.varslet_i_tide));

export function beregnPreklusjon(svar: Vederlagssvar, regler: Varslingsplikt): Preklusjon {
  return {
    hovedkrav:
      regler.gjelderVarslingspliktenForVederlag(svar.hovedkategori) &&
      svar.varslet_i_tide === false,
    produktivitet: begrensningPaaberopt(produktivitetsposten(svar)),
  };
}

export function beregnGodkjentBeloep(
  vurdering: Beloepsvurdering | null | undefined,
  krevd: Oere,
  delvis: Oere | null
): Oere {
  if (vurdering === 'godkjent') return krevd;
  if (vurdering === 'delvis') return delvis ?? NULL_OERE;
  return NULL_OERE;
}

export function erKravlinjeGyldig(
  vurdering: Beloepsvurdering | null | undefined,
  godkjent: unknown
): boolean {
  if (vurdering === null || vurdering === undefined) return false;
  return !(vurdering === 'delvis' && (godkjent === null || godkjent === undefined));
}

/** Posten har en oppgjørsform: en kravpost eller den særskilte posten (OV-U106). */
const medOppgjoersform = (p: Postsvar): p is Kravpostsvar | Produktivitetssvar =>
  'gjelder' in p || p.saerskilt === 'produktivitet';

/** Byggherren aksepterer ikke tilbudet for posten (§ 34.2.2, KA-U57 (d), OV-U106). */
const ikkeAkseptert = (p: Postsvar): boolean => medOppgjoersform(p) && p.aksepterer === false;

const regelen = (p: Postsvar) => (medOppgjoersform(p) ? p.beregningsregel : undefined);

/**
 * Byggherren godkjenner fast sum for posten: tilbudet er akseptert, eller ikke besvart ennå. Bare
 * da står beløpet etter begrensningen etter § 34.1.3 (OV-U106, OV-U89 punkt 8).
 */
const fastSum = (p: Postsvar): boolean => !regelen(p) && !ikkeAkseptert(p);

/** Et spørsmål regelen krever svar på, og som er ubesvart: i hele kravet (`post` er `null`) eller i en post. */
export type UbesvartIVederlaget =
  | { post: null; felt: 'varslet_i_tide' }
  | { post: Kravpostsvar; felt: 'vurdering' | 'godkjent_beloep' | 'aksepterer' }
  | {
      post: Produktivitetssvar | RiggOgDriftsvar;
      felt: 'vurdering' | 'godkjent_beloep' | 'varslet_i_tide' | 'begrenset_beloep' | 'aksepterer';
    };

/** Et spørsmål regelen stiller i svaret, besvart eller ikke (`stilteSpoersmaal`). */
export type StiltIVederlaget = UbesvartIVederlaget & { besvart: boolean };

/** Om beløpet for en kravpost stilles (KA-U66, KA-U72). */
export const beloepetStilles = (etterRegel: boolean, aksepterer: unknown): boolean =>
  !etterRegel && aksepterer !== false;

/**
 * Spørsmålene regelen stiller i svaret, besvart eller ikke (#2025, #2279), i rekkefølgen
 * `kontroller` fører dem: varselet etter § 34.1.2 der varslingsplikten gjelder (OV-U15), og for
 * hver post beløpet når posten har et fast beløp å vurdere (`beloepetStilles`), med beløpet
 * byggherren godkjenner ved en delvis godkjenning (KA-U42), svaret på oppgjørsformen for en
 * kravpost (§ 34.2.2, KA-U57 (d)) og for posten etter annet ledd varselet etter § 34.1.3 og
 * beløpet etter begrensningen når den er påberopt. Svaret på varselet etter § 34.3.3 og § 34.4
 * er ikke påkrevd (VS-U57, VS-U77) og står i `stiltIKravposten`.
 */
export function stilteSpoersmaal(svar: Vederlagssvar, regler: Varslingsplikt): StiltIVederlaget[] {
  const ut: StiltIVederlaget[] = [];
  if (regler.gjelderVarslingspliktenForVederlag(svar.hovedkategori))
    ut.push({ post: null, felt: 'varslet_i_tide', besvart: !mangler(svar.varslet_i_tide) });
  for (const p of svar.poster) {
    // Beløpet byggherren godkjenner ved en delvis godkjenning er en del av svaret på beløpet.
    const beloepet = (post: Postsvar) => {
      const vurdert = !mangler(post.vurdering);
      const gyldig = vurdert && erKravlinjeGyldig(post.vurdering, post.godkjent_beloep);
      return [
        { felt: 'vurdering' as const, besvart: vurdert },
        ...(vurdert && (post.vurdering === 'delvis' || !gyldig)
          ? [{ felt: 'godkjent_beloep' as const, besvart: gyldig }]
          : []),
      ];
    };
    if ('gjelder' in p) {
      if (beloepetStilles(!!regelen(p), p.aksepterer))
        for (const b of beloepet(p)) ut.push({ post: p, ...b });
      ut.push({ post: p, felt: 'aksepterer', besvart: !mangler(p.aksepterer) });
    } else if (p.saerskilt === 'produktivitet') {
      if (beloepetStilles(!!regelen(p), p.aksepterer))
        for (const b of beloepet(p)) ut.push({ post: p, ...b });
      // OV-U106: standpunktet til oppgjørsformen for posten, som for en kravpost.
      ut.push({ post: p, felt: 'aksepterer', besvart: !mangler(p.aksepterer) });
      ut.push({ post: p, felt: 'varslet_i_tide', besvart: !mangler(p.varslet_i_tide) });
      // Valg 2 i #1047, OV-U106: beløpet etter begrensningen når den er påberopt og byggherren
      // godkjenner fast sum for posten.
      if (p.varslet_i_tide === false && fastSum(p))
        ut.push({ post: p, felt: 'begrenset_beloep', besvart: !mangler(p.begrenset_beloep) });
    } else for (const b of beloepet(p)) ut.push({ post: p, ...b });
  }
  return ut;
}

/**
 * Spørsmålet regelen stiller, må besvares, unntatt varselet for hele kravet svaret kan la være å
 * si noe om (`kan_tie_om`, VS-U119).
 */
export const paakrevd = (
  svar: Vederlagssvar,
  x: Pick<StiltIVederlaget, 'felt' | 'post'>
): boolean =>
  !(
    x.felt === 'varslet_i_tide' && svar.kan_tie_om?.includes(x.post === null ? '34.1.2' : '34.1.3')
  );

/** Spørsmålene regelen stiller i svaret som er påkrevd og ubesvart (`stilteSpoersmaal`). */
export function ubesvarteSpoersmaal(
  svar: Vederlagssvar,
  regler: Varslingsplikt
): UbesvartIVederlaget[] {
  return stilteSpoersmaal(svar, regler).filter((x) => !x.besvart && paakrevd(svar, x));
}

/** Standpunktene for en kravpost etter en beregningsregel som kan åpne et lag (KA-U64, KA-U68). */
export interface Kravpostinnsigelser {
  /** Byggherren godtar beregningsregelen (§ 34.3, § 34.4). */
  godtarRegelen: boolean;
  /** Innsigelsen etter § 34.3.3 første ledd (VS-U4, VS-U56). */
  varselForSent: boolean;
  /** Byggherren tar stilling til justeringen etter § 34.3.2. */
  justering: boolean;
}

/** Laget hvert standpunkt for kravposten står i, `null` uten virkning, og laget for beløpet. */
export interface LagIKravposten {
  regelen: number | null;
  varselet: number | null;
  justeringen: number | null;
  beloepet: number;
}

/**
 * Lagene standpunktene for en kravpost etter en beregningsregel står i, fra `foerste`, det første
 * laget etter § 34.1.2 (arbeidsvalg 1 punkt 4 i spørsmålsfila 09.11 for #1663): beregningsregelen
 * byggherren ikke godtar og innsigelsen etter § 34.3.3 åpner hvert sitt lag for standpunktene
 * etter dem, i rekkefølgen leseren krever, og beløpet står i laget til det siste (VS-U4,
 * VS-U56). Varselet etter § 34.4 åpner ikke et lag (KA-U64). `null` når ingen av dem åpner et
 * lag: da står standpunktene som de andre. Utregningen, virkningene og forutsetningene i
 * skjemaet leser lagene herfra (#1774).
 */
export function lagIKravposten(k: Kravpostinnsigelser, foerste: number): LagIKravposten | null {
  if (k.godtarRegelen && !k.varselForSent) return null;
  let lag = foerste;
  const regelen = k.godtarRegelen ? null : lag++;
  const varselet = k.varselForSent ? lag++ : null;
  const justeringen = k.justering ? lag : null;
  return { regelen, varselet, justeringen, beloepet: justeringen ?? lag - 1 };
}

/**
 * Lagene i sporet: § 34.1.2 først, så begrensningen etter § 34.1.3 (KA-U64) og standpunktene
 * for en kravpost etter en beregningsregel, som bare rammer posten de gjelder (arbeidsvalg 1).
 * Gir antallet lag og det første laget etter § 34.1.2. Et tilbud som ikke er akseptert, gir ikke
 * et eget lag (KA-U72).
 */
function lagene(p: Preklusjon, svar: Vederlagssvar): { foerste: number; antall: number } {
  const foerste = p.hovedkrav ? 2 : 1;
  const regler = svar.poster.map((post) => {
    const r = regelen(post);
    const lag = r
      ? lagIKravposten(
          {
            godtarRegelen: !ikkeAkseptert(post),
            varselForSent: r.varselForSent,
            justering: r.justering !== null,
          },
          0
        )
      : null;
    // OV-U106: standpunktene til den særskilte posten står i laget etter begrensningen.
    return (lag?.beloepet ?? 0) + Number(erProduktivitet(post) && p.produktivitet);
  });
  return { foerste, antall: foerste + Math.max(0, ...regler) };
}

/**
 * Postene med det byggherren godkjenner i hvert lag. OV-U27: påberopelsen etter § 34.1.2 gjelder
 * hele kravet, også de særskilte, og står i det første laget. VS-U5, OV-U22: en påberopelse
 * etter § 34.1.3 avviser aldri hele kravet; den særskilte posten står med beløpet etter
 * begrensningen i laget for begrensningen. KA-U72: uten aksept av tilbudet har kravposten
 * ikke et beløp i noe lag etter § 34.1.2.
 * Arbeidsvalg 1.1: en post som ingen innsigelse i laget rammer, har samme verdi som i laget før.
 * Rigg og drift har ingen særskilt varslingsplikt (OV-U25, OV-U35).
 */
function postresultater(svar: Vederlagssvar, p: Preklusjon): Postresultat[] {
  const { foerste, antall } = lagene(p, svar);
  return svar.poster.map((post) => {
    const krevd = beloep(post.krevd)!;
    const godkjent =
      ikkeAkseptert(post) || regelen(post)
        ? null
        : beregnGodkjentBeloep(post.vurdering, krevd, beloep(post.godkjent_beloep));
    // OV-U106: uten fast sum er begrensningen uten beløp. VS-U120: også når svaret leses med
    // påberopelsen fra et svar før.
    const begrenset =
      erProduktivitet(post) && p.produktivitet
        ? {
            begrenset:
              fastSum(post) && post.varslet_i_tide === false
                ? (beloep(post.begrenset_beloep) ?? NULL_OERE)
                : null,
          }
        : {};
    const lag: Postlag[] = Array.from({ length: antall }, (_, i) => ({
      lag: i + 1,
      beloep: beloepILaget({ godkjent, ...begrenset }, foerste, i + 1),
    }));
    return { post, krevd, lag };
  });
}

const sum = (verdier: Oere[]) => verdier.reduce((a, b) => a + b, NULL_OERE);

/**
 * B-13, OV-U59: beløpet er godkjent fullt når det godkjente er minst det krevde, i hele øre.
 * Gjelder beløpet alene, også når tilbudet ikke er akseptert (§ 34.2.2).
 */
export function erBeloepetGodkjentFullt(krevd: Oere, godkjent: Oere): boolean {
  return godkjent >= krevd;
}

/**
 * B-13, HF-U5: «godkjent» bare når hele beløpet er godkjent og tilbudet akseptert (§ 34.2.2).
 * Et lag der en kravpost ikke har et fast beløp, avslår ikke kravet, også når summen er 0
 * (OV-U73, KA-U72), og heller ikke et lag der byggherren mener at posten skal bli 0 kr.
 */
function resultatAvBeloep(
  krevd: Oere,
  godkjent: Oere,
  metodeendring: boolean,
  ikkeAvslag: boolean
): Vederlagsresultat {
  if (godkjent === NULL_OERE && !ikkeAvslag) return 'avslaatt';
  if (erBeloepetGodkjentFullt(krevd, godkjent) && !metodeendring) return 'godkjent';
  return 'delvis_godkjent';
}

/** Kontrollen av svaret før utregningen (B-13). Kaster `UgyldigVurdering` med feilene. */
export function kontroller(svar: Vederlagssvar, regler: Varslingsplikt): void {
  const feil: Record<string, string> = {};
  const ubesvarte = ubesvarteSpoersmaal(svar, regler);
  const ubesvart = (post: Postsvar | null, felt: UbesvartIVederlaget['felt']) =>
    ubesvarte.some((u) => u.post === post && u.felt === felt);
  /** OV-U58: beløpet parten sendte, i hele øre; ellers føres feilen for feltet. */
  const lesOere = (felt: string, verdi: Tall): Oere | null => {
    try {
      return heleOere(verdi);
    } catch (e) {
      if (!(e instanceof UgyldigBeloep)) throw e;
      feil[felt] =
        e instanceof BroekdelAvOere ? `${String(verdi)} har brøkdeler av øre` : 'er ikke et tall';
      return null;
    }
  };
  const kontrollerBeloepet = (navn: string, p: Postsvar) => {
    const { vurdering: vurd, godkjent_beloep: godkjent, krevd } = p;
    const felt = `${navn}.godkjent_beloep`;
    if (regelen(p)) {
      const grunn =
        'kravposten følger en beregningsregel, og svaret godkjenner ikke noe beløp for den';
      if (vurd !== null && vurd !== undefined) feil[`${navn}.vurdering`] = grunn;
      if (godkjent !== null && godkjent !== undefined) feil[felt] = grunn;
      return;
    }
    if (ikkeAkseptert(p)) {
      const ikkeAkseptertMen = 'byggherren aksepterer ikke tilbudet, men tar stilling til beløpet';
      if (vurd !== null && vurd !== undefined) feil[`${navn}.vurdering`] = ikkeAkseptertMen;
      if (godkjent !== null && godkjent !== undefined) feil[felt] = ikkeAkseptertMen;
      return;
    }
    if (p.blir_null && !(vurd === 'delvis' && godkjent !== null && beloep(godkjent) === NULL_OERE))
      feil[`${navn}.blir_null`] = 'gjelder bare vurderingen «delvis» med 0 kr';
    if (ubesvart(p, 'vurdering')) {
      feil[`${navn}.vurdering`] = 'mangler';
      return;
    }
    if (!BELOEPSVURDERINGER.includes(vurd as Beloepsvurdering)) {
      feil[`${navn}.vurdering`] = `${String(vurd)} er ikke en vurdering av beløpet`;
      return;
    }
    if (ubesvart(p, 'godkjent_beloep')) {
      feil[felt] = 'mangler ved delvis godkjenning';
      return;
    }
    if (godkjent === null || godkjent === undefined) return;
    const g = lesOere(felt, godkjent);
    if (g === null) return;
    const k = beloep(krevd) ?? NULL_OERE;
    // #1301, KA-U9, KA-U42: vurderingen og beløpet byggherren oppgir for posten, må si det samme.
    if (vurd === 'godkjent' && g !== k)
      feil[felt] =
        `er ${String(godkjent)}, men vurderingen «godkjent» gjelder hele det krevde beløpet, ${String(krevd)}`;
    else if (vurd === 'avslaatt' && g !== NULL_OERE)
      feil[felt] = `er ${String(godkjent)}, men vurderingen «avslått» godkjenner 0`;
    else if (vurd === 'delvis') {
      if (g < NULL_OERE) feil[felt] = 'kan ikke være negativt';
      else if (g > k) feil[felt] = 'er høyere enn det krevde beløpet';
      // KA-U42: for et positivt tilleggskrav er «delvis» mer enn 0 og mindre enn det krevde.
      // Skal posten bli 0 kr, er 0 et eget oppgjør (EO-U73 ledd 2).
      else if (k > NULL_OERE && (g === k || (g === NULL_OERE && !p.blir_null)))
        feil[felt] =
          `er ${String(godkjent)}, men vurderingen «delvis» gjelder mer enn 0 og mindre enn det krevde beløpet, ${String(krevd)}`;
    }
  };
  // Valg 2 i #1047: 0 ≤ beløpet etter begrensningen ≤ det byggherren godkjenner for posten.
  const kontrollerBegrensningen = (navn: string, p: Produktivitetssvar) => {
    const felt = `${navn}.begrenset_beloep`;
    const begrenset = p.begrenset_beloep;
    if (ubesvart(p, 'varslet_i_tide')) feil[`${navn}.varslet_i_tide`] = 'mangler (punkt 34.1.3)';
    if (p.varslet_i_tide !== false) {
      if (begrenset !== null && begrenset !== undefined)
        feil[felt] = begrensningPaaberopt(p)
          ? 'svaret sier ikke noe om varselet etter punkt 34.1.3, så begrensningen står uten beløp'
          : 'gjelder bare en påberopt begrensning (punkt 34.1.3)';
      return;
    }
    // OV-U106: uten fast sum er begrensningen uten beløp.
    if (!fastSum(p)) {
      if (begrenset !== null && begrenset !== undefined)
        feil[felt] =
          'byggherren godkjenner ikke fast sum for posten, så begrensningen etter punkt 34.1.3 står uten beløp';
      return;
    }
    if (ubesvart(p, 'begrenset_beloep')) {
      feil[felt] = 'mangler (punkt 34.1.3)';
      return;
    }
    const b = lesOere(felt, begrenset as Tall);
    if (b !== null && !feil[`${navn}.vurdering`] && !feil[`${navn}.godkjent_beloep`]) {
      const krevd = beloep(p.krevd)!;
      const godkjent = beregnGodkjentBeloep(p.vurdering, krevd, beloep(p.godkjent_beloep));
      if (b < NULL_OERE) feil[felt] = 'kan ikke være negativt';
      else if (b > godkjent) feil[felt] = 'er høyere enn det byggherren godkjenner for posten';
    }
  };
  if (ubesvart(null, 'varslet_i_tide')) feil.varslet_i_tide = 'mangler (punkt 34.1.2)';
  for (const p of svar.poster) {
    const navn = postnoekkel(p);
    kontrollerBeloepet(navn, p);
    if (medOppgjoersform(p) && ubesvart(p, 'aksepterer'))
      feil[`${navn}.aksepterer`] = 'mangler (punkt 34.2.2)';
    if ('gjelder' in p) continue;
    if (p.saerskilt === 'produktivitet') kontrollerBegrensningen(navn, p);
    // OV-U89 punkt 9: påberopelsen etter § 34.1.3 gjelder bare kravet etter annet ledd.
    else if (p.varslet_i_tide !== null && p.varslet_i_tide !== undefined)
      feil[`${navn}.varslet_i_tide`] =
        'påberopelsen etter punkt 34.1.3 gjelder bare kravet om nedsatt produktivitet og forstyrrelser';
  }
  if (Object.keys(feil).length) throw new UgyldigVurdering(feil);
}

/** Regn ut svaret av postene. Kaster `UgyldigVurdering` når svaret ikke er helt (B-13). */
export function beregnVederlag(svar: Vederlagssvar, regler: Varslingsplikt): Vederlagsberegning {
  kontroller(svar, regler);
  const p = beregnPreklusjon(svar, regler);
  const alle = postresultater(svar, p);
  const krevd = sum(alle.map((r) => r.krevd));
  // OV-U31, OV-U73: det første og det siste laget; en post uten fast beløp regnes ikke med.
  const iLaget = (i: number) => alle.map((r) => r.lag.at(i)!.beloep);
  const [foerste, siste] = [iLaget(0), iLaget(-1)];
  const totalGodkjent = sum(foerste.map((b) => b ?? NULL_OERE));
  // HF-U5: ikke «godkjent» når byggherren ikke aksepterer oppgjørsformen, bestrider justeringen
  // eller gjør gjeldende at varselet etter § 34.3.3 kom for sent (arbeidsvalg 2 og 3 i
  // spørsmålsfilene 09.11 og 10.11 for #1663).
  const metodeendring = svar.poster.some((post) => {
    const r = regelen(post);
    return ikkeAkseptert(post) || (r !== undefined && (r.varselForSent || r.justering === false));
  });
  // Med påberopelsen etter § 34.1.3 er 0 kr for den særskilte posten i det første laget et avslag.
  const skalBliNull = (begrenset: boolean) =>
    svar.poster.some((post) => post.blir_null && !(begrenset && erProduktivitet(post)));
  const visSubsidiaert = lagene(p, svar).antall > 1;
  const uten = sum(siste.map((b) => b ?? NULL_OERE));
  return {
    beregnings_resultat: resultatAvBeloep(
      krevd,
      totalGodkjent,
      metodeendring,
      foerste.includes(null) || skalBliNull(p.produktivitet)
    ),
    total_godkjent_beloep: totalGodkjent,
    total_krevd_beloep: krevd,
    poster: alle,
    subsidiaer_resultat: visSubsidiaert
      ? resultatAvBeloep(krevd, uten, metodeendring, siste.includes(null) || skalBliNull(false))
      : null,
    subsidiaer_godkjent_beloep: visSubsidiaert ? uten : null,
    preklusjon: p,
  };
}

/** § 34.1.2: innsigelsen mot varselet gjelder bare kategoriene der varslingsplikten gjelder. */
export function kontrollerVarseletForVederlag(
  v: { hovedkrav_varslet_i_tide?: unknown },
  hovedkategori: string | null,
  regler: Regelsett
): void {
  if (
    v.hovedkrav_varslet_i_tide != null &&
    !regler.gjelderVarslingspliktenForVederlag(hovedkategori)
  )
    throw new UgyldigVurdering({
      hovedkrav_varslet_i_tide: 'gjelder bare svikt og andre forhold (punkt 34.1.2)',
    });
}

/**
 * Svarene på oppgjørsformen for en kravpost regelen krever, og som er ubesvart (#2025): den
 * oppgjørsformen byggherren mener når beregningsregelen ikke godtas eller tilbudet ikke
 * aksepteres, uten kravet om tilbud (arbeidsvalget i #479, svar 3 A 10.11 for #1663), og
 * justeringen når byggherren godtar justerte enhetspriser. Kilden for kravet om justeringen
 * kontrolleres i #2025 (arbeidsvalget 16.11).
 */
export function ubesvartIKravposten(
  p: {
    aksepterer?: unknown;
    oensket_oppgjoersform?: unknown;
    krever_tilbud?: unknown;
    godtar_justering?: unknown;
  },
  post: { oppgjoersform: Oppgjoersform; justert?: boolean }
): ('oensket_oppgjoersform' | 'godtar_justering')[] {
  return [
    ...(p.aksepterer === false && mangler(p.oensket_oppgjoersform) && p.krever_tilbud !== true
      ? (['oensket_oppgjoersform'] as const)
      : []),
    ...(justerteEnhetspriser(post) && p.aksepterer === true && mangler(p.godtar_justering)
      ? (['godtar_justering'] as const)
      : []),
  ];
}

/** Et spørsmål om oppgjørsformen for en kravpost (`stiltIKravposten`). */
export type SpoersmaalIKravposten =
  | 'aksepterer'
  | 'oensket_oppgjoersform'
  | 'krever_tilbud'
  | 'varslet_i_tide'
  | 'godtar_justering';

/**
 * Spørsmålene om oppgjørsformen byggherren tar stilling til for kravposten, gitt svaret så langt
 * (#2171): aksepten (§ 34.2.2, KA-U57 (d)), oppgjørsformen byggherren mener uten aksept
 * (arbeidsvalget i #479), kravet om tilbud for en beregningsregel som ikke er godtatt (KA-U69,
 * KA-U71), varselet etter § 34.3.3 og § 34.4 (KA-U64, VS-U56) og justeringen for justerte
 * enhetspriser (KA-U68, VS-U56). Et svar på et spørsmål som ikke stilles, avviser
 * `kontrollerOppgjoersformen`. Etter § 34.4 er «i tide» bare oppgivelsen av en innsigelse som
 * står (`kontrollerOppgivelsenEtter344`, VS-U63). Kravet om tilbud sendes med `aksepterer: false`
 * (KA-U71).
 */
export function stiltIKravposten(
  p: { aksepterer?: unknown },
  post: { oppgjoersform: Oppgjoersform; justert?: boolean }
): SpoersmaalIKravposten[] {
  const justert = justerteEnhetspriser(post);
  return [
    'aksepterer',
    ...(p.aksepterer === false ? (['oensket_oppgjoersform'] as const) : []),
    ...(etterBeregningsregel(post) && p.aksepterer !== true ? (['krever_tilbud'] as const) : []),
    ...(post.oppgjoersform === 'regningsarbeid' || justert ? (['varslet_i_tide'] as const) : []),
    ...(justert ? (['godtar_justering'] as const) : []),
  ];
}

/**
 * Standpunktet til oppgjørsformen for kravposten `navn` (KA-U57 (d), KA-U54), kravet om tilbud
 * (KA-U69, KA-U71), varselet etter § 34.3.3 eller § 34.4 (KA-U64) og justeringen (KA-U68),
 * mot TEs oppgjørsform for posten. Feilene står på `<navn>.<felt>`.
 */
export function kontrollerOppgjoersformen(
  navn: string,
  p: {
    aksepterer?: unknown;
    oensket_oppgjoersform?: unknown;
    krever_tilbud?: unknown;
    varslet_i_tide?: unknown;
    godtar_justering?: unknown;
  },
  post: { oppgjoersform: Oppgjoersform; justert?: boolean }
): void {
  const feil: Record<string, string> = {};
  const ubesvart = ubesvartIKravposten(p, post);
  const felt = `${navn}.oensket_oppgjoersform`;
  const regel = post.oppgjoersform === 'tilbud' ? null : post.oppgjoersform;
  const kreverTilbud = p.krever_tilbud === true;
  const hva = regel ? 'beregningsregelen ikke godtas' : 'tilbudet ikke aksepteres (punkt 34.2.2)';
  // Arbeidsvalget i #479: uten aksept oppgir byggherren oppgjørsformen, ellers ikke. Svar 3 A
  // 10.11 for #1663: med kravet om tilbud er den valgfri.
  if (p.oensket_oppgjoersform != null && !METODER.includes(p.oensket_oppgjoersform as never))
    feil[felt] = `${String(p.oensket_oppgjoersform)} er ikke en oppgjørsform byggherren kan mene`;
  else if (ubesvart.includes('oensket_oppgjoersform')) feil[felt] = `mangler når ${hva}`;
  else if (p.aksepterer !== false && p.oensket_oppgjoersform != null)
    feil[felt] = `gjelder bare når ${hva}`;
  // OV-U115 punkt 1 og 5: byggherren mener ikke den beregningsregelen TE krever.
  else if (
    regel &&
    p.oensket_oppgjoersform != null &&
    p.oensket_oppgjoersform !== denAndreRegelen(regel)
  )
    feil[felt] = 'er oppgjørsformen totalentreprenøren krever';
  if (p.krever_tilbud != null && typeof p.krever_tilbud !== 'boolean')
    feil[`${navn}.krever_tilbud`] = 'er verken true eller false';
  // KA-U69
  else if (kreverTilbud && !regel)
    feil[`${navn}.krever_tilbud`] =
      'gjelder bare en kravpost etter en beregningsregel (punkt 34.2.1)';
  // KA-U71: kravet om tilbud og en godtatt beregningsregel utelukker hverandre.
  else if (kreverTilbud && p.aksepterer !== false)
    feil[`${navn}.krever_tilbud`] =
      'kan ikke stå når byggherren godtar beregningsregelen for kravposten';
  const justert = justerteEnhetspriser(post);
  // KA-U64: varselet etter § 34.3.3 gjelder justerte enhetspriser, og § 34.4 regningsarbeid.
  const trengerVarsel = post.oppgjoersform === 'regningsarbeid' || justert;
  if (p.varslet_i_tide != null && typeof p.varslet_i_tide !== 'boolean')
    feil[`${navn}.varslet_i_tide`] = 'er verken true eller false';
  else if (p.varslet_i_tide != null && !trengerVarsel)
    feil[`${navn}.varslet_i_tide`] =
      'gjelder bare varselet etter punkt 34.3.3 for justerte enhetspriser og punkt 34.4 for regningsarbeid';
  // KA-U68: justeringen gjelder justerte enhetspriser, og byggherren tar stilling til den når
  // beregningsregelen godtas. Uten aksept står den subsidiært og er valgfri (VS-U56).
  if (p.godtar_justering != null && typeof p.godtar_justering !== 'boolean')
    feil[`${navn}.godtar_justering`] = 'er verken true eller false';
  else if (p.godtar_justering != null && !justert)
    feil[`${navn}.godtar_justering`] = 'gjelder bare en kravpost med justerte enhetspriser';
  else if (ubesvart.includes('godtar_justering'))
    feil[`${navn}.godtar_justering`] =
      'mangler når byggherren godtar beregningsregelen (punkt 34.3.2)';
  if (Object.keys(feil).length) throw new UgyldigVurdering(feil);
}

/**
 * VS-U79, VS-U87 punkt 30–32: vurderingene i byggherrens svar på et varsel som står alene. Svaret på varselet etter § 34.3.3 har standpunktet til justeringen, som
 * en kravpost med justerte enhetspriser der beregningsregelen er godtatt, og kan si at varselet kom
 * for sent eller uttrykkelig i tide (svar 3 A). Svaret på varselet etter § 34.4 har bare
 * standpunktet til varselet, og «i tide» er oppgivelsen av en innsigelse som står
 * (`kontrollerOppgivelsenEtter344`). Feilene står på `<navn>.<felt>`, og `navn` er `varselet` eller kravposten.
 */
export function kontrollerSvaretPaaVarselet(
  hjemmel: Vederlagsvarselhjemmel,
  v: Record<string, unknown>,
  innsigelsenStaar: boolean,
  navn = 'varselet',
  gjelderOgsaa3412 = false
): void {
  const ukjent = Object.keys(v).filter(
    (f) => f !== 'varslet_i_tide' && f !== 'godtar_justering' && f !== 'hovedkrav_varslet_i_tide'
  );
  const feil: Record<string, string> = Object.fromEntries(
    ukjent.map((f) => [`${navn}.${f}`, 'kjernen leser ikke feltet i svaret på varselet'])
  );
  try {
    kontrollerVarseletForKravet(v, '34.1.2', 'hovedkrav_varslet_i_tide', gjelderOgsaa3412, navn);
  } catch (e) {
    if (!(e instanceof UgyldigVurdering)) throw e;
    Object.assign(feil, e.feil);
  }
  // VS-U87 punkt 32.
  if (hjemmel === '34.1.2' || hjemmel === '34.1.3') {
    if (v.godtar_justering != null)
      feil[`${navn}.godtar_justering`] = `gjelder ikke varselet etter punkt ${hjemmel}`;
    if (typeof v.varslet_i_tide !== 'boolean')
      feil[`${navn}.varslet_i_tide`] =
        v.varslet_i_tide == null
          ? `mangler: svaret på varselet etter punkt ${hjemmel} har bare standpunktet til varselet`
          : 'er verken true eller false';
    if (Object.keys(feil).length) throw new UgyldigVurdering(feil);
    return;
  }
  const post =
    hjemmel === '34.4'
      ? ({ oppgjoersform: 'regningsarbeid' } as const)
      : ({ oppgjoersform: 'enhetspriser', justert: true } as const);
  try {
    kontrollerOppgjoersformen(navn, { ...v, aksepterer: true }, post);
  } catch (e) {
    if (!(e instanceof UgyldigVurdering)) throw e;
    Object.assign(feil, e.feil);
  }
  if (hjemmel === '34.4' && v.varslet_i_tide == null && !feil[`${navn}.varslet_i_tide`])
    feil[`${navn}.varslet_i_tide`] =
      'mangler: svaret på varselet etter punkt 34.4 har bare standpunktet til varselet';
  try {
    kontrollerOppgivelsenEtter344(navn, v, post, innsigelsenStaar);
  } catch (e) {
    if (!(e instanceof UgyldigVurdering)) throw e;
    Object.assign(feil, e.feil);
  }
  if (Object.keys(feil).length) throw new UgyldigVurdering(feil);
}

/**
 * VS-U100, VS-U138: standpunktet etter § 34.1.2, som gjelder hele vederlagskravet, eller etter
 * § 34.1.3, i et svar bare på varselet. `kanBesvares` er at svaret kan ta stilling til varselet.
 * Feilen står på `<navn>.<felt>` når `navn` er gitt (`varselet` eller kravposten), så samme felt
 * ikke står to ganger når feilene samles.
 */
export function kontrollerVarseletForKravet(
  v: { hovedkrav_varslet_i_tide?: unknown; produktivitet_varslet_i_tide?: unknown },
  hjemmel: '34.1.2' | '34.1.3',
  feltet: 'hovedkrav_varslet_i_tide' | 'produktivitet_varslet_i_tide',
  kanBesvares: boolean,
  navn?: string
): void {
  const standpunkt = v[feltet];
  if (standpunkt === undefined) return;
  const felt = navn ? `${navn}.${feltet}` : feltet;
  if (!kanBesvares)
    throw new UgyldigVurdering({
      [felt]: `standpunktet etter punkt ${hjemmel} kan ikke gis i dette svaret på varselet`,
    });
  if (typeof standpunkt !== 'boolean')
    throw new UgyldigVurdering({ [felt]: 'er verken true eller false' });
}

/**
 * VS-U80, VS-U77 punkt 9 første setning: et svar fra løsningen viser til byggherrens innsigelse
 * mot varselet for kravposten fra et tidligere svar og gjentar den, eller gir den opp
 * uttrykkelig. `innsigelsenStaar` er at byggherrens siste standpunkt til varselet før svaret
 * gjorde den gjeldende. Et svar lagt til kan være taust og leses da med innsigelsen (VS-U81), så
 * kontrollen gjelder bare et svar fra løsningen. Feilen står på `<navn>.<felt>`.
 */
export function kontrollerInnsigelsenSomStaar(
  navn: string,
  p: {
    varslet_i_tide?: unknown;
    hovedkrav_varslet_i_tide?: unknown;
    produktivitet_varslet_i_tide?: unknown;
  },
  innsigelsenStaar: boolean,
  felt:
    | 'varslet_i_tide'
    | 'hovedkrav_varslet_i_tide'
    | 'produktivitet_varslet_i_tide' = 'varslet_i_tide'
): void {
  if (innsigelsenStaar && p[felt] == null)
    throw new UgyldigVurdering({
      [`${navn}.${felt}`]:
        'mangler: byggherren har gjort gjeldende i et tidligere svar at varselet kom for sent, så svaret må gjenta innsigelsen eller gi den opp',
    });
}

/**
 * VS-U137 punkt 10: et svar på kravet fra løsningen sier om innsigelsen mot varselet, som er gjort gjeldende
 * for en annen kravpost, også gjelder denne. `uavklart` er at byggherren må ta stilling. Feilen står på
 * `<navn>.varslet_i_tide`.
 */
export function kontrollerInnsigelsenForAnnenKravpost(
  navn: string,
  p: { varslet_i_tide?: unknown },
  uavklart: boolean
): void {
  if (uavklart && p.varslet_i_tide == null)
    throw new UgyldigVurdering({
      [`${navn}.varslet_i_tide`]:
        'mangler: byggherren har gjort gjeldende for en annen kravpost at det samme varselet kom for sent, så svaret må si om innsigelsen også gjelder denne',
    });
}

/**
 * VS-U63 (VS-U77 punkt 31): for varselet etter § 34.4 tilbys ikke «i tide». Byggherren kan bare
 * gi opp innsigelsen mot varselet for kravposten (VS-U121), og
 * `varslet_i_tide: true` er da oppgivelsen, eller at innsigelsen for en annen kravpost ikke gjelder denne
 * (VS-U137 punkt 12). `innsigelsenStaar` er at byggherrens siste standpunkt til varselet for posten før
 * svaret gjorde den gjeldende, eller at byggherren må ta stilling. Kontrollen leser saken og
 * gjøres av kommandoen, ikke av utregningen (`kontrollerOppgjoersformen`). Feilen står på
 * `<navn>.varslet_i_tide`.
 */
export function kontrollerOppgivelsenEtter344(
  navn: string,
  p: { varslet_i_tide?: unknown },
  post: { oppgjoersform: Oppgjoersform },
  innsigelsenStaar: boolean
): void {
  if (post.oppgjoersform === 'regningsarbeid' && p.varslet_i_tide === true && !innsigelsenStaar)
    throw new UgyldigVurdering({
      [`${navn}.varslet_i_tide`]:
        'byggherren har ikke gjort gjeldende noen innsigelse mot varselet etter punkt 34.4 for kravposten, så det er ingen innsigelse å gi opp',
    });
}
