/**
 * Byggherrens svar på vederlagskravet, NS 8407 § 34, over postene i kravet. Beløp regnes i
 * hele øre (`beloep.ts`).
 */

import { beloep, BroekdelAvOere, heleOere, NULL_OERE, UgyldigBeloep, type Oere } from './beloep.ts';
import {
  BELOEPSVURDERINGER,
  mangler,
  type Beloepsvurdering,
  type Saerskilt,
  type Vederlagsresultat,
} from './typer.ts';
import { UgyldigVurdering } from './feil.ts';
import {
  etterBeregningsregel,
  MENER_OM_VARSELET,
  type MenerOmVarselet,
  type Oppgjoersform,
  type Formutfall,
  type Vederlagsvilkaar,
  type Vederlagsledd,
  type Beregningsregel,
  type Kravpost,
  type Kravpostvarsel,
  type Standpunkt,
  type Vederlagsvarselhjemmel,
} from '../typer.ts';
import type { Regelsett } from './regelsett.ts';

type Tall = number | string;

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
  beregningsregel?: {
    varselForSent: boolean;
    justering: boolean | null;
    form: 'enhetspriser' | 'regningsarbeid';
    justert: boolean;
  };
  oensket_oppgjoersform?: 'enhetspriser' | 'regningsarbeid';
  oensket_justert?: boolean;
  hvis_kravets_form?: boolean;
  krever_tilbud?: boolean;
  staar_igjen?: string;
  /** Kravposten er krevd etter § 34.1.3 annet ledd (OV-U152). */
  saerskilt?: Saerskilt;
  /** Standpunktet til varselet etter § 34.1.3, og beløpet etter begrensningen (VS-U5, OV-U22). */
  saerskilt_varslet_i_tide?: boolean | null;
  begrenset_beloep?: Tall | null;
  saerskilt_mener_om_varselet?: unknown;
  hvis_for_sent?: Tall | 'gjelder_ikke' | null;
}

/** Rigg og drift. `varslet_i_tide` avvises, se `kontroller` (OV-U89 punkt 9). */
export interface RiggOgDriftsvar extends Postbeloep {
  saerskilt: 'rigg_og_drift';
  varslet_i_tide?: unknown;
}

export type Postsvar = Kravpostsvar | RiggOgDriftsvar;

/**
 * Byggherrens svar på vederlagskravet, én post per post i kravet (OV-U23, KA-U57 (c)).
 * `hovedkategori` er kategorien i påberopelsen, og `varslet_i_tide` er påberopelsen etter
 * § 34.1.2, som gjelder hele kravet (OV-U27).
 */
export interface Vederlagssvar {
  hovedkategori: string | null;
  varslet_i_tide?: boolean | null;
  poster: Postsvar[];
}

/** Feltene i en feil: `<post>.<felt>`, der posten er `gjelder` eller `saerskilt`. */
export const postnoekkel = (p: Postsvar): string => ('gjelder' in p ? p.gjelder : p.saerskilt);

/** Det byggherren godkjenner for én post, i øre. */
export interface Postresultat {
  post: Postsvar;
  krevd: Oere;
  ledd: Vederlagsledd<Oere>[];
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
  /** § 34.1.2 */
  hovedkrav: boolean;
  /** § 34.1.3, for kravpostene med en slik innsigelse. */
  saerskilt: string[];
}

export function gjelderVarslingspliktenForVederlag(hovedkategori: string | null): boolean {
  return hovedkategori === 'svikt' || hovedkategori === 'andre_forhold';
}

/** Predikatet for § 34.1.2 leses av regelsettet, som i standpunktene (#490). */
type Varslingsplikt = Pick<Regelsett, 'gjelderVarslingspliktenForVederlag'>;

/** Posten er en kravpost, med en oppgjørsform (OV-U106, OV-U152). */
const erKravpost = (p: Postsvar): p is Kravpostsvar => 'gjelder' in p;

/** Begrensningen etter § 34.1.3 er påberopt for posten. */
const begrensningPaaberopt = (p: Postsvar): boolean =>
  erKravpost(p) && p.saerskilt_varslet_i_tide === false;

export function beregnPreklusjon(svar: Vederlagssvar): Preklusjon {
  return {
    hovedkrav: svar.varslet_i_tide === false,
    saerskilt: svar.poster.filter(begrensningPaaberopt).map(postnoekkel),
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

/** Byggherren aksepterer ikke tilbudet for posten (§ 34.2.2, KA-U57 (d), OV-U106). */
const ikkeAkseptert = (p: Postsvar): boolean => erKravpost(p) && p.aksepterer === false;

const regelen = (p: Postsvar) => (erKravpost(p) ? p.beregningsregel : undefined);

/**
 * Byggherren godkjenner fast sum for posten: tilbudet er akseptert, eller ikke besvart ennå. Bare
 * da står beløpet etter begrensningen etter § 34.1.3 (OV-U106, OV-U89 punkt 8).
 */
const fastSum = (p: Postsvar): boolean => !regelen(p) && !ikkeAkseptert(p);

/** Et spørsmål regelen krever svar på, og som er ubesvart: i hele kravet (`post` er `null`) eller i en post. */
export type UbesvartIVederlaget =
  | { post: null; felt: 'varslet_i_tide' }
  | {
      post: Kravpostsvar;
      felt:
        | 'vurdering'
        | 'godkjent_beloep'
        | 'aksepterer'
        | 'saerskilt_varslet_i_tide'
        | 'begrenset_beloep';
    }
  | { post: RiggOgDriftsvar; felt: 'vurdering' | 'godkjent_beloep' };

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
 * kravpost (§ 34.2.2, KA-U57 (d)), for en særskilt kravpost varselet etter § 34.1.3, og beløpet
 * etter begrensningen når den er påberopt, også for en vanlig kravpost (VS-U167). Spørsmålet om
 * varselet etter § 34.3.3 og § 34.4 står i `stiltIKravposten`.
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
      if (p.saerskilt !== 'rigg_og_drift')
        ut.push({ post: p, felt: 'aksepterer', besvart: !mangler(p.aksepterer) });
      if (p.saerskilt)
        ut.push({
          post: p,
          felt: 'saerskilt_varslet_i_tide',
          besvart: !mangler(p.saerskilt_varslet_i_tide),
        });
      // Valg 2 i #1047, OV-U106: beløpet etter begrensningen når den er påberopt og byggherren
      // godkjenner fast sum for posten.
      if (begrensningPaaberopt(p) && fastSum(p))
        ut.push({ post: p, felt: 'begrenset_beloep', besvart: !mangler(p.begrenset_beloep) });
    } else for (const b of beloepet(p)) ut.push({ post: p, ...b });
  }
  return ut;
}

/** Spørsmålene regelen stiller i svaret som er påkrevd og ubesvart (`stilteSpoersmaal`). */
export function ubesvarteSpoersmaal(
  svar: Vederlagssvar,
  regler: Varslingsplikt
): UbesvartIVederlaget[] {
  return stilteSpoersmaal(svar, regler).filter((x) => !x.besvart);
}

/** Det byggherren sier om justeringen av enhetsprisene for en kravpost. */
export interface Justeringssvar {
  /** Totalentreprenøren krever justerte enhetspriser. */
  justert: boolean;
  godtar?: boolean | null;
  kreverTilbud?: boolean;
  oensket?: string;
  oensketJustert?: boolean;
  hvisKravetsForm?: boolean;
}

/** Byggherren avslår at enhetsprisene justeres, også når de ber om tilbud etter kontraktens enhetspriser (VS-U158). */
export const avslaarJusteringen = (x: Justeringssvar): boolean =>
  x.justert &&
  (x.godtar === false ||
    (x.kreverTilbud === true &&
      x.oensket === 'enhetspriser' &&
      !x.oensketJustert &&
      !x.hvisKravetsForm));

/** Vilkårene for formleddene, i rekkefølgen standpunktene står i svaret (VS-U146 punkt 15, VS-U158, VS-U160). */
export type Formvilkaar = 'annen' | 'avslag' | 'V6' | 'V7';

/** Vilkårene som gjelder, i rekkefølgen for `Formvilkaar`. */
export function formrekkefolgen(
  annen: boolean,
  avslag: boolean,
  v6: boolean,
  v7: boolean
): Formvilkaar[] {
  const rekke = avslag
    ? (['annen', 'avslag', 'V6', 'V7'] as const)
    : (['V6', 'annen', 'V7'] as const);
  return rekke.filter((h) =>
    h === 'annen' ? annen : h === 'avslag' ? avslag : h === 'V6' ? v6 : v7
  );
}

/** G7 a og VS-U158. Når begge svarene er kontraktens enhetspriser uten
 * justering, er standpunktet til oppgjørsformen selve avslaget på justeringen.
 */
const sammeAvslag = (post: Kravpostsvar) =>
  post.beregningsregel?.justert === true &&
  post.oensket_oppgjoersform === 'enhetspriser' &&
  !post.oensket_justert &&
  post.hvis_kravets_form === true &&
  post.beregningsregel.justering === false;

/** Ledd med oppgjørsform, i rekkefølgen i VS-U146 punkt 15, VS-U158 og VS-U160. */
function formleddene(
  post: Kravpostsvar,
  ordne: OrdneForm
): { vilkaar: Vederlagsvilkaar[]; utfall: Formutfall[] } {
  const r = post.beregningsregel;
  const justeringen: Justeringssvar = {
    justert: r?.justert === true,
    kreverTilbud: post.krever_tilbud,
    oensket: post.oensket_oppgjoersform,
    oensketJustert: post.oensket_justert,
    hvisKravetsForm: post.hvis_kravets_form,
  };
  const avslagetErFormen = avslaarJusteringen(justeringen) || sammeAvslag(post);
  const annen = post.aksepterer === false && !avslagetErFormen;
  const alternativ: Formutfall = post.oensket_oppgjoersform
    ? { form: post.oensket_oppgjoersform, ...(post.oensket_justert ? { justert: true } : {}) }
    : { form: 'avslaatt' };
  const kravets: Formutfall = r
    ? { form: r.form, ...(r.justering === true && !avslagetErFormen ? { justert: true } : {}) }
    : alternativ;
  const subsidiaert = annen && post.hvis_kravets_form === true;
  const v6 = begrensningPaaberopt(post);
  const v7 =
    r?.varselForSent === true &&
    (r.justert || r.justering === true || post.oensket_justert === true);
  const avslag =
    avslaarJusteringen({ ...justeringen, godtar: r?.justering }) &&
    (!annen || subsidiaert) &&
    (v6 || v7);
  const ledd = ordne(post, subsidiaert, avslag, v6, v7);
  const gir = (vilkaar: string[]): Formutfall => {
    const form =
      annen && (!subsidiaert || vilkaar.includes('annen'))
        ? alternativ
        : avslag && !vilkaar.includes('avslag')
          ? { form: 'enhetspriser' as const, justert: true as const }
          : kravets;
    if (form.form !== 'enhetspriser' && form.form !== 'regningsarbeid') return form;
    const begrensetAv: ('34.1.3' | '34.3.3')[] = [];
    if (vilkaar.includes('V6')) begrensetAv.push('34.1.3');
    if (vilkaar.includes('V7') && form.justert) begrensetAv.push('34.3.3');
    return { ...form, ...(begrensetAv.length ? { begrenset_av: begrensetAv } : {}) };
  };
  const utfall = [
    ...ledd.map((_, i) => gir(ledd.slice(i))),
    avslag ? { form: 'ikke_sagt' as const } : gir([]),
  ];
  return { vilkaar: ledd.map(vilkaarForForm), utfall };
}

type OrdneForm = (post: Kravpostsvar, ...valg: Parameters<typeof formrekkefolgen>) => Formvilkaar[];

export const vilkaarForForm = (v: Formvilkaar): Exclude<Vederlagsvilkaar, '34.1.2'> =>
  v === 'V6' ? '34.1.3' : v === 'V7' ? '34.3.3' : v;

/** Leddet gir ikke totalentreprenøren noe for kravposten. */
export const girIkkeOppgjoer = (o: Formutfall | undefined): boolean =>
  o?.form === 'tapt' || (o?.form === 'avslaatt' && o.staar_igjen === undefined);

/** VS-U146 punkt 15: når begge innsigelsene gjelder en fast sum i et nytt svar. */
export const foerstVedFastSum = (): '34.1.2' | '34.1.3' => '34.1.2';

type OrdneFastSum = (post: Postsvar) => ReturnType<typeof foerstVedFastSum>;

/** OV-U155, VS-U164 og #3631: et tomt felt betyr tapt, et oppgitt null er et beløp. */
export function postresultater(
  svar: Vederlagssvar,
  p = beregnPreklusjon(svar),
  ordne: OrdneForm = (_, ...valg) => formrekkefolgen(...valg),
  foerst: OrdneFastSum = foerstVedFastSum
): Postresultat[] {
  return svar.poster.map((post) => {
    const krevd = beloep(post.krevd)!;
    const vilkaar: Vederlagsvilkaar[] = [];
    const utfall: (Oere | Formutfall)[] = [];
    const utenFastSum = erKravpost(post) && !fastSum(post);
    if (utenFastSum) {
      const form = formleddene(post, ordne);
      vilkaar.push(...form.vilkaar);
      utfall.push(...form.utfall);
    } else {
      if (erKravpost(post) && begrensningPaaberopt(post)) {
        vilkaar.push('34.1.3');
        utfall.push(beloep(post.begrenset_beloep) ?? NULL_OERE);
      }
      utfall.push(beregnGodkjentBeloep(post.vurdering, krevd, beloep(post.godkjent_beloep)));
    }
    if (p.hovedkrav) {
      const tall = erKravpost(post) ? post.hvis_for_sent : undefined;
      if (tall !== 'gjelder_ikke') {
        const plass = !utenFastSum && vilkaar.length && foerst(post) === '34.1.3' ? 1 : 0;
        vilkaar.splice(plass, 0, '34.1.2');
        const foerste = utfall[0]!;
        utfall.splice(
          plass,
          0,
          erKravpost(post) && post.staar_igjen && typeof foerste !== 'bigint'
            ? { ...foerste, staar_igjen: post.staar_igjen }
            : (beloep(tall) ?? { form: 'tapt' })
        );
      }
    }
    const ledd = utfall.map(
      (verdi, i): Vederlagsledd<Oere> => ({
        foererFram: vilkaar.slice(i),
        foererIkkeFram: vilkaar.slice(0, i),
        ...(typeof verdi === 'bigint' ? { beloep: verdi } : { oppgjoer: verdi }),
      })
    );
    return { post, krevd, ledd };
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
 * Et ledd der en kravpost ikke har et fast beløp, avslår ikke kravet, også når summen er 0
 * (OV-U73, KA-U72), og heller ikke et ledd der byggherren mener at posten skal bli 0 kr.
 */
export function resultatAvBeloep(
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
  const kontrollerBegrensningen = (navn: string, p: Kravpostsvar) => {
    const felt = `${navn}.begrenset_beloep`;
    const begrenset = p.begrenset_beloep;
    const varselet = `${navn}.saerskilt_varslet_i_tide`;
    if (ubesvart(p, 'saerskilt_varslet_i_tide')) feil[varselet] = 'mangler (punkt 34.1.3)';
    if (!mangler(p.saerskilt_varslet_i_tide) && typeof p.saerskilt_varslet_i_tide !== 'boolean')
      feil[varselet] = 'må være ja eller nei';
    if (
      p.saerskilt_mener_om_varselet !== undefined &&
      (!begrensningPaaberopt(p) ||
        !MENER_OM_VARSELET.includes(p.saerskilt_mener_om_varselet as MenerOmVarselet))
    )
      feil[`${navn}.saerskilt_mener_om_varselet`] = 'må angi hva innsigelsen mot varselet gjelder';
    if (!begrensningPaaberopt(p)) {
      if (begrenset !== null && begrenset !== undefined)
        feil[felt] = 'gjelder bare en påberopt begrensning (punkt 34.1.3)';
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
    if (erKravpost(p)) {
      if (p.aksepterer != null && typeof p.aksepterer !== 'boolean')
        feil[`${navn}.aksepterer`] = 'må være ja eller nei';
      if (ubesvart(p, 'aksepterer')) feil[`${navn}.aksepterer`] = 'mangler (punkt 34.2.2)';
      kontrollerBegrensningen(navn, p);
    }
    // OV-U89 punkt 9: påberopelsen etter § 34.1.3 gjelder bare kravet etter annet ledd.
    else if (p.varslet_i_tide !== null && p.varslet_i_tide !== undefined)
      feil[`${navn}.varslet_i_tide`] =
        'påberopelsen etter punkt 34.1.3 gjelder bare kravet om nedsatt produktivitet og forstyrrelser';
  }
  const kravposter = svar.poster.filter(erKravpost);
  if (svar.varslet_i_tide === false && kravposter.every((p) => p.hvis_for_sent === 'gjelder_ikke'))
    feil.varslet_i_tide = 'innsigelsen må gjelde minst én kravpost';
  for (const p of kravposter) {
    const felt = `${p.gjelder}.hvis_for_sent`;
    if (
      p.staar_igjen !== undefined &&
      (svar.varslet_i_tide !== false ||
        fastSum(p) ||
        p.hvis_for_sent != null ||
        typeof p.staar_igjen !== 'string' ||
        !p.staar_igjen.trim())
    )
      feil[`${p.gjelder}.staar_igjen`] =
        'gjelder bare innsigelsen etter punkt 34.1.2 uten fast sum';
    if (p.hvis_for_sent == null) continue;
    if (svar.varslet_i_tide !== false) {
      feil[felt] = 'gjelder bare en innsigelse etter punkt 34.1.2';
      continue;
    }
    if (p.hvis_for_sent === 'gjelder_ikke') continue;
    if (!fastSum(p)) {
      feil[felt] = 'kravposten har ikke fast sum';
      continue;
    }
    const b = lesOere(felt, p.hvis_for_sent);
    const neste = begrensningPaaberopt(p)
      ? beloep(p.begrenset_beloep)
      : fastSum(p)
        ? beregnGodkjentBeloep(p.vurdering, beloep(p.krevd)!, beloep(p.godkjent_beloep))
        : null;
    if (b !== null && (neste === null || b < NULL_OERE || b > neste))
      feil[felt] = 'beløpet må være mellom 0 og beløpet i neste ledd';
  }
  if (Object.keys(feil).length) throw new UgyldigVurdering(feil);
}

/** Regn ut svaret av postene. Kaster `UgyldigVurdering` når svaret ikke er helt (B-13). */
export function beregnVederlag(
  svar: Vederlagssvar,
  regler: Varslingsplikt,
  rekkefolge = formrekkefolgen,
  foerst: OrdneFastSum = foerstVedFastSum
): Vederlagsberegning {
  return utledVederlag(svar, regler, (_, ...valg) => rekkefolge(...valg), foerst);
}

/** MM-U79: kontroller brevets vilkår mot standpunktene, uten å stille nye spørsmål til et sendt svar. */
export function lesVederlag(
  svar: Vederlagssvar,
  rekkefolger: ReadonlyMap<string, Vederlagsvilkaar[]>,
  svarplikt: boolean
): Vederlagsberegning {
  const ugyldigRekke = (navn: string) =>
    new UgyldigVurdering({
      [navn + '.rekkefolge']: 'stemmer ikke med vilkårene for kravposten',
    });
  const ordne: OrdneForm = (post, annen, avslag, v6, v7) => {
    const lagret = rekkefolger.get(post.gjelder)!;
    // MM-U79: et sendt svar kan ha ført samme avslag både under formen og justeringen.
    const gjelder: Record<Formvilkaar, boolean> = {
      annen: annen || (sammeAvslag(post) && lagret.includes('annen')),
      avslag,
      V6: v6,
      V7: v7,
    };
    const vilkaar = (Object.keys(gjelder) as Formvilkaar[]).filter((v) => gjelder[v]);
    const plass = (v: Formvilkaar) => lagret.indexOf(vilkaarForForm(v));
    return vilkaar.sort((a, b) => plass(a) - plass(b));
  };
  const resultat = utledVederlag(
    svar,
    { gjelderVarslingspliktenForVederlag: () => svarplikt },
    ordne,
    (post) => {
      const navn = postnoekkel(post);
      const foerste = rekkefolger.get(navn)?.[0];
      // MM-U79: Bare denne rekkefølgen er sendt med begge vilkår for fast sum.
      if (foerste !== '34.1.2') throw ugyldigRekke(navn);
      return foerste;
    }
  );
  for (const { post, ledd } of resultat.poster) {
    const navn = postnoekkel(post);
    const lagret = rekkefolger.get(navn)!;
    const vilkaar = ledd[0]!.foererFram;
    if (lagret.length !== vilkaar.length || lagret.some((v, i) => v !== vilkaar[i]))
      throw ugyldigRekke(navn);
  }
  return resultat;
}

function utledVederlag(
  svar: Vederlagssvar,
  regler: Varslingsplikt,
  ordne: OrdneForm,
  foerst: OrdneFastSum
): Vederlagsberegning {
  kontroller(svar, regler);
  const p = beregnPreklusjon(svar);
  const alle = postresultater(svar, p, ordne, foerst);
  const krevd = sum(alle.map((r) => r.krevd));
  // OV-U31, OV-U73: det første og det siste leddet; en post uten fast beløp regnes ikke med.
  const iLaget = (i: number) => alle.map((r) => r.ledd.at(i)!.beloep);
  const [foerste, siste] = [iLaget(0), iLaget(-1)];
  const harOppgjoer = (i: number) =>
    alle.some((r) => {
      const ledd = r.ledd.at(i)!;
      return ledd.oppgjoer !== undefined && !girIkkeOppgjoer(ledd.oppgjoer);
    });
  const totalGodkjent = sum(foerste.map((b) => b ?? NULL_OERE));
  // HF-U5: ikke «godkjent» når byggherren ikke aksepterer oppgjørsformen, bestrider justeringen
  // eller gjør gjeldende at varselet etter § 34.3.3 kom for sent (arbeidsvalg 2 og 3 i
  // spørsmålsfilene 09.11 og 10.11 for #1663).
  const metodeendring = svar.poster.some((post) => {
    const r = regelen(post);
    return ikkeAkseptert(post) || (r !== undefined && (r.varselForSent || r.justering === false));
  });
  // Med en innsigelse etter § 34.1.2 eller § 34.1.3 er 0 kr for posten i det første leddet et avslag.
  const skalBliNull = (iFoersteLag: boolean) =>
    svar.poster.some(
      (post) =>
        post.blir_null &&
        !(
          iFoersteLag &&
          (begrensningPaaberopt(post) ||
            (p.hovedkrav && !(erKravpost(post) && post.hvis_for_sent === 'gjelder_ikke')))
        )
    );
  const visSubsidiaert = alle.some((r) => r.ledd.length > 1);
  const uten = sum(siste.map((b) => b ?? NULL_OERE));
  return {
    beregnings_resultat: resultatAvBeloep(
      krevd,
      totalGodkjent,
      metodeendring,
      harOppgjoer(0) || skalBliNull(true)
    ),
    total_godkjent_beloep: totalGodkjent,
    total_krevd_beloep: krevd,
    poster: alle,
    subsidiaer_resultat: visSubsidiaert
      ? resultatAvBeloep(krevd, uten, metodeendring, harOppgjoer(-1) || skalBliNull(false))
      : null,
    subsidiaer_godkjent_beloep: visSubsidiaert ? uten : null,
    preklusjon: p,
  };
}

/** VS-U167: innsigelsen etter § 34.1.2 kan fremmes i alle kategorier. */
export function kontrollerVarseletForVederlag(v: {
  hovedkrav_varslet_i_tide?: unknown;
  mener_om_varselet?: unknown;
}): void {
  if (v.hovedkrav_varslet_i_tide != null && typeof v.hovedkrav_varslet_i_tide !== 'boolean')
    throw new UgyldigVurdering({
      hovedkrav_varslet_i_tide: 'må være ja eller nei',
    });
  if (
    v.mener_om_varselet !== undefined &&
    (v.hovedkrav_varslet_i_tide !== false ||
      !MENER_OM_VARSELET.includes(v.mener_om_varselet as MenerOmVarselet))
  )
    throw new UgyldigVurdering({
      mener_om_varselet: 'må angi hva innsigelsen mot varselet gjelder',
    });
}

/** Oppgjørsformene byggherren kan mene for kravposten, når tilbudet ikke er akseptert (§ 34.2.2). */
const METODER = ['enhetspriser', 'regningsarbeid'] as const satisfies readonly NonNullable<
  Extract<Standpunkt, { art: 'oppgjoersform' }>['oensket']
>[];

/** Kravposten krever justerte enhetspriser (§ 34.3.2, KA-U68). */
export const justerteEnhetspriser = (post: Pick<Kravpost, 'oppgjoersform' | 'justert'>): boolean =>
  post.oppgjoersform === 'enhetspriser' && post.justert === true;

/** Den andre beregningsregelen, som byggherren kan mene (OV-U115 punkt 1 og 5). */
const denAndreRegelen = (r: Beregningsregel): Beregningsregel =>
  r === 'enhetspriser' ? 'regningsarbeid' : 'enhetspriser';

/**
 * Svarene på oppgjørsformen for en kravpost regelen krever, og som er ubesvart (#2025): den
 * oppgjørsformen byggherren mener når beregningsregelen ikke godtas eller tilbudet ikke
 * aksepteres, uten kravet om tilbud (arbeidsvalget i #479, svar 3 A 10.11 for #1663),
 * standpunktet til varselet etter § 34.3.3 eller § 34.4 (VS-U146 punkt 12), og
 * justeringen når byggherren godtar justerte enhetspriser. Kilden for kravet om justeringen
 * kontrolleres i #2025 (arbeidsvalget 16.11).
 */
export function ubesvartIKravposten(
  p: {
    aksepterer?: unknown;
    oensket_oppgjoersform?: unknown;
    krever_tilbud?: unknown;
    varslet_i_tide?: unknown;
    godtar_justering?: unknown;
    hvis_kravets_form?: unknown;
    oensket_justert?: unknown;
  },
  post: { oppgjoersform?: Oppgjoersform; justert?: boolean }
): ('oensket_oppgjoersform' | 'varslet_i_tide' | 'godtar_justering' | 'hvis_kravets_form')[] {
  return [
    ...(post.oppgjoersform === 'tilbud' &&
    p.aksepterer === false &&
    mangler(p.oensket_oppgjoersform)
      ? (['oensket_oppgjoersform'] as const)
      : []),
    ...(justerteEnhetspriser(post) &&
    p.aksepterer === false &&
    ((p.varslet_i_tide === false &&
      !(p.krever_tilbud === true && p.oensket_oppgjoersform === 'enhetspriser')) ||
      (p.oensket_oppgjoersform === 'enhetspriser' &&
        p.oensket_justert !== true &&
        p.krever_tilbud !== true)) &&
    p.hvis_kravets_form !== true
      ? (['hvis_kravets_form'] as const)
      : []),
    ...(trengerVarsel(post) && mangler(p.varslet_i_tide) ? (['varslet_i_tide'] as const) : []),
    ...(((justerteEnhetspriser(post) && p.aksepterer === true) || p.hvis_kravets_form === true) &&
    mangler(p.godtar_justering)
      ? (['godtar_justering'] as const)
      : []),
  ];
}

/** Kravposten bygger på et varsel etter § 34.3.3 (justerte enhetspriser) eller § 34.4 (regningsarbeid) (KA-U64). */
const trengerVarsel = (post: { oppgjoersform?: Oppgjoersform; justert?: boolean }): boolean =>
  post.oppgjoersform === 'regningsarbeid' || justerteEnhetspriser(post);

/**
 * Standpunktet til varselet etter § 34.3.3 eller § 34.4 i svaret på kravet: om byggherren har en
 * innsigelse (VS-U146 punkt 12), og hva den går ut på (VS-U146 punkt 14). Feilene står på
 * `<navn>.<felt>`.
 */
export function kontrollerVarseletForKravposten(
  navn: string,
  p: {
    varslet_i_tide?: unknown;
    mener_om_varselet?: unknown;
    mot_varslene?: unknown;
    saerskilt_mot_varslene?: unknown;
    saerskilt_mener_om_varselet?: unknown;
    saerskilt_varslet_i_tide?: unknown;
  },
  post: { oppgjoersform?: Oppgjoersform; justert?: boolean; varsler?: readonly Kravpostvarsel[] }
): void {
  const feil: Record<string, string> = {};
  if (ubesvartIKravposten(p, post).includes('varslet_i_tide'))
    feil[`${navn}.varslet_i_tide`] =
      'mangler: svaret må si om byggherren har en innsigelse mot varselet';
  if (
    p.mener_om_varselet !== undefined &&
    (p.varslet_i_tide !== false ||
      !MENER_OM_VARSELET.includes(p.mener_om_varselet as MenerOmVarselet))
  )
    feil[`${navn}.mener_om_varselet`] = 'må angi hva innsigelsen mot varselet gjelder';
  for (const [felt, hjemmel, verdi, iTide, mener] of [
    [
      'mot_varslene',
      post.oppgjoersform === 'regningsarbeid' ? '34.4' : '34.3.3',
      p.mot_varslene,
      p.varslet_i_tide,
      p.mener_om_varselet,
    ],
    [
      'saerskilt_mot_varslene',
      '34.1.3',
      p.saerskilt_mot_varslene,
      p.saerskilt_varslet_i_tide,
      p.saerskilt_mener_om_varselet,
    ],
  ] as const) {
    if (verdi === undefined) continue;
    if (
      iTide !== false ||
      !Array.isArray(verdi) ||
      // VS-U146 punkt 14–15 og VS-U167: «Mangler» uten utpeking gjelder alle
      // varslene etter bestemmelsen. Kommandoen lagrer ID-ene fra kravposten.
      (verdi.length === 0 &&
        mener !== 'mangler' &&
        post.varsler?.some((v) => v.hjemmel === hjemmel)) ||
      new Set(verdi).size !== verdi.length ||
      verdi.some((id) => !post.varsler?.some((v) => v.id === id && v.hjemmel === hjemmel))
    )
      feil[`${navn}.${felt}`] = 'varselet må være blant varslene kravposten bygger på';
  }
  if (Object.keys(feil).length) throw new UgyldigVurdering(feil);
}

/** Et spørsmål om oppgjørsformen for en kravpost (`stiltIKravposten`). */
export type SpoersmaalIKravposten =
  | 'aksepterer'
  | 'oensket_oppgjoersform'
  | 'krever_tilbud'
  | 'hvis_kravets_form'
  | 'varslet_i_tide'
  | 'godtar_justering';

/**
 * Spørsmålene om oppgjørsformen byggherren tar stilling til for kravposten, gitt svaret så langt
 * (#2171): aksepten (§ 34.2.2, KA-U57 (d)), oppgjørsformen byggherren mener uten aksept
 * (arbeidsvalget i #479), kravet om tilbud for en beregningsregel som ikke er godtatt (KA-U69,
 * KA-U71), varselet etter § 34.3.3 og § 34.4 (KA-U64, VS-U56) og justeringen for justerte
 * enhetspriser (KA-U68, VS-U56). Et svar på et spørsmål som ikke stilles, avviser
 * `kontrollerOppgjoersformen`. Kravet om tilbud sendes med `aksepterer: false`
 * (KA-U71).
 */
export function stiltIKravposten(
  p: { aksepterer?: unknown; krever_tilbud?: unknown },
  post: { oppgjoersform?: Oppgjoersform; justert?: boolean }
): SpoersmaalIKravposten[] {
  if (!post.oppgjoersform) return [];
  const justert =
    justerteEnhetspriser(post) ||
    (post.oppgjoersform === 'enhetspriser' && p.krever_tilbud === true);
  return [
    'aksepterer',
    ...(p.aksepterer === false ? (['oensket_oppgjoersform'] as const) : []),
    ...(etterBeregningsregel(post) && p.aksepterer !== true ? (['krever_tilbud'] as const) : []),
    ...(trengerVarsel(post) ? (['varslet_i_tide'] as const) : []),
    ...(justert ? (['godtar_justering'] as const) : []),
    ...(justert && p.aksepterer === false ? (['hvis_kravets_form'] as const) : []),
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
    hvis_kravets_form?: unknown;
    oensket_justert?: unknown;
  },
  post: { oppgjoersform?: Oppgjoersform; justert?: boolean }
): void {
  const feil: Record<string, string> = {};
  if (!post.oppgjoersform) {
    for (const [felt, verdi] of Object.entries(p))
      if (
        [
          'aksepterer',
          'oensket_oppgjoersform',
          'krever_tilbud',
          'varslet_i_tide',
          'godtar_justering',
          'hvis_kravets_form',
          'oensket_justert',
        ].includes(felt) &&
        verdi !== undefined
      )
        feil[navn + '.' + felt] = 'Rigg og drift har bare et beløp.';
    if (Object.keys(feil).length) throw new UgyldigVurdering(feil);
    return;
  }
  const ubesvart = ubesvartIKravposten(p, post);
  const kanSiOmJusteringen =
    justerteEnhetspriser(post) ||
    (post.oppgjoersform === 'enhetspriser' && p.krever_tilbud === true && p.aksepterer === false);
  if (
    p.hvis_kravets_form != null &&
    (p.hvis_kravets_form !== true || p.aksepterer !== false || !kanSiOmJusteringen)
  )
    feil[`${navn}.hvis_kravets_form`] = 'gjelder bare når kravets form avslås';
  if (
    p.oensket_justert != null &&
    (p.oensket_justert !== true || p.oensket_oppgjoersform !== 'enhetspriser')
  )
    feil[`${navn}.oensket_justert`] = 'gjelder bare justerte enhetspriser';
  const felt = `${navn}.oensket_oppgjoersform`;
  const regel = post.oppgjoersform === 'tilbud' ? null : post.oppgjoersform;
  const kreverTilbud = p.krever_tilbud === true;
  const hva = regel ? 'beregningsregelen ikke godtas' : 'tilbudet ikke aksepteres (punkt 34.2.2)';
  // Arbeidsvalget i #479: uten aksept oppgir byggherren oppgjørsformen, ellers ikke. Svar 3 A
  // 10.11 for #1663: med kravet om tilbud er den valgfri.
  if (p.oensket_oppgjoersform != null && !METODER.includes(p.oensket_oppgjoersform as never))
    feil[felt] = `${String(p.oensket_oppgjoersform)} er ikke en oppgjørsform byggherren kan mene`;
  else if (!regel && p.aksepterer === false && p.oensket_oppgjoersform == null)
    feil[felt] = 'mangler når tilbudet ikke aksepteres';
  else if (p.aksepterer !== false && p.oensket_oppgjoersform != null)
    feil[felt] = `gjelder bare når ${hva}`;
  // OV-U115 punkt 1 og 5: byggherren mener ikke den beregningsregelen TE krever.
  else if (
    regel &&
    p.oensket_oppgjoersform != null &&
    p.oensket_oppgjoersform !== denAndreRegelen(regel) &&
    !(regel === 'enhetspriser' && Boolean(p.oensket_justert) !== Boolean(post.justert))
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
  if (ubesvart.includes('hvis_kravets_form'))
    feil[`${navn}.hvis_kravets_form`] =
      'mangler: byggherren må si hva som gjelder hvis oppgjørsformen i kravet legges til grunn';
  if (p.varslet_i_tide != null && typeof p.varslet_i_tide !== 'boolean')
    feil[`${navn}.varslet_i_tide`] = 'er verken true eller false';
  else if (p.varslet_i_tide != null && post.oppgjoersform === 'tilbud')
    feil[`${navn}.varslet_i_tide`] =
      'gjelder bare varselet etter punkt 34.3.3 for justerte enhetspriser og punkt 34.4 for regningsarbeid';
  // KA-U68: justeringen gjelder justerte enhetspriser, og byggherren tar stilling til den når
  // beregningsregelen godtas. Uten aksept står den subsidiært og er valgfri (VS-U56).
  if (p.godtar_justering != null && typeof p.godtar_justering !== 'boolean')
    feil[`${navn}.godtar_justering`] = 'er verken true eller false';
  else if (p.godtar_justering != null && !kanSiOmJusteringen)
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
  navn = 'varselet'
): void {
  const felter = ['varslet_i_tide', 'godtar_justering', 'mener_om_varselet'];
  const ukjent = Object.keys(v).filter((f) => !felter.includes(f));
  const feil: Record<string, string> = Object.fromEntries(
    ukjent.map((f) => [`${navn}.${f}`, 'kjernen leser ikke feltet i svaret på varselet'])
  );
  // VS-U146 punkt 14, som i svaret på kravet.
  if (
    v.mener_om_varselet !== undefined &&
    (v.varslet_i_tide !== false ||
      !MENER_OM_VARSELET.includes(v.mener_om_varselet as MenerOmVarselet))
  )
    feil[`${navn}.mener_om_varselet`] = 'må angi hva innsigelsen mot varselet gjelder';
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
 * VS-U80, VS-U77 punkt 9 første setning: et svar fra løsningen viser til byggherrens innsigelse
 * mot varselet for kravposten fra et tidligere svar og gjentar den, eller gir den opp
 * uttrykkelig. `innsigelsenStaar` er at byggherrens siste standpunkt til varselet før svaret
 * gjorde den gjeldende. Feilen står på `<navn>.<felt>`.
 */
export function kontrollerInnsigelsenSomStaar(
  navn: string,
  p: { varslet_i_tide?: unknown; hovedkrav_varslet_i_tide?: unknown },
  innsigelsenStaar: boolean,
  felt: 'varslet_i_tide' | 'hovedkrav_varslet_i_tide' = 'varslet_i_tide'
): void {
  if (innsigelsenStaar && p[felt] == null)
    throw new UgyldigVurdering({
      [`${navn}.${felt}`]:
        'mangler: byggherren har gjort gjeldende i et tidligere svar at varselet kom for sent, så svaret må gjenta innsigelsen eller gi den opp',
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
  post: { oppgjoersform?: Oppgjoersform },
  innsigelsenStaar: boolean
): void {
  if (post.oppgjoersform === 'regningsarbeid' && p.varslet_i_tide === true && !innsigelsenStaar)
    throw new UgyldigVurdering({
      [`${navn}.varslet_i_tide`]:
        'byggherren har ikke gjort gjeldende noen innsigelse mot varselet etter punkt 34.4 for kravposten, så det er ingen innsigelse å gi opp',
    });
}
