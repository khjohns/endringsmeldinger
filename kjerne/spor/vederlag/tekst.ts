/**
 * Vederlagets brevpunkter, standpunkter og ledd i linjen for byggherrens standpunkt.
 * Ordlyden for sporet ligger i `ordlyd.ts`. `frosset/brevtekst.ts` slår
 * opp her gjennom `BREVTEKST` og `I_SPORENE`, og `frosset/linje.ts` gjennom `LINJE` (#1783).
 */

import {
  felt,
  ledd,
  standpunktsledd,
  type Blankettbygger,
  type Blankettdel,
  type Forutsetning,
  type Setning,
} from '../../frosset/blankettdeler.ts';
import { registrertDato } from '../../format/leser.ts';
import { bestemmelsen, innsigelsesnoekkel } from '../../format/blanketten.ts';
import { kjenteVarslerISpor, kravMedVarselendringer } from '../../format/varselendringer.ts';
import { BREVTEKSTENS_ORDLYD, liste, punktum, skillet, stor } from '../../frosset/ordlyd.ts';
import { formrekkefolgen } from '../../regler/vederlag.ts';
import { beloep, tilTall, type Oere } from '../../regler/beloep.ts';
import {
  eksMva,
  KanIkkeUttrykkes,
  kravpostenI,
  kunnskapsdatoTekst,
  tidligere,
  gjelderAnnenKravpost,
  erSvarPaaVarselet,
  gjelderAnnetVarsel,
  utelates,
  varseletErVedlagt,
  type Tema,
  type Kravsporsbrevtekst,
  type StandpunktIArt,
  type Journalen,
  type PostenISvaret,
  innsigelseneMotVarslene,
} from '../../frosset/brevdeler.ts';
import {
  hjemmelenGjelder,
  laget,
  virkningen,
  type Svarinnhold,
  type VarselIKravet,
} from '../../frosset/byggeklosser.ts';
import type { Regelsett } from '../../regler/regelsett.ts';
import type { Linjeledd, Sporslinje } from '../../frosset/linje.ts';
import type { InnsigelseFoer } from '../../frosset/standpunkt.ts';

import {
  endringsteksten,
  omtalenAvPosten,
  posteneEtterSvaret,
  type GodkjentIPosten,
} from '../../frosset/oppgjoerstekst.ts';
import { bestridtAvKravet, gruppen, posteneBlir, somStaar } from '../../utledning/oppgjoeret.ts';
import { FORHOLDET, kroner } from '../../frosset/tekst.ts';
import { VARSELPUNKTET } from '../../format/brevet.ts';
import { begrensningene } from './frysing.ts';
import {
  innsigelsenIVederlaget,
  krevdIKravposten,
  krevdIVederlaget,
  beloepeneILagene,
  vederlagskravetErAvslaatt,
  utregningIVederlaget,
  erKravetSelv,
  innholdIVederlaget,
  vederlagsvarsleneI,
  type Vederlagsvarsel,
  fasteBeloepIKravet,
  postenSomStandpunktetGjelder,
  kravposterI,
  svaretGjelderEtVarsel,
  avslaarJusteringenISvaret,
} from './format.ts';
import {
  VEDERLAGSKRAVETS_ORDLYD as kravordlyd,
  VEDERLAGSLINJENS_ORDLYD as linjeordlyd,
  VEDERLAGSSVARETS_ORDLYD as svarordlyd,
  VEDERLAGET_I_BLANKETTEN as BLANKETT,
  type Leddvilkaar,
} from './ordlyd.ts';
import {
  erKravpostvarselhjemmel,
  erVederlagsvarselhjemmel,
  type VarselOmVederlaget,
} from '../../typer.ts';
import type {
  BestridtUtsagn,
  Beregningsregel,
  Blankettcelle,
  Blankettledd,
  Blankettradrute,
  Blankettrute,
  Krav,
  Kravpost,
  Kravpostvarsel,
  Hjemmel,
  Oppgjoersform,
  Standpunkt,
  Standpunktsvirkning,
  Svar,
  Utsagn,
  Virkning,
  GodtattOppgjoer,
  Kravsutfall,
} from '../../typer.ts';

// ---------- Brevteksten (LV-U4) ----------

const kravpostbeskrivelsen = (p: Kravpost) => punktum(p.beskrivelse).slice(0, -1);
/** Betegnelsen og beskrivelsen av kravposten, uten punktum: «P1 Ny fundamentering» (KA-U53). */
const kravpostnavnet = (p: Kravpost) => `${p.betegnelse} ${kravpostbeskrivelsen(p)}`;

/** KA-U22: beløpene som identifiserer vederlagskravet i trekket: de krevde faste beløpene. */
function kravetsBeloep(krav: Krav): string {
  const deler = kravposterI(krav).flatMap((p) => {
    const krevd = krevdIKravposten(krav, p);
    return krevd === null ? [] : [kravordlyd.postbeloep(eksMva(tilTall(krevd)), p.betegnelse)];
  });
  return kravordlyd.kravetsBeloep(deler);
}

/** Punktene i byggherrens svar (LV-U78, LV-U34, OV-U32). */
export function svarpunkteneIVederlaget(
  krav: Krav,
  paaberopelse: Krav | null,
  regler: Regelsett
): Tema[] {
  const hjemmel = hjemmelenGjelder('34.1.2', paaberopelse, regler) ? '34.1.2' : '34.1.1';
  return [
    { punkt: FORHOLDET, overskrift: svarordlyd.forholdet },
    { punkt: '34.1.2', overskrift: svarordlyd.varselet },
    ...kravposterI(krav).map((p) => ({
      punkt: p.betegnelse,
      overskrift: svarordlyd.kravpostoverskrift(
        kravpostnavnet(p),
        p.saerskilt ? '34.1.3' : hjemmel
      ),
    })),
  ];
}

/** Punktet standpunktet står i (LV-U78, LV-U34, OV-U32): punktet for posten det gjelder. */
export function svarpunktet(p: Standpunkt, krav: Krav): string | undefined {
  const post = postenISvaret(p);
  return post === undefined ? undefined : kravpostenI(krav, post).betegnelse;
}

/** Kravposten standpunktet gjelder, eller `undefined` når det gjelder hele kravet. */
export function postenISvaret(p: Standpunkt): PostenISvaret {
  switch (p.art) {
    case 'beloep':
    case 'oppgjoersform':
    case 'justering':
      return p.gjelder;
    case 'rettidighet':
      return p.hjemmel === '34.1.3' || erKravpostvarselhjemmel(p.hjemmel) ? p.gjelder : undefined;
    default:
      return undefined;
  }
}

/** En post i kravet, med navnet tabellen over beløpene gir raden for den. */
export interface PostenIOversikten {
  /** Punktet for posten i svaret (`punktet`): betegnelsen. */
  post: string;
  kravpost: Kravpost;
  /** Kravposten med betegnelse og beskrivelse (KA-U53). */
  navn: string;
  oppgjoersform?: Oppgjoersform;
  krevd: Oere | null;
}

/**
 * Navnene på postene i `uten_fast_beloep` i utfallet: betegnelsen på kravposten i en av
 * kravversjonene.
 */
export const posteneUtenFastBeloep = (uten: readonly string[], krav: readonly Krav[]): string[] =>
  uten.map((id) => krav.flatMap((k) => kravposterI(k)).find((p) => p.id === id)?.betegnelse ?? id);

/** Postene i kravet, i rekkefølgen i tabellen over beløpene (OV-U73). */
export const posteneIOversikten = (krav: Krav): PostenIOversikten[] =>
  kravposterI(krav).map((p) => ({
    post: p.betegnelse,
    kravpost: p,
    // Cellen er én linje (`AVSNITTSOPPBYGNING`), også når beskrivelsen har linjeskift.
    navn: kravpostnavnet(p).replace(/\s+/g, ' '),
    oppgjoersform: p.oppgjoersform,
    krevd: krevdIKravposten(krav, p),
  }));

/**
 * Ordet for en oppgjørsform etter en beregningsregel i cellen for en post uten fast beløp (V10 i
 * brevform C). En post med tilbud har et beløp, eller et standpunkt som ikke kan stå uten.
 */
/** Brevet eller dokumentet varselet `id` i vederlaget står i. */
export function stedetForVarsel(id: string, j: Journalen): string {
  const h =
    kjenteVarslerISpor(j.dokumenter, true).get(id)?.varsel.henvisning ??
    j.dokumenter.flatMap(vederlagsvarsleneI).find((v) => v.id === id)?.henvisning;
  if (!h) return j.brevet(j.dokumentetTil(id));
  return 'dokument' in h ? j.brevet(h.dokument, h.dato) : j.brevet(h.hendelse);
}

/** Det korte brevet om varslene etter punkt 34.1.2 kravet også bygger på (VS-U164). */
export const henvisningstekst = (
  u: Extract<Utsagn, { art: 'viser_til_varsel' }>,
  j: Journalen
): string =>
  kravordlyd.byggerOgsaaPaa(
    j.brevet(j.dokumentetTil(u.gjelder)),
    u.til.map((v) => stedetForVarsel(v.id, j))
  );

/** Brevteksten i vederlagssporet. */
export const BREVTEKSTEN_I_VEDERLAGET = {
  svaretGjelder: svarordlyd.svaretGjelder,
  blankett: { krav: kravetsDeler, svar: svaretsDeler, utsagn: varseletsDel },
  kravetOm: kravordlyd.kravetOm,
  enigI: svarordlyd.enigI,
  trukket: kravetsBeloep,
  varseletISvaret: svarordlyd.varseletISvaret,
} satisfies Kravsporsbrevtekst;

// ---------- Linjen for byggherrens standpunkt (MM-U9) ----------

/** Leddene for svaret på vederlaget i linjen. */
function leddIVederlaget(
  svar: Svarinnhold,
  v: Standpunktsvirkning[],
  kravet: Krav | null | undefined,
  forKravposten: ReadonlySet<string>,
  staar: readonly VarselIKravet[],
  uavklart: readonly InnsigelseFoer[]
): Linjeledd[] {
  const virkning = (id: string) => virkningen(v, id);
  if (svaretGjelderEtVarsel(svar)) {
    // VS-U81: innsigelsen etter § 34.3.3 fra et svar før, som svaret ikke sier noe om.
    const forSentFoer = (gjelder: string | undefined) =>
      staar.some((x) => x.hjemmel === '34.3.3' && x.gjelder === gjelder);
    const ledd = leddISvaretPaaVarselet(svar, virkning, forSentFoer, uavklart);
    if (staar.some((x) => x.hjemmel === '34.1.2'))
      ledd.unshift({ tekst: linjeordlyd.forSentFoer('34.1.2'), virkning: 1 });
    return ledd;
  }
  const sine: Linjeledd[] = [];
  const begrensede = begrensningene(svar, v);
  // OV-U26: hver post for seg, med begrensningen etter § 34.1.3 som eget ledd foran posten.
  const poster = svar.standpunkter.filter(
    (s): s is Extract<Standpunkt, { art: 'beloep' }> => s.art === 'beloep'
  );
  const kravposter = kravet ? kravposterI(kravet) : [];
  const betegnelse = (gjelder: string | undefined) =>
    kravposter.length > 1 ? kravposter.find((k) => k.id === gjelder)?.betegnelse : undefined;
  /** Leddene for standpunktet når byggherren er uenig med totalentreprenøren i kravposten. */
  const innsigelsesledd = (
    s: Standpunkt,
    begrenset: Rettidighet | undefined,
    post: string | undefined
  ): Linjeledd[] => {
    const plass = { virkning: virkning(s.id) };
    if (s === begrenset)
      return [
        {
          tekst:
            begrenset.begrenset === undefined
              ? linjeordlyd.forSent('34.1.3', post, begrenset.mener)
              : linjeordlyd.begrenset(kroner(begrenset.begrenset), post),
          ...plass,
        },
      ];
    // KA-U57 (d), KA-U60, KA-U54: standpunktet til oppgjørsformen gjelder posten og står i
    // sitt lag, med TEs oppgjørsform som hjemmel (OV-U106). KA-U68: justeringen som er bestridt, likeså.
    if (s.art === 'oppgjoersform')
      return [
        ...(s.aksepterer
          ? []
          : [
              {
                tekst:
                  s.hjemmel === '34.2.2'
                    ? linjeordlyd.tilbudetIkkeAkseptert(post)
                    : linjeordlyd.beregningsregelenIkkeGodtatt(s.hjemmel, post),
                ...plass,
              },
            ]),
        ...(s.kreverTilbud ? [{ tekst: linjeordlyd.kreverTilbud(post), ...plass }] : []),
      ];
    if (s.art === 'justering')
      return s.godtar ? [] : [{ tekst: linjeordlyd.justering(false, post), ...plass }];
    if (s.art === 'rettidighet' && forKravposten.has(s.id) && laget(plass.virkning))
      return [{ tekst: linjeordlyd.forSent(s.hjemmel, post, s.mener), ...plass }];
    return [];
  };
  poster.forEach((b) => {
    const foer = sine.length;
    const post = betegnelse(b.gjelder);
    const begrenset = begrensede.get(b.gjelder);
    // Leddene står i rekkefølgen standpunktene har i svaret (`iRekkefolgen` i `format.ts`).
    const iPosten = svar.standpunkter.filter((s) => 'gjelder' in s && s.gjelder === b.gjelder);
    for (const s of iPosten) sine.push(...innsigelsesledd(s, begrenset, post));
    const form = iPosten.find((s) => s.art === 'oppgjoersform');
    const justeringen = iPosten.find((s) => s.art === 'justering');
    // En kravpost uten beløp (KA-U72) har ikke et ledd for beløpet. Er byggherren ikke uenig i noe
    // ved den, sier linjen hva som er godtatt.
    if (b.godkjent === undefined) {
      if (sine.length > foer) return;
      if (form?.art === 'oppgjoersform')
        sine.push({
          tekst: linjeordlyd.beregningsregelenGodtatt(form.hjemmel, post),
          virkning: virkning(b.id),
        });
      if (justeringen?.art === 'justering')
        sine.push({ tekst: linjeordlyd.justering(true, post), virkning: virkning(b.id) });
      // Innsigelsen etter § 34.4 har ingen virkning for beløpet, men er ikke gitt opp (KA-U64).
      const forSent = svar.standpunkter.some(
        (s) =>
          s.art === 'rettidighet' && s.hjemmel === '34.4' && !s.iTide && s.gjelder === b.gjelder
      );
      if (forSent)
        sine.push({ tekst: linjeordlyd.forSent('34.4', post), virkning: virkning(b.id) });
      return;
    }
    const tekst =
      beloep(b.godkjent) === 0n
        ? linjeordlyd.avslaatt(post)
        : linjeordlyd.godkjent(kroner(b.godkjent), post);
    sine.push({ tekst, virkning: virkning(b.id) });
  });
  return sine;
}

/**
 * Linjen for svaret på et varsel etter § 34.3.3 eller § 34.4 som står alene (VS-U79): standpunktet
 * til varselet og til justeringen. Etter § 34.4 er «i tide» oppgivelsen av innsigelsen (VS-U77
 * punkt 31). Er innsigelsen gjort gjeldende for en annen kravpost (`uavklart`), er «i tide» at den ikke
 * gjelder denne (VS-U137 punkt 12).
 */
function leddISvaretPaaVarselet(
  svar: Svarinnhold,
  virkning: (id: string) => Virkning,
  forSentFoer: (gjelder: string | undefined) => boolean,
  uavklart: readonly InnsigelseFoer[]
): Linjeledd[] {
  // VS-U96 punkt 38: svaret bare på varselet i kravet har standpunktene for hver kravpost, så
  // innsigelsen som står, leses for justeringen til hver post.
  /** Laget for innsigelsen etter § 34.3.3: foran justeringen byggherren godtar, og etter avslaget (VS-U158). */
  const innsigelsenVed = (justeringen: Extract<Standpunkt, { art: 'justering' }>): Virkning => {
    const v = virkning(justeringen.id);
    return typeof v === 'number' ? v + (justeringen.godtar ? -1 : 1) : v;
  };
  return svar.standpunkter.flatMap((s): Linjeledd[] => {
    if (s.art === 'justering') {
      const staar =
        !svar.standpunkter.some(
          (x) => x.art === 'rettidighet' && x.hjemmel === '34.3.3' && x.gjelder === s.gjelder
        ) && forSentFoer(s.gjelder);
      const justeringen = {
        tekst: linjeordlyd.justering(s.godtar),
        virkning: virkning(s.id),
      };
      if (!staar) return [justeringen];
      const innsigelsen = {
        tekst: linjeordlyd.forSentFoer('34.3.3'),
        virkning: innsigelsenVed(s),
      };
      return s.godtar ? [innsigelsen, justeringen] : [justeringen, innsigelsen];
    }
    if (s.art !== 'rettidighet') return [];
    if (s.hjemmel === '34.1.2' && !s.iTide && typeof virkning(s.id) === 'number') return [];
    const tekst = !s.iTide
      ? linjeordlyd.forSent(s.hjemmel, undefined, s.mener)
      : erKravpostvarselhjemmel(s.hjemmel) && gjelderAnnenKravpost(s, uavklart)
        ? linjeordlyd.gjelderIkke(s.hjemmel)
        : s.hjemmel === '34.4'
          ? linjeordlyd.gittOpp(s.hjemmel)
          : linjeordlyd.iTide(s.hjemmel);
    return [{ tekst, virkning: virkning(s.id) }];
  });
}

/** Linjen i vederlagssporet. */
export const LINJEN_I_VEDERLAGET = {
  grunner: () => ({}),
  // Begrensningen etter § 34.1.3 er ingen preklusjon, men et eget ledd (VS-U5).
  egneLedd: (svar, v) => [...begrensningene(svar, v).values()].map((s) => s.id),
  ledd: leddIVederlaget,
} satisfies Sporslinje;

// ---------- Blanketten (#3162) ----------

/** Delen med kravet og svaret. */
const VEDERLAGSPUNKTET = 'vederlagsjustering';
/** Delen med de enkelte kravpostene når svaret har en innsigelse mot hele kravet (BL-18). */
const KRAVPOSTENE = 'kravpostene';
/** Delen som sier hvilket varsel svaret gjelder. */
const SVARET_GJELDER = 'svaret_gjelder';

type Rettidighet = StandpunktIArt['rettidighet'];
type Oppgjoeret = StandpunktIArt['oppgjoersform'];

const kronerledd = (oere: Oere): Blankettledd => ({
  art: 'beloep',
  beloep: tilTall(oere),
  tekst: kroner(tilTall(oere)),
});
const celle = (...setning: Setning): Blankettcelle => ({ tekst: ledd(...setning) });
const medStandpunktet = ([standpunktet, resten]: readonly [string, string]) => [
  ...standpunktsledd(standpunktet),
  ...ledd(resten),
];

/** Navnet på posten i en setning: «P2». */
const postnavnet = (p: PostenIOversikten) => p.kravpost.betegnelse;
/** ID-en standpunktene i svaret har for posten. */
const postenId = (p: PostenIOversikten) => p.kravpost.id;

const formen = (p: PostenIOversikten) =>
  p.oppgjoersform
    ? BLANKETT.formen[p.kravpost.justert ? 'justert' : p.oppgjoersform]
    : p.kravpost.saerskilt === 'rigg_og_drift'
      ? BLANKETT.formen.rigg_og_drift
      : (['', undefined] as const);

/** Cellen «Krevd»: beløpet, eller hvordan posten gjøres opp uten fast beløp (LV-U108). */
function krevdcellen(p: PostenIOversikten): Blankettcelle {
  if (p.krevd !== null) return celle(kronerledd(p.krevd));
  if (!p.oppgjoersform || p.oppgjoersform === 'tilbud')
    throw new KanIkkeUttrykkes(`kravet har ikke et beløp for ${p.navn}`);
  return celle(BLANKETT.utenBeloep[p.oppgjoersform]);
}

/** Cellen er én linje, også når beskrivelsen har linjeskift. */
const postbeskrivelsen = (p: PostenIOversikten) =>
  kravpostbeskrivelsen(p.kravpost).replace(/\s+/g, ' ');

function navnecellen(p: PostenIOversikten, medEnhetspris = false): Blankettcelle {
  const tillegg = [
    ...(p.kravpost.saerskilt ? [BLANKETT.saerskiltTillegg[p.kravpost.saerskilt]] : []),
    ...(medEnhetspris && p.kravpost.enhetspris ? [p.kravpost.enhetspris] : []),
    ...(p.kravpost.pns ? [BLANKETT.pns(p.kravpost.pns.replace(/\s+/g, ' '))] : []),
  ].join('. ');
  return { ...celle(postbeskrivelsen(p)), ...(tillegg ? { tillegg } : {}) };
}

const nummercellen = (p: PostenIOversikten) => celle(p.kravpost.betegnelse);

/** En rad uten ruter har ikke feltet (`Blankettrad`). */
const medRuter = (ruter: Blankettradrute[]) => (ruter.length ? { ruter } : {});

const summen = (beloepene: readonly Oere[]) => beloepene.reduce((a, b) => a + b, 0n);
const beloepeneI = (poster: readonly { krevd: Oere | null }[]) =>
  poster.flatMap((p) => (p.krevd === null ? [] : [p.krevd]));

/** «oppgjør etter regning for P2 og P3», for hver måte postene uten tilbud gjøres opp på. */
const kravetsOppgjoer = (poster: readonly PostenIOversikten[]): string[] =>
  (['enhetspriser', 'justert', 'regningsarbeid'] as const).flatMap((form) => {
    const navnene = poster
      .filter((p) => (p.kravpost.justert ? 'justert' : p.oppgjoersform) === form)
      .map(postnavnet);
    return navnene.length ? [BLANKETT.oppgjoeretFor(BLANKETT.iTillegg[form], liste(navnene))] : [];
  });

/** Kravet i sammendraget (BL-11): summen av de faste beløpene og oppgjøret for de andre postene. */
function kravetISammendraget(krav: Krav): Blankettledd[] {
  const poster = posteneIOversikten(krav);
  const { sum } = fasteBeloepIKravet(krav);
  const oppgjoer = kravetsOppgjoer(poster);
  if (sum === null) return ledd(stor(liste(oppgjoer)));
  return [
    kronerledd(sum),
    ...oppgjoer.flatMap((x, i) => ledd(skillet(i + 1, oppgjoer.length + 1), x)),
  ];
}

// ---------- Kravet og varslene i blanketten ----------

/** Setningen om varselet gitt før kravet, med vedlegget (VS-U51). */
function omVarseletFoer(
  v: Pick<Vederlagsvarsel, 'id' | 'henvisning'> & { gjelder?: string; hjemmel?: Hjemmel },
  setningen: (brevet: Blankettledd, tillegget: readonly Setning[]) => Setning,
  b: Blankettbygger
): Setning {
  const { j } = b.t;
  const { henvisning: h } = v;
  const id = h.element ?? v.id;
  const d = j.dokumentMed(id);
  const element =
    d &&
    (d.utsagn.some((x) => x.id === id) || d.krav.some((x) => x.id === id)
      ? id
      : d.krav.find(
          (k) =>
            k.spor === 'vederlag' && kravposterI(k).some((p) => p.varsler?.some((v) => v.id === id))
        )?.id);
  const retting = j.dokumenter
    .filter((d) => d.utsagn.some((x) => x.art === 'retting_av_varseldato' && x.varsel === v.id))
    .at(-1);
  // VS-U96 punkt 27, VS-U105: beskrivelsen skiller varslene etter samme bestemmelse i samme brev.
  return setningen(
    'dokument' in h
      ? b.brevet(h.dokument, undefined, { sendt: h.dato })
      : b.brevet(h.hendelse, element),
    [
      ...(v.gjelder === undefined
        ? []
        : [
            [
              v.hjemmel === '34.1.3'
                ? BLANKETT.varseletGjelderUtgiftene(v.gjelder)
                : BLANKETT.varseletGjelder(v.gjelder),
            ],
          ]),
      ...(retting ? [BLANKETT.datoenOppgittIBrev(b.brevet(retting.id))] : []),
      ...(!('dokument' in h) && element && varseletErVedlagt(element, b.t)
        ? [[BLANKETT.vedlagt]]
        : []),
    ]
  );
}

/** Utgiftstypen til varselet brevet henviser til, før det ble knyttet til kravposten. */
export function utgiftstypeFoer(v: Kravpostvarsel, j: Journalen): Kravpost['saerskilt'] {
  const id = v.henvisning.element;
  if (!id) return v.utgifter;
  if ('dokument' in v.henvisning) return j.utgifteneIDokumentet(v.henvisning.dokument, id);
  const d = j.dokumentMed(id);
  const utsagn = d?.utsagn.find((x) => x.id === id && x.art === 'varsel');
  if (utsagn?.art === 'varsel') return utsagn.utgifter;
  const varsel = d && vederlagsvarsleneI(d).find((x) => x.id === id);
  return varsel && 'utgifter' in varsel ? varsel.utgifter : undefined;
}

/**
 * Varslene kravet gir eller viser til, med punktet hver av dem står i: hele kravet (VS-U3, OV-U15),
 * den særskilte justeringen, og kravpostene (VS-U87 punkt 23).
 */
function varselleddeneIKravet(k: Krav, b: Blankettbygger): { punkt: string; tekst: Setning }[] {
  const { saken } = b.t;
  const varsler: { punkt: string; tekst: Setning; naa: boolean }[] = [];
  const trengs = hjemmelenGjelder('34.1.2', saken.paaberopelse, b.regler);
  const viserTil = innholdIVederlaget(k).viser_til ?? [];
  // Trengs ikke varselet, viser brevet bare til dem totalentreprenøren selv har valgt (VS-U164).
  if (trengs || viserTil.length) {
    const foer: Pick<VarselOmVederlaget, 'id' | 'henvisning'>[] = viserTil.filter(
      (v) => !erKravetSelv(v, k.dokument)
    );
    const tidligste = saken.varsletFoer['34.1.2'];
    if (trengs && tidligste && !foer.some((v) => (v.henvisning.element ?? v.id) === tidligste.id))
      foer.unshift(tidligste);
    for (const v of foer)
      varsler.push({
        punkt: '34.1.2',
        naa: false,
        tekst: omVarseletFoer(
          { id: v.id, henvisning: v.henvisning },
          (brevet, til) => BLANKETT.varslet('34.1.2', brevet, til),
          b
        ),
      });
    if (!foer.length || foer.length < viserTil.length)
      varsler.push({ punkt: '34.1.2', naa: true, tekst: [BLANKETT.varsler('34.1.2')] });
  }
  for (const p of kravposterI(k))
    for (const v of p.varsler ?? []) {
      const opprinnelig = utgiftstypeFoer(v, b.t.j);
      const naa = erKravetSelv(v, k.dokument);
      varsler.push({
        punkt: innsigelsesnoekkel(p.betegnelse, v.hjemmel),
        naa,
        tekst: [
          ...(naa
            ? [BLANKETT.varslerForPosten(v.hjemmel, p.betegnelse, v.utgifter)]
            : omVarseletFoer(
                v,
                (brevet, til) =>
                  opprinnelig && v.utgifter && opprinnelig !== v.utgifter
                    ? BLANKETT.viserTilAndreUtgifter(
                        p.betegnelse,
                        v.utgifter,
                        opprinnelig,
                        brevet,
                        til
                      )
                    : BLANKETT.varsletForPosten(v.hjemmel, p.betegnelse, brevet, til, v.utgifter),
                b
              )),
          ...(naa && v.hjemmel === '34.1.3' && v.gjelder
            ? [BLANKETT.varseletGjelderUtgiftene(v.gjelder)]
            : naa && v.gjelder
              ? [BLANKETT.varseletGjelder(v.gjelder)]
              : []),
          ...(v.klar_over_utgiftene === undefined
            ? []
            : [` ${kunnskapsdatoTekst(v.klar_over_utgiftene)}`]),
        ],
      });
    }
  const [foerste, ...resten] = varsler;
  return foerste?.punkt === '34.1.2' && foerste.naa && !resten.length
    ? [{ ...foerste, tekst: [BLANKETT.varslerVederlag] }]
    : varsler;
}

/**
 * Vederlagskravet i blankettform (eksempel 1–3, 9 og 10): varslene, kravet det erstatter, postene
 * med begrunnelsene, summen av de faste beløpene og trekkene (KA-U56, KA-U83). Flere varsler har sin
 * egen del (BL-18), og ett står sammen med kravet (BL-25).
 */
function kravetsDeler(k: Krav, b: Blankettbygger): Blankettdel[] {
  const poster = posteneIOversikten(k);
  if (!poster.length) throw new KanIkkeUttrykkes('vederlagskravet har ingen poster');
  const varslene = varselleddeneIKravet(k, b);
  const egenDel = varslene.length > 1;
  // Flere varsler etter samme bestemmelse for en kravpost står i samme punkt.
  const punktene = [...new Set(varslene.map((v) => v.punkt))];
  const varseldelene = punktene.map(
    (punkt, i): Blankettdel => ({
      gjelder: k.id,
      punkt,
      ...(egenDel && i === 0 ? { overskrift: BLANKETT.varslene } : {}),
      ruter: [
        ...varslene.flatMap((v) => (v.punkt === punkt ? [felt(ledd(...v.tekst))] : [])),
        ...b.begrunnelse(k.id, punkt),
      ],
    })
  );
  const erstatter = b.erstatter(k);
  const kravet: Blankettdel = {
    gjelder: k.id,
    punkt: VEDERLAGSPUNKTET,
    ruter: [
      ...(erstatter.length || varslene.length === 1
        ? [
            felt([
              ...standpunktsledd(BLANKETT.krever),
              ...(erstatter.length ? [...ledd(' '), ...erstatter] : []),
            ]),
          ]
        : []),
      ...kravtabellen(k, poster, b),
      ...posteneBlir(krevdIVederlaget(k), b.t.j.bestridt).map((x) =>
        felt(ledd(endringsteksten(x, 'krav')))
      ),
    ],
  };
  const begrunnelsen = b.heleBegrunnelsen(k.id, 'begrunnelse');
  const deler = [
    ...(egenDel ? [] : varseldelene),
    kravet,
    ...trekkene(k, b),
    ...(begrunnelsen.length ? [{ gjelder: k.id, punkt: 'begrunnelse', ruter: begrunnelsen }] : []),
  ];
  return [
    ...(egenDel ? varseldelene : []),
    ...deler.map((d, i) =>
      i === 0
        ? {
            ...d,
            overskrift: BLANKETT.overskrift,
            sammendrag: { krav: kravetISammendraget(k) },
          }
        : d
    ),
  ];
}

/** Tabellen med postene i kravet. Summen står med minst to faste beløp (V7 i brevform C). */
function kravtabellen(
  k: Krav,
  poster: readonly PostenIOversikten[],
  b: Blankettbygger
): Blankettrute[] {
  const beloepene = beloepeneI(poster);
  const formcellen = ([form, tillegg]: readonly [string, string | undefined]): Blankettcelle => ({
    ...celle(form),
    ...(tillegg ? { tillegg } : {}),
  });
  const { nummer, post, oppgjoer, krevd } = BLANKETT.kolonner;
  const medSum = beloepene.length > 1;
  const vanlige = poster.filter((p) => !p.kravpost.saerskilt);
  const saerskilte = poster.filter((p) => p.kravpost.saerskilt);
  const iTillegg = medSum ? kravetsOppgjoer(poster) : [];
  const etterRegel = poster
    .filter((p) => p.oppgjoersform && p.oppgjoersform !== 'tilbud')
    .map(postnavnet);
  const setningene = [
    ...(iTillegg.length ? [BLANKETT.kreverITillegg(liste(iTillegg))] : []),
    ...(vanlige.length && saerskilte.length
      ? [
          BLANKETT.saerskiltITillegg(
            saerskilte.map(postnavnet),
            liste(vanlige.map(postnavnet)),
            medSum ? saerskilte.filter((p) => p.krevd !== null).map(postnavnet) : []
          ),
        ]
      : []),
    ...(etterRegel.length ? [BLANKETT.ikkeTilbud(liste(etterRegel), etterRegel.length > 1)] : []),
  ];
  return [
    {
      art: 'tabell',
      gjelder: 'kravpost',
      kolonner: [nummer, post, oppgjoer, krevd].map((overskrift) => ({ overskrift })),
      rader: [
        ...poster.map((p) => ({
          noekkel: p.post,
          celler: [nummercellen(p), navnecellen(p, true), formcellen(formen(p)), krevdcellen(p)],
          ...medRuter([
            ...postenKravetGjelder(p.kravpost, b.t.j.bestridt),
            ...overslaget(p.kravpost),
            ...b.begrunnelse(k.id, p.post),
          ]),
        })),
      ],
      ...(medSum
        ? {
            sum: [celle(), celle(BLANKETT.sumKrevd), celle(), celle(kronerledd(summen(beloepene)))],
          }
        : {}),
    },
    ...(setningene.length ? [felt(ledd(setningene.join(' ')))] : []),
  ];
}

/** EO-U75: posten i endringsordren kravposten gjelder, når KOE-en bestrider flere. */
function postenKravetGjelder(p: Kravpost, bestridt: readonly BestridtUtsagn[]): Blankettradrute[] {
  const kravet = { spor: 'vederlag', saerskilt: p.saerskilt } as const;
  const mot = p.bestrider ? bestridtAvKravet(bestridt, kravet, p.bestrider) : [];
  const staar = somStaar(mot);
  const iGruppen = bestridt.filter((b) => gruppen(b) === gruppen(kravet));
  return staar.length && somStaar(iGruppen).length > 1
    ? [felt(ledd(liste(staar.map(omtalenAvPosten))), BLANKETT.gjelderPosten)]
    : [];
}

/** Anslaget eller kostnadsoverslaget totalentreprenøren har oppgitt (KA-U66). */
function overslaget(p: Kravpost): Blankettradrute[] {
  if (p.oppgjoersform === 'enhetspriser' && p.anslag !== undefined)
    return [felt([kronerledd(beloep(p.anslag)!)], BLANKETT.anslag)];
  if (p.oppgjoersform === 'regningsarbeid' && p.kostnadsoverslag !== undefined)
    return [felt([kronerledd(beloep(p.kostnadsoverslag)!)], BLANKETT.kostnadsoverslag)];
  return [];
}

/** Postene den nye kravversjonen trekker, med kravet de sto i (KA-U56, KA-U83). */
function trekkene(k: Krav, b: Blankettbygger): Blankettdel[] {
  const { trekker } = innholdIVederlaget(k);
  if (!trekker.length) return [];
  const forrige = tidligere(k, b.t.j).at(-1);
  const trekket = (punkt: string, setningen: Setning): Blankettdel => ({
    gjelder: k.id,
    punkt,
    ruter: [felt(ledd(...setningen)), ...b.begrunnelse(k.id, punkt)],
  });
  const kravpostene = trekker.map((id) => {
    const p = forrige && kravposterI(forrige).find((q) => q.id === id);
    if (!p)
      throw new KanIkkeUttrykkes(
        `trekket gjelder kravposten ${id}, som ikke står i forrige kravversjon`
      );
    return trekket(
      p.betegnelse,
      BLANKETT.trekker(kravpostnavnet(p).replace(/\s+/g, ' '), b.brevetMed(forrige.id))
    );
  });
  return kravpostene;
}

/** Varselet i vederlaget som står alene i brevet (eksempel 8 A, VS-U15, BL-18, BL-23). */
function varseletsDel(u: Utsagn, b: Blankettbygger): Blankettdel[] | null {
  if (u.art !== 'varsel' || !erVederlagsvarselhjemmel(u.hjemmel)) return null;
  const { hjemmel } = u;
  const { nytt } = b.t;
  const varslene = nytt.utsagn.filter((x) => x.art === 'varsel');
  const overskrift =
    varslene.length > 1
      ? BLANKETT.varslene
      : hjemmel === '34.1.3' && u.utgifter
        ? BLANKETT.saerskiltVarsel(u.utgifter)
        : BLANKETT.varselnavn[hjemmel];
  return [
    {
      gjelder: u.id,
      punkt: VARSELPUNKTET,
      ...(varslene[0]?.id === u.id ? { overskrift } : {}),
      ruter: [
        felt([
          ...standpunktsledd(
            hjemmel === '34.1.2'
              ? BLANKETT.varslerVederlag
              : BLANKETT.utsagnet(hjemmel, u.arbeid, u.utgifter)
          ),
          ...ledd(
            u.gjelder ? BLANKETT.varseletGjelderUtgiftene(u.gjelder) : '',
            u.klar_over_utgiftene ? ` ${kunnskapsdatoTekst(u.klar_over_utgiftene)}` : ''
          ),
        ]),
        ...b.heleBegrunnelsen(u.id, VARSELPUNKTET),
      ],
    },
  ];
}

// ---------- Svaret i blanketten ----------

/** En innsigelse som bare rammer posten, med laget den står i. */
type Postinnsigelse = { vilkaar: Leddvilkaar; lag: number };

/** Det svaret sier om én post: leddene, og rutene med standpunktene. */
interface Postsvaret {
  p: PostenIOversikten;
  beloep: Oere | null;
  medVilkaar: boolean;
  /** Det første leddet, i tabellen. */
  svaret: Blankettledd[];
  leddene: Blankettledd[][];
  ruter: Blankettradrute[];
}

/** Det standpunktene i svaret leses med: svaret, kravet og forutsetningene som gjelder alle postene. */
interface Svarsammenhengen {
  s: Svar;
  krav: Krav | null;
  felles: readonly Forutsetning[];
  b: Blankettbygger;
  fellesVarsler?: ReadonlySet<string>;
}

const derfor = (uansett: boolean) => BREVTEKSTENS_ORDLYD.derfor(uansett);

/**
 * Varslene etter punkt 34.1.2 totalentreprenøren viser til for kravet, i kravet eller i et kort brev, med datoene som
 * gjelder nå. Er det innsigelsen lagres mot, `gjelder`, et annet, står det først (VS-U163 punkt 2, VS-U164).
 */
function varsleneMotKravet(gjelder: string, krav: Krav, b: Blankettbygger): VarselOmVederlaget[] {
  const foer = b.t.j.dokumenter.filter((d) => d.id !== b.t.nytt.id);
  const kjente = kjenteVarslerISpor(foer, true);
  const viserTil = [
    ...(innholdIVederlaget(krav).viser_til ?? []),
    ...foer
      .flatMap((d) => d.utsagn)
      .flatMap((x) => (x.art === 'viser_til_varsel' && x.gjelder === krav.id ? x.til : []))
      .map((v) => (kjente.get(v.id)?.varsel ?? v) as VarselOmVederlaget),
  ];
  if (
    !viserTil.length ||
    viserTil.some((v) => (v.henvisning.element ?? v.id) === gjelder || v.id === gjelder)
  )
    return viserTil;
  const dokument = b.t.j.dokumentMed(gjelder);
  return dokument && dokument.id !== krav.dokument
    ? [
        {
          id: gjelder,
          hjemmel: '34.1.2',
          henvisning: { hendelse: dokument.id, element: gjelder, dato: registrertDato(dokument) },
        },
        ...viserTil,
      ]
    : viserTil;
}

/**
 * Det rettidigheten gjelder, med brevet eller dokumentet når varselet står et annet sted enn i kravet.
 */
function omVarselet(p: Rettidighet, varselet: string, { krav, b }: Svarsammenhengen): Setning {
  if (!krav) return [varselet];
  const varslene =
    p.hjemmel === '34.1.2'
      ? varsleneMotKravet(p.gjelder, krav, b)
      : (kravposterI(krav).find((k) => k.id === p.gjelder)?.varsler ?? []).filter(
          (v) => v.hjemmel === p.hjemmel
        );
  const valgte = varslene.filter((v) => !p.motVarslene || p.motVarslene.includes(v.id));
  const steder: Setning[] = valgte.map((v) => {
    if (erKravetSelv(v, krav.dokument))
      return ['gjelder' in v && v.gjelder ? `om «${v.gjelder}» i kravet` : 'i kravet'];
    const h = v.henvisning;
    const opprinnelig = 'utgifter' in v ? utgiftstypeFoer(v, b.t.j) : undefined;
    return [
      'gjelder' in v && v.gjelder ? `om «${v.gjelder}» i ` : 'i ',
      'dokument' in h
        ? b.brevet(h.dokument, undefined, { sendt: h.dato })
        : b.brevet(h.hendelse, h.element),
      ...('utgifter' in v && v.utgifter && opprinnelig && opprinnelig !== v.utgifter
        ? [BLANKETT.andreUtgifterIHenv(opprinnelig)]
        : []),
    ];
  });
  if (!steder.length && p.hjemmel === '34.1.2') {
    const omtale = b.t.saken.varseletISvaret[p.gjelder];
    if (omtale?.sendt)
      return [varselet, ' i ', b.brevet(omtale.krav, undefined, { sendt: omtale.sendt })];
    const dokument = b.t.j.dokumentMed(p.gjelder);
    if (dokument && dokument.id !== krav.dokument) return [varselet, ' i ', b.brevetMed(p.gjelder)];
  }
  return [varselet, ...steder.flatMap((sted, i) => [i ? skillet(i, steder.length) : ' ', ...sted])];
}

/** Varselet innsigelsen etter punkt 34.1.2 først gjaldt, når kravet nå viser til et annet, eller `null` (VS-U146 punkt 12 og 13). */
function detFoersteVarselet(
  p: Rettidighet,
  foer: Extract<Blankettledd, { art: 'brevhenvisning' }> | null,
  { b }: Svarsammenhengen
): Setning | null {
  const gjaldt = (foer ? b.t.j.dokumentMed(foer.kilde.dokument)!.svar : [])
    .flatMap((s) => s.standpunkter)
    .find((x) => x.art === 'rettidighet' && x.hjemmel === '34.1.2' && !x.iTide);
  return gjaldt?.art === 'rettidighet' &&
    gjaldt.gjelder !== p.gjelder &&
    b.t.j.dokumentMed(gjaldt.gjelder)
    ? ['varselet i ', b.brevetMed(gjaldt.gjelder)]
    : null;
}

/** Standpunktet til varselet etter punkt 34.1.2, som rammer hele kravet (BL-4), eller ingenting. */
function hovedvarseletsDel(sammenhengen: Svarsammenhengen): Blankettdel | null {
  const { s, felles, b } = sammenhengen;
  const p = s.standpunkter.find(
    (x): x is Rettidighet => x.art === 'rettidighet' && x.hjemmel === '34.1.2'
  );
  if (!p) return null;
  const noeStaar = s.standpunkter.some(
    (x) =>
      x.art === 'beloep' &&
      ((typeof x.hvisForSent === 'number' && x.hvisForSent > 0) || x.staarIgjen !== undefined)
  );
  const unntatte = (sammenhengen.krav ? kravposterI(sammenhengen.krav) : []).filter((post) =>
    s.standpunkter.some(
      (x) => x.art === 'beloep' && x.gjelder === post.id && x.hvisForSent === 'gjelder_ikke'
    )
  );
  const kravet = p.iTide ? null : b.kravetSvaretIkkeGjelder(s);
  const foer = b.innsigelsen(p);
  const detFoerste = detFoersteVarselet(p, foer, sammenhengen);
  const tekst = b.rettidigheten(
    p,
    (p.iTide && detFoerste) || omVarselet(p, 'varselet', sammenhengen),
    noeStaar
      ? 'at vederlagsjusteringen derfor begrenses'
      : (kravet ? BLANKETT.varseletGirIkkeKrav : BLANKETT.foelgen['34.1.2'])(
          derfor(felles.length > 0)
        )
  );
  if (!tekst) return null;
  const del = { gjelder: s.id, punkt: '34.1.2' };
  return {
    ...del,
    overskrift:
      p.iTide || !sammenhengen.krav || unntatte.length
        ? BLANKETT.varselnavn['34.1.2']
        : BLANKETT.innsigelser,
    ruter: [
      felt(
        [
          ...tekst,
          ...(!p.iTide && foer && detFoerste
            ? ledd(...BLANKETT.innsigelsenGjaldt(foer, detFoerste))
            : []),
          ...(kravet ? ledd(...BLANKETT.svaretGjelderIkkeKravet(kravet)) : []),
        ],
        BLANKETT.varselet,
        `${bestemmelsen('34.1.2')}${BLANKETT.ledd['34.1.2']}`
      ),
      ...(!p.iTide && unntatte.length
        ? [
            felt(
              ledd(
                BLANKETT.innsigelsenGjelderIkkePostene(
                  liste(unntatte.map((post) => post.betegnelse))
                )
              )
            ),
          ]
        : []),
      ...b.begrunnelse(s.id, '34.1.2'),
    ],
  };
}

/** Svaret på vederlagskravet eller varslene i blankettform (eksempel 1–3 og 5). */
function svaretsDeler(s: Svar, b: Blankettbygger): Blankettdel[] {
  const { j } = b.t;
  const element = j.element(s.gjelder);
  const krav =
    element.art === 'krav' && !svaretGjelderEtVarsel(s)
      ? kravMedVarselendringer(
          element.krav,
          b.t.j.dokumenter.filter((d) => d.id !== b.t.nytt.id)
        )
      : null;
  const hoved = hovedvarseletsDel({ s, krav, felles: b.forholdet, b });
  const felles = b.forholdet;
  const sammenhengen: Svarsammenhengen = { s, krav, felles, b };
  const foerst = hoved ? [hoved] : [];
  if (!krav) return svaretPaaVarseletsDeler(foerst, sammenhengen);
  const poster = posteneIOversikten(krav);
  return [...foerst, ...vederlagsdelene(poster, krav, hoved !== null, sammenhengen)];
}

/** Et standpunkt til oppgjørsformen eller justeringen for posten går foran innsigelsen (VS-U158, VS-U160). */
function erSubsidiaer(x: Rettidighet, s: Svar): boolean {
  if (x.hjemmel === '34.4') return false;
  const iPosten = s.standpunkter.filter((y) => postenSomStandpunktetGjelder(y) === x.gjelder);
  const form = iPosten.find((y) => y.art === 'oppgjoersform');
  return (
    avslaarJusteringenISvaret(iPosten) ||
    (x.hjemmel === '34.3.3' && form?.aksepterer === false && form.hvisKravetsForm === true)
  );
}

function vederlagsdelene(
  poster: readonly PostenIOversikten[],
  krav: Krav,
  medInnsigelse: boolean,
  sammenhengen: Svarsammenhengen
): Blankettdel[] {
  const { s, b } = sammenhengen;
  // BR-16: samme innsigelse mot samme varsel, for alle postene.
  const fellesVarsler = new Set<string>();
  const fellesRuter: Blankettradrute[] = [];
  if (poster.length > 1) {
    for (const hjemmel of ['34.1.3', '34.3.3', '34.4'] as const) {
      const svarene = poster.map((p) =>
        s.standpunkter.find(
          (x): x is Rettidighet =>
            x.art === 'rettidighet' &&
            !x.iTide &&
            x.hjemmel === hjemmel &&
            x.gjelder === postenId(p)
        )
      );
      const foerste = svarene[0];
      if (!foerste || svarene.some((x) => !x || erSubsidiaer(x, s))) continue;
      const varslene = (x: Rettidighet) =>
        (kravposterI(krav).find((p) => p.id === x.gjelder)?.varsler ?? [])
          .filter((v) => v.hjemmel === hjemmel && (!x.motVarslene || x.motVarslene.includes(v.id)))
          .map((v) => v.id)
          .sort();
      const mot = varslene(foerste);
      if (
        !mot.length ||
        svarene.some(
          (x) =>
            x!.mener !== foerste.mener ||
            JSON.stringify(varslene(x!)) !== JSON.stringify(mot) ||
            b.innsigelsen(x!)?.kilde.dokument !== b.innsigelsen(foerste)?.kilde.dokument
        )
      )
        continue;
      fellesRuter.push(
        ...varselruten(foerste, null, false, sammenhengen),
        felt(ledd(BLANKETT.innsigelsenGjelderAlle))
      );
      for (const [i, x] of svarene.entries()) {
        fellesVarsler.add(x!.id);
        fellesRuter.push(...b.begrunnelse(s.id, innsigelsesnoekkel(poster[i]!.post, hjemmel)));
      }
    }
  }
  const svarene = poster.map((p) => postsvaret(p, { ...sammenhengen, fellesVarsler }));
  const postrutene = svarene.map(({ p, ruter }) => postruten(p, ruter));
  const egenDel = medInnsigelse && svarene.length > 1;
  const kravpostene = { gjelder: s.id, punkt: KRAVPOSTENE };
  return [
    {
      gjelder: s.id,
      punkt: VEDERLAGSPUNKTET,
      overskrift: BLANKETT.overskrift,
      ruter: [
        ...fellesRuter,
        ...(svarene.length > 1 ? [svartabellen(svarene, sammenhengen)] : []),
        ...(egenDel ? [] : postrutene),
        ...posteneEtterSvaret(godkjentPrinsipalt(s, krav), b.t.j.bestridt).map((x) =>
          felt(ledd(x))
        ),
      ],
      sammendrag: {
        krav: kravetISammendraget(krav),
        svar: svaretISammendraget(svarene, sammenhengen),
      },
    },
    ...(egenDel ? [{ ...kravpostene, overskrift: BLANKETT.kravpostene, ruter: postrutene }] : []),
  ];
}

/** Det byggherren godkjenner prinsipalt for hver kravpost. */
const godkjentPrinsipalt = (s: Svar, krav: Krav): GodkjentIPosten[] => {
  const lagene = beloepeneILagene(s.utregning);
  return krevdIVederlaget(krav).map((k) => ({
    ...k,
    beloep: beloep(lagene.get(k.gjelder)?.[0]),
    avslaatt: vederlagskravetErAvslaatt(s, k.gjelder),
  }));
};

/** Ruten for én post i svaret: kravlinjen med det krevde, og standpunktene under (BL-1, BL-22). */
const postruten = (p: PostenIOversikten, ruter: Blankettradrute[]): Blankettrute => ({
  art: 'post',
  gjelder: 'kravpost',
  rad: {
    noekkel: p.post,
    celler: [
      nummercellen(p),
      navnecellen(p, true),
      celle(formen(p)[0]),
      {
        ...(p.krevd === null ? {} : { ledetekst: BLANKETT.kolonner.krevd }),
        ...krevdcellen(p),
      },
    ],
    ...medRuter(ruter),
  },
});

/** Standpunktene til posten i rekkefølgen i svaret, med forutsetningene de står under (LV-U107). */
/** Oppgjøret i et ledd eller i en godtakelse (VS-U165, FM-77). */
export function oppgjoerstekst(oppgjoer: GodtattOppgjoer | { venter_paa: 'tilbud' }): string {
  if ('beloep' in oppgjoer) return kroner(oppgjoer.beloep);
  if ('venter_paa' in oppgjoer) return BLANKETT.venterPaaTilbud;
  if (!('form' in oppgjoer)) throw new KanIkkeUttrykkes('oppgjøret mangler beløp og oppgjørsform');
  const formen =
    'justert' in oppgjoer && oppgjoer.justert
      ? BLANKETT.justertOppgjoer
      : BLANKETT.oppgjoeret[oppgjoer.form];
  const begrensningene = (
    'begrenset_av' in oppgjoer && oppgjoer.begrenset_av ? oppgjoer.begrenset_av : []
  ).map((hjemmel) => BLANKETT.begrensningene[hjemmel]);
  return [
    begrensningene.length ? `${formen}, ${begrensningene.join(' og ')}` : formen,
    ...(oppgjoer.staar_igjen === undefined ? [] : [BLANKETT.staarIgjen(oppgjoer.staar_igjen)]),
  ].join('. ');
}

/** Innsigelsene totalentreprenøren godtar, samlet når de gjelder alle varslene for posten. */
function godtatteInnsigelser(
  innsigelser: readonly { hjemmel: string; mot_varslene?: readonly string[] }[],
  varsler: readonly Kravpostvarsel[],
  j: Journalen
): string[] {
  const samlet = innsigelser.filter((i) => !i.mot_varslene?.length).map((i) => i.hjemmel);
  return [
    ...(samlet.length ? [BLANKETT.godtarInnsigelsene(samlet)] : []),
    ...innsigelser.flatMap((i) =>
      i.mot_varslene?.length
        ? [
            BLANKETT.godtarInnsigelsenMot(
              i.hjemmel,
              i.mot_varslene.map((id) => {
                const gjelder = varsler.find((v) => v.id === id)?.gjelder;
                return { ...(gjelder ? { gjelder } : {}), sted: stedetForVarsel(id, j) };
              })
            ),
          ]
        : []
    ),
  ];
}

/** «beløpet» når hver kravpost har et godtatt beløp, og ellers «oppgjøret». */
export const enigIOppgjoeret = (utfall: Extract<Kravsutfall, { poster: unknown }>): string =>
  utfall.poster.every((p) => 'beloep' in p.godtatt) ? svarordlyd.enigI : svarordlyd.enigIOppgjoeret;

export function godtakelsenIVederlaget(
  krav: Krav,
  utfall: Extract<Kravsutfall, { poster: unknown }>,
  j: Journalen
): string[] {
  return utfall.poster.map((p) => {
    const post = kravposterI(krav).find((k) => k.id === p.gjelder)!;
    return [
      post.betegnelse +
        ' ' +
        post.beskrivelse +
        (post.saerskilt ? '. ' + BLANKETT.saerskiltTillegg[post.saerskilt] : ''),
      BLANKETT.krevdIGodtakelsen(
        post.oppgjoersform === 'tilbud',
        oppgjoerstekst(p.krevd),
        post.enhetspris
      ),
      'venter_paa' in p.godtatt
        ? oppgjoerstekst(p.godtatt)
        : BLANKETT.godtattIGodtakelsen(oppgjoerstekst(p.godtatt)),
      ...godtatteInnsigelser(p.innsigelser ?? [], post.varsler ?? [], j),
    ]
      .map((tekst) => punktum(tekst))
      .join(' ');
  });
}

const VILKAARET = {
  V6: '34.1.3',
  V7: '34.3.3',
  annen: 'annen',
  avslag: 'avslag',
} as const satisfies Record<string, Leddvilkaar>;

type Postlag = ReturnType<typeof utregningIVederlaget>['poster'][number]['lag'][number];

/** Vilkårene som betyr noe for leddet når de foran ikke fører frem (VS-U158, VS-U160, VS-U164). */
function vilkaareneForLeddet(l: Postlag, neste: readonly Leddvilkaar[]): Leddvilkaar[] {
  const tapt = l.oppgjoer ? l.oppgjoer.form === 'tapt' : l.beloep === 0;
  if (neste[0] === '34.1.2' && tapt) return ['34.1.2'];
  const begrensetAv: readonly string[] | null = l.oppgjoer
    ? 'begrenset_av' in l.oppgjoer && l.oppgjoer.begrenset_av
      ? l.oppgjoer.begrenset_av
      : []
    : null;
  return neste.filter(
    (v, i) =>
      i === 0 ||
      (v === 'avslag'
        ? !neste.includes('annen')
        : v === '34.1.3' || v === '34.3.3'
          ? begrensetAv === null || begrensetAv.includes(v)
          : true)
  );
}

/** Et ledd: vilkåret, oppgjøret og beløpet i kroner når leddet har et. */
interface Leddtekst {
  hvis: string | null;
  oppgjoer: string;
  beloep: number | null;
}

/**
 * Leddene for posten, med det hvert av dem forutsetter (VS-U165). Er de siste like, blir de ett, for da
 * endrer ikke vilkårene mellom dem oppgjøret. Like ledd foran et annet står hver for seg: der gjelder
 * oppgjøret når minst ett av vilkårene fører frem.
 */
function leddtekstene(
  lag: readonly Postlag[],
  vilkaar: readonly Leddvilkaar[],
  kreverTilbud: boolean
): Leddtekst[] {
  const oppgjoerene = lag.map((l) => {
    if (!l.oppgjoer) return kroner(l.beloep!);
    if (!kreverTilbud || l.oppgjoer.form !== 'avslaatt') return oppgjoerstekst(l.oppgjoer);
    const { staar_igjen: staarIgjen } = l.oppgjoer;
    return [
      svarordlyd.tilbudKrevesICellen,
      ...(staarIgjen === undefined ? [] : [BLANKETT.staarIgjen(staarIgjen)]),
    ].join('. ');
  });
  let antall = oppgjoerene.length;
  while (antall > 1 && oppgjoerene[antall - 2] === oppgjoerene[antall - 1]) antall--;
  return lag.slice(0, antall).map((_, i) => {
    const foran = vilkaar.slice(0, i);
    const neste = vilkaareneForLeddet(lag[i]!, vilkaar.slice(i, antall - 1));
    return {
      hvis: BLANKETT.vilkaaret(foran, neste),
      oppgjoer: oppgjoerene[i]!,
      beloep: lag[i]!.oppgjoer ? null : lag[i]!.beloep!,
    };
  });
}

/** Ledeteksten med forutsetningen om forholdet. Er det flere, står de foran delen (LV-U107). */
const medForholdet = (tekst: string, { felles, b }: Svarsammenhengen): string =>
  felles.length === 1 ? `${tekst} ${b.hvis(felles)}` : tekst;

/** Beløpet i et ledd, med det leddet forutsetter (BL-3, BL-22). */
function tallraden(
  beloepet: number,
  hvis: string | null,
  { felles, b }: Svarsammenhengen
): Blankettradrute {
  const vilkaarene = [...(felles.length === 1 ? felles : []), ...(hvis === null ? [] : [{ hvis }])];
  return {
    art: 'tallrad',
    ledetekst: BLANKETT.godkjentBeloep,
    ...(vilkaarene.length ? { vilkaar: b.hvis(vilkaarene) } : {}),
    verdi: [kronerledd(beloep(beloepet)!)],
  };
}

function postsvaret(p: PostenIOversikten, sammenhengen: Svarsammenhengen): Postsvaret {
  const { s } = sammenhengen;
  const id = postenId(p);
  const standpunkter = s.standpunkter.filter((x) => postenSomStandpunktetGjelder(x) === id);
  const lag = utregningIVederlaget(s.utregning).poster.find((x) => x.gjelder === id)!.lag;
  const hoved = s.standpunkter.find(
    (x) => x.art === 'rettidighet' && x.hjemmel === '34.1.2' && !x.iTide
  );
  const unntatt = standpunkter.some((x) => x.art === 'beloep' && x.hvisForSent === 'gjelder_ikke');
  const form = standpunkter.find((x) => x.art === 'oppgjoersform');
  const v6 = standpunkter.some(
    (x) => x.art === 'rettidighet' && x.hjemmel === '34.1.3' && !x.iTide
  );
  const v7 =
    standpunkter.some((x) => x.art === 'rettidighet' && x.hjemmel === '34.3.3' && !x.iTide) &&
    (form?.kravetsForm === 'justerte_enhetspriser' ||
      form?.oensketJustert ||
      form?.hvisKravetsOppgjoersform === 'justerte_enhetspriser');
  const annen = form?.aksepterer === false && form.hvisKravetsForm === true;
  const avslag = avslaarJusteringenISvaret(standpunkter) && (v6 || Boolean(v7));
  const vilkaar: Leddvilkaar[] = [
    ...(hoved && !unntatt ? ['34.1.2' as const] : []),
    ...formrekkefolgen(annen, avslag, v6, Boolean(v7)).map((x) =>
      x === 'annen' && !avslag && menerUtenJustering(form!) && !form!.oensketJustert
        ? 'avslag'
        : VILKAARET[x]
    ),
  ];
  if (vilkaar.length !== lag.length - 1)
    throw new KanIkkeUttrykkes(`leddene for ${p.post} svarer ikke til innsigelsene`);
  const kreverTilbud = standpunkter.some((x) => x.art === 'oppgjoersform' && x.kreverTilbud);
  const leddene = leddtekstene(lag, vilkaar, kreverTilbud);
  const leddtekst = leddene.map((l) =>
    ledd(l.hvis === null ? l.oppgjoer : `Hvis ${l.hvis}: ${l.oppgjoer}`)
  );
  const andreVarsler = (p.kravpost.varsler ?? []).flatMap((v) => {
    const opprinnelig = utgiftstypeFoer(v, sammenhengen.b.t.j);
    if (!opprinnelig || !v.utgifter || opprinnelig === v.utgifter) return [];
    const omtalt = standpunkter.some(
      (x) =>
        x.art === 'rettidighet' &&
        x.hjemmel === v.hjemmel &&
        !x.iTide &&
        x.mener !== 'mangler' &&
        (!x.motVarslene || x.motVarslene.includes(v.id))
    );
    if (omtalt) return [];
    return [
      felt(
        ledd(
          ...omVarseletFoer(
            v,
            (brevet, til) =>
              BLANKETT.viserTilAndreUtgifter(p.post, v.utgifter!, opprinnelig, brevet, til),
            sammenhengen.b
          )
        )
      ),
    ];
  });
  const ruter = [
    ...andreVarsler,
    ...rutenePaaPosten(standpunkter, p, sammenhengen),
    ...leddene.map((l, i) =>
      l.beloep === null
        ? felt(leddtekst[i]!, medForholdet(BLANKETT.godkjent, sammenhengen))
        : tallraden(l.beloep, l.hvis, sammenhengen)
    ),
    ...(kreverTilbud && lag[0]!.oppgjoer?.form !== 'tapt'
      ? [felt(ledd(BLANKETT.venterPaaTilbud))]
      : []),
  ];
  return {
    p,
    ruter,
    beloep: lag[0]!.oppgjoer ? null : beloep(lag[0]!.beloep),
    medVilkaar: leddtekst.length > 1,
    svaret: leddtekst[0]!,
    leddene: leddtekst,
  };
}

/**
 * Rutene for hvert av standpunktene `standpunkter`, som gjelder posten `navn` eller varselet svaret
 * gjelder (`null`), med forutsetningen foran de subsidiære. Begrunnelsen for innsigelsen etter punkt
 * 34.1.3 står ved den når posten `noekkel` også har et tall.
 */
function standpunktsrutene(
  standpunkter: readonly Standpunkt[],
  navn: string | null,
  noekkel: string,
  sammenhengen: Svarsammenhengen
): { x: Standpunkt; ruter: Blankettradrute[] }[] {
  const { s, felles, b } = sammenhengen;
  const lagetFor = (x: Standpunkt) => laget(virkningen(s.beslutningsgrunnlag.virkninger, x.id));
  const foran: Postinnsigelse[] = [];
  // Innsigelsen har sin egen begrunnelse når posten også har et tall under den (P4 i eksempel 2).
  const medTall = standpunkter.some((x) => x.art === 'beloep' && x.godkjent !== undefined);
  return standpunkter.map((x) => {
    const lag = lagetFor(x);
    // Avslaget står alt i standpunktet til oppgjørsformen.
    if (
      x.art === 'justering' &&
      !x.godtar &&
      standpunkter.some((y) => y.art === 'oppgjoersform' && menerUtenJustering(y))
    )
      return { x, ruter: [] };
    // Innsigelsen etter punkt 34.3.3 uten eget ledd (arbeidsvalg 6 i #3560) gjelder fortsatt bare enhetspriser.
    const utenLedd = x.art === 'rettidighet' && x.hjemmel === '34.3.3' && !x.iTide && lag === null;
    const egne = foran.filter((i) => utenLedd || (lag !== null && lag > i.lag));
    if (x.art === 'beloep') return { x, ruter: [] };
    const rutene = sammenhengen.fellesVarsler?.has(x.id)
      ? []
      : standpunktsruten(x, navn, felles.length + egne.length > 0, sammenhengen);
    const ruter = [...rutene];
    const forutsetter = forutsetningeneFor(x, egne);
    if (forutsetter && ruter[0]?.art === 'felt')
      ruter[0] = { ...ruter[0], tekst: [...ruter[0].tekst, ...ledd(forutsetter)] };
    if (medTall && rutene.length && x.art === 'rettidighet' && x.hjemmel === '34.1.3')
      ruter.push(...b.begrunnelse(s.id, innsigelsesnoekkel(noekkel, x.hjemmel)));
    const vilkaar = vilkaaretFra(x);
    if (vilkaar && lag !== null) foran.push({ vilkaar, lag });
    return { x, ruter };
  });
}

/** Rutene for alle standpunktene til posten, med partens begrunnelse sist. */
const rutenePaaPosten = (
  standpunkter: readonly Standpunkt[],
  p: PostenIOversikten,
  sammenhengen: Svarsammenhengen
): Blankettradrute[] => [
  ...standpunktsrutene(standpunkter, postnavnet(p), p.post, sammenhengen).flatMap((x) => x.ruter),
  ...sammenhengen.b.begrunnelse(sammenhengen.s.id, p.post),
];

/** Vilkåret for standpunktene etter en innsigelse som bare rammer posten (OV-U117), eller `null`. */
function vilkaaretFra(x: Standpunkt): Leddvilkaar | null {
  if (innsigelsenIVederlaget(x) === null) return null;
  if (x.art === 'justering') return 'avslag';
  if (x.art === 'oppgjoersform') {
    if (menerUtenJustering(x)) return 'avslag';
    return regelenI(x) && !x.oensketJustert ? 'annen' : null;
  }
  return x.art === 'rettidighet' && (x.hjemmel === '34.1.3' || x.hjemmel === '34.3.3')
    ? x.hjemmel
    : null;
}

/**
 * Forutsetningene for standpunktet til justeringen av enhetsprisene og varselet om den (LV-U107).
 * Innsigelsen etter punkt 34.1.3 gjelder uavhengig av dem (VS-U146 punkt 15).
 */
function forutsetningeneFor(x: Standpunkt, foran: readonly Postinnsigelse[]): string | null {
  const vilkaarene = foran.map((i) => i.vilkaar).filter((v) => v !== '34.1.3');
  if (!vilkaarene.length) return null;
  if (x.art === 'justering') return BLANKETT.forutsetter.justeringen(vilkaarene);
  return x.art === 'rettidighet' && x.hjemmel === '34.3.3' && !x.iTide
    ? BLANKETT.forutsetter.varselet(vilkaarene)
    : null;
}

/** Totalentreprenøren krever justerte enhetspriser, og byggherren mener at enhetsprisene gjelder uten justering. */
const menerUtenJustering = (x: Oppgjoeret): boolean =>
  !x.aksepterer && x.kravetsForm === 'justerte_enhetspriser' && x.oensket === 'enhetspriser';

/** Beregningsregelen totalentreprenøren krever, eller `null` for et tilbud. */
const regelenI = (x: Oppgjoeret): Beregningsregel | null =>
  x.hjemmel === '34.2.2' ? null : x.hjemmel === '34.3' ? 'enhetspriser' : 'regningsarbeid';

/** Ruten for ett standpunkt uten beløp. `subsidiaert` når en innsigelse foran rammer standpunktet. */
function standpunktsruten(
  x: Exclude<Standpunkt, { art: 'beloep' }>,
  navn: string | null,
  subsidiaert: boolean,
  sammenhengen: Svarsammenhengen
): Blankettradrute[] {
  if (x.art === 'oppgjoersform') return [oppgjoersruten(x, navn!)];
  if (x.art === 'justering')
    return [
      felt(
        medStandpunktet(
          x.godtar ? BLANKETT.godtarJusteringen : BLANKETT.bestriderJusteringen(navn)
        ),
        BLANKETT.justering,
        bestemmelsen(x.hjemmel)
      ),
    ];
  if (x.art !== 'rettidighet')
    throw new KanIkkeUttrykkes(`standpunktet ${x.art} hører ikke til svaret på vederlaget`);
  return varselruten(x, navn, subsidiaert, sammenhengen);
}

function oppgjoersruten(x: Oppgjoeret, navn: string): Blankettradrute {
  const regelen = regelenI(x);
  const kravetsRegel =
    x.kravetsForm === 'justerte_enhetspriser'
      ? 'justerte_enhetspriser'
      : (regelen ?? 'enhetspriser');
  if (x.aksepterer)
    return felt(
      medStandpunktet(regelen ? BLANKETT.godtarRegelen[kravetsRegel] : BLANKETT.godkjennerFastSum),
      BLANKETT.oppgjoer
    );

  if (!regelen && !x.oensket) return felt(ledd(BLANKETT.aksepterIkke), BLANKETT.oppgjoer);
  const ordene = menerUtenJustering(x)
    ? BLANKETT.bestriderJusteringen(navn, x.kreverTilbud === true)
    : regelen
      ? BLANKETT.godtarIkkeRegelen(
          kravetsRegel,
          navn,
          x.oensketJustert ? undefined : x.oensket,
          x.kreverTilbud === true
        )
      : BLANKETT.aksepterIkkeTilbudet(navn, x.oensket!);
  const tekst = medStandpunktet(ordene);
  if (x.oensketJustert) tekst.push(...ledd(BLANKETT.menerJusterte(navn)));
  return felt(tekst, BLANKETT.oppgjoer);
}

/** Hvilke av varslene kravposten bygger på innsigelsen gjelder, når den ikke gjelder alle. */
function bareNoenAvVarslene(x: Rettidighet, { krav, b }: Svarsammenhengen): Blankettledd[] {
  const mot = x.motVarslene;
  const varslene = krav
    ? (kravposterI(krav).find((p) => p.id === x.gjelder)?.varsler ?? []).filter(
        (v) => v.hjemmel === x.hjemmel
      )
    : [];
  if (!mot || varslene.every((v) => mot.includes(v.id))) return [];
  return ledd(
    BLANKETT.gjelderBareVarslene(
      liste(
        varslene
          .filter((v) => mot.includes(v.id))
          .map((v) =>
            v.gjelder === undefined
              ? `varselet i ${stedetForVarsel(v.id, b.t.j)}`
              : BLANKETT.varseletOm(v.gjelder)
          )
      )
    )
  );
}

/** Første innsigelse mot hvert av flere varsler (VS-U146 punkt 13). */
function innsigelsesdatoene(x: Rettidighet, sammenhengen: Svarsammenhengen): Blankettledd[] {
  const { krav, b } = sammenhengen;
  if (!krav || x.iTide) return [];
  const varsler = (kravposterI(krav).find((p) => p.id === x.gjelder)?.varsler ?? []).filter(
    (v) => v.hjemmel === x.hjemmel && (!x.motVarslene || x.motVarslene.includes(v.id))
  );
  if (varsler.length < 2) return [];
  const kilder = varsler.map((v) => {
    const mot = { ...x, motVarslene: [v.id] };
    return { mot, foer: b.innsigelsen(mot) };
  });
  if (new Set(kilder.map((k) => k.foer?.kilde.dokument)).size < 2) return [];
  return kilder.flatMap(({ mot, foer }) =>
    foer
      ? ledd(
          ' Innsigelsen mot ',
          ...omVarselet(mot, 'varselet', sammenhengen),
          ' ble først gjort gjeldende i ',
          foer,
          '.'
        )
      : []
  );
}

/** Utgiftene varselet etter punkt 34.1.3 gjelder: dem kravposten eller varselet for seg sier. */
function utgifteneVarseletGjelder(
  x: Rettidighet,
  { s, krav, b }: Svarsammenhengen
): Kravpost['saerskilt'] {
  if (krav) return kravposterI(krav).find((p) => p.id === x.gjelder)?.saerskilt;
  const varsel = b.t.j.element(s.gjelder);
  return varsel.art === 'utsagn' && varsel.utsagn.art === 'varsel'
    ? varsel.utsagn.utgifter
    : undefined;
}

/** Standpunktet `x` med bare de varslene innsigelsen byggherren nå gir opp, gjaldt. */
function varsleneInnsigelsenGjaldt(x: Rettidighet, { krav, b }: Svarsammenhengen): Rettidighet {
  if (!krav) return x;
  const gjaldt = innsigelseneMotVarslene(x, b.t);
  const motVarslene = (kravposterI(krav).find((p) => p.id === x.gjelder)?.varsler ?? [])
    .filter((v) => v.hjemmel === x.hjemmel && gjaldt.has(v.id))
    .map((v) => v.id);
  return motVarslene.length ? { ...x, motVarslene } : x;
}

/** Innsigelsen gjaldt varselet for seg, og ikke en annen kravpost (VS-U146 punkt 12). */
const gjortISvarPaaVarselet = (
  { hjemmel }: Rettidighet,
  { kilde }: Extract<Blankettledd, { art: 'brevhenvisning' }>,
  j: Journalen
): boolean =>
  j
    .dokumentMed(kilde.dokument)!
    .svar.filter((s) =>
      s.standpunkter.some((p) => p.art === 'rettidighet' && p.hjemmel === hjemmel && !p.iTide)
    )
    .every((s) => erSvarPaaVarselet(s, j));

/** Varselet innsigelsen i `foer` gjaldt, når det er et annet enn det kravposten viser til nå, eller `null` (VS-U146 punkt 13). */
function detAndreVarselet(
  x: Rettidighet,
  foer: Extract<Blankettledd, { art: 'brevhenvisning' }> | null,
  sammenhengen: Svarsammenhengen
): Setning | null {
  const { krav, b } = sammenhengen;
  if (!krav || !foer) return null;
  const { dokumenter } = b.t.j;
  const nr = dokumenter.findIndex((d) => d.id === foer.kilde.dokument);
  const like = dokumenter[nr]!.svar.flatMap((s) =>
    s.standpunkter.flatMap((p) =>
      p.art === 'rettidighet' && p.hjemmel === x.hjemmel && !p.iTide ? [{ s, p }] : []
    )
  );
  const gjaldt =
    like.find(({ p }) => p.gjelder === x.gjelder) ?? (like.length === 1 ? like[0] : null);
  if (!gjaldt) return null;
  const varslene = (k: Krav, p: Rettidighet) =>
    (kravposterI(k).find((post) => post.id === p.gjelder)?.varsler ?? [])
      .filter((v) => v.hjemmel === p.hjemmel && (!p.motVarslene || p.motVarslene.includes(v.id)))
      .map((v) => v.id);
  const naa = varslene(krav, { ...x, motVarslene: undefined });
  const besvart = b.t.j.element(gjaldt.s.gjelder);
  if (besvart.art !== 'krav')
    return !naa.length || naa.includes(gjaldt.p.gjelder)
      ? null
      : ['varselet i ', b.brevetMed(gjaldt.p.gjelder)];
  const da = kravMedVarselendringer(besvart.krav, dokumenter.slice(0, nr));
  const varsleneDa = varslene(da, gjaldt.p);
  if (!naa.length || !varsleneDa.length || varsleneDa.some((v) => naa.includes(v))) return null;
  return omVarselet(gjaldt.p, 'varselet', {
    ...sammenhengen,
    krav: { ...da, dokument: krav.dokument },
  });
}

/**
 * Standpunktet til det særskilte varselet eller varselet for en kravpost (BL-7, BL-13, LV-U109). `navn`
 * er posten, eller `null` i svaret på et varsel som står alene.
 */
function varselruten(
  x: Rettidighet,
  navn: string | null,
  subsidiaert: boolean,
  sammenhengen: Svarsammenhengen
): Blankettradrute[] {
  const { krav, b } = sammenhengen;
  // Er innsigelsen mot bare noen av varslene gitt før, står brevet ved hvert av dem.
  const datoene = innsigelsesdatoene(x, sammenhengen);
  const foer = datoene.length ? null : b.innsigelsen(x);
  const frafalt = x.iTide ? varsleneInnsigelsenGjaldt(x, sammenhengen) : x;
  const annet = detAndreVarselet(x, foer, sammenhengen);
  const omFrafalt = (x.iTide && annet) || omVarselet(frafalt, 'varselet', sammenhengen);
  const gjaldtAnnet =
    foer && annet
      ? x.iTide && x.hjemmel !== '34.4'
        ? ledd(...BLANKETT.hellerIngenInnsigelse(omVarselet(x, 'varselet', sammenhengen)))
        : ledd(...BLANKETT.innsigelsenGjaldt(foer, annet))
      : [];
  const saerskilt = utgifteneVarseletGjelder(x, sammenhengen);
  if (
    x.iTide &&
    foer &&
    navn &&
    (x.hjemmel === '34.1.3' || erKravpostvarselhjemmel(x.hjemmel)) &&
    gjelderAnnenKravpost(x, b.t.saken.innsigelseneFoer.uavklart) &&
    (gjelderAnnetVarsel(x, b.t.saken.innsigelseneFoer.uavklart) ||
      !gjortISvarPaaVarselet(x, foer, b.t.j))
  )
    return [
      felt(
        standpunktsledd(
          ...BLANKETT.innsigelsenGjelderIkke(
            foer,
            x.hjemmel,
            navn,
            gjelderAnnetVarsel(x, b.t.saken.innsigelseneFoer.uavklart)
          )
        ),
        x.hjemmel === '34.4'
          ? BLANKETT.varselFoerOppstart
          : x.hjemmel === '34.3.3'
            ? BLANKETT.varselOmEnhetspriser
            : BLANKETT.saerskiltVarsel(saerskilt),
        `${bestemmelsen(x.hjemmel)}${x.hjemmel === '34.4' ? '' : BLANKETT.ledd[x.hjemmel]}`
      ),
    ];
  switch (x.hjemmel) {
    case '34.4': {
      if (utelates(x, b.t)) return [];
      const staarUtenforKravet =
        krav !== null &&
        (kravposterI(krav).find((p) => p.id === x.gjelder)?.varsler ?? []).some(
          (v) => v.hjemmel === '34.4' && !erKravetSelv(v, krav.dokument)
        );
      const omDet = omVarselet(x, 'varselet', sammenhengen);
      const sierAtDetMangler = x.mener !== undefined && x.mener !== 'for_sent';
      const standpunktet = x.iTide
        ? standpunktsledd(
            ...(foer
              ? BLANKETT.girOppIkkeVarslet(foer, navn)
              : ['Byggherren har ingen innsigelse mot varselet etter punkt 34.4.'])
          )
        : sierAtDetMangler
          ? (b.rettidigheten(x, omDet) ?? [])
          : standpunktsledd(
              ...BLANKETT.ikkeVarslet(
                foer,
                staarUtenforKravet ? omDet : null,
                b.mente(x, foer) ?? 'for_sent'
              )
            );
      return [
        felt(
          [...standpunktet, ...bareNoenAvVarslene(x, sammenhengen), ...datoene, ...gjaldtAnnet],
          BLANKETT.varselFoerOppstart,
          bestemmelsen(x.hjemmel)
        ),
      ];
    }
    case '34.3.3': {
      const tekst = b.rettidigheten(
        x,
        omFrafalt,
        BLANKETT.foelgen['34.3.3'](derfor(subsidiaert)),
        navn ?? undefined,
        foer
      );
      return tekst
        ? [
            felt(
              [...tekst, ...bareNoenAvVarslene(x, sammenhengen), ...datoene, ...gjaldtAnnet],
              BLANKETT.varselOmEnhetspriser,
              `${bestemmelsen(x.hjemmel)}${BLANKETT.ledd['34.3.3']}`
            ),
          ]
        : [];
    }
    case '34.1.3': {
      const tekst = b.rettidigheten(
        x,
        omFrafalt,
        BLANKETT.foelgen['34.1.3'](derfor(subsidiaert)),
        undefined,
        foer
      );
      if (!tekst) return [];
      const kunnskapsdatoer =
        !x.iTide && krav
          ? (kravposterI(krav).find((p) => p.id === x.gjelder)?.varsler ?? [])
              .filter(
                (v) => v.hjemmel === x.hjemmel && (!x.motVarslene || x.motVarslene.includes(v.id))
              )
              .flatMap((v) => {
                const dato = b.t.saken.kunnskapsdatoer[v.id];
                return dato
                  ? [
                      felt(
                        ledd(
                          kunnskapsdatoTekst(dato.dato),
                          ' Varselet ble gitt',
                          ...omVarselet({ ...x, motVarslene: [v.id] }, '', sammenhengen),
                          '.'
                        )
                      ),
                    ]
                  : [];
              })
          : [];

      return [
        {
          ...felt(
            [...tekst, ...bareNoenAvVarslene(x, sammenhengen), ...datoene, ...gjaldtAnnet],
            BLANKETT.saerskiltVarsel(saerskilt),
            `${bestemmelsen(x.hjemmel)}${BLANKETT.ledd['34.1.3']}`
          ),
        },
        // Designdelen i VS-U86: totalentreprenørens siste opplysning om kunnskapsdatoen før svaret.
        ...kunnskapsdatoer,
      ];
    }
    default:
      throw new KanIkkeUttrykkes(
        `standpunktet til varselet etter § ${x.hjemmel} hører ikke til en post i vederlaget`
      );
  }
}

/**
 * Tabellen med det krevde og svaret per post (BL-5). «Krevd» gjengir kravet, også for et tilbud
 * byggherren ikke aksepterer (OV-U137), og summen har de faste beløpene i hver kolonne.
 */
function svartabellen(
  svarene: readonly Postsvaret[],
  sammenhengen: Svarsammenhengen
): Blankettrute {
  const { nummer, post, krevd } = BLANKETT.kolonner;
  const krevde = beloepeneI(svarene.map((x) => x.p));
  const godkjente = svarene.flatMap((x) => (x.beloep === null ? [] : [x.beloep]));
  return {
    art: 'tabell',
    gjelder: 'kravpost',
    kolonner: [
      { overskrift: nummer },
      { overskrift: post },
      { overskrift: krevd },
      { overskrift: medForholdet(BLANKETT.godkjent, sammenhengen) },
    ],
    rader: svarene.map((x) => ({
      noekkel: x.p.post,
      celler: [nummercellen(x.p), navnecellen(x.p, true), krevdcellen(x.p), { tekst: x.svaret }],
    })),
    ...(krevde.length > 1
      ? {
          sum: [
            celle(),
            celle(
              svarene.some((x) => x.beloep !== null && x.medVilkaar)
                ? BLANKETT.sumHvis
                : BLANKETT.sum
            ),
            celle(kronerledd(summen(krevde))),
            godkjente.length ? celle(kronerledd(summen(godkjente))) : celle(),
          ],
        }
      : {}),
  };
}

/** Leddene for hver kravpost i sammendraget. */
function svaretISammendraget(
  svarene: readonly Postsvaret[],
  { b, felles }: Svarsammenhengen
): Blankettledd[] {
  const alleBeloep = svarene.every((x) => x.beloep !== null && !x.medVilkaar);
  if (alleBeloep)
    return [
      kronerledd(summen(svarene.map((x) => x.beloep!))),
      ...ledd(felles.length ? ' ' + b.hvis(felles) : ''),
    ];
  return [
    ...ledd(felles.length ? `${stor(b.hvis(felles))}: ` : ''),
    ...svarene.flatMap((x, i) => [
      ...ledd(i ? '. ' : '', svarene.length > 1 ? `${postnavnet(x.p)}: ` : ''),
      ...x.leddene.flatMap((l, k) => [...ledd(k ? '. ' : ''), ...l]),
    ]),
  ];
}

/** Svaret på et varsel som står alene (VS-U79, VS-U96 punkt 30–32). */
function svaretPaaVarseletsDeler(
  foerst: readonly Blankettdel[],
  sammenhengen: Svarsammenhengen
): Blankettdel[] {
  const { s, b } = sammenhengen;
  const element = b.t.j.element(s.gjelder);
  const v =
    element.art === 'utsagn' && element.utsagn.art === 'varsel'
      ? element.utsagn
      : element.art === 'krav'
        ? { hjemmel: '34.1.2' as const, arbeid: undefined }
        : null;
  if (!v || !erVederlagsvarselhjemmel(v.hjemmel))
    throw new KanIkkeUttrykkes('Svaret gjelder ikke et varsel i vederlaget.');
  const { hjemmel, arbeid } = v;
  const utgifter = 'utgifter' in v ? v.utgifter : undefined;
  const overskrift =
    hjemmel === '34.1.3' && utgifter
      ? BLANKETT.saerskiltVarsel(utgifter)
      : BLANKETT.varselnavn[hjemmel];
  const resten = s.standpunkter.filter((x) => !(x.art === 'rettidighet' && x.hjemmel === '34.1.2'));
  const punktet = (x: Standpunkt) => (x.art === 'rettidighet' ? x.hjemmel : 'justering');
  // Standpunktene står i hvert sitt avsnitt, så hvert av dem kan ha sin begrunnelse.
  const deler = standpunktsrutene(resten, null, hjemmel, sammenhengen).flatMap(
    ({ x, ruter }): Blankettdel[] =>
      ruter.length
        ? [
            {
              gjelder: s.id,
              punkt: punktet(x),
              ruter: [...ruter, ...b.begrunnelse(s.id, punktet(x))],
            },
          ]
        : []
  );
  return medInnledningen(
    [...foerst, ...deler.map((d, i) => (i === 0 ? { ...d, overskrift } : d))],
    { gjelder: s.id, punkt: SVARET_GJELDER, overskrift, ruter: [] },
    BLANKETT.svarerPaaVarselet(hjemmel, arbeid, b.brevetMed(s.gjelder), utgifter),
    { krav: ledd(overskrift), svar: varselsvaretISammendraget(sammenhengen) }
  );
}

/**
 * Standpunktene til varslene i sammendraget (BL-11), per post når svaret gjelder poster, med det
 * justeringen forutsetter (LV-U107).
 */
function varselsvaretISammendraget({ s, felles, b }: Svarsammenhengen): Blankettledd[] {
  const { rettidigheten, gjelderIkke, justeringen, ingen } = BLANKETT.varselISammendraget;
  const ordene = (standpunkter: readonly Standpunkt[]) => {
    const forSent = standpunkter.some(
      (x) => x.art === 'rettidighet' && x.hjemmel === '34.3.3' && !x.iTide
    );
    const vilkaarene = [
      ...felles,
      ...(forSent ? [{ hvis: BLANKETT.foererIkkeFrem(['34.3.3']) }] : []),
    ];
    return standpunkter.flatMap((x) => {
      if (x.art === 'justering')
        return [justeringen(x.godtar, x.godtar && vilkaarene.length ? b.hvis(vilkaarene) : null)];
      if (x.art !== 'rettidighet' || utelates(x, b.t)) return [];
      return [
        x.iTide && gjelderAnnenKravpost(x, b.t.saken.innsigelseneFoer.uavklart)
          ? gjelderIkke(x.hjemmel, gjelderAnnetVarsel(x, b.t.saken.innsigelseneFoer.uavklart))
          : x.iTide && !b.innsigelsen(x)
            ? `Byggherren har ingen innsigelse mot varselet etter punkt ${x.hjemmel}.`
            : rettidigheten(x.hjemmel, x.iTide, x.mener),
      ];
    });
  };
  const setningene = ordene(s.standpunkter);
  return ledd(setningene.length ? setningene.join(' ') : ingen);
}

/** Setningen om hva svaret gjelder, først i svaret, i `ellers` når ingen standpunkter står i brevet. */
function medInnledningen(
  deler: readonly Blankettdel[],
  ellers: Blankettdel,
  setningen: Setning,
  sammendrag: Blankettdel['sammendrag']
): Blankettdel[] {
  const [foerste = ellers, ...resten] = deler;
  return [
    { ...foerste, ruter: [felt(ledd(...setningen)), ...foerste.ruter], sammendrag },
    ...resten,
  ];
}
