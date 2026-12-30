/** Utregningen og godkjenningen av vederlaget ved sending og gjenlesing (MM-U79). */
import { beloep, tilTall } from '../../regler/beloep.ts';
import { UgyldigVurdering } from '../../regler/feil.ts';
import { Uforstaatt } from '../../format/skjema.ts';
import type { Beloepsvurdering } from '../../regler/typer.ts';
import {
  beregnGodkjentBeloep,
  beregnVederlag,
  kontrollerOppgjoersformen,
  kontrollerVarseletForKravposten,
  kontrollerVarseletForVederlag,
  formrekkefolgen,
  foerstVedFastSum,
  lesVederlag,
  girIkkeOppgjoer,
  postnoekkel,
  type Vederlagsberegning,
  type Postsvar,
  type Vederlagssvar,
} from '../../regler/vederlag.ts';
import {
  avvisUkjenteFelt,
  type Svarinnhold,
  type Svarsutregning,
  type Svarvurdering,
} from '../../frosset/byggeklosser.ts';
import {
  krevdIKravposten,
  kravposterI,
  varsleneMedHjemmel,
  justerteEnhetspriser,
  svaretGjelderEtVarsel,
  utregningIVederlaget,
  oppgjoeretIKravpostene,
  harKrevdTilbud,
  erInnsigelseIVederlaget,
} from './format.ts';
import { etterBeregningsregel } from '../../typer.ts';
import type {
  Vederlagsvilkaar,
  Vederlagsledd,
  Krav,
  Kravpost,
  Standpunkt,
  Utfall,
} from '../../typer.ts';
import { kategori } from '../forhold/format.ts';

/** Utfallet av de første leddene for kravpostene (VS-U165). */
function prinsipaltIVederlaget(
  utregning: Record<string, unknown>,
  kreverTilbud: (gjelder: string) => boolean
): Utfall & { beloep: number } {
  let beloepet = 0n;
  const uten: string[] = [];
  const oppgjoersformer: NonNullable<Utfall['oppgjoersformer']> = [];
  for (const { gjelder, godtatt } of oppgjoeretIKravpostene(utregning, kreverTilbud)) {
    if ('venter_paa' in godtatt) continue;
    if ('beloep' in godtatt) beloepet += beloep(godtatt.beloep)!;
    else {
      oppgjoersformer.push({ gjelder, oppgjoer: godtatt });
      if (!girIkkeOppgjoer(godtatt)) uten.push(gjelder);
    }
  }
  return {
    beloep: tilTall(beloepet),
    ...(uten.length ? { uten_fast_beloep: uten } : {}),
    ...(oppgjoersformer.length ? { oppgjoersformer } : {}),
  };
}

/** VS-U146 punkt 12. Bare merknaden etter punkt 34.4 tillater sammenfall
 * når byggherren har en innsigelse. En eventuell tidligere godtakelse prøves for seg.
 */
export function standpunkteneGodkjennerVederlaget(svar: Svarinnhold): boolean {
  return (
    !svaretGjelderEtVarsel(svar) &&
    !svar.standpunkter.some(erInnsigelseIVederlaget) &&
    utregningIVederlaget(svar.utregning).resultat === 'godkjent'
  );
}

function utfallIVederlaget(svar: Svarinnhold) {
  return prinsipaltIVederlaget(svar.utregning, (id) => harKrevdTilbud(svar, id));
}

export const FRYSING_I_VEDERLAGET = {
  utfall: utfallIVederlaget,
  godkjennerHeleKravet: standpunkteneGodkjennerVederlaget,
  vilkaar: 'forhold_avklart',
} as const;

// ---------- Utregningen av svaret (B-13) ----------

/** Vurderingene i vederlaget kjernen ennå ikke har et standpunkt for (`utenforOmfanget`). */
function utenforOmfanget(v: Record<string, unknown>): string | null {
  if (v.hold_tilbake === true) return 'tilbakeholdelse (punkt 30.2) er ikke i kjernen ennå';
  // MM-U2: en annen verdi enn et tomt felt eller `false` forenkles ikke til «ingen tilbakeholdelse».
  if ((v.hold_tilbake ?? false) !== false) return 'hold_tilbake er verken true eller false';
  return null;
}

/** Feltene kjernen leser i vurderingene i svaret på vederlaget. */
const VEDERLAGSVURDERINGER = new Set<string>([
  'hovedkrav_varslet_i_tide',
  'mener_om_varselet',
  'kravposter',
  // Avvises med egen melding i utenforOmfanget.
  'hold_tilbake',
]);

/** Byggherrens svar på én kravpost i kommandoen. `gjelder` er kravpostens `id`. */
export interface Kravpostvurdering {
  gjelder?: unknown;
  vurdering?: unknown;
  godkjent_beloep?: unknown;
  /** Med vurderingen «delvis» og 0 kr: posten skal bli 0 kr (EO-U73 ledd 2). */
  blir_null?: unknown;
  /** Om byggherren aksepterer tilbudet eller godtar beregningsregelen (KA-U57 (d), KA-U54). */
  aksepterer?: unknown;
  oensket_oppgjoersform?: unknown;
  oensket_justert?: unknown;
  hvis_kravets_form?: unknown;
  staar_igjen?: unknown;
  mot_varslene?: unknown;
  saerskilt_mot_varslene?: unknown;
  /** Kravet om spesifisert tilbud etter § 34.2.1 (KA-U69, KA-U71). */
  krever_tilbud?: unknown;
  /** Standpunktet til varselet etter § 34.3.3 eller § 34.4 for kravposten (KA-U64). */
  varslet_i_tide?: unknown;
  /** Standpunktet til justeringen etter § 34.3.2 (KA-U68). */
  godtar_justering?: unknown;
  /** Standpunktet til varselet etter § 34.1.3 for kravposten, og beløpet etter begrensningen (VS-U5). */
  saerskilt_varslet_i_tide?: unknown;
  begrenset_beloep?: unknown;
  saerskilt_mener_om_varselet?: unknown;
  /** Hva innsigelsen mot varselet etter § 34.3.3 eller § 34.4 går ut på (VS-U146 punkt 14). */
  mener_om_varselet?: unknown;
  hvis_for_sent?: unknown;
}

const KRAVPOSTVURDERINGER = new Set<string>([
  'gjelder',
  'vurdering',
  'godkjent_beloep',
  'blir_null',
  'aksepterer',
  'oensket_oppgjoersform',
  'oensket_justert',
  'hvis_kravets_form',
  'staar_igjen',
  'mot_varslene',
  'saerskilt_mot_varslene',
  'krever_tilbud',
  'varslet_i_tide',
  'godtar_justering',
  'saerskilt_varslet_i_tide',
  'begrenset_beloep',
  'hvis_for_sent',
  'saerskilt_mener_om_varselet',
  'mener_om_varselet',
]);

/**
 * Svaret på hver kravpost i kravet, i kravets rekkefølge. En kravpost uten svar får en tom
 * vurdering, så regelen sier hva som mangler. Feilene står på `kravposter`, eller på
 * `<betegnelse>.<felt>` for kravposten. Kaster `UgyldigVurdering` for et svar på en kravpost
 * kravet ikke har (OV-U23), et svar på samme kravpost to ganger og et felt kjernen ikke leser
 * (MM-U2).
 */
export function kravpostvurderinger(
  v: Svarvurdering,
  krav: Krav
): { post: Kravpost; svar: Kravpostvurdering }[] {
  const poster = kravposterI(krav);
  if (v.kravposter == null) return poster.map((post) => ({ post, svar: {} }));
  if (!Array.isArray(v.kravposter) || v.kravposter.some((p) => typeof p !== 'object' || !p))
    throw new UgyldigVurdering({ kravposter: 'er ikke en liste med svar på kravpostene' });
  const svarene = new Map<unknown, Kravpostvurdering>();
  for (const p of v.kravposter as Kravpostvurdering[]) {
    const post = poster.find((k) => k.id === p.gjelder);
    if (!post)
      throw new UgyldigVurdering({
        kravposter: `kravet har ikke kravposten «${String(p.gjelder)}»`,
      });
    if (svarene.has(post.id))
      throw new UgyldigVurdering({ [post.betegnelse]: 'er besvart mer enn én gang' });
    const ukjent = Object.keys(p).find((felt) => !KRAVPOSTVURDERINGER.has(felt));
    if (ukjent)
      throw new UgyldigVurdering({
        [`${post.betegnelse}.${ukjent}`]: 'kjernen leser ikke feltet i svaret på kravposten',
      });
    svarene.set(
      post.id,
      p.aksepterer === false &&
        p.hvis_kravets_form === undefined &&
        typeof p.godtar_justering === 'boolean' &&
        (justerteEnhetspriser(post) ||
          (post.oppgjoersform === 'enhetspriser' && p.krever_tilbud === true))
        ? { ...p, hvis_kravets_form: true }
        : p
    );
  }
  return poster.map((post) => ({ post, svar: svarene.get(post.id) ?? {} }));
}

/** I et utkast står kravet om tilbud i vurderingen. Resten følger av utregningen som i brevet. */
export function utfallIVederlagsutkastet(
  utregning: Record<string, unknown>,
  vurderinger: Svarvurdering,
  krav: Krav
) {
  const tilbud = new Set(
    kravpostvurderinger(vurderinger, krav).flatMap(({ post, svar }) =>
      svar.krever_tilbud === true ? [post.id] : []
    )
  );
  return prinsipaltIVederlaget(utregning, (id) => tilbud.has(id));
}

/**
 * Standpunktene for en kravpost etter en beregningsregel som regelen utleder leddene av, eller
 * `undefined` for en kravpost med fast sum (OV-U115 punkt 5, KA-U64, KA-U68).
 */
function beregningsregelen(post: Kravpost, svar: Kravpostvurdering) {
  if (!post.oppgjoersform || post.oppgjoersform === 'tilbud') return undefined;
  return {
    form: post.oppgjoersform,
    justert: post.justert === true,
    varselForSent: post.oppgjoersform === 'enhetspriser' && svar.varslet_i_tide === false,
    justering: typeof svar.godtar_justering === 'boolean' ? svar.godtar_justering : null,
  };
}

/** Svaret i kommandoen som postene regelen regner over, og feltet i kommandoen for hver feil. */
export function svaretFraVurderingene(
  v: Svarvurdering,
  krav: Krav,
  hovedkategori: string | null
): { svar: Vederlagssvar; felt: Map<string, string> } {
  const felt = new Map<string, string>([['varslet_i_tide', 'hovedkrav_varslet_i_tide']]);
  const poster: Postsvar[] = [];
  for (const { post, svar } of kravpostvurderinger(v, krav)) {
    for (const f of [
      'vurdering',
      'godkjent_beloep',
      'blir_null',
      'aksepterer',
      'saerskilt_varslet_i_tide',
      'begrenset_beloep',
    ])
      felt.set(`${post.id}.${f}`, `${post.betegnelse}.${f}`);
    const regel = beregningsregelen(post, svar);
    poster.push({
      gjelder: post.id,
      krevd: tilTall(krevdIKravposten(krav, post) ?? 0n),
      vurdering: svar.vurdering as Beloepsvurdering | undefined,
      godkjent_beloep: svar.godkjent_beloep as number | undefined,
      blir_null: svar.blir_null === true,
      aksepterer: svar.aksepterer as boolean | undefined,
      ...(regel ? { beregningsregel: regel } : {}),
      oensket_oppgjoersform: svar.oensket_oppgjoersform as
        | 'enhetspriser'
        | 'regningsarbeid'
        | undefined,
      oensket_justert: svar.oensket_justert as boolean | undefined,
      hvis_kravets_form: svar.hvis_kravets_form as boolean | undefined,
      krever_tilbud: svar.krever_tilbud === true,
      staar_igjen: svar.staar_igjen as string | undefined,
      ...(post.saerskilt ? { saerskilt: post.saerskilt } : {}),
      saerskilt_varslet_i_tide: svar.saerskilt_varslet_i_tide as boolean | undefined,
      begrenset_beloep: svar.begrenset_beloep as number | undefined,
      saerskilt_mener_om_varselet: svar.saerskilt_mener_om_varselet,
      hvis_for_sent: svar.hvis_for_sent as number | 'gjelder_ikke' | undefined,
    });
  }
  return {
    svar: {
      hovedkategori,
      varslet_i_tide: v.hovedkrav_varslet_i_tide as boolean | undefined,
      poster,
    },
    felt,
  };
}

export function posteneMedLedd(poster: Vederlagsberegning['poster']) {
  return poster.map(({ post, ledd }) => ({
    gjelder: postnoekkel(post),
    ledd: ledd.map(
      (l): Vederlagsledd => (l.beloep === undefined ? l : { ...l, beloep: tilTall(l.beloep) })
    ),
  }));
}

/** Utregningen av vederlaget av postene i kravet (§ 34). */
function regnUtVederlag(
  v: Svarvurdering,
  krav: Krav,
  paaberopelse: Krav | null,
  beregn: (svar: Vederlagssvar) => Vederlagsberegning
): Record<string, unknown> {
  avvisUkjenteFelt(v, VEDERLAGSVURDERINGER, 'vederlaget');
  const tilbakeholdelse = utenforOmfanget({ hold_tilbake: v.hold_tilbake });
  if (tilbakeholdelse) throw new UgyldigVurdering({ hold_tilbake: tilbakeholdelse });
  // OV-U23, OV-U26: byggherren tar stilling til postene kravet har, og bare dem (#520), og
  // til oppgjørsformen bare for en kravpost (KA-U57 (d)), i `kravpostvurderinger`.
  const { hovedkategori } = kategori(paaberopelse);
  kontrollerVarseletForVederlag(v);
  for (const { post, svar } of kravpostvurderinger(v, krav)) {
    kontrollerOppgjoersformen(post.betegnelse, svar, post);
    kontrollerVarseletForKravposten(post.betegnelse, svar, post);
    if (svar.blir_null != null && typeof svar.blir_null !== 'boolean')
      throw new UgyldigVurdering({
        [`${post.betegnelse}.blir_null`]: 'er verken true eller false',
      });
  }
  const { svar, felt } = svaretFraVurderingene(v, krav, hovedkategori);
  let r: Vederlagsberegning;
  try {
    r = beregn(svar);
  } catch (e) {
    if (!(e instanceof UgyldigVurdering)) throw e;
    throw new UgyldigVurdering({
      ...Object.fromEntries(Object.entries(e.feil).map(([k, grunn]) => [felt.get(k) ?? k, grunn])),
    });
  }
  const ut: Record<string, unknown> = {
    resultat: r.beregnings_resultat,
    godkjent_beloep: tilTall(r.total_godkjent_beloep),
    poster: posteneMedLedd(r.poster),
  };
  // VS-U3, B-13: ved preklusjon etter § 34.1.2 og ved begrensningen etter § 34.1.3 (VS-U5)
  // står det vurderte beløpet subsidiært.
  if (r.subsidiaer_resultat !== null) {
    ut.subsidiaert_resultat = r.subsidiaer_resultat;
    ut.subsidiaert_godkjent_beloep = tilTall(r.subsidiaer_godkjent_beloep!);
  }
  return ut;
}

/**
 * OV-U26, OV-U31: beløpet byggherren godkjenner for hver kravpost uten begrensningen etter
 * § 34.1.3, i rekkefølgen i kravet, med svaret på posten. Regnet med regelsettet som utregningen.
 */
export const vederlagsposter = (
  v: Svarvurdering,
  krav: Krav
): { godkjent: number | null; gjelder: string; svar: Kravpostvurdering }[] =>
  kravpostvurderinger(v, krav).map(({ post, svar }) => ({
    // En kravpost der tilbudet ikke er akseptert (KA-U72), eller etter en beregningsregel
    // (OV-U115 punkt 5), får ikke beløp.
    godkjent:
      svar.aksepterer === false || etterBeregningsregel(post)
        ? null
        : tilTall(
            beregnGodkjentBeloep(
              svar.vurdering as Beloepsvurdering,
              krevdIKravposten(krav, post)!,
              beloep(svar.godkjent_beloep as number | null | undefined)
            )
          ),
    gjelder: post.id,
    svar,
  }));

/** Feltene klienten skal ha regnet likt med serveren (`SAMMENLIKNES`). */
export const SAMMENLIKNES_I_VEDERLAGET = ['resultat', 'godkjent_beloep'];

export const UTREGNING_I_VEDERLAGET = {
  regnUt: (v, { krav, paaberopelse }, regler) =>
    regnUtVederlag(v, krav, paaberopelse, (svar) =>
      beregnVederlag(svar, regler, formrekkefolgen, foerstVedFastSum)
    ),
  utenforOmfanget,
} satisfies Svarsutregning;

/** Utregningen og de tolkede standpunktene i det lagrede svaret (VS-U165). */
export function utregningenFraStandpunktene(
  svar: Pick<Svarinnhold, 'standpunkter'>,
  krav: Krav,
  paaberopelse: Krav,
  svarplikt: boolean
): Pick<Svarinnhold, 'standpunkter' | 'utregning'> {
  const hoved = svar.standpunkter.find((s) => s.art === 'rettidighet' && s.hjemmel === '34.1.2');
  const rekkefolger = new Map<string, Vederlagsvilkaar[]>();
  const kravposter = kravposterI(krav).map((post) => {
    const standpunkter = svar.standpunkter.filter((s) => 'gjelder' in s && s.gjelder === post.id);
    // Regelen kontrollerer medlemskap og duplikater. Et samlet svar må i tillegg dekke alle.
    for (const p of standpunkter)
      if (
        p.art === 'rettidighet' &&
        p.alleVarslene &&
        p.alleVarslene.length !== varsleneMedHjemmel(post, p.hjemmel).length
      )
        throw new Uforstaatt('innsigelsen gjelder ikke alle varslene for kravposten');
    const form = standpunkter.find((s) => s.art === 'oppgjoersform');
    const bel = standpunkter.find((s) => s.art === 'beloep');
    const saerskilt = standpunkter.find((s) => s.art === 'rettidighet' && s.hjemmel === '34.1.3');
    const varsel = standpunkter.find(
      (s) => s.art === 'rettidighet' && ['34.3.3', '34.4'].includes(s.hjemmel)
    );
    const justering = standpunkter.find((s) => s.art === 'justering');
    if ((post.oppgjoersform ? !form : !!form) || bel?.art !== 'beloep')
      throw new Uforstaatt('svaret mangler standpunktet til oppgjørsformen eller beløpet');
    rekkefolger.set(post.id, bel.rekkefolge ?? []);
    if (
      justering?.art === 'justering' &&
      (form?.hvisKravetsOppgjoersform ?? form?.godkjenner) !==
        (justering.godtar ? 'justerte_enhetspriser' : 'enhetspriser')
    )
      throw new Uforstaatt('standpunktet til justeringen stemmer ikke med oppgjørsformen');

    return {
      gjelder: post.id,
      ...(form ? { aksepterer: form.aksepterer } : {}),
      ...(form?.oensket ? { oensket_oppgjoersform: form.oensket } : {}),
      ...(form?.oensketJustert ? { oensket_justert: true } : {}),
      ...(form?.hvisKravetsForm ? { hvis_kravets_form: true } : {}),
      ...(bel.staarIgjen ? { staar_igjen: bel.staarIgjen } : {}),
      ...(form?.kreverTilbud ? { krever_tilbud: true } : {}),
      ...(bel.godkjent === undefined
        ? {}
        : {
            vurdering: bel.blirNull
              ? 'delvis'
              : bel.godkjent === post.beloep
                ? 'godkjent'
                : bel.godkjent === 0
                  ? 'avslaatt'
                  : 'delvis',
            godkjent_beloep: bel.godkjent,
            ...(bel.blirNull ? { blir_null: true } : {}),
          }),
      ...(bel.hvisForSent === undefined ? {} : { hvis_for_sent: bel.hvisForSent }),
      ...(saerskilt?.art === 'rettidighet'
        ? {
            saerskilt_varslet_i_tide: saerskilt.iTide,
            ...(!saerskilt.iTide && {
              saerskilt_mot_varslene: saerskilt.motVarslene ?? saerskilt.alleVarslene,
            }),
            ...(saerskilt.begrenset === undefined ? {} : { begrenset_beloep: saerskilt.begrenset }),
            ...(saerskilt.mener === undefined
              ? {}
              : { saerskilt_mener_om_varselet: saerskilt.mener }),
          }
        : {}),
      ...(varsel?.art === 'rettidighet'
        ? {
            varslet_i_tide: varsel.iTide,
            ...(!varsel.iTide && { mot_varslene: varsel.motVarslene ?? varsel.alleVarslene }),
            ...(varsel.mener === undefined ? {} : { mener_om_varselet: varsel.mener }),
          }
        : {}),
      ...(justering?.art === 'justering' ? { godtar_justering: justering.godtar } : {}),
    };
  });
  let utregning: Record<string, unknown>;
  try {
    utregning = regnUtVederlag(
      {
        kravposter,
        ...(hoved?.art === 'rettidighet'
          ? {
              hovedkrav_varslet_i_tide: hoved.iTide,
              ...(hoved.mener === undefined ? {} : { mener_om_varselet: hoved.mener }),
            }
          : {}),
      },
      krav,
      paaberopelse,
      (svar) => lesVederlag(svar, rekkefolger, svarplikt)
    );
  } catch (feil) {
    if (!(feil instanceof UgyldigVurdering)) throw feil;
    throw new Uforstaatt(`vederlagssvaret har ugyldige standpunkter: ${JSON.stringify(feil.feil)}`);
  }
  const r = utregningIVederlaget(utregning);
  const standpunkter = svar.standpunkter.map(
    (p): Standpunkt =>
      p.art === 'beloep'
        ? { ...p, rekkefolge: p.rekkefolge ?? [], resultat: r.subsidiaert_resultat ?? r.resultat }
        : p
  );
  return { standpunkter, utregning };
}
