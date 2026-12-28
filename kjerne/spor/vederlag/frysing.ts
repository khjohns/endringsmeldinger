/**
 * Frysingen av svaret på vederlaget: lagene standpunktene står i, postene og påberopelsene i
 * brevet, det byggherren godkjenner prinsipalt og sammenfallet, og serverens utregning av svaret
 * og kontrollen av byggherrens vurderinger (B-13). `frosset/standpunkt.ts` slår opp her
 * gjennom `FRYSING`, og `frosset/utregning.ts` gjennom `UTREGNING` (#1783).
 */

import { beloep, tilTall } from '../../regler/beloep.ts';
import { UgyldigVurdering } from '../../regler/feil.ts';
import { Uforstaatt } from '../../format/skjema.ts';
import type { Regelsett } from '../../regler/regelsett.ts';
import type { Beloepsvurdering } from '../../regler/typer.ts';
import {
  beregnGodkjentBeloep,
  beregnVederlag,
  kontrollerOppgjoersformen,
  kontrollerVarseletForKravposten,
  kontrollerVarseletForVederlag,
  lagIKravposten,
  formrekkefolgen,
  lesVederlag,
  vilkaarForForm,
  girIkkeOppgjoer,
  postnoekkel,
  type Vederlagsberegning,
  type Postsvar,
  type Vederlagssvar,
} from '../../regler/vederlag.ts';
import {
  avvisUkjenteFelt,
  hjemmelenGjelder,
  laget,
  plassene,
  type Plass,
  type Svarinnhold,
  type Svarsfrysing,
  type Svarsutregning,
  type Svarvurdering,
  type TaustVarsel,
  type VarselIKravet,
} from '../../frosset/byggeklosser.ts';
import {
  avslaarJusteringenISvaret,
  krevdIKravposten,
  kravposterI,
  varsleneMedHjemmel,
  justerteEnhetspriser,
  postenSomStandpunktetGjelder,
  svaretGjelderEtVarsel,
  utenFastBeloep,
  utregningIVederlaget,
  venterPaaTilbud,
} from './format.ts';
import { etterBeregningsregel } from '../../typer.ts';
import type {
  Hjemmel,
  Vederlagsvilkaar,
  Vederlagsledd,
  Krav,
  Kravpost,
  Standpunkt,
  Standpunktsvirkning,
  Utfall,
  Virkning,
} from '../../typer.ts';
import { kategori } from '../forhold/format.ts';

/**
 * OV-U27, OV-U33, KA-U60, KA-U64: lagene i vederlaget. Påberopelsen etter § 34.1.2 gjelder hele
 * kravet og står i det første laget. I laget etter står begrensningen etter § 34.1.3, som bare
 * rammer kravposten den gjelder: de andre standpunktene for den står i laget etter (arbeidsvalg 1.3 i
 * spørsmålsfila 09.11 for #1663). Et tilbud som ikke er akseptert, gir ikke et eget lag, fordi svaret da ikke tar
 * stilling til beløpet (KA-U72): standpunktene for posten står i det første laget. En post som
 * ingen innsigelse rammer, er upåvirket, så sant
 * forholdet verken er avslått eller prekludert (OV-U33), og ellers i laget etter § 34.1.2
 * (arbeidsvalg 1.1).
 */
function vederlagsvirkninger(
  svar: Svarinnhold,
  paaberopelse: Krav | null | undefined,
  regler: Regelsett,
  forskyvning: number,
  staar: readonly VarselIKravet[]
): Standpunktsvirkning[] {
  // VS-U81: innsigelsen etter § 34.3.3 fra et svar før, som svaret ikke sier noe om.
  const forSentFoer = new Set(staar.flatMap((x) => (x.hjemmel === '34.3.3' ? [x.gjelder] : [])));
  if (svaretGjelderEtVarsel(svar))
    return virkningerISvaretPaaVarselet(
      svar,
      forSentFoer,
      staar.some((x) => x.hjemmel === '34.1.2')
    );
  const sent = (hjemmel: Hjemmel) =>
    svar.standpunkter.flatMap((s) =>
      s.art === 'rettidighet' &&
      s.hjemmel === hjemmel &&
      !s.iTide &&
      (hjemmel === '34.1.2' || hjemmelenGjelder(hjemmel, paaberopelse, regler))
        ? [s.gjelder]
        : []
    );
  const hele = sent('34.1.2').length > 0;
  // Uten fast beløp begrenser innsigelsen etter § 34.1.3 hvilke utgifter som er med, i hvert ledd den
  // gjelder. Den åpner bare et lag for standpunktene i en post med fast beløp (VS-U153, VS-U160).
  const utenBeloep = utenFastBeloep(svar.standpunkter);
  const paaberopt = sent('34.1.3');
  const begrenset = new Set(paaberopt.filter((post) => post && !utenBeloep.has(post)));
  // VS-U165: innsigelsen etter § 34.1.2 gir ikke et ledd for en kravpost den ikke gjelder.
  const unntatt = new Set(
    svar.standpunkter.flatMap((s) =>
      s.art === 'beloep' && s.hvisForSent === 'gjelder_ikke' ? [s.gjelder] : []
    )
  );
  const foerste = (post: string | undefined) =>
    hele && !(post !== undefined && unntatt.has(post)) ? 2 : 1;
  // OV-U106, OV-U115 spørsmål 3: standpunktene til posten står subsidiært til
  // begrensningen etter § 34.1.3, i laget etter den.
  const foersteFor = (post: string) => foerste(post) + Number(begrenset.has(post));
  const iKravposten = formlagene(svar.standpunkter, foerste);
  // Et tilbud byggherren ikke aksepterer, rammer bare posten, i det første laget (#1760).
  const tilbudet = new Set(
    svar.standpunkter.flatMap((s) =>
      s.art === 'oppgjoersform' && s.hjemmel === '34.2.2' && !s.aksepterer ? [s.gjelder] : []
    )
  );
  // OV-U33: upåvirket bare ved en påberopelse i sporet. Innsigelsen etter § 34.3.3, en
  // beregningsregel byggherren ikke godtar og et tilbud byggherren ikke aksepterer, rammer bare
  // posten (arbeidsvalg 1 punkt 2 i spørsmålsfila 09.11 for #1663, #1760).
  const rammer =
    hele ||
    paaberopt.length > 0 ||
    tilbudet.size > 0 ||
    svar.standpunkter.some((s) => s.art === 'oppgjoersform' && !s.aksepterer) ||
    svar.standpunkter.some(
      (s) =>
        iKravposten.has(s.id) &&
        ((s.art === 'rettidighet' && s.hjemmel === '34.3.3') ||
          (s.art === 'oppgjoersform' && !s.aksepterer))
    );
  const ellers = (post: string | undefined): Virkning =>
    rammer && foerste(post) === 1 && forskyvning === 0 ? 'upaavirket' : foerste(post);
  return svar.standpunkter.map((s): Standpunktsvirkning => {
    const virkning = (): Virkning => {
      if (iKravposten.has(s.id)) return iKravposten.get(s.id)!;
      if (s.art === 'rettidighet') {
        if (s.hjemmel === '34.1.2') return hele ? 1 : 'uten_virkning';
        return s.hjemmel === '34.1.3' && begrenset.has(s.gjelder)
          ? foerste(s.gjelder)
          : 'uten_virkning';
      }
      const post = postenSomStandpunktetGjelder(s);
      return post !== undefined && (tilbudet.has(post) || begrenset.has(post))
        ? foersteFor(post)
        : ellers(post);
    };
    return { standpunkt: s.id, art: s.art, virkning: virkning() };
  });
}

/**
 * VS-U79, VS-U77 punkt 30, VS-U158: i svaret på varselet etter § 34.3.3 står innsigelsen og
 * standpunktet til justeringen i lagene etter `lagIKravposten`. Uten innsigelse står justeringen i
 * det første laget. Standpunktet til varselet etter § 34.4 har
 * ingen virkning (KA-U64). Sier svaret ikke noe om varselet, står innsigelsen fra svaret før
 * når varselet er i `forSentFoer` (VS-U80, VS-U81).
 */
function virkningerISvaretPaaVarselet(
  svar: Svarinnhold,
  forSentFoer: ReadonlySet<string>,
  hovedinnsigelsenStaar: boolean
): Standpunktsvirkning[] {
  // VS-U96 punkt 38: svaret bare på varselet i kravet har standpunktene for hver kravpost.
  const varslene = new Map<string, Standpunkt[]>();
  const hovedvarselet =
    svar.standpunkter.length > 1
      ? svar.standpunkter.find((s) => s.art === 'rettidighet' && s.hjemmel === '34.1.2')
      : undefined;
  const heltForSent =
    hovedinnsigelsenStaar || (hovedvarselet?.art === 'rettidighet' && !hovedvarselet.iTide);
  const foersteLagForPostene = heltForSent ? 2 : 1;
  for (const s of svar.standpunkter) {
    if (s === hovedvarselet) continue;
    const gjelder = ('gjelder' in s ? s.gjelder : undefined) ?? '';
    varslene.set(gjelder, [...(varslene.get(gjelder) ?? []), s]);
  }
  const postene = [...varslene.values()].flatMap((standpunktene): Standpunktsvirkning[] => {
    const varselet = standpunktene.find((s) => s.art === 'rettidighet');
    const justeringen = standpunktene.find((s) => s.art === 'justering');
    const lag = lagIKravposten(
      {
        varselForSent: varselet
          ? varselet.art === 'rettidighet' && varselet.hjemmel === '34.3.3' && !varselet.iTide
          : justeringen?.art === 'justering' && forSentFoer.has(justeringen.gjelder),
        godtarJusteringen: justeringen?.art === 'justering' ? justeringen.godtar : null,
      },
      foersteLagForPostene
    );
    return standpunktene.map((s) => ({
      standpunkt: s.id,
      art: s.art,
      virkning: s.art === 'justering' ? lag.justeringen : (lag.varselet ?? 'uten_virkning'),
    }));
  });
  return hovedvarselet
    ? [
        {
          standpunkt: hovedvarselet.id,
          art: 'rettidighet',
          virkning: heltForSent ? 1 : 'uten_virkning',
        },
        ...postene,
      ]
    : postene;
}

/**
 * Laget for standpunktene til en kravpost uten fast beløp: det første leddet i `formrekkefolgen`
 * standpunktet gjelder i. `foersteFor` er laget etter § 34.1.2 for posten. Beløpet står i det siste.
 * En kravpost der ingen standpunkter åpner et lag, er ikke med, og standpunktene står som de
 * andre. Forutsetningene i skjemaet leser lagene herfra (`spor/vederlag/kommando.ts`).
 */
function formlagene(
  standpunkter: Standpunkt[],
  foersteFor: (post: string) => number
): Map<string, number> {
  const ut = new Map<string, number>();
  for (const regel of standpunkter) {
    if (regel.art !== 'oppgjoersform' || (regel.hjemmel === '34.2.2' && regel.aksepterer)) continue;
    const alle = standpunkter.filter((s) => postenSomStandpunktetGjelder(s) === regel.gjelder);
    const varselet = alle.find((s) => s.art === 'rettidighet' && s.hjemmel === '34.3.3');
    const saerskilt = alle.find((s) => s.art === 'rettidighet' && s.hjemmel === '34.1.3');
    const justeringen = alle.find((s) => s.art === 'justering');
    const bel = alle.find((s) => s.art === 'beloep');
    let ledd = bel?.rekkefolge?.filter((v) => v !== '34.1.2');
    // Utkastet har ennå ingen fastsatt rekkefølge.
    if (!ledd) {
      const v6 = saerskilt?.art === 'rettidighet' && !saerskilt.iTide;
      const v7 =
        varselet?.art === 'rettidighet' &&
        !varselet.iTide &&
        (regel.kravetsForm === 'justerte_enhetspriser' ||
          regel.hvisKravetsOppgjoersform === 'justerte_enhetspriser' ||
          regel.oensketJustert === true);
      const avslag = avslaarJusteringenISvaret(alle) && (v6 || v7);
      ledd = formrekkefolgen(regel.hvisKravetsForm === true, avslag, v6, v7).map(vilkaarForForm);
    }
    const avslag = ledd.includes('avslag');
    const foerste = foersteFor(regel.gjelder);
    const etter = (vilkaar: (typeof ledd)[number]) => foerste + ledd.indexOf(vilkaar) + 1;
    if (!regel.aksepterer) ut.set(regel.id, foerste);
    if (saerskilt && ledd.includes('34.1.3')) ut.set(saerskilt.id, foerste);
    if (justeringen && avslag) ut.set(justeringen.id, foerste + ledd.indexOf('avslag'));
    // Innsigelsen etter § 34.3.3 gjelder bare et ledd der enhetsprisene justeres.
    if (varselet && ledd.includes('34.3.3'))
      ut.set(
        varselet.id,
        avslag
          ? Math.min(etter('avslag'), foerste + ledd.indexOf('34.3.3'))
          : regel.oensketJustert
            ? foerste
            : etter('annen')
      );
    const siste = foerste + ledd.length;
    if (ledd.length) {
      for (const s of [justeringen, bel]) if (s && !ut.has(s.id)) ut.set(s.id, siste);
    }
  }
  return ut;
}

/** Begrensningene etter § 34.1.3 med virkning i svaret, etter kravposten (VS-U5, OV-U22). */
export function begrensningene(svar: Svarinnhold, v: Standpunktsvirkning[]) {
  const ut = new Map<string, Extract<Standpunkt, { art: 'rettidighet' }>>();
  for (const s of svar.standpunkter)
    if (
      s.art === 'rettidighet' &&
      s.hjemmel === '34.1.3' &&
      v.some((p) => p.standpunkt === s.id && laget(p.virkning) !== null)
    )
      ut.set(s.gjelder, s);
  return ut;
}

/**
 * OV-U26, OV-U28: en post i byggherrens svar på vederlaget. `godkjent` er beløpet uten
 * begrensningen etter § 34.1.3. `begrensning` står bare når begrensningen har virkning i
 * brevet (VS-U5, OV-U22), med beløpet etter den og laget den står i.
 */
export interface Vederlagspost extends Plass {
  standpunkt: string;
  /** Kravposten beløpet gjelder (KA-U57 (c)). */
  gjelder: string;
  /** Uten beløp når tilbudet for kravposten ikke er akseptert (KA-U72). */
  godkjent?: number;
  /** Uten beløp når byggherren ikke godkjenner fast sum for posten (OV-U106). */
  begrensning: (Plass & { standpunkt: string; beloep?: number }) | null;
}

/**
 * MM-U23, HF-U2: byggherrens påberopelse av at et varsel kom for sent, som byggherren sa den.
 * `begrenset` er beløpet byggherren oppga etter § 34.1.3. Laget er `null` når påberopelsen er
 * uten virkning; den gir da ingen post et annet beløp.
 */
export interface Paaberopt extends Plass {
  standpunkt: string;
  hjemmel: Hjemmel;
  begrenset?: number;
}

/**
 * Postene og påberopelsene i svaret på vederlaget, med lagene brevet ga dem (MM-U23, OV-U28,
 * valg 4 i #1047, `plassene`). Ingen total per lag.
 */
export function postlisten(
  svar: Svarinnhold,
  v: Standpunktsvirkning[],
  forskyvning: number
): { poster: Vederlagspost[]; paaberopt: Paaberopt[] } {
  const plass = plassene(svar, v, forskyvning).standpunkt;
  const begrensede = begrensningene(svar, v);
  const poster = svar.standpunkter.flatMap((s): Vederlagspost[] => {
    if (s.art !== 'beloep') return [];
    const begrenset = begrensede.get(s.gjelder);
    return [
      {
        standpunkt: s.id,
        gjelder: s.gjelder,
        ...(s.godkjent !== undefined ? { godkjent: s.godkjent } : {}),
        ...plass(s.id),
        begrensning: begrenset
          ? {
              standpunkt: begrenset.id,
              ...(begrenset.begrenset !== undefined ? { beloep: begrenset.begrenset } : {}),
              ...plass(begrenset.id),
            }
          : null,
      },
    ];
  });
  const paaberopt = svar.standpunkter.flatMap((s): Paaberopt[] =>
    s.art !== 'rettidighet' || s.iTide
      ? []
      : [
          {
            standpunkt: s.id,
            hjemmel: s.hjemmel,
            ...(s.begrenset !== undefined ? { begrenset: s.begrenset } : {}),
            ...plass(s.id),
          },
        ]
  );
  return { poster, paaberopt };
}

/** Utfallet av de første leddene for kravpostene (VS-U165). */
function prinsipaltIVederlaget(svar: Svarinnhold): Utfall {
  let beloepet = 0n;
  const uten: string[] = [];
  const oppgjoersformer: NonNullable<Utfall['oppgjoersformer']> = [];
  if ('poster' in svar.utregning) {
    for (const post of utregningIVederlaget(svar.utregning).poster) {
      if (venterPaaTilbud(svar, post.gjelder)) continue;
      const foerste = post.lag[0]!;
      if (foerste.oppgjoer)
        oppgjoersformer.push({ gjelder: post.gjelder, oppgjoer: foerste.oppgjoer });
      if (girIkkeOppgjoer(foerste.oppgjoer)) continue;
      const bel = beloep(foerste.beloep);
      if (bel === null) uten.push(post.gjelder);
      else beloepet += bel;
    }
  }
  return {
    beloep: tilTall(beloepet),
    ...(uten.length ? { uten_fast_beloep: uten } : {}),
    ...(oppgjoersformer.length ? { oppgjoersformer } : {}),
  };
}

/**
 * Byggherren aksepterer ikke tilbudet eller godtar ikke beregningsregelen for minst én kravpost
 * (§ 34.2.2, KA-U57 (d), KA-U71).
 */
export const tilbudetIkkeAkseptert = (svar: Svarinnhold): boolean =>
  svar.standpunkter.some((s) => s.art === 'oppgjoersform' && !s.aksepterer);

/**
 * Svaret godkjenner hele kravet i vederlaget, når ingen påberopelse i første lag avviser det
 * (`godkjennerHeleKravet` i `frosset/standpunkt.ts`).
 */
export function standpunkteneGodkjennerVederlaget(
  svar: Svarinnhold,
  v: Standpunktsvirkning[]
): boolean {
  // VS-U79: svaret på et varsel gjelder ikke et krav.
  if (svaretGjelderEtVarsel(svar)) return false;
  // Arbeidsvalget i #479: et tilbud byggherren ikke aksepterer (§ 34.2.2) gir aldri
  // sammenfall. Leses av standpunktene.
  if (tilbudetIkkeAkseptert(svar)) return false;
  // HF-U28, D-17 i BF-14: en innsigelse etter § 34.3.3 eller § 34.4 eller en bestridt justering
  // gir ikke sammenfall (arbeidsvalg 2 i spørsmålsfila 09.11 for #1663).
  if (
    svar.standpunkter.some(
      (s) =>
        (s.art === 'rettidighet' && s.hjemmel === '34.3.3' && !s.iTide) ||
        (s.art === 'justering' && !s.godtar)
    )
  )
    return false;
  // HF-U7: en begrensning etter § 34.1.3 i et lag er en påberopelse med subsidiært standpunkt
  // og gir ikke sammenfall, også når beløpet etter den er likt det krevde (VS-U5).
  if (begrensningene(svar, v).size) return false;
  return utregningIVederlaget(svar.utregning).resultat === 'godkjent';
}

/**
 * Varslene et svar bare på varselet tier om (VS-U80). Et svar på kravet kan ikke tie (VS-U146
 * punkt 12).
 */
function tausOmVarselet(svar: Svarinnhold, krav: Krav | null | undefined): TaustVarsel[] {
  if (svaretGjelderEtVarsel(svar)) {
    const [standpunkt] = svar.standpunkter;
    const gjelder = krav?.id ?? ('gjelder' in standpunkt ? standpunkt.gjelder : undefined);
    const hovedvarselet: VarselIKravet[] =
      gjelder && !svar.standpunkter.some((s) => s.art === 'rettidighet' && s.hjemmel === '34.1.2')
        ? [{ gjelder, hjemmel: '34.1.2' }]
        : [];
    return hovedvarselet.concat(
      svar.standpunkter.flatMap((j): VarselIKravet[] =>
        j.art === 'justering' &&
        !svar.standpunkter.some(
          (s) => s.art === 'rettidighet' && s.hjemmel === '34.3.3' && s.gjelder === j.gjelder
        )
          ? [{ gjelder: j.gjelder, hjemmel: '34.3.3' }]
          : []
      )
    );
  }
  return [];
}

export const FRYSING_I_VEDERLAGET = {
  virkninger: vederlagsvirkninger,
  // Påberopelsen etter § 34.1.2 er den eneste som avviser hele vederlagskravet (`avvisesPrinsipalt`).
  utfall: prinsipaltIVederlaget,
  godkjennerHeleKravet: standpunkteneGodkjennerVederlaget,
  tausOmVarselet,
  vilkaar: 'forhold_avklart',
} satisfies Svarsfrysing;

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

/**
 * Standpunktene for en kravpost etter en beregningsregel som regelen regner lagene av, eller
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
    // OV-U31, KA-U57 (e): beløpet for hver post i hvert lag, uten beløp når posten ikke har et
    // fast beløp i laget (KA-U72). Totalene over er summen av det første og det siste laget.
    poster: r.poster.map(({ post, ledd, lag }) => ({
      gjelder: postnoekkel(post),
      ledd: ledd.map(
        (l): Vederlagsledd => (l.beloep === undefined ? l : { ...l, beloep: tilTall(l.beloep) })
      ),
      lag: lag.map((l) => ({
        lag: l.lag,
        ...(l.beloep === null ? {} : { beloep: tilTall(l.beloep) }),
        ...(l.oppgjoer === undefined ? {} : { oppgjoer: l.oppgjoer }),
      })),
    })),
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
    regnUtVederlag(v, krav, paaberopelse, (svar) => beregnVederlag(svar, regler, formrekkefolgen)),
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
