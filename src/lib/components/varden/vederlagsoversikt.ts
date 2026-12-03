/**
 * Det siden for vederlaget viser i kortet «Kravet og svaret» (BF-44, U-2–U-4, U-13, U-14), lest
 * av kjernens utledning og av svaret slik det ble sendt (MM-U50, D-1 og D-2): kravet som
 * gjelder med postene, det byggherren godkjenner i hvert lag med vilkåret og det laget bygger
 * på, oversiktstabellen slik brevet har den (OV-U73) og forbeholdet etter GR-U34 (D-3).
 * Modulen avgjør ingenting selv.
 */

import { OVERSIKTEN } from '#kjerne/frosset/tekst.ts';
import { beloep, tilTall, type Oere } from '#kjerne/regler/beloep.ts';
import {
  beloepeneILagene,
  erInnsigelseIVederlaget,
  innsigelsenIVederlaget,
  krevdSamlet,
  kravposterI,
} from '#kjerne/spor/vederlag/format.ts';
import { posteneIOversikten } from '#kjerne/spor/vederlag/tekst.ts';
import { plassene } from '#kjerne/frosset/byggeklosser.ts';
import type { Krav, Kravpost, Oppgjoersform, Standpunkt, Svar } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/utled.ts';
import { varseleneIEldreKrav, varseletFoerKravet } from '#lib/kjernesak/vederlagskrav.ts';
import { varsleneIVederlaget, type VarseletIVederlaget } from '#lib/kjernesak/kontekst.svelte.ts';
import { underOverskriften, type Brevet } from './lesing';
import { lageneISvaret, medForbehold, type Svarlaget } from './svarlagene';

/** Et lag i byggherrens svar, med beløpet byggherren godkjenner (U-2). */
export interface Laget extends Svarlaget {
  /** Summen byggherren godkjenner i laget, og `null` i et lag med en grunn fra forholdet. */
  beloep: number | null;
  /** Beløpet per post med fast beløp, lest fra samme utregning som summen. */
  postbeloep: ReadonlyMap<string, number>;
  /**
   * Brevets tekst om oppgjørsformen når ingen post har et beløp i laget fordi byggherren ikke
   * godtar oppgjørsformen, i stedet for 0 kr (oppdragsgiver 03.12, #2584). Ellers `null`.
   */
  forklaring: string | null;
}

/** En post i kravet som gjelder, med oppgjørsformen og det krevde beløpet (U-4). */
export interface Posten {
  /** Nøkkelen til posten: betegnelsen, eller `'produktivitet'` (`posteneIOversikten`). */
  post: string;
  /** Navnet kjernen gir raden for posten (`posteneIOversikten`). */
  navn: string;
  oppgjoersform: Oppgjoersform | null;
  krevd: number | null;
  kravpost: Kravpost | null;
  /**
   * Innsigelsen mot beregningsregelen for posten, som et senere lag for posten gjelder hvis ikke
   * fører frem (OV-U32, svar A 24.11 i #2242).
   */
  innsigelser: Postinnsigelse[];
}

/** En innsigelse som bare gjelder én kravpost i vederlaget. */
export type Postinnsigelse = 'beregningsregel';

export interface KravetOgSvaret {
  kravbrev: Brevet;
  /** Brevet med svaret på kravet som gjelder, eller `null` før byggherren har svart på det. */
  svarbrev: Brevet | null;
  /** Summen av de faste beløpene i kravet, og `null` uten et fast beløp (OV-U73). */
  krevd: number | null;
  poster: Posten[];
  lagene: Laget[];
  /** Oversiktstabellen slik brevet har den, med kolonnene først og summen sist (U-14). */
  tabell: string[][] | null;
  /** Nøkkelen til posten for hver rad i tabellen etter kolonnene (`Avsnitt.poster`). */
  postradene: string[];
  /** Svaret ble gitt mens forholdet ikke var besvart, så forbeholdet gjelder (GR-U34, D-3). */
  forbehold: boolean;
}

const somTall = (oere: Oere | null) => (oere === null ? null : tilTall(oere));

/** Postene i kravet med navnene oversiktstabellen gir dem (`posteneIOversikten`). */
const postene = (krav: Krav): Posten[] =>
  posteneIOversikten(krav).map((p) => ({
    post: p.post,
    navn: p.navn,
    oppgjoersform: p.kravpost?.oppgjoersform ?? null,
    krevd: somTall(p.krevd),
    kravpost: p.kravpost,
    innsigelser: [],
  }));

/**
 * Innsigelsen i svaret mot beregningsregelen for kravposten `id`, med et standpunkt til posten i
 * et senere lag (`erInnsigelseIVederlaget`, `lagIKravposten`, OV-U32). Justeringen står alltid i
 * det siste laget for posten, så den får aldri et vilkår her.
 */
function innsigelserIPosten(svar: Svar, id: string): Postinnsigelse[] {
  const plass = plassene(svar, svar.beslutningsgrunnlag.virkninger, 0);
  const lag = (x: Standpunkt) => plass.standpunkt(x.id).lag;
  const senere = (l: number) =>
    svar.standpunkter.some((x) => 'gjelder' in x && x.gjelder === id && (lag(x) ?? 0) > l);
  return svar.standpunkter.flatMap((x): Postinnsigelse[] => {
    // Et tilbud etter § 34.2.2 er ikke en beregningsregel (`lagIKravposten` hopper over det).
    if (x.art !== 'oppgjoersform' || x.hjemmel === '34.2.2' || !erInnsigelseIVederlaget(x))
      return [];
    const l = lag(x);
    return x.gjelder === id && l !== null && senere(l) ? ['beregningsregel'] : [];
  });
}

/** Henvisningene til NS 8407 i parentes, som kortet utelater (oppdragsgiver 03.12, #2584). */
const UTEN_HENVISNING = / \(punkt[\s\u00a0][^)]*\)/g;

/**
 * Kravet som gjelder i vederlaget og byggherrens svar på det, eller `null` uten krav. `alle` er
 * brevene i saken (`brevene(u)`).
 */
export function kravetOgSvaret(u: Utledning, alle: Brevet[]): KravetOgSvaret | null {
  const s = u.spor.vederlag;
  const krav = s.gjeldendeKrav;
  if (!krav) return null;
  const brev = (id: string) => alle.find((b) => b.id === id) ?? null;
  const kravbrev = brev(krav.dokument);
  if (!kravbrev) return null;
  const samlet = krevdSamlet(krav);
  const svar = s.gjeldendeSvar?.gjelder === krav.id ? s.gjeldendeSvar : null;
  const svarbrev = svar ? brev(svar.dokument) : null;
  const ut: KravetOgSvaret = {
    kravbrev,
    svarbrev,
    krevd: samlet > 0n ? tilTall(samlet) : null,
    poster: postene(krav),
    lagene: [],
    tabell: null,
    postradene: [],
    forbehold: false,
  };
  if (!svar || !svarbrev) return ut;

  // Laget i sporet er laget i brevet uten grunnene fra forholdet foran (OV-U73, HF-U34).
  const iLagene = [...beloepeneILagene(svar.utregning)];
  const sporlag = Math.max(0, ...iLagene.map(([, l]) => l.length));
  const medBeloep = iLagene.filter(([, lag]) => lag.some((belop) => belop !== null));
  // I et lag står postens siste beløp i laget eller før, også over et lag uten beløp (KA-U72), og
  // 0 kr før det første, som i tabellen i brevet (OV-U73, LV-U33). Summen regnes i hele øre.
  const medPostbeloep = new Set<Laget>();
  const lagene: Laget[] = lageneISvaret(u, svar, alle, sporlag, null, innsigelsenIVederlaget).map(
    (l) => {
      const postbeloep = new Map<string, number>();
      let sum = 0n;
      let harBeloep = false;
      if (l.iSporet > 0) {
        for (const [post, lag] of medBeloep) {
          const foer = lag.slice(0, l.iSporet).findLast((x) => x !== null);
          harBeloep ||= foer !== undefined;
          const belop = foer ?? 0;
          postbeloep.set(post, belop);
          sum += beloep(belop) ?? 0n;
        }
      }
      const laget: Laget = {
        ...l,
        postbeloep,
        beloep: l.iSporet < 1 ? null : tilTall(sum),
        forklaring: null,
      };
      if (harBeloep) medPostbeloep.add(laget);
      return laget;
    }
  );
  // Byggherren mener en annen oppgjørsform: brevet sier det i punktet for posten, uten beløp.
  const avvist = new Set<string>();
  for (const l of lagene) {
    for (const { standpunkt: sp } of l.standpunkter)
      if (sp.art === 'oppgjoersform' && !sp.aksepterer && sp.oensket) avvist.add(sp.gjelder);
    if (l.beloep === null || medPostbeloep.has(l) || !avvist.size) continue;
    const punktene = ut.poster.flatMap((p) =>
      p.kravpost && avvist.has(p.kravpost.id)
        ? (svarbrev.avsnitt ?? []).filter((a) => a.punkt === p.post)
        : []
    );
    const tekst = punktene.flatMap(underOverskriften).join(' ').replace(UTEN_HENVISNING, '');
    if (tekst) l.forklaring = tekst;
  }
  const oversikten = svarbrev.avsnitt?.find((a) => a.punkt === OVERSIKTEN);
  const tabell = oversikten?.oppbygning?.art === 'tabell' ? oversikten.oppbygning.rader : null;
  return {
    ...ut,
    poster: ut.poster.map((p) => ({
      ...p,
      innsigelser: p.kravpost ? innsigelserIPosten(svar, p.kravpost.id) : [],
    })),
    // MM-U50: leseren har kontrollert at nøklene svarer til radene.
    postradene: tabell ? (oversikten?.poster ?? []) : [],
    lagene,
    tabell,
    forbehold: medForbehold(u, svar, svarbrev),
  };
}

/**
 * Posten rad `r` i oversiktstabellen i svarbrevet gjelder, etter nøkkelen i brevet (svaret 16.11
 * i #1997). `r` teller radene etter kolonnene, så summen gir ingen post.
 */
export const postIRaden = (k: KravetOgSvaret, r: number): Posten | undefined =>
  k.poster.find((p) => p.post === k.postradene[r]);

/** Summen av de faste beløpene i hvert krav i vederlaget, etter brevet med kravet (U-12). */
export function kravbeloepene(u: Utledning): Map<string, number> {
  return new Map(
    u.spor.vederlag.krav.flatMap((k) => {
      const sum = krevdSamlet(k);
      return sum > 0n ? [[k.dokument, tilTall(sum)] as const] : [];
    })
  );
}

/**
 * Hjemlene et krav i vederlaget også er varselet etter, etter brevet med kravet (U-12): kravet er
 * brevet kjernen leser som varselet etter hjemmelen (`varseletFoerKravet`, OV-U5), og brevet har
 * punktet for varselet, som det får der varslingsplikten gjelder (VS-U3, OV-U15). Et brev uten
 * punktet sier ikke at det varsler, og står uten hjemmelen.
 */
export function varsleneIKravene(u: Utledning, alle: Brevet[]): Map<string, string[]> {
  const ut = new Map<string, string[]>();
  for (const hjemmel of ['34.1.2', '34.1.3'] as const) {
    const id = varseletFoerKravet(u, hjemmel);
    const brev = alle.find((b) => b.id === id);
    if (!brev || !u.spor.vederlag.krav.some((k) => k.dokument === brev.id)) continue;
    if (!brev.avsnitt?.some((a) => a.punkt === hjemmel)) continue;
    ut.set(brev.id, [...(ut.get(brev.id) ?? []), hjemmel]);
  }
  return ut;
}

/**
 * U-15 i BF-49, OV-U120: kravpostene et eldre krav er varselet for, etter brevet med det eldre
 * kravet (`varseleneIEldreKrav`).
 */
export function varseletIEldreKrav(u: Utledning): Map<string, string[]> {
  const navn = new Map(
    [...u.spor.vederlag.kravUtenforRekken, ...u.spor.vederlag.krav]
      .flatMap(kravposterI)
      .map((p) => [p.id, p.betegnelse])
  );
  const ut = new Map<string, string[]>();
  for (const v of varseleneIEldreKrav(u)) {
    const betegnelse = navn.get(v.gjelder);
    if (betegnelse && !ut.get(v.dokument)?.includes(betegnelse))
      ut.set(v.dokument, [...(ut.get(v.dokument) ?? []), betegnelse]);
  }
  return ut;
}

/** En linje i tidslinja «Varsler og datoer»: et varsel som er gitt, med brevet (U-3 i BF-52). */
export interface Varsellinje {
  noekkel: string;
  naar: string;
  hjemmel: VarseletIVederlaget['hjemmel'];
  gitt: VarseletIVederlaget['gitt'];
  arbeid: string | null;
  brev: Brevet;
}

/**
 * U-3 i BF-52: én linje per varsel om vederlagsjustering som er gitt, også i et krav, med dagen
 * som gjelder og brevet (`varsleneIVederlaget`). Et varsel uten lesbar dato står ikke.
 */
export function varsellinjene(u: Utledning, alle: readonly Brevet[]): Varsellinje[] {
  const brev = new Map(alle.map((b) => [b.id, b]));
  return varsleneIVederlaget(u).flatMap((v) => {
    const b = brev.get(v.dokument);
    return b && v.sendt !== null
      ? [
          {
            noekkel: `${v.id}:${v.hjemmel}:${v.kravpost ?? ''}`,
            naar: v.sendt,
            hjemmel: v.hjemmel,
            gitt: v.gitt,
            arbeid: v.arbeid ?? null,
            brev: b,
          },
        ]
      : [];
  });
}
