/**
 * Kommandoene Varden sender (#1331), i kjernens format. Svaret på vederlagskravet har
 * vurderingene BH har valgt i skjemaet, og resultatet regnes av kjernen (`regnUtSvar`), som
 * i dagens skjema (#1301). Er vurderingene ufullstendige, er resultatet tomt, og kjernen
 * avviser kommandoen med sin egen melding før brevet vises.
 */

import type { Postene, Svargrunnlag } from './oppdatertsvar';
import type { SvarOmVarselet } from './forholdssvar';
import { regnUtSvar } from '#kjerne/frosset/utregning.ts';
import type { Svarvurdering } from '#kjerne/frosset/byggeklosser.ts';
import { UgyldigBeloep } from '#kjerne/regler/beloep.ts';
import { UgyldigVurdering } from '#kjerne/regler/feil.ts';
import { beloepetStilles } from '#kjerne/regler/vederlag.ts';
import type { Regelsett } from '#kjerne/regler/regelsett.ts';
import type { Svarutkast } from '#kjerne/kommandoer/kommando.ts';
import { vedleggsfelt, type Kjernevedlegg, type Opplastingsstatus } from './nysak';
import {
  erKravpostvarselhjemmel,
  VARSELSPOR,
  type Krav,
  type Kravpost,
  type Kravpostvarsel,
  type Kravpostvarselhjemmel,
  type MenerOmVarselet,
  type OppgittDatofelt,
  type Oppgjoersform,
  type Spor,
  type Standpunkt,
  type Svar,
  type SvarbarVarselhjemmel,
  type Vederlagsvarselhjemmel,
} from '#kjerne/typer.ts';
import { KRAVINNHOLD } from '#kjerne/format/format.ts';
import { datofeltene } from '#kjerne/spor/forhold/format.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import type { ValgbartVarsel } from '#kjerne/utledning/visning.ts';
import { sisteDatoopplysning } from '#lib/kjernesak/kontekst.svelte.ts';
import { lesKroner, visKroner } from '#lib/utils/belop.ts';
import { kroner } from '#kjerne/frosset/tekst.ts';
import { KRAVSKJEMA, SKJEMA } from './tekster';
import { byggerPaaVarsler, varslerIKommandoen } from './varselvalget';
import { justerteEnhetspriser, kravposterI } from '#kjerne/spor/vederlag/format.ts';
import {
  varselhjemmelFor,
  type VarseletAlene,
  type VarseletIPosten,
  type VarsleneIVederlagskravet,
} from '#lib/kjernesak/vederlagskrav.ts';

export type Beloepsvalg = 'hele' | 'deler' | 'ingenting';

/** En beregningsregel for en kravpost (§ 34.3 og § 34.4): oppgjørsformene utenom fast sum. */
export type Regel = Exclude<Oppgjoersform, 'tilbud'>;

/** Oppgjørsformene byggherren kan mene, med justerte enhetspriser (§ 34.3.2) som en egen form. */
export type Form = Regel | 'justerte_enhetspriser';

/**
 * Standpunktet til oppgjørsformen TE krever for kravposten: `godtar` den, eller mener en annen
 * (§ 34.2.2, KA-U57 (d)). For en kravpost etter en beregningsregel kan BH ikke mene fast sum
 * (OV-U115 punkt 1 og 5).
 */
export type Formvalg = 'godtar' | Form;

/** Det BH har valgt for én kravpost. `null` er ikke besvart. */
export interface Postvalg {
  form: Formvalg | null;
  beloep: Beloepsvalg | null;
  /** Teksten BH skrev i beløpsfeltet, lest med `lesKroner` (OV-U58). */
  delbeloep: string;
  /** Kravet om spesifisert tilbud for en kravpost etter en beregningsregel (KA-U69, KA-U71). */
  kreverTilbud: boolean;
  /** Om enhetsprisene justeres hvis justerte enhetspriser i kravet likevel legges til grunn (VS-U160). */
  godtarJustering: boolean | null;
  /** Har BH en innsigelse mot varselet etter § 34.3.3 eller § 34.4 (VS-U146 punkt 12 og 14)? */
  omVarselet: SvarOmVarselet | null;
  /** Varslene innsigelsen gjelder, når kravposten bygger på flere. Tom er alle (VS-U146 punkt 15). */
  motVarslene: string[];
  /** Varselet og spørsmålet `omVarselet` svarer på (`foelgVarselspoersmaalet`). */
  varselspoersmaal?: string;
  /** Som `omVarselet`, for varselet etter § 34.1.3. */
  omSaerskiltVarsel: SvarOmVarselet | null;
  motSaerskilteVarsler: string[];
  saerskiltspoersmaal?: string;
  /** Teksten i feltet for beløpet hvis innsigelsen etter § 34.1.3 fører frem (VS-U165). */
  begrenset: string;
  /** Teksten i feltet for beløpet hvis innsigelsen etter § 34.1.2 fører frem. Tom er 0 kr (VS-U165). */
  hvisForSent: string;
  /** Det som står igjen hvis innsigelsen etter § 34.1.2 fører frem, for en kravpost uten fast sum (VS-U164). */
  staarIgjen: string;
  /** Innsigelsen etter § 34.1.2 gjelder ikke kravposten (VS-U165). */
  gjelderIkke: boolean;
}

/**
 * Det BH har valgt i skjemaet. `null` er ikke besvart. Svaret på hver kravpost står under
 * betegnelsen, som er unik i kravet (KA-U53).
 */
export interface Svarvalg extends Svargrunnlag {
  /** Har BH en innsigelse mot varselet etter § 34.1.2? */
  omVarselet: SvarOmVarselet | null;
  /** Varselet og spørsmålet `omVarselet` svarer på (`foelgVarselspoersmaalet`). */
  varselspoersmaal?: string;
  poster: Record<string, Postvalg>;
  /** Begrunnelsen per punkt i brevet, med punktet som nøkkel (KA-U46, LV-U71). */
  begrunnelser: Record<string, string>;
  /** Byggherrens tekst for hele svaret, under «Forbehold» sist i brevet (KA-U87 punkt 1). */
  forbehold: string;
  /**
   * Svaret et nytt svar ble fylt ut fra og erstatter (`valgFraSvaret`). Kjernen avviser
   * revisjonen når det ikke lenger er det gjeldende svaret (`FEIL_SVARREFERANSE`).
   */
  erstatter?: string;
}

export const tomPost = (): Postvalg => ({
  form: null,
  beloep: null,
  delbeloep: '',
  kreverTilbud: false,
  godtarJustering: null,
  omVarselet: null,
  motVarslene: [],
  omSaerskiltVarsel: null,
  motSaerskilteVarsler: [],
  begrenset: '',
  hvisForSent: '',
  staarIgjen: '',
  gjelderIkke: false,
});

export const tomtSvar = (): Svarvalg => ({
  omVarselet: null,
  poster: {},
  begrunnelser: {},
  forbehold: '',
});

/**
 * Standpunktet til et varsel etter § 34.3.3 eller § 34.4 i valget: en innsigelse som `staar`,
 * gjentas uten et valg (VS-U77 punkt 9), og etter § 34.4 er «i tide» bare oppgivelsen av den
 * (VS-U77 punkt 31).
 */
function standpunktetIValget(valgt: boolean | null, staar: boolean, etter344: boolean) {
  if (valgt === null) return staar ? false : null;
  if (valgt === true && etter344 && !staar) return null;
  return valgt;
}

/**
 * Tømmer standpunktet til varselet med `tomt` når utkastet svarte på noe annet enn `spoersmaalet`
 * (VS-U86 punkt 6–10, VS-U137). `felt` er feltet i utkastet med spørsmålet standpunktet svarte på.
 */
export function foelgVarselspoersmaalet<
  T extends { [K in F]?: string },
  F extends string = 'varselspoersmaal',
>(v: T, spoersmaalet: string, tomt: Partial<T>, felt = 'varselspoersmaal' as F) {
  const foer = v[felt];
  if (foer === spoersmaalet) return;
  Object.assign(v, foer === undefined ? {} : tomt, { [felt]: spoersmaalet });
}

/** Valgene for kravposten med betegnelsen, eller en ubesvart post. */
export const postvalget = (v: Svarvalg, betegnelse: string): Postvalg =>
  v.poster[betegnelse] ?? tomPost();

/** Beregningsregelen kravposten følger, eller `null` for en kravpost med fast sum og for rigg og drift. */
export const regelen = (post: Pick<Kravpost, 'oppgjoersform'>): Regel | null =>
  !post.oppgjoersform || post.oppgjoersform === 'tilbud' ? null : post.oppgjoersform;

/** Oppgjørsformen totalentreprenøren krever, eller `null` for rigg og drift, som bare har et beløp. */
export const krevdForm = (
  post: Pick<Kravpost, 'oppgjoersform' | 'justert'>
): Oppgjoersform | 'justerte_enhetspriser' | null =>
  justerteEnhetspriser(post) ? 'justerte_enhetspriser' : (post.oppgjoersform ?? null);

/** Kravposten følger en beregningsregel, enhetspriser eller regningsarbeid, og har ikke et krevd beløp (KA-U66). */
export const etterRegel = (post: Pick<Kravpost, 'oppgjoersform'>): boolean =>
  regelen(post) !== null;

/** Kravet i kravposten i kortform, i kolonnen «Kravet»: oppgjørsformen eller beløpet. */
export const kravetIKortform = (post: Kravpost): string =>
  justerteEnhetspriser(post)
    ? SKJEMA.formKnapp('justerte_enhetspriser')
    : post.oppgjoersform && etterRegel(post)
      ? KRAVSKJEMA.formnavn[post.oppgjoersform]
      : kroner(post.beloep ?? 0);

/**
 * Aksepten av oppgjørsformen slik valget gir den. Kontraktens enhetspriser i stedet for justerte godtar
 * regelen og avslår justeringen, unntatt når BH krever et tilbud (OV-U115 punkt 5a).
 */
const akseptIValget = (
  p: Formsvaret,
  post: Pick<Kravpost, 'oppgjoersform' | 'justert'>
): boolean | undefined =>
  !post.oppgjoersform
    ? undefined
    : p.form === 'godtar' || (avslaarJusteringen(p, post) && !p.kreverTilbud)
      ? true
      : p.form !== null || (p.kreverTilbud && etterRegel(post))
        ? false
        : undefined;
type Formsvaret = Pick<Postvalg, 'form' | 'kreverTilbud'>;

/** Byggherren mener kontraktens enhetspriser der totalentreprenøren krever dem justert (VS-U148, VS-U158). */
export const avslaarJusteringen = (
  p: Pick<Postvalg, 'form'>,
  post: Pick<Kravpost, 'oppgjoersform' | 'justert'>
): boolean => justerteEnhetspriser(post) && p.form === 'enhetspriser';

/** Byggherren kan kreve et tilbud når de ikke godtar regelen i kravet (KA-U69, KA-U71). */
export const kanKreveTilbud = (
  p: Pick<Postvalg, 'form'>,
  post: Pick<Kravpost, 'oppgjoersform'>
): boolean => etterRegel(post) && p.form !== 'godtar';

/**
 * Byggherren kan si hva som gjelder hvis justerte enhetspriser likevel legges til grunn, når de mener en
 * annen oppgjørsform enn enhetspriser (VS-U160).
 */
export const kanSiOmJusteringen = (
  p: Formsvaret,
  post: Pick<Kravpost, 'oppgjoersform' | 'justert'>
): boolean =>
  justerteEnhetspriser(post) && !avslaarJusteringen(p, post) && akseptIValget(p, post) === false;

/**
 * Valget for beløpet, eller `null` når det ikke er besvart eller kjernen ikke spør om beløpet
 * (`beloepetStilles`, KA-U66, KA-U72). Valget står likevel, så det er der igjen om BH godkjenner
 * fast sum.
 */
export const beloepsvalget = (p: Postvalg, post: Kravpost): Beloepsvalg | null =>
  harBeloep(p, post) ? p.beloep : null;

/** Byggherren tar stilling til et beløp for kravposten: fast sum de ikke har avvist, eller rigg og drift. */
export const harBeloep = (p: Postvalg, post: Kravpost): boolean =>
  beloepetStilles(etterRegel(post), akseptIValget(p, post));

/** Standpunktet til oppgjørsformen for kravposten, i kjernens felt. Rigg og drift har ingen. */
function formsvaret(p: Postvalg, post: Kravpost) {
  if (!post.oppgjoersform) return {};
  const aksepterer = akseptIValget(p, post);
  const mener = aksepterer === false && p.form !== 'godtar' ? p.form : null;
  const omJusteringen = kanSiOmJusteringen(p, post) ? p.godtarJustering : null;
  return {
    aksepterer,
    oensket_oppgjoersform:
      mener === 'justerte_enhetspriser' ? 'enhetspriser' : (mener ?? undefined),
    oensket_justert: mener === 'justerte_enhetspriser' || undefined,
    krever_tilbud: (kanKreveTilbud(p, post) && p.kreverTilbud) || undefined,
    hvis_kravets_form: omJusteringen === null ? undefined : true,
    godtar_justering:
      omJusteringen ??
      (justerteEnhetspriser(post) && aksepterer ? !avslaarJusteringen(p, post) : undefined),
  };
}

/** Innsigelsen i svaret om varselet, eller `null` uten en. */
export const innsigelsenI = (x: SvarOmVarselet | null): MenerOmVarselet | null =>
  x === 'ingen' ? null : x;

/** Varslene etter `hjemmel` kravposten bygger på. */
export const varsleneEtter = (post: Kravpost, hjemmel: Kravpostvarsel['hjemmel'] | null) =>
  (post.varsler ?? []).filter((v) => v.hjemmel === hjemmel);

/** Bestemmelsen for varselet ved oppgjørsformen, eller `null` når den ikke har et (VS-U146, V7 og V8). */
export const hjemmelenVedFormen = (post: Kravpost): Kravpostvarselhjemmel | null =>
  varselhjemmelFor(post) ?? (post.oppgjoersform === 'enhetspriser' ? '34.3.3' : null);

/** Varslene BH har sagt at innsigelsen gjelder, når kravposten bygger på flere (VS-U146 punkt 15). */
const motVarslene = (
  svaret: SvarOmVarselet | null,
  valgt: readonly string[],
  varslene: readonly Kravpostvarsel[]
): string[] | undefined => {
  const mot = varslene.flatMap((v) => (valgt.includes(v.id) ? [v.id] : []));
  return innsigelsenI(svaret) && varslene.length > 1 && mot.length ? mot : undefined;
};

const VURDERING: Record<Beloepsvalg, string> = {
  hele: 'godkjent',
  deler: 'delvis',
  ingenting: 'avslaatt',
};

/** Beløpet i et beløpsfelt i kroner, eller `undefined` når det er tomt eller ikke kan leses. */
export const beloepet = (tekst: string) => {
  const lest = lesKroner(tekst);
  return 'verdi' in lest ? lest.verdi : undefined;
};

/** Beløpet BH godkjenner med valget, av det krevde og teksten i beløpsfeltet. */
const godkjentIValget = (valg: Beloepsvalg, krevd: number | undefined, delbeloep: string) =>
  valg === 'hele' ? krevd : valg === 'ingenting' ? 0 : beloepet(delbeloep);

/** Valget for beløpet BH godkjente i et svar, med det krevde beløpet. */
const valgetFor = (godkjent: number, krevd: number | null | undefined): Beloepsvalg =>
  godkjent === 0 ? 'ingenting' : godkjent === krevd ? 'hele' : 'deler';

export const definert = <T extends object>(felt: T): T =>
  Object.fromEntries(Object.entries(felt).filter(([, x]) => x !== undefined)) as T;

/**
 * Svaret på én kravpost. Et felt skjemaet ikke spør om i valgene, sendes ikke, så et valg som
 * står igjen etter et endret standpunkt, ikke gir et svar kjernen avviser (KA-U71, KA-U72).
 */
function kravpostsvaret(post: Kravpost, p: Postvalg, hovedinnsigelse: boolean) {
  const fastBeloep = harBeloep(p, post);
  const beloep = beloepsvalget(p, post);
  const hjemmel = hjemmelenVedFormen(post);
  const omVarselet = hjemmel ? p.omVarselet : null;
  return definert({
    gjelder: post.id,
    vurdering: beloep ? VURDERING[beloep] : undefined,
    godkjent_beloep: beloep ? godkjentIValget(beloep, post.beloep, p.delbeloep) : undefined,
    ...formsvaret(p, post),
    varslet_i_tide: omVarselet === null ? undefined : omVarselet === 'ingen',
    mener_om_varselet: innsigelsenI(omVarselet) ?? undefined,
    mot_varslene: motVarslene(omVarselet, p.motVarslene, varsleneEtter(post, hjemmel)),
    saerskilt_varslet_i_tide:
      p.omSaerskiltVarsel === null ? undefined : p.omSaerskiltVarsel === 'ingen',
    saerskilt_mener_om_varselet: innsigelsenI(p.omSaerskiltVarsel) ?? undefined,
    saerskilt_mot_varslene: motVarslene(
      p.omSaerskiltVarsel,
      p.motSaerskilteVarsler,
      varsleneEtter(post, '34.1.3')
    ),
    begrenset_beloep:
      fastBeloep && innsigelsenI(p.omSaerskiltVarsel) ? beloepet(p.begrenset) : undefined,
    hvis_for_sent: !hovedinnsigelse
      ? undefined
      : p.gjelderIkke
        ? 'gjelder_ikke'
        : fastBeloep
          ? beloepet(p.hvisForSent)
          : undefined,
    staar_igjen:
      (hovedinnsigelse && !p.gjelderIkke && !fastBeloep && p.staarIgjen.trim()) || undefined,
  });
}

/** Beløpet og oppgjørsformen totalentreprenøren krever for hver kravpost. */
export const vederlagspostene = (krav: Krav): Postene =>
  new Map(
    kravposterI(krav).map((p) => [p.betegnelse, { tall: p.beloep ?? null, form: krevdForm(p) }])
  );

/** Ett svar per kravpost (KA-U57). */
const vurderingene = (v: Svarvalg, krav: Krav): Svarvurdering =>
  definert({
    hovedkrav_varslet_i_tide: v.omVarselet === null ? undefined : v.omVarselet === 'ingen',
    mener_om_varselet: innsigelsenI(v.omVarselet) ?? undefined,
    kravposter: kravposterI(krav).map((post) =>
      kravpostsvaret(post, postvalget(v, post.betegnelse), innsigelsenI(v.omVarselet) !== null)
    ),
  });

/** Forbeholdet og begrunnelsene for `punktene` brevet har, uten tomme tekster. */
function utdypningene(
  tekster: { begrunnelser: Record<string, string>; forbehold: string },
  punktene: readonly string[]
) {
  const utdypning = tekster.forbehold.trim();
  const utdypninger = Object.fromEntries(
    Object.entries(tekster.begrunnelser)
      .map(([punkt, tekst]) => [punkt, tekst.trim()] as const)
      .filter(([punkt, tekst]) => tekst && punktene.includes(punkt))
  );
  return {
    ...(utdypning ? { utdypning } : {}),
    ...(Object.keys(utdypninger).length ? { utdypninger } : {}),
  };
}

/**
 * Brevet med BHs svar på kravet i sporet. Resultatet regnes av kjernen, og er tomt når
 * vurderingene ikke kan regnes ut, så kjernen avviser kommandoen med sin egen melding. Begrunnelsen
 * står bare for `punktene` brevet har, så en tekst for et punkt som er falt bort, ikke stopper
 * brevet, og forbeholdet er utdypningen for hele svaret.
 */
export function svarbrevet(
  spor: Spor,
  krav: Krav,
  vurderinger: Svarvurdering,
  kontekst: Omit<Parameters<typeof regnUtSvar>[2], 'krav'>,
  tekster: { begrunnelser: Record<string, string>; forbehold: string },
  regler: Regelsett,
  punktene: readonly string[]
): { type: 'brev'; svar: Svarutkast[] } {
  let resultat: Record<string, unknown> = {};
  try {
    resultat = regnUtSvar(spor, vurderinger, { ...kontekst, krav }, regler);
  } catch (feil) {
    if (!(feil instanceof UgyldigVurdering || feil instanceof UgyldigBeloep)) throw feil;
  }
  return {
    type: 'brev',
    svar: [
      {
        spor,
        gjelder: krav.id,
        regelversjon: regler.versjon,
        vurderinger,
        resultat,
        ...utdypningene(tekster, punktene),
      },
    ],
  };
}

/** Brevet som revisjon av svaret `erstatter`, når valgene er et nytt svar (HF-U29). */
export function somNyttSvar(
  brev: { type: 'brev'; svar: Svarutkast[] },
  erstatter: string | undefined
):
  | { type: 'brev'; svar: Svarutkast[] }
  | { type: 'revisjon'; erstatter: string; svar: Svarutkast } {
  return erstatter ? { type: 'revisjon', erstatter, svar: brev.svar[0] } : brev;
}

/** Det første standpunktet av arten `art` i svaret som `hvis` gjelder for, med typen for arten. */
export const standpunktet = <A extends Standpunkt['art']>(
  svar: Svar,
  art: A,
  hvis: (s: Extract<Standpunkt, { art: A }>) => boolean = () => true
): Extract<Standpunkt, { art: A }> | undefined =>
  svar.standpunkter.filter((s): s is Extract<Standpunkt, { art: A }> => s.art === art).find(hvis);

/**
 * Valgene i skjemaet for et nytt svar, fylt ut med standpunktene i svaret det erstatter, så
 * byggherren endrer det byggherren vil (HF-U29). En innsigelse velges alltid på nytt (VS-U146 punkt 12), og
 * det gjør også standpunktene til varslene i `velgesPaaNytt` (`varsleneSomVelgesPaaNytt`). Begrunnelsene og
 * forbeholdet skrives på nytt.
 */
export function valgFraSvaret(
  svar: Svar,
  krav: Krav,
  velgesPaaNytt: ReadonlySet<string>
): Svarvalg {
  const omVarselet = (hjemmel: Vederlagsvarselhjemmel, gjelder?: string): SvarOmVarselet | null =>
    !velgesPaaNytt.has(erKravpostvarselhjemmel(hjemmel) ? gjelder! : hjemmel) &&
    standpunktet(
      svar,
      'rettidighet',
      (s) => s.hjemmel === hjemmel && (gjelder === undefined || s.gjelder === gjelder)
    )?.iTide
      ? 'ingen'
      : null;
  const postvalg = (post: Kravpost): Postvalg => {
    const form = standpunktet(svar, 'oppgjoersform', (s) => s.gjelder === post.id);
    const beloepet = standpunktet(svar, 'beloep', (s) => s.gjelder === post.id);
    const begrenset = standpunktet(
      svar,
      'rettidighet',
      (s) => s.hjemmel === '34.1.3' && s.gjelder === post.id
    )?.begrenset;
    const godkjent = beloepet?.godkjent;
    const hjemmel = hjemmelenVedFormen(post);
    const beloep = godkjent === undefined ? null : valgetFor(godkjent, post.beloep);
    const hvisKravets = form?.hvisKravetsOppgjoersform;
    return {
      ...tomPost(),
      form: formvalget(form),
      beloep,
      delbeloep: beloep === 'deler' ? visKroner(godkjent) : '',
      kreverTilbud: !!form?.kreverTilbud,
      godtarJustering: hvisKravets === undefined ? null : hvisKravets === 'justerte_enhetspriser',
      omVarselet: hjemmel ? omVarselet(hjemmel, post.id) : null,
      omSaerskiltVarsel: omVarselet('34.1.3', post.id),
      begrenset: visKroner(begrenset),
      hvisForSent: typeof beloepet?.hvisForSent === 'number' ? visKroner(beloepet.hvisForSent) : '',
      staarIgjen: beloepet?.staarIgjen ?? '',
      gjelderIkke: beloepet?.hvisForSent === 'gjelder_ikke',
    };
  };
  return {
    ...tomtSvar(),
    erstatter: svar.id,
    omVarselet: omVarselet('34.1.2'),
    poster: Object.fromEntries(kravposterI(krav).map((p) => [p.betegnelse, postvalg(p)])),
  };
}

/** Valget for standpunktet til oppgjørsformen i et svar. */
function formvalget(s: Extract<Standpunkt, { art: 'oppgjoersform' }> | undefined): Formvalg | null {
  if (!s || s.godkjenner === 'oppgjoersform_avslaatt') return null;
  return s.godkjenner === s.kravetsForm || s.godkjenner === 'tilbud' ? 'godtar' : s.godkjenner;
}

/** BHs svar på gjeldende vederlagskrav, eller `null` når saken ikke har et krav (`svarbrevet`). */
export function vederlagssvaret(
  v: Svarvalg,
  u: Utledning,
  regler: Regelsett,
  punktene: readonly string[] = []
): { type: 'brev'; svar: Svarutkast[] } | null {
  const krav = u.spor.vederlag.gjeldendeKrav;
  if (!krav) return null;
  return svarbrevet(
    'vederlag',
    krav,
    vurderingene(v, krav),
    { paaberopelse: u.spor.forhold.gjeldendeKrav },
    v,
    regler,
    punktene
  );
}

/** Det BH har valgt i svaret på et varsel som står alene (VS-U79, VS-U96 punkt 32). */
export interface Varselsvalg {
  varsletITide: boolean | null;
  hovedvarseletITide?: boolean | null;
  /** Bare for varselet etter § 34.3.3 (VS-U77 punkt 30). */
  godtarJustering: boolean | null;
  begrunnelser: Record<string, string>;
  forbehold: string;
}

export const tomtVarselsvar = (): Varselsvalg => ({
  varsletITide: null,
  godtarJustering: null,
  begrunnelser: {},
  forbehold: '',
});

/**
 * Valgene med et ubesvart varsel som innsigelse og en ubesvart justering som bestridt, som i
 * utfyllingen for kravposten (`lagIVederlaget`), så kjernen leser det varselet og justeringen
 * gjelder hvis før de er besvart (OV-U32, VS-U4). Standpunktet etter § 34.4 har ikke noe lag
 * (KA-U64), så valgene står.
 */
export const utfyltVarselsvalg = (v: Varselsvalg, hjemmel: SvarbarVarselhjemmel): Varselsvalg =>
  hjemmel === '34.4'
    ? v
    : { ...v, varsletITide: v.varsletITide ?? false, godtarJustering: v.godtarJustering ?? false };

/** Standpunktet til varselet i svaret på det, regnet som for kravposten (`varseletIValgene`). */
export const varseletISvaret = (v: Varselsvalg, varselet: VarseletAlene): boolean | null =>
  standpunktetIValget(v.varsletITide, varselet.foer?.iTide === false, varselet.hjemmel === '34.4');

/** Standpunktet til hovedvarselet etter § 34.1.2 i svaret, regnet som for varselet (`varseletISvaret`). */
export const hovedvarseletISvaret = (
  v: { hovedvarseletITide?: boolean | null },
  foer: VarseletAlene['hovedvarseletFoer']
): boolean | undefined =>
  foer === undefined
    ? undefined
    : (v.hovedvarseletITide ?? (foer?.iTide === false ? false : undefined));

/**
 * BHs svar på et varsel som står alene, eller et nytt svar som erstatter det forrige (VS-U79,
 * VS-U96 punkt 32 og 33), i sporet varselet står i. Svaret har ingen kravposter og ikke noe
 * resultat (arbeidsvalg 1 A i #2177). Begrunnelsen står bare for `punktene` brevet har, som i
 * `svarbrevet`.
 */
export const varselsvaret = (
  v: Varselsvalg,
  varselet: VarseletAlene,
  regler: Regelsett,
  punktene: readonly string[] = []
):
  | { type: 'brev'; svar: Svarutkast[] }
  | { type: 'revisjon'; erstatter: string; svar: Svarutkast } =>
  brevEllerRevisjon(svaretPaaVarselet(v, varselet, regler, punktene), varselet.forrigeSvar);

/** Svaret på varselet i `varselsvaret` og `varselbrevsvaret`. */
function svaretPaaVarselet(
  v: Varselsvalg,
  varselet: VarseletAlene,
  regler: Regelsett,
  punktene: readonly string[]
): Svarutkast {
  return {
    spor: VARSELSPOR[varselet.hjemmel],
    gjelder: varselet.kravversjon ?? varselet.id,
    // VS-U96 punkt 38: svaret bare på varselet i kravversjonen.
    ...(varselet.kravversjon ? { bare_varselet: true as const } : {}),
    regelversjon: regler.versjon,
    // Vurderingene i svaret på varselet står ikke i `Svarvurdering` (`standpunkterPaaVarselet` og
    // `standpunkterPaaFristvarselet`).
    vurderinger: definert({
      varslet_i_tide: varseletISvaret(v, varselet) ?? undefined,
      hovedkrav_varslet_i_tide: hovedvarseletISvaret(v, varselet.hovedvarseletFoer),
      godtar_justering:
        varselet.hjemmel === '34.3.3' ? (v.godtarJustering ?? undefined) : undefined,
    }) as Svarvurdering,
    resultat: {},
    ...utdypningene(v, punktene),
  };
}

/** Det BH har valgt i svaret på varslene i et brev, per varsel (M-5 og U-8 i BF-37, #2451). */
export type Varselbrevvalg = Record<string, Varselsvalg>;

export const varselvalget = (v: Varselbrevvalg, varsel: string): Varselsvalg =>
  v[varsel] ?? tomtVarselsvar();

/** Om BH har tatt stilling til varselet i svaret på varslene i brevet. */
export const harStandpunkt = (v: Varselsvalg, varselet: VarseletAlene): boolean =>
  varseletISvaret(v, varselet) !== null ||
  (varselet.hovedvarseletFoer !== undefined && v.hovedvarseletITide != null) ||
  (varselet.hjemmel === '34.3.3' && v.godtarJustering !== null);

/**
 * BHs svar på varslene i et brev som står alene, ett svar per varsel BH har tatt stilling til
 * (svaret 27.11 i #2451, VS-U96 punkt 32). Begrunnelsen
 * for et varsel står bare for punktene svaret på det har i brevet (`punktene`), som i
 * `svarbrevet`.
 */
export function varselbrevsvaret(
  v: Varselbrevvalg,
  varslene: readonly VarseletAlene[],
  regler: Regelsett,
  punktene: (varsel: string) => readonly string[] = () => []
): { type: 'brev'; svar: Svarutkast[] } {
  return {
    type: 'brev',
    svar: varslene
      .filter((x) => harStandpunkt(varselvalget(v, x.id), x))
      .map((x) => svaretPaaVarselet(varselvalget(v, x.id), x, regler, punktene(x.id))),
  };
}

/** Svaret i et nytt brev, eller som revisjon av det forrige svaret i kjeden (VS-U96 punkt 33). */
const brevEllerRevisjon = (
  svar: Svarutkast,
  forrigeSvar: string | null
):
  | { type: 'brev'; svar: Svarutkast[] }
  | { type: 'revisjon'; erstatter: string; svar: Svarutkast } =>
  forrigeSvar ? { type: 'revisjon', erstatter: forrigeSvar, svar } : { type: 'brev', svar: [svar] };

/** Valgene uten begrunnelsene og forbeholdet, så svaret ikke regnes på nytt for hvert tegn (#1925). */
export const utenTekster = <V extends { begrunnelser: Record<string, string>; forbehold: string }>(
  v: V
): V => ({ ...v, begrunnelser: {}, forbehold: '' });

/** Det BH har valgt for varselet i én kravpost i svaret bare på varslene (VS-U96 punkt 38). */
export interface Postvarselvalg {
  varsletITide: boolean | null;
  /** Bare for varselet etter § 34.3.3 (VS-U96 punkt 30). */
  godtarJustering: boolean | null;
}

/** Det BH har valgt i svaret bare på varslene i vederlagskravet, per kravpost (VS-U96 punkt 38). */
export interface Varslenesvalg {
  poster: Record<string, Postvarselvalg>;
  hovedvarseletITide?: boolean | null;
  begrunnelser: Record<string, string>;
  forbehold: string;
}

export const tomtVarslenesvar = (): Varslenesvalg => ({
  poster: {},
  begrunnelser: {},
  forbehold: '',
});

export const postvarselvalget = (v: Varslenesvalg, post: string): Postvarselvalg =>
  v.poster[post] ?? { varsletITide: null, godtarJustering: null };

/** Standpunktet til varselet for kravposten i valget, regnet som for kravposten i svaret på kravet. */
export const varseletIPosten = (v: Varslenesvalg, p: VarseletIPosten): boolean | null =>
  standpunktetIValget(
    postvarselvalget(v, p.post.id).varsletITide,
    p.foer?.iTide === false,
    p.hjemmel === '34.4' && !p.uavklart
  );

const justeringIPosten = (v: Varslenesvalg, p: VarseletIPosten): boolean | null =>
  p.hjemmel === '34.3.3' ? postvarselvalget(v, p.post.id).godtarJustering : null;

/** Kravpostene svaret har et standpunkt til, i rekkefølgen i kravet. */
const besvartePoster = (v: Varslenesvalg, poster: readonly VarseletIPosten[]) =>
  poster.filter((p) => varseletIPosten(v, p) !== null || justeringIPosten(v, p) !== null);

/**
 * Postene tittelen på svaret gjelder, som kjernen leser dem av standpunktene (`svaretGjelder`):
 * postene svaret har et standpunkt til, eller alle før byggherren har valgt.
 */
export const postenITittelen = (v: Varslenesvalg, poster: readonly VarseletIPosten[]) => {
  const besvart = besvartePoster(v, poster);
  return (besvart.length ? besvart : poster).map((p) => ({ id: p.post.id, hjemmel: p.hjemmel }));
};

/**
 * BHs svar bare på varslene i vederlagskravet der kravet selv er varselet, eller et nytt svar som
 * erstatter det forrige (VS-U96 punkt 33 og 38, svaret på spørsmål 3 i #2456): kravversjonen i
 * `gjelder`, `bare_varselet` og standpunktet til hver kravpost BH har tatt stilling til. Svaret har
 * ikke noe resultat. Begrunnelsen står bare for `punktene` brevet har, som i `svarbrevet`.
 */
export function varslenesvaret(
  v: Varslenesvalg,
  varslene: VarsleneIVederlagskravet,
  regler: Regelsett,
  punktene: readonly string[] = []
):
  | { type: 'brev'; svar: Svarutkast[] }
  | { type: 'revisjon'; erstatter: string; svar: Svarutkast } {
  const kravposter = besvartePoster(v, varslene.poster).map((p) =>
    definert({
      gjelder: p.post.id,
      varslet_i_tide: varseletIPosten(v, p) ?? undefined,
      godtar_justering: justeringIPosten(v, p) ?? undefined,
    })
  );
  const svar: Svarutkast = {
    spor: 'vederlag',
    gjelder: varslene.kravversjon,
    bare_varselet: true,
    regelversjon: regler.versjon,
    vurderinger: definert({
      kravposter,
      hovedkrav_varslet_i_tide: hovedvarseletISvaret(v, varslene.hovedvarseletFoer),
    }) as unknown as Svarvurdering,
    resultat: {},
    ...utdypningene(v, punktene),
  };
  return brevEllerRevisjon(svar, varslene.forrigeSvar);
}

/** TEs aksept av svaret `svar`, med regelversjonen brevet forhåndsvises med (KA-U10, MM-U50). */
export const aksepten = (spor: Spor, svar: string, regelversjon: number) => ({
  type: 'aksept' as const,
  spor,
  svar,
  regelversjon,
});

/** TEs trekk av påberopelsen eller hele kravet i sporet (KA-U51, OV-U99 punkt 1). */
export const trekket = (spor: Spor) => ({ type: 'trekk' as const, spor });

/** BHs forespørsel om antall dager etter punkt 33.6.2 (VS-U88, OV-U99 punkt 1). */
export const foresporselen = () =>
  ({ type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2' }) as const;

/** Det TE har skrevet i skjemaet for korrigeringen av datoen. */
export interface Korrigeringsvalg {
  /** «2026-09-20», tom før TE har skrevet den. */
  dato: string;
  forklaring: string;
  /** Datoen gjelder noe annet enn opplysningen som korrigeres (VS-U146 punkt 17). */
  hva?: OppgittDatofelt;
}

/** Den andre datoen forholdet kan ha i stedet for `hva` (VS-U146 punkt 17), eller `null`. */
export function annenDatoEnn(u: Utledning, hva: OppgittDatofelt): OppgittDatofelt | null {
  const { hovedkategori, underkategori } = u.spor.forhold.gjeldendeKrav?.innhold ?? {};
  return datofeltene(hovedkategori, underkategori).find((f) => f !== hva) ?? null;
}

/**
 * TEs korrigering av opplysningen om datoen (MM-U59 punkt 10), i feltet opplysningen har, eller i
 * det andre når TE også retter hva datoen gjelder. Den valgfrie forklaringen er `utdypning` (MM-U53). Kjernen avviser en uendret dato og en dato
 * etter brevets dato.
 */
export function korrigeringen(
  v: Korrigeringsvalg,
  opplysning: { id: string; hva: 'paalegg_mottatt' | 'klar_over_forholdet' }
) {
  const utdypning = v.forklaring.trim();
  return {
    type: 'korrigering' as const,
    gjelder: opplysning.id,
    [v.hva ?? opplysning.hva]: v.dato,
    ...(utdypning ? { utdypning } : {}),
  } as {
    type: 'korrigering';
    gjelder: string;
    paalegg_mottatt?: string;
    klar_over_forholdet?: string;
    utdypning?: string;
  };
}

/**
 * TEs egne brev med datoen TE ble klar over at utgiftene etter § 34.1.3 annet ledd ville påløpe
 * (VS-U86 punkt 14, VS-U82). `gjelder` er varselet kjernen tilbyr handlingen for, og den valgfrie
 * forklaringen er `utdypning` (D-5 i BF-48). Kjernen avviser en uendret dato og en dato etter
 * brevets dato.
 */
export function kunnskapsdatoen(v: Korrigeringsvalg, gjelder: string) {
  const utdypning = v.forklaring.trim();
  return {
    type: 'kunnskapsdato' as const,
    gjelder,
    klar_over_utgiftene: v.dato,
    ...(utdypning ? { utdypning } : {}),
  };
}

/** Det TE har valgt og skrevet i skjemaet for byttet av varselet (VS-U146 punkt 11). */
export interface Byttevalg {
  /** ID-en til varselet i `varsleneSomKanVelges`, eller `null` før TE har valgt. */
  varsel: string | null;
  forklaring: string;
}

/** Byttet av varselet `fra` til det valgte varselet (VS-U146 punkt 11). Uten et valg er lista tom. */
export function varselbyttet(v: Byttevalg, fra: string, til: Pick<ValgbartVarsel, 'valg'> | null) {
  const utdypning = v.forklaring.trim();
  return {
    type: 'bytte_av_varsel' as const,
    fra,
    til: til ? [til.valg] : [],
    ...(utdypning ? { utdypning } : {}),
  };
}

/** Rettingen av datoen for varselet `varsel` i et dokument (VS-U146 punkt 11). */
export function varselrettingen(v: Korrigeringsvalg, varsel: string) {
  const utdypning = v.forklaring.trim();
  return {
    type: 'retting_av_varseldato' as const,
    varsel,
    til: v.dato,
    ...(utdypning ? { utdypning } : {}),
  };
}

/** Utkastet til den nye versjonen av påberopelsen (BF-10). */
export interface Versjonsvalg {
  tekst: string;
  vedlegg: Kjernevedlegg[];
  /** Statusen for filvalget, som står når TE forlater skjemaet. */
  opplasting: Opplastingsstatus;
  /** Varslene TE har krysset av (`valgteVarsler`). */
  varsler?: string[];
}

/**
 * TEs nye versjon av påberopelsen (BF-10, KA-U52): kategoriene og endringsordren står som i
 * gjeldende versjon (GR-U40 punkt 7), datoen er TEs siste opplysning, også etter en korrigering
 * (MM-U59 punkt 10, #1617), og teksten er utdypningen (S-3 i BF-10). Uten et valg
 * bygger den på de samme varslene som den gjeldende (VS-U146 punkt 9). Kjernen avviser en annen
 * dato og en annen kategori.
 */
export function nyVersjonAvPaaberopelsen(
  u: Utledning,
  { tekst, vedlegg, varsler }: Pick<Versjonsvalg, 'tekst' | 'vedlegg' | 'varsler'> = {
    tekst: '',
    vedlegg: [],
  }
) {
  const gjeldende = u.spor.forhold.gjeldendeKrav?.innhold ?? {};
  const innhold: Record<string, unknown> = Object.fromEntries(
    Object.entries(gjeldende).filter(([felt]) =>
      Object.hasOwn(KRAVINNHOLD.forhold.properties, felt)
    )
  );
  // Korrigeringen kan også ha rettet hva datoen gjelder (VS-U146 punkt 17).
  const feltene = datofeltene(gjeldende.hovedkategori, gjeldende.underkategori);
  const siste = sisteDatoopplysning(u);
  if (siste && feltene.includes(siste.felt)) {
    for (const felt of feltene) delete innhold[felt];
    innhold[siste.felt] = siste.dato;
  }
  const utdypning = tekst.trim();
  return {
    type: 'krav' as const,
    spor: 'forhold' as const,
    innhold,
    ...(byggerPaaVarsler(u) || varsler?.length ? { varsler: varslerIKommandoen(u, varsler) } : {}),
    ...(utdypning ? { utdypning } : {}),
    ...vedleggsfelt(vedlegg),
  };
}

/** Innlegget parten skriver (BF-03). Det står mens parten går til brevkontrollen og tilbake (G-3). */
export interface Innleggsvalg {
  /** Brevet innlegget viser til (MM-U47 punkt 2). */
  gjelder: string;
  tittel: string;
  tekst: string;
  vedlegg: Kjernevedlegg[];
}

/**
 * Innlegget i fritekst (MM-U47 punkt 1–2, G-1 i BF-03): brevet det viser til, tittelen, teksten
 * som følger henvisningen, og vedleggene (G-6). Kjernen avviser et brev som ikke er i saken.
 */
export const innlegget = (v: Innleggsvalg) => ({
  type: 'innlegg' as const,
  gjelder: v.gjelder,
  tittel: v.tittel.trim(),
  utdypning: v.tekst.trim(),
  ...vedleggsfelt(v.vedlegg),
});
