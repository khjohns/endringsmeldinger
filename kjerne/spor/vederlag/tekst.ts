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
  type Delnavn,
  type Forutsetning,
  type Setning,
} from '../../frosset/blankettdeler.ts';
import { bestemmelsen, innsigelsesnoekkel } from '../../format/blanketten.ts';
import {
  BREVTEKSTENS_ORDLYD,
  INNSIGELSEN_MOT,
  liste,
  liten,
  punktum,
  skillet,
  stor,
} from '../../frosset/ordlyd.ts';
import { beloep, tilTall, type Oere } from '../../regler/beloep.ts';
import { varslerOgsaaEtter3412 } from '../../regler/vederlag.ts';
import {
  eksMva,
  erSvarPaaVarselet,
  KanIkkeUttrykkes,
  kravpostenI,
  kunnskapsdatoTekst,
  norskDato,
  tidligere,
  utelates,
  varseletFoer,
  type Lagbeloep,
  type Oversikten,
  type Tema,
  type Kravsporsbrevtekst,
  type StandpunktIArt,
  type Standpunktstekster,
  type Journalen,
  type PostenISvaret,
  type Vilkaar,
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

import { FORHOLDET, kroner } from '../../frosset/tekst.ts';
import { VARSELPUNKTET } from '../../format/brevet.ts';
import { begrensningen } from './frysing.ts';
import {
  beloepeneILagene,
  harProduktivitetspost,
  innsigelsenIVederlaget,
  innholdIVederlaget,
  krevdIKravposten,
  krevdProduktivitet,
  postenIStandpunktet,
  produktivitetspostI,
  type Produktivitetspost,
  kunnskapsdatoIKravet,
  krevdRigg,
  fasteBeloepIKravet,
  postenSomStandpunktetGjelder,
  varselhjemmel,
  kravposterI,
  rammerPosten,
  svaretGjelderEtVarsel,
} from './format.ts';
import {
  beregningsregeltekst,
  justeringstekst,
  VEDERLAGSKRAVETS_ORDLYD as kravordlyd,
  VEDERLAGSLINJENS_ORDLYD as linjeordlyd,
  VEDERLAGSSVARETS_ORDLYD as svarordlyd,
  VEDERLAGET_I_BLANKETTEN as BLANKETT,
} from './ordlyd.ts';
import { erKravpostvarselhjemmel, erVederlagsvarselhjemmel } from '../../typer.ts';
import type {
  Beregningsregel,
  Blankettcelle,
  Blankettkolonne,
  Blankettledd,
  Blankettradrute,
  Blankettrute,
  Krav,
  Kravpost,
  Oppgjoersform,
  Standpunkt,
  Standpunktsvirkning,
  Svar,
  Utsagn,
  Virkning,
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
  const post = krevdProduktivitet(krav);
  if (post !== null) deler.push(kravordlyd.saerskiltBeloep(eksMva(tilTall(post))));
  const rigg = krevdRigg(krav);
  if (rigg !== null) deler.push(kravordlyd.riggbeloep(eksMva(tilTall(rigg))));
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
      overskrift: svarordlyd.kravpostoverskrift(kravpostnavnet(p), hjemmel),
    })),
    { punkt: 'produktivitet', overskrift: svarordlyd.saerskiltOverskrift },
  ];
}

/** Punktet standpunktet står i (LV-U78, LV-U34, OV-U32): punktet for posten det gjelder. */
export function svarpunktet(p: Standpunkt, krav: Krav): string | undefined {
  const post = posten(p);
  if (post === undefined) return undefined;
  return post === null ? 'produktivitet' : kravpostenI(krav, post).betegnelse;
}

/** Kravposten standpunktet gjelder, den særskilte justeringen (`null`) eller hele kravet. */
function posten(p: Standpunkt): PostenISvaret {
  switch (p.art) {
    case 'beloep':
      return p.saerskilt ? null : p.gjelder;
    case 'oppgjoersform':
      return p.saerskilt ? null : p.gjelder;
    case 'justering':
      return p.gjelder;
    case 'rettidighet':
      if (p.hjemmel === '34.1.3') return null;
      return erKravpostvarselhjemmel(p.hjemmel) ? p.gjelder : undefined;
    default:
      return undefined;
  }
}

/** Innsigelsen standpunktet er, med navnet og postene den rammer (OV-U117, LV-U79). */
function vilkaaret(p: Standpunkt, krav: Krav): Vilkaar | null {
  const i = innsigelsenIVederlaget(p);
  if (i === null) return null;
  // OV-U106: standpunktet til oppgjørsformen kan gjelde den særskilte posten.
  const post = (id: string) =>
    id === 'produktivitet' ? kravordlyd.saerskiltPost : kravpostenI(krav, id).betegnelse;
  const navn =
    'oppgjoersform' in i
      ? p.art === 'oppgjoersform' && p.hjemmel === '34.2.2'
        ? INNSIGELSEN_MOT.tilbudet(post(i.oppgjoersform))
        : INNSIGELSEN_MOT.beregningsregelen(post(i.oppgjoersform))
      : INNSIGELSEN_MOT.varselet(
          i.innsigelse,
          i.innsigelse === '34.3.3' ? post(i.gjelder) : undefined
        );
  return { navn, rammer: (x) => x === undefined || rammerPosten(i, x) };
}

/** En post i kravet, med navnet tabellen over beløpene gir raden for den. */
export interface PostenIOversikten {
  /** Punktet for posten i svaret (`punktet`): betegnelsen, eller `'produktivitet'`. */
  post: string;
  /** `null` for den særskilte justeringen etter § 34.1.3 annet ledd. */
  kravpost: Kravpost | null;
  /** Kravposten med betegnelse og beskrivelse (KA-U53), eller den særskilte justeringen. */
  navn: string;
  oppgjoersform: Oppgjoersform;
  krevd: Oere | null;
}

/**
 * Navnene på postene i `uten_fast_beloep` i utfallet: betegnelsen på kravposten i en av
 * kravversjonene, eller navnet på den særskilte posten (OV-U106).
 */
export const posteneUtenFastBeloep = (uten: readonly string[], krav: readonly Krav[]): string[] =>
  uten.map((id) =>
    id === 'produktivitet'
      ? kravordlyd.saerskiltOverskrift
      : (krav.flatMap((k) => kravposterI(k)).find((p) => p.id === id)?.betegnelse ?? id)
  );

/** Postene i kravet, i rekkefølgen i tabellen over beløpene, med den særskilte sist (OV-U73). */
export function posteneIOversikten(krav: Krav): PostenIOversikten[] {
  const produktivitet = krevdProduktivitet(krav);
  const saerskilt = produktivitetspostI(krav);
  return [
    ...kravposterI(krav).map((p) => ({
      post: p.betegnelse,
      kravpost: p,
      // Cellen er én linje (`AVSNITTSOPPBYGNING`), også når beskrivelsen har linjeskift.
      navn: kravpostnavnet(p).replace(/\s+/g, ' '),
      oppgjoersform: p.oppgjoersform,
      krevd: krevdIKravposten(krav, p),
    })),
    ...(saerskilt
      ? [
          {
            post: 'produktivitet',
            kravpost: null,
            navn: kravordlyd.saerskiltOverskrift,
            oppgjoersform: saerskilt.oppgjoersform,
            krevd: produktivitet,
          },
        ]
      : []),
  ];
}

/**
 * Ordet for en oppgjørsform etter en beregningsregel i cellen for en post uten fast beløp (V10 i
 * brevform C). En post med tilbud har et beløp, eller et standpunkt som ikke kan stå uten.
 */
function ordetForOppgjoersformen(p: PostenIOversikten, form: Oppgjoersform): string {
  if (form === 'tilbud') throw new KanIkkeUttrykkes(`tabellen har ikke et beløp for ${p.navn}`);
  return svarordlyd.oppgjoersformICellen[form];
}

/** Cellen «Krevd» i kravet og svaret: beløpet, eller oppgjørsformen uten fast sum (V10, svar 1 A 07.12 i #2739). */
const krevdICellen = (p: PostenIOversikten): string =>
  p.krevd === null ? ordetForOppgjoersformen(p, p.oppgjoersform) : kroner(tilTall(p.krevd));

/**
 * Cellen i svaret for en post uten godkjent beløp: oppgjørsformen byggherren godtar eller mener,
 * eller at byggherren krever et spesifisert tilbud uten å si hvilken oppgjørsform byggherren
 * mener (KA-U69).
 */
function standpunktetTilFormen(p: PostenIOversikten, standpunkter: readonly Standpunkt[]) {
  const form = standpunkter.find(
    (s): s is Extract<Standpunkt, { art: 'oppgjoersform' }> =>
      s.art === 'oppgjoersform' && postenIStandpunktet(s) === postenId(p)
  );
  if (!form)
    throw new KanIkkeUttrykkes(`svaret har ikke standpunkt til oppgjørsformen for ${p.navn}`);
  return form;
}

function cellenUtenBeloep(
  p: PostenIOversikten,
  form: Extract<Standpunkt, { art: 'oppgjoersform' }>
): string {
  if (form.aksepterer) return ordetForOppgjoersformen(p, p.oppgjoersform);
  return form.oensket ? ordetForOppgjoersformen(p, form.oensket) : svarordlyd.tilbudKrevesICellen;
}

/**
 * LV-U97 punkt 1–5 (endrer LV-U85 punkt 9 og 10): tabellen over beløpene i svaret, med én rad per
 * post i kravet og det krevde beløpet fra kravet. Hvert lag i sporet der et godkjent beløp står,
 * har en kolonne med laget i overskriften, og en post har det siste beløpet i laget eller før
 * (V7 i brevform C, arbeidsvalg 2 i #1433). En post uten fast beløp har oppgjørsformen i cellene
 * og regnes ikke med i summen, og laget der en innsigelse rammer posten, har ingen kolonne
 * (punkt 4 og 5). Summen står med minst to poster med beløp (V7). Cellene står som tekst, adskilt
 * med tabulator, så tabellen fryses med brevteksten, med nøkkelen til posten i hver rad (svaret
 * 16.11 i #1997). Beløpet i en celle er beløpet posten har i laget i utregningen i svaret (OV-U31).
 */
function oversikt(
  krav: Krav,
  beloepene: Lagbeloep[],
  utregning: Record<string, unknown>,
  standpunkter: readonly Standpunkt[],
  etiketten: (lag: number) => string | null,
  laget: (standpunkt: string) => number | null
): Oversikten {
  const poster = posteneIOversikten(krav);
  // Standpunktet til oppgjørsformen for en post uten beløp, og laget det står i.
  const formene = new Map(
    poster
      .filter((p) => !beloepene.some((b) => b.post === p.post))
      .map((p) => {
        const form = standpunktetTilFormen(p, standpunkter);
        return [p.post, { form, lag: laget(form.id) }] as const;
      })
  );
  // Et upåvirket standpunkt (`null`) står i hver kolonne, og uten lag er det én kolonne (0).
  const lagene = [
    ...new Set(
      [...beloepene.map((b) => b.plass), ...[...formene.values()].map((f) => f.lag)].flatMap(
        (lag) => (lag === null ? [] : [lag])
      )
    ),
  ].sort((a, b) => a - b);
  const kolonner = lagene.length ? lagene : [0];
  // Uten lag har utregningen ett lag, som er kolonnen.
  const iUtregningen = beloepeneILagene(utregning);
  const iLaget = (p: PostenIOversikten, lag: number): Oere | null =>
    beloep(iUtregningen.get(postenId(p))?.[Math.max(lag, 1) - 1]);
  /** Postene med beløp: det krevde og det godkjente i hver kolonne, i øre. */
  const medBeloep: { krevd: Oere; godkjent: Oere[] }[] = [];
  const rader = poster.map((p) => {
    const uten = formene.get(p.post);
    if (uten) {
      const ordet = cellenUtenBeloep(p, uten.form);
      // LV-U97 punkt 5: i et lag foran standpunktet rammer en innsigelse posten.
      return [
        p.navn,
        krevdICellen(p),
        ...kolonner.map((lag) =>
          uten.lag === null || lag >= uten.lag ? ordet : svarordlyd.ikkeILagetICellen
        ),
      ];
    }
    const godkjent = kolonner.map((lag) => iLaget(p, lag));
    if (p.krevd === null || godkjent.some((g) => g === null))
      throw new KanIkkeUttrykkes(`tabellen har ikke et beløp for ${p.navn} i hvert lag`);
    const rad = { krevd: p.krevd, godkjent: godkjent as Oere[] };
    medBeloep.push(rad);
    return [p.navn, kroner(tilTall(rad.krevd)), ...rad.godkjent.map((g) => kroner(tilTall(g)))];
  });
  // B-13, OV-U59: summen regnes i hele øre.
  const summen = (beloepet: (rad: (typeof medBeloep)[number]) => Oere) =>
    kroner(tilTall(medBeloep.reduce((sum, rad) => sum + beloepet(rad), 0n)));
  const sum =
    medBeloep.length < 2
      ? []
      : [
          [
            svarordlyd.oversiktSum,
            summen((rad) => rad.krevd),
            ...kolonner.map((_, i) => summen((rad) => rad.godkjent[i])),
          ],
        ];
  return {
    rader: [
      [
        svarordlyd.oversiktPost,
        svarordlyd.oversiktKrevd,
        ...kolonner.map((lag) => svarordlyd.oversiktGodkjent(lag === 0 ? null : etiketten(lag))),
      ],
      ...rader,
      ...sum,
    ],
    poster: poster.map((p) => p.post),
  };
}

/**
 * VS-U98: varselet etter § 34.1.2 som også er et annet varsel i vederlaget, nevnes med det andre
 * varselet i parentes.
 */
function annetVarsel(
  p: Extract<Standpunkt, { art: 'rettidighet' }>,
  j: Journalen
): Extract<Utsagn, { art: 'varsel' }> | null {
  const e = j.element(p.gjelder);
  return p.hjemmel === '34.1.2' &&
    e.art === 'utsagn' &&
    e.utsagn.art === 'varsel' &&
    varslerOgsaaEtter3412(e.utsagn.hjemmel)
    ? e.utsagn
    : null;
}

/** Brevteksten i vederlagssporet. */
export const BREVTEKSTEN_I_VEDERLAGET = {
  svaretGjelder: svarordlyd.svaretGjelder,
  blankett: { krav: kravetsDeler, svar: svaretsDeler, utsagn: varseletsDel },
  krav: () => {
    throw new KanIkkeUttrykkes('vederlagskravet har bare blankettform');
  },
  kravetOm: kravordlyd.kravetOm,
  innledning: (krav, { j }) => svarordlyd.innledning(j.brevet(krav.dokument)),
  temaer: (krav, { saken }, regler) => svarpunkteneIVederlaget(krav, saken.paaberopelse, regler),
  punktet: svarpunktet,
  vilkaaret,
  posten,
  oversikt,
  enigI: svarordlyd.enigI,
  trukket: kravetsBeloep,
  varseletISvaret: svarordlyd.varseletISvaret,
  foelgenAvSentVarsel: svarordlyd.foelgenAvSentVarsel,
  varseletOgHjemmelen: svarordlyd.varseletOgHjemmelen,
  lagITeksten: { ikkeGrunnlag: svarordlyd.ikkeGrunnlag, saerskiltPost: kravordlyd.saerskiltPost },
  annetVarsel,
} satisfies Kravsporsbrevtekst;

/**
 * Standpunktene i artene bare vederlagssporet har (LV-U4 punkt 5, LV-U5), med partene skrevet
 * fullt ut (`docs/sprak.md`) og «punkt» (LV-U39). Beløpet står i tabellen (LV-U97 punkt 3).
 */
export const STANDPUNKTENE_I_VEDERLAGET = {
  oppgjoersform: (p, krav) => {
    // Arbeidsvalget i #479: oppgjørsformen er byggherrens standpunkt, ikke løsningens avgjørelse. LV-U31 og
    // LV-U32: godkjenningen betegner ikke tilbudet som akseptert, heller ikke ved fullt beløp.
    // KA-U57 (d): med flere kravposter sier standpunktet hvilken kravpost det gjelder. Standpunktet
    // for den særskilte posten står i punktet for posten (OV-U106).
    const post =
      !p.saerskilt && kravposterI(krav).length > 1
        ? kravpostenI(krav, p.gjelder!).betegnelse
        : null;
    if (p.hjemmel !== '34.2.2')
      return beregningsregeltekst(
        p.hjemmel,
        p.aksepterer,
        p.oensket,
        p.kreverTilbud,
        post,
        p.saerskilt ? 'saerskilt' : 'kravposten'
      );
    return svarordlyd.fastSum(p.aksepterer, post, p.oensket);
  },
  justering: (p, krav) => justeringstekst(p.godtar, kravpostenI(krav, p.gjelder).betegnelse),
} satisfies Standpunktstekster<'oppgjoersform' | 'justering'>;

// ---------- Linjen for byggherrens standpunkt (MM-U9) ----------

/** Leddene for svaret på vederlaget i linjen. */
function leddIVederlaget(
  svar: Svarinnhold,
  v: Standpunktsvirkning[],
  kravet: Krav | null | undefined,
  forKravposten: ReadonlySet<string>,
  staar: readonly VarselIKravet[]
): Linjeledd[] {
  const virkning = (id: string) => virkningen(v, id);
  // VS-U81: innsigelsen etter § 34.3.3 fra et svar før, som svaret ikke sier noe om.
  const forSentFoer = (gjelder: string | undefined) =>
    staar.some((x) => x.hjemmel === '34.3.3' && x.gjelder === gjelder);
  if (svaretGjelderEtVarsel(svar)) {
    const ledd = leddISvaretPaaVarselet(svar, virkning, forSentFoer);
    if (staar.some((x) => x.hjemmel === '34.1.2'))
      ledd.unshift({ tekst: linjeordlyd.forSentFoer('34.1.2'), virkning: 1 });
    return ledd;
  }
  const sine: Linjeledd[] = [];
  // VS-U119: innsigelsen etter § 34.1.2 et svar lagt til leses med.
  if (staar.some((x) => x.hjemmel === '34.1.2'))
    sine.push({ tekst: linjeordlyd.forSentFoer('34.1.2'), virkning: 1 });
  const begrenset = begrensningen(svar, v);
  // OV-U26: hver post for seg når kravet har posten etter § 34.1.3 annet ledd, med
  // begrensningen som eget ledd foran posten.
  const poster = svar.standpunkter.filter(
    (s): s is Extract<Standpunkt, { art: 'beloep' }> => s.art === 'beloep'
  );
  const delt = poster.some((b) => b.saerskilt);
  const kravposter = kravet ? kravposterI(kravet) : [];
  const betegnelse = (gjelder: string | undefined) =>
    kravposter.length > 1 ? kravposter.find((k) => k.id === gjelder)?.betegnelse : undefined;
  poster.forEach((b) => {
    const post = betegnelse(b.gjelder);
    const hva = b.saerskilt
      ? linjeordlyd.saerskilt
      : post || (delt ? linjeordlyd.justeringenEllers : undefined);
    if (b.saerskilt && begrenset)
      sine.push({
        tekst:
          begrenset.begrenset === undefined
            ? linjeordlyd.forSent('34.1.3')
            : linjeordlyd.begrenset(kroner(begrenset.begrenset)),
        virkning: virkning(begrenset.id),
      });
    // VS-U120: innsigelsen etter § 34.1.3 et svar lagt til leses med, uten beløp, i laget foran
    // posten.
    else if (b.saerskilt && staar.some((x) => x.hjemmel === '34.1.3')) {
      const lag = virkning(b.id);
      sine.push({
        tekst: linjeordlyd.forSentFoer('34.1.3'),
        virkning: typeof lag === 'number' ? lag - 1 : lag,
      });
    }
    // KA-U57 (d), KA-U60, KA-U54: standpunktet til oppgjørsformen gjelder posten og står i
    // sitt lag, med TEs oppgjørsform som hjemmel (OV-U106). KA-U68: justeringen som er bestridt, likeså.
    const form = svar.standpunkter.find(
      (s) =>
        s.art === 'oppgjoersform' &&
        !s.aksepterer &&
        postenIStandpunktet(s) === postenIStandpunktet(b)
    );
    const formenGjelder = b.saerskilt ? linjeordlyd.saerskilt : post;
    if (form?.art === 'oppgjoersform')
      sine.push({
        tekst:
          form.hjemmel === '34.2.2'
            ? linjeordlyd.tilbudetIkkeAkseptert(formenGjelder)
            : linjeordlyd.beregningsregelenIkkeGodtatt(form.hjemmel, formenGjelder),
        virkning: virkning(form.id),
      });
    const varselet = svar.standpunkter.find(
      (s) =>
        s.art === 'rettidighet' &&
        forKravposten.has(s.id) &&
        s.gjelder === b.gjelder &&
        laget(virkning(s.id))
    );
    if (varselet?.art === 'rettidighet')
      sine.push({
        tekst: linjeordlyd.forSent(varselet.hjemmel, post),
        virkning: virkning(varselet.id),
      });
    // VS-U81: laget for innsigelsen står foran justeringen, eller er laget for beløpet uten den
    // (`lagIKravposten`).
    const justeringen = svar.standpunkter.find(
      (s) => s.art === 'justering' && s.gjelder === b.gjelder
    );
    if (!b.saerskilt && forSentFoer(b.gjelder))
      sine.push({
        tekst: linjeordlyd.forSentFoer('34.3.3', post),
        virkning: foranJusteringen(
          justeringen ? virkning(justeringen.id) : virkning(b.id),
          !!justeringen
        ),
      });
    const justering = svar.standpunkter.find(
      (s) => s.art === 'justering' && !s.godtar && s.gjelder === b.gjelder
    );
    if (justering)
      sine.push({
        tekst: linjeordlyd.justeringBestridt(post),
        virkning: virkning(justering.id),
      });
    // En kravpost uten beløp (KA-U72) har ikke et ledd for beløpet.
    if (b.godkjent === undefined) return;
    const tekst =
      beloep(b.godkjent) === 0n
        ? linjeordlyd.avslaatt(hva)
        : linjeordlyd.godkjent(kroner(b.godkjent), hva);
    sine.push({ tekst, virkning: virkning(b.id) });
  });
  return sine;
}

/**
 * Linjen for svaret på et varsel etter § 34.3.3 eller § 34.4 som står alene (VS-U79): standpunktet
 * til varselet og til justeringen. Etter § 34.4 er «i tide» oppgivelsen av innsigelsen (VS-U77
 * punkt 31).
 */
function leddISvaretPaaVarselet(
  svar: Svarinnhold,
  virkning: (id: string) => Virkning,
  forSentFoer: (gjelder: string | undefined) => boolean
): Linjeledd[] {
  // VS-U96 punkt 38: svaret bare på varselet i kravet har standpunktene for hver kravpost, så
  // innsigelsen som står, leses for justeringen til hver post.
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
      return staar
        ? [
            {
              tekst: linjeordlyd.forSentFoer('34.3.3'),
              virkning: foranJusteringen(virkning(s.id), true),
            },
            justeringen,
          ]
        : [justeringen];
    }
    if (s.art !== 'rettidighet') return [];
    if (s.hjemmel === '34.1.2' && !s.iTide && typeof virkning(s.id) === 'number') return [];
    const tekst = !s.iTide
      ? linjeordlyd.forSent(s.hjemmel)
      : s.hjemmel === '34.4'
        ? linjeordlyd.gittOpp(s.hjemmel)
        : linjeordlyd.iTide(s.hjemmel);
    return [{ tekst, virkning: virkning(s.id) }];
  });
}

/** Laget for innsigelsen etter § 34.3.3: laget foran justeringen, eller laget for beløpet. */
const foranJusteringen = (v: Virkning, medJusteringen: boolean): Virkning =>
  typeof v === 'number' && medJusteringen ? v - 1 : v;

/** Linjen i vederlagssporet. */
export const LINJEN_I_VEDERLAGET = {
  grunner: () => ({}),
  // Begrensningen etter § 34.1.3 er ingen preklusjon, men et eget ledd (VS-U5).
  egetLedd: (svar, v) => begrensningen(svar, v)?.id,
  ledd: leddIVederlaget,
} satisfies Sporslinje;

// ---------- Blanketten (#3162) ----------

/** Delen med kravet og svaret. */
const VEDERLAGSPUNKTET = 'vederlagsjustering';
/** Delen med de enkelte kravpostene når svaret har en innsigelse mot hele kravet (BL-18). */
const KRAVPOSTENE = 'kravpostene';
const RIGG_OG_DRIFT = 'rigg_og_drift';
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

/** Navnet på posten i en setning: «P2», eller den særskilte vederlagsjusteringen. */
const postnavnet = (p: PostenIOversikten) => p.kravpost?.betegnelse ?? kravordlyd.saerskiltPost;
/** ID-en standpunktene i svaret har for posten. */
const postenId = (p: PostenIOversikten) => p.kravpost?.id ?? p.post;

const formen = (p: PostenIOversikten) =>
  BLANKETT.formen[p.kravpost?.justert ? 'justert' : p.oppgjoersform];

/** Cellen «Krevd»: beløpet, eller hvordan posten gjøres opp uten fast beløp (LV-U108). */
function krevdcellen(p: PostenIOversikten): Blankettcelle {
  if (p.krevd !== null) return celle(kronerledd(p.krevd));
  if (p.oppgjoersform === 'tilbud')
    throw new KanIkkeUttrykkes(`kravet har ikke et beløp for ${p.navn}`);
  return celle(BLANKETT.utenBeloep[p.oppgjoersform]);
}

/** Cellen er én linje, også når beskrivelsen har linjeskift. */
const postbeskrivelsen = (p: PostenIOversikten) =>
  p.kravpost ? kravpostbeskrivelsen(p.kravpost).replace(/\s+/g, ' ') : BLANKETT.saerskiltNavn;

function navnecellen(p: PostenIOversikten): Blankettcelle {
  const tillegg = p.kravpost
    ? p.kravpost.pns && BLANKETT.pns(p.kravpost.pns.replace(/\s+/g, ' '))
    : BLANKETT.saerskiltTillegg;
  return { ...celle(postbeskrivelsen(p)), ...(tillegg ? { tillegg } : {}) };
}

/** Den særskilte justeringen har ingen betegnelse (KA-U53), og nummeret er tomt. */
const nummercellen = (p: PostenIOversikten) => celle(p.kravpost?.betegnelse ?? '');

/** En rad uten ruter har ikke feltet (`Blankettrad`). */
const medRuter = (ruter: Blankettradrute[]) => (ruter.length ? { ruter } : {});

const summen = (beloepene: readonly Oere[]) => beloepene.reduce((a, b) => a + b, 0n);
const beloepeneI = (poster: readonly { krevd: Oere | null }[]) =>
  poster.flatMap((p) => (p.krevd === null ? [] : [p.krevd]));

/** «oppgjør etter regning for P2 og P3», for hver måte postene uten tilbud gjøres opp på. */
const kravetsOppgjoer = (poster: readonly PostenIOversikten[]): string[] =>
  (['enhetspriser', 'justert', 'regningsarbeid'] as const).flatMap((form) => {
    const navnene = poster
      .filter((p) => (p.kravpost?.justert ? 'justert' : p.oppgjoersform) === form)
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

/** Setningen om varselet gitt før kravet, med vedlegget og den rettede datoen (VS-U51, LV-U83). */
function omVarseletFoer(
  varsel: string,
  setningen: (brevet: Blankettledd, tillegget: readonly Setning[]) => Setning,
  b: Blankettbygger
): Setning {
  const { rettet, iOmtalen, vedlagt } = varseletFoer(varsel, b.t);
  // VS-U96 punkt 27, VS-U105: beskrivelsen skiller varslene etter samme bestemmelse i samme brev.
  const element = b.t.j.element(varsel);
  const arbeid =
    element.art === 'utsagn' && element.utsagn.art === 'varsel' ? element.utsagn.arbeid : undefined;
  return setningen(b.brevetMed(varsel), [
    ...(arbeid === undefined ? [] : [[BLANKETT.varseletGjelder(arbeid)]]),
    ...(vedlagt ? [[BLANKETT.vedlagt]] : []),
    ...(rettet
      ? [
          iOmtalen
            ? BLANKETT.datoenErRettet(b.brevet(rettet.dokument))
            : BLANKETT.rettet(b.brevet(rettet.dokument), norskDato(rettet.dato)),
        ]
      : []),
  ]);
}

/**
 * Varslene kravet gir eller viser til, med punktet hver av dem står i: hele kravet (VS-U3, OV-U15),
 * den særskilte justeringen, og kravpostene (VS-U87 punkt 23).
 */
function varsleneIKravet(k: Krav, b: Blankettbygger): { punkt: string; tekst: Setning }[] {
  const { saken } = b.t;
  const varsler: { punkt: string; tekst: Setning; naa: boolean }[] = [];
  const hjemlene = [
    ...(hjemmelenGjelder('34.1.2', saken.paaberopelse, b.regler) ? (['34.1.2'] as const) : []),
    ...(produktivitetspostI(k) ? (['34.1.3'] as const) : []),
  ];
  for (const hjemmel of hjemlene) {
    const foer = saken.varsletFoer[hjemmel];
    const kunnskapsdato = hjemmel === '34.1.3' ? kunnskapsdatoIKravet(k) : undefined;
    varsler.push({
      punkt: hjemmel,
      naa: foer === undefined,
      tekst: [
        ...(foer === undefined
          ? [BLANKETT.varsler(hjemmel)]
          : omVarseletFoer(foer, (brevet, til) => BLANKETT.varslet(hjemmel, brevet, til), b)),
        ...(kunnskapsdato === undefined ? [] : [` ${kunnskapsdatoTekst(kunnskapsdato)}`]),
      ],
    });
  }
  for (const p of kravposterI(k)) {
    const varselet = saken.kravpostvarsler[p.id];
    const hjemmel = varselhjemmel(p);
    if (!varselet || !hjemmel) continue;
    varsler.push({
      punkt: innsigelsesnoekkel(p.betegnelse, hjemmel),
      naa: varselet.art === 'kravet',
      tekst:
        varselet.art === 'kravet'
          ? [BLANKETT.varslerForPosten(hjemmel, p.betegnelse)]
          : omVarseletFoer(
              varselet.varsel,
              (brevet, til) => BLANKETT.varsletForPosten(hjemmel, p.betegnelse, brevet, til),
              b
            ),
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
  const rigg = krevdRigg(k);
  if (!poster.length && rigg === null)
    throw new KanIkkeUttrykkes('vederlagskravet har ingen poster');
  const varslene = varsleneIKravet(k, b);
  const egenDel = varslene.length > 1;
  const varseldelene = varslene.map(
    ({ punkt, tekst }, i): Blankettdel => ({
      gjelder: k.id,
      punkt,
      ...(egenDel && i === 0 ? { overskrift: BLANKETT.varslene } : {}),
      ruter: [felt(ledd(...tekst)), ...b.begrunnelse(k.id, punkt)],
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
      ...kravtabellen(k, poster, rigg, b),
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
  rigg: Oere | null,
  b: Blankettbygger
): Blankettrute[] {
  const beloepene = [...beloepeneI(poster), ...(rigg === null ? [] : [rigg])];
  const formcellen = ([form, tillegg]: readonly [string, string | undefined]): Blankettcelle => ({
    ...celle(form),
    ...(tillegg ? { tillegg } : {}),
  });
  const { nummer, post, oppgjoer, krevd } = BLANKETT.kolonner;
  const medSum = beloepene.length > 1;
  const kravposter = poster.filter((p) => p.kravpost);
  const iTillegg = medSum ? kravetsOppgjoer(kravposter) : [];
  const etterRegel = poster.filter((p) => p.oppgjoersform !== 'tilbud').map(postnavnet);
  const setningene = [
    ...(iTillegg.length ? [BLANKETT.kreverITillegg(liste(iTillegg))] : []),
    ...(kravposter.length && kravposter.length < poster.length
      ? [
          BLANKETT.saerskiltITillegg(
            liste(kravposter.map(postnavnet)),
            medSum && poster.some((p) => !p.kravpost && p.krevd !== null)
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
          celler: [nummercellen(p), navnecellen(p), formcellen(formen(p)), krevdcellen(p)],
          ...medRuter([
            ...overslaget(p.kravpost ?? produktivitetspostI(k)),
            ...b.begrunnelse(k.id, p.post),
          ]),
        })),
        ...(rigg === null
          ? []
          : [
              {
                noekkel: RIGG_OG_DRIFT,
                celler: [
                  celle(),
                  celle(BLANKETT.rigg),
                  formcellen(BLANKETT.formen.rigg),
                  celle(kronerledd(rigg)),
                ],
                ...medRuter(b.begrunnelse(k.id, RIGG_OG_DRIFT)),
              },
            ]),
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

/** Anslaget eller kostnadsoverslaget totalentreprenøren har oppgitt (KA-U66). */
function overslaget(p: Kravpost | Produktivitetspost | undefined): Blankettradrute[] {
  if (p?.oppgjoersform === 'enhetspriser' && p.anslag !== undefined)
    return [felt([kronerledd(beloep(p.anslag)!)], BLANKETT.anslag)];
  if (p?.oppgjoersform === 'regningsarbeid' && p.kostnadsoverslag !== undefined)
    return [felt([kronerledd(beloep(p.kostnadsoverslag)!)], BLANKETT.kostnadsoverslag)];
  return [];
}

/** Postene den nye kravversjonen trekker, med kravet de sto i (KA-U56, KA-U83). */
function trekkene(k: Krav, b: Blankettbygger): Blankettdel[] {
  const { trekker, trekker_saerskilt: saerskilte } = innholdIVederlaget(k);
  if (!trekker.length && !saerskilte.length) return [];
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
  if (!saerskilte.includes('produktivitet')) return kravpostene;
  if (!forrige || !harProduktivitetspost(forrige))
    throw new KanIkkeUttrykkes(
      'trekket gjelder den særskilte vederlagsjusteringen, som ikke står i forrige kravversjon'
    );
  return [
    ...kravpostene,
    trekket('produktivitet', BLANKETT.trekkerSaerskilt(b.brevetMed(forrige.id))),
  ];
}

/** Varselet i vederlaget som står alene i brevet (eksempel 8 A, VS-U15, BL-18, BL-23). */
function varseletsDel(u: Utsagn, b: Blankettbygger): Blankettdel[] | null {
  if (u.art !== 'varsel' || !erVederlagsvarselhjemmel(u.hjemmel)) return null;
  const { hjemmel } = u;
  const { nytt, saken } = b.t;
  const varslene = nytt.utsagn.filter((x) => x.art === 'varsel');
  const ogsaa3412 =
    varslerOgsaaEtter3412(hjemmel) && hjemmelenGjelder('34.1.2', saken.paaberopelse, b.regler);
  const overskrift = varslene.length > 1 ? BLANKETT.varslene : BLANKETT.varselnavn[hjemmel];
  return [
    {
      gjelder: u.id,
      punkt: VARSELPUNKTET,
      ...(varslene[0]?.id === u.id ? { overskrift } : {}),
      ruter: [
        felt([
          ...standpunktsledd(
            hjemmel === '34.1.2' ? BLANKETT.varslerVederlag : BLANKETT.utsagnet(hjemmel, u.arbeid)
          ),
          ...ledd(
            ogsaa3412 ? ` ${BLANKETT.ogsaaEtter3412}` : '',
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
type Postinnsigelse = Forutsetning & { lag: number };

/** Det svaret sier om én post: det i tabellen, det andre tallet eller standpunktet, og rutene. */
interface Postsvaret {
  p: PostenIOversikten;
  /** Beløpet i svaret, som summen regnes av, eller `null` uten et beløp (LV-U108). */
  beloep: Oere | null;
  svaret: Blankettledd[];
  /** Svaret hvis varselet etter punkt 34.1.3 kom i tide (BL-5). */
  hvisITide: Blankettledd[] | null;
  ruter: Blankettradrute[];
  standpunkter: readonly Standpunkt[];
}

/** Det standpunktene i svaret leses med: svaret, kravet og forutsetningene som gjelder alle postene. */
interface Svarsammenhengen {
  s: Svar;
  krav: Krav | null;
  felles: readonly Forutsetning[];
  b: Blankettbygger;
}

const derfor = (uansett: boolean) => BREVTEKSTENS_ORDLYD.derfor(uansett);

/**
 * Det rettidigheten gjelder, med brevet når varselet står i et annet brev enn kravet, og det andre
 * varselet når varselet er gitt etter en annen bestemmelse (VS-U98).
 */
function omVarselet(p: Rettidighet, varselet: string, { krav, b }: Svarsammenhengen): Setning {
  const { j } = b.t;
  if (!krav) return [varselet];
  const iKravet = j.dokumentetTil(p.gjelder) === krav.dokument;
  const annet = annetVarsel(p, j);
  return [
    ...BLANKETT.varseletI(varselet, iKravet ? null : b.brevetMed(p.gjelder)),
    annet && erVederlagsvarselhjemmel(annet.hjemmel)
      ? BLANKETT.ogsaaVarsel(annet.hjemmel, annet.arbeid)
      : '',
  ];
}

/** Standpunktet til varselet etter punkt 34.1.2, som rammer hele kravet (BL-4), eller ingenting. */
function hovedvarseletsDel(sammenhengen: Svarsammenhengen): Blankettdel | null {
  const { s, felles, b } = sammenhengen;
  const p = s.standpunkter.find(
    (x): x is Rettidighet => x.art === 'rettidighet' && x.hjemmel === '34.1.2'
  );
  if (!p) return null;
  const tekst = b.rettidigheten(
    p,
    omVarselet(p, 'varselet', sammenhengen),
    BLANKETT.foelgen['34.1.2'](derfor(felles.length > 0))
  );
  if (!tekst) return null;
  const del = { gjelder: s.id, punkt: '34.1.2' };
  return {
    ...del,
    overskrift:
      p.iTide || !sammenhengen.krav ? BLANKETT.varselnavn['34.1.2'] : BLANKETT.innsigelser,
    ruter: [
      felt(tekst, BLANKETT.varselet, `${bestemmelsen('34.1.2')}${BLANKETT.ledd['34.1.2']}`),
      ...b.begrunnelse(s.id, '34.1.2'),
    ],
    ...(p.iTide
      ? {}
      : {
          innsigelse: { del, ...BLANKETT.hovedforutsetningen, hvis: BLANKETT.komITide('34.1.2') },
        }),
  };
}

/** Svaret på vederlagskravet eller varslene i blankettform (eksempel 1–3 og 5). */
function svaretsDeler(s: Svar, b: Blankettbygger): Blankettdel[] {
  const { j } = b.t;
  const element = j.element(s.gjelder);
  // LV-U98 punkt 4, MM-U2: brevet sier ikke hvilken innsigelse fra et tidligere svar det forutsetter.
  if (!erSvarPaaVarselet(s, j) && s.beslutningsgrunnlag.innsigelser_lest_med.length)
    throw new KanIkkeUttrykkes(
      'svaret leses med en innsigelse fra et tidligere svar, som brevet ikke nevner'
    );
  const krav = element.art === 'krav' ? element.krav : null;
  const hoved = hovedvarseletsDel({ s, krav, felles: b.forholdet, b });
  const felles = [...b.forholdet, ...(hoved?.innsigelse ? [hoved.innsigelse] : [])];
  const sammenhengen: Svarsammenhengen = { s, krav, felles, b };
  const foerst = hoved ? [hoved] : [];
  if (!krav) return svaretPaaVarseletsDeler(foerst, sammenhengen);
  const poster = posteneIOversikten(krav);
  if (s.bareVarselet) return svaretBarePaaVarselet(foerst, poster, krav, sammenhengen);
  return [
    ...foerst,
    ...vederlagsdelene(poster, krav, hoved?.innsigelse !== undefined, sammenhengen),
  ];
}

function vederlagsdelene(
  poster: readonly PostenIOversikten[],
  krav: Krav,
  medInnsigelse: boolean,
  sammenhengen: Svarsammenhengen
): Blankettdel[] {
  const { s, felles, b } = sammenhengen;
  const svarene = poster.map((p) => postsvaret(p, sammenhengen));
  const postrutene = svarene.map(({ p, ruter }) => postruten(p, ruter));
  const egenDel = medInnsigelse && svarene.length > 1;
  const kravpostene = { gjelder: s.id, punkt: KRAVPOSTENE };
  return [
    {
      gjelder: s.id,
      punkt: VEDERLAGSPUNKTET,
      overskrift: BLANKETT.overskrift,
      ruter: [
        ...(svarene.length > 1
          ? [svartabellen(svarene, egenDel ? kravpostene : null, felles, b)]
          : []),
        ...(egenDel ? [] : postrutene),
      ],
      sammendrag: {
        krav: kravetISammendraget(krav),
        svar: svaretISammendraget(svarene, felles, b),
      },
    },
    ...(egenDel ? [{ ...kravpostene, overskrift: BLANKETT.kravpostene, ruter: postrutene }] : []),
  ];
}

/** Ruten for én post i svaret: kravlinjen med det krevde, og standpunktene under (BL-1, BL-22). */
const postruten = (p: PostenIOversikten, ruter: Blankettradrute[]): Blankettrute => ({
  art: 'post',
  gjelder: 'kravpost',
  rad: {
    noekkel: p.post,
    celler: [
      ...(p.kravpost ? [nummercellen(p)] : []),
      navnecellen(p),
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
function postsvaret(p: PostenIOversikten, sammenhengen: Svarsammenhengen): Postsvaret {
  const { s } = sammenhengen;
  const id = postenId(p);
  const standpunkter = s.standpunkter.filter((x) =>
    x.art === 'rettidighet' && x.hjemmel === '34.1.3'
      ? p.kravpost === null
      : postenSomStandpunktetGjelder(x) === id
  );
  const ruter = rutenePaaPosten(standpunkter, p, sammenhengen);
  const godkjent = standpunkter.find((x) => x.art === 'beloep')?.godkjent;
  const saerskilt = standpunkter.find(
    (x): x is Rettidighet => x.art === 'rettidighet' && x.hjemmel === '34.1.3' && !x.iTide
  );
  const beloepet = godkjent === undefined ? null : beloep(godkjent)!;
  // OV-U138, KA-U69: en post uten beløp har oppgjørsformen byggherren mener.
  const svaret =
    beloepet === null
      ? ledd(cellenUtenBeloep(p, standpunktetTilFormen(p, standpunkter)))
      : [kronerledd(beloepet)];
  if (!saerskilt) return { p, beloep: beloepet, svaret, hvisITide: null, ruter, standpunkter };
  const begrenset = saerskilt.begrenset === undefined ? null : beloep(saerskilt.begrenset)!;
  return {
    p,
    beloep: begrenset,
    svaret: begrenset === null ? ledd(svarordlyd.ikkeILagetICellen) : [kronerledd(begrenset)],
    hvisITide: svaret,
    ruter,
    standpunkter,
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
  let sagt = 0;
  // Innsigelsen har sin egen begrunnelse når posten også har et tall under den (P4 i eksempel 2).
  const medTall = standpunkter.some((x) => x.art === 'beloep' && x.godkjent !== undefined);
  return standpunkter.map((x) => {
    const lag = lagetFor(x);
    const egne = foran.filter((i) => lag !== null && lag > i.lag);
    if (x.art === 'beloep') return { x, ruter: tallraden(x, felles, egne, b) };
    const rutene = standpunktsruten(x, navn, felles.length + egne.length > 0, sammenhengen);
    const ruter: Blankettradrute[] = [];
    if (rutene.length && egne.length > sagt) {
      ruter.push(felt(ledd(BLANKETT.resten(navn, liste(egne.map((i) => i.hvis))))));
      sagt = egne.length;
    }
    ruter.push(...rutene);
    if (medTall && rutene.length && x.art === 'rettidighet' && x.hjemmel === '34.1.3')
      ruter.push(...b.begrunnelse(s.id, innsigelsesnoekkel(noekkel, x.hjemmel)));
    const hvis = hvisInnsigelsenIkkeFoererFrem(x);
    if (hvis && lag !== null)
      foran.push({ del: { gjelder: s.id, punkt: noekkel }, foer: hvis, hvis, lag });
    return { x, ruter };
  });
}

/** Beløpet med forutsetningene, når ikke en egen rute alt sier de felles (BL-3, BL-22). */
function tallraden(
  { godkjent }: StandpunktIArt['beloep'],
  felles: readonly Forutsetning[],
  egne: readonly Forutsetning[],
  b: Blankettbygger
): Blankettradrute[] {
  if (godkjent === undefined) return [];
  const vilkaarene = [...(felles.length === 1 ? felles : []), ...egne];
  return [
    {
      art: 'tallrad',
      ledetekst: BLANKETT.godkjentBeloep,
      ...(vilkaarene.length ? { vilkaar: b.hvis(vilkaarene) } : {}),
      verdi: [kronerledd(beloep(godkjent)!)],
    },
  ];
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
function hvisInnsigelsenIkkeFoererFrem(x: Standpunkt): string | null {
  const i = innsigelsenIVederlaget(x);
  if (i === null) return null;
  if (x.art === 'oppgjoersform') {
    const regelen = regelenI(x);
    return regelen && BLANKETT.leggesTilGrunn[regelen];
  }
  return x.art === 'rettidighet' && x.hjemmel !== '34.1.2' ? BLANKETT.komITide(x.hjemmel) : null;
}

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
  return varselruten(x, subsidiaert, sammenhengen);
}

function oppgjoersruten(x: Oppgjoeret, navn: string): Blankettradrute {
  const regelen = regelenI(x);
  if (x.aksepterer)
    return felt(
      medStandpunktet(regelen ? BLANKETT.godtarRegelen[regelen] : BLANKETT.godkjennerFastSum),
      BLANKETT.oppgjoer
    );
  if (!regelen && !x.oensket)
    throw new KanIkkeUttrykkes('svaret sier ikke hvilken oppgjørsform byggherren mener');
  return {
    ...felt(
      medStandpunktet(
        regelen
          ? BLANKETT.godtarIkkeRegelen(regelen, navn, x.oensket, x.kreverTilbud === true)
          : BLANKETT.aksepterIkkeTilbudet(navn, x.oensket!)
      ),
      BLANKETT.oppgjoer
    ),
    verdi: ledd(
      x.oensket ? svarordlyd.oppgjoersformICellen[x.oensket] : svarordlyd.tilbudKrevesICellen
    ),
  };
}

/** Standpunktet til det særskilte varselet eller varselet for en kravpost (BL-7, BL-13, LV-U109). */
function varselruten(
  x: Rettidighet,
  subsidiaert: boolean,
  sammenhengen: Svarsammenhengen
): Blankettradrute[] {
  const { krav, b } = sammenhengen;
  switch (x.hjemmel) {
    case '34.4': {
      const foer = b.innsigelsen(x);
      return [
        felt(
          standpunktsledd(...(x.iTide ? BLANKETT.girOppIkkeVarslet : BLANKETT.ikkeVarslet)(foer)),
          BLANKETT.varselFoerOppstart,
          bestemmelsen(x.hjemmel)
        ),
      ];
    }
    case '34.3.3': {
      const tekst = b.rettidigheten(
        x,
        ['varselet'],
        BLANKETT.foelgen['34.3.3'](derfor(subsidiaert))
      );
      return tekst
        ? [
            felt(
              tekst,
              BLANKETT.varselOmEnhetspriser,
              `${bestemmelsen(x.hjemmel)}${BLANKETT.ledd['34.3.3']}`
            ),
          ]
        : [];
    }
    case '34.1.3': {
      const tekst = b.rettidigheten(
        x,
        omVarselet(x, BLANKETT.detSaerskilteVarselet, sammenhengen),
        BLANKETT.foelgen['34.1.3'](derfor(subsidiaert))
      );
      if (!tekst) return [];
      const kunnskapsdato = !x.iTide && krav ? b.t.saken.sisteKunnskapsdato : null;
      const begrenset = x.begrenset === undefined ? null : beloep(x.begrenset)!;
      return [
        {
          ...felt(
            [...tekst, ...ledd(begrenset === null ? '' : BLANKETT.godkjennerEtterDette)],
            BLANKETT.saerskiltVarsel,
            `${bestemmelsen(x.hjemmel)}${BLANKETT.ledd['34.1.3']}`
          ),
          ...(begrenset === null ? {} : { verdi: [kronerledd(begrenset)] }),
        },
        // Designdelen i VS-U86: totalentreprenørens siste opplysning om kunnskapsdatoen før svaret.
        ...(kunnskapsdato ? [felt(ledd(kunnskapsdatoTekst(kunnskapsdato.dato)))] : []),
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
  kravpostene: Delnavn | null,
  felles: readonly Forutsetning[],
  b: Blankettbygger
): Blankettrute {
  const flere = felles.length > 1;
  const merke = flere ? '**' : '*';
  const { nummer, post, krevd } = BLANKETT.kolonner;
  const kolonnen: Blankettkolonne = flere
    ? { overskrift: BLANKETT.subsidiaert, merke: '*', vilkaar: 'fotnoten' }
    : felles.length
      ? { overskrift: stor(b.hvis(felles)), vilkaar: 'overskriften' }
      : { overskrift: BLANKETT.godkjent };
  const krevde = beloepeneI(svarene.map((x) => x.p));
  const godkjente = svarene.flatMap((x) => (x.beloep === null ? [] : [x.beloep]));
  // Bare den særskilte justeringen kan ha to tall, så det andre står alltid i en fotnote.
  const notene = svarene.flatMap((x) =>
    x.hvisITide
      ? [
          {
            merke,
            tekst: [
              ...x.hvisITide,
              ...ledd(
                BLANKETT.hvisSaerskiltITide(felles.length > 0),
                ...(kravpostene ? [BLANKETT.iDel, b.delen(kravpostene), '.'] : [BLANKETT.nedenfor])
              ),
            ],
          },
        ]
      : []
  );
  return {
    art: 'tabell',
    gjelder: 'kravpost',
    kolonner: [{ overskrift: nummer }, { overskrift: post }, { overskrift: krevd }, kolonnen],
    rader: svarene.map((x) => ({
      noekkel: x.p.post,
      celler: [
        nummercellen(x.p),
        celle(postbeskrivelsen(x.p)),
        krevdcellen(x.p),
        { tekst: x.svaret, ...(x.hvisITide ? { merke } : {}) },
      ],
    })),
    ...(krevde.length > 1
      ? {
          sum: [
            celle(),
            celle(BLANKETT.sum),
            celle(kronerledd(summen(krevde))),
            godkjente.length ? celle(kronerledd(summen(godkjente))) : celle(),
          ],
        }
      : {}),
    ...(flere || notene.length
      ? { fotnoter: [...(flere ? [fotnotenTilKolonnen(felles, b)] : []), ...notene] }
      : {}),
  };
}

/** «Hvis innsigelsene i del 1 og 2 ikke fører frem.» (BL-27). */
function fotnotenTilKolonnen(felles: readonly Forutsetning[], b: Blankettbygger) {
  const deler = felles
    .map((f) => f.del)
    .filter(
      (d, i, alle) => alle.findIndex((x) => x.gjelder === d.gjelder && x.punkt === d.punkt) === i
    );
  return {
    merke: '*',
    tekst: ledd(
      BLANKETT.hvisInnsigelsene,
      ...deler.flatMap((d, i): Setning => [skillet(i, deler.length), b.delen(d)]),
      BLANKETT.ikkeFrem
    ),
  };
}

/**
 * Oppgjøret for posten i sammendraget, med varselet svaret forutsetter kom i tide i tillegg til det
 * som gjelder alle postene (LV-U107).
 */
function oppgjoeretISammendraget(x: Postsvaret): {
  svaret: Blankettledd[];
  forutsetter: '34.1.3' | '34.3.3' | null;
} {
  if (x.hvisITide) return { svaret: x.hvisITide, forutsetter: '34.1.3' };
  const justeringen = x.standpunkter.find((s) => s.art === 'justering');
  const godtarRegelen = x.standpunkter.some((s) => s.art === 'oppgjoersform' && s.aksepterer);
  if (!justeringen || !godtarRegelen) return { svaret: x.svaret, forutsetter: null };
  const forSent = x.standpunkter.some(
    (s) => s.art === 'rettidighet' && s.hjemmel === '34.3.3' && !s.iTide
  );
  return {
    svaret: ledd(BLANKETT.enhetspriseneISammendraget(justeringen.godtar)),
    forutsetter: justeringen.godtar && forSent ? '34.3.3' : null,
  };
}

/**
 * Svaret i sammendraget (BL-11): summen av de godkjente beløpene, og oppgjøret for postene uten
 * fast sum. Et tilbud byggherren ikke aksepterer, står bare i tabellen når summen har beløpet for en
 * annen kravpost (eksempel 5). En post med et vilkår til har en egen setning.
 */
function svaretISammendraget(
  svarene: readonly Postsvaret[],
  felles: readonly Forutsetning[],
  b: Blankettbygger
): Blankettledd[] {
  const godkjente = svarene.flatMap((x) => (x.beloep === null ? [] : [x.beloep]));
  const forPosten = (svaret: readonly Blankettledd[], x: Postsvaret, foerst: boolean) => [
    ...svaret.map((l) => (!foerst && l.art === 'tekst' ? { ...l, tekst: liten(l.tekst) } : l)),
    ...ledd(BLANKETT.oppgjoeretFor('', postnavnet(x.p))),
  ];
  const medKravpost = svarene.some((x) => x.beloep !== null && x.p.kravpost);
  const oppgjoerene = svarene
    .filter((x) => x.hvisITide || (x.beloep === null && !(medKravpost && x.p.krevd !== null)))
    .map((x) => ({ x, ...oppgjoeretISammendraget(x) }));
  const utenVilkaar = oppgjoerene.filter((o) => o.forutsetter === null);
  const leddene = [
    ...(godkjente.length ? [[kronerledd(summen(godkjente))]] : []),
    ...utenVilkaar.map(({ x, svaret }, i) => forPosten(svaret, x, !godkjente.length && i === 0)),
  ];
  const hvis = (vilkaarene: readonly Pick<Forutsetning, 'hvis'>[]) =>
    ledd(vilkaarene.length ? ` ${b.hvis(vilkaarene)}` : '');
  const setningene = [
    ...(leddene.length
      ? [
          [
            ...leddene.flatMap((l, i) => [...ledd(skillet(i, leddene.length)), ...l]),
            ...hvis(felles),
          ],
        ]
      : []),
    ...oppgjoerene.flatMap(({ x, svaret, forutsetter }) =>
      forutsetter
        ? [
            [
              ...forPosten(svaret, x, true),
              ...hvis([...felles, { hvis: BLANKETT.komITide(forutsetter) }]),
            ],
          ]
        : []
    ),
  ];
  return setningene.length > 1
    ? setningene.flatMap((l, i) => [...ledd(i ? ' ' : ''), ...l, ...ledd('.')])
    : setningene.flat();
}

/**
 * Svaret bare på varslene i kravet (VS-U96 punkt 38 og 39): hovedvarselet, og en rute for hver
 * kravpost svaret tar stilling til varselet for, uten beløp.
 */
function svaretBarePaaVarselet(
  foerst: readonly Blankettdel[],
  poster: readonly PostenIOversikten[],
  krav: Krav,
  sammenhengen: Svarsammenhengen
): Blankettdel[] {
  const { s, b } = sammenhengen;
  const rutene = poster.flatMap((p) => {
    const standpunkter = s.standpunkter.filter(
      (x) => postenSomStandpunktetGjelder(x) === postenId(p)
    );
    return standpunkter.length
      ? [postruten(p, [...rutenePaaPosten(standpunkter, p, sammenhengen)])]
      : [];
  });
  return medInnledningen(
    [
      ...foerst,
      ...(rutene.length
        ? [
            {
              gjelder: s.id,
              punkt: KRAVPOSTENE,
              overskrift: BLANKETT.varseletForPostene,
              ruter: rutene,
            },
          ]
        : []),
    ],
    { gjelder: s.id, punkt: SVARET_GJELDER, overskrift: BLANKETT.varselnavn['34.1.2'], ruter: [] },
    hvilkeVarsler(s, krav, poster, b),
    {
      krav: kravetISammendraget(krav),
      svar: varselsvaretISammendraget(sammenhengen, poster),
    }
  );
}

/** Svaret på et varsel som står alene (VS-U79, VS-U96 punkt 30–32). */
function svaretPaaVarseletsDeler(
  foerst: readonly Blankettdel[],
  sammenhengen: Svarsammenhengen
): Blankettdel[] {
  const { s, b } = sammenhengen;
  const element = b.t.j.element(s.gjelder);
  if (
    element.art !== 'utsagn' ||
    element.utsagn.art !== 'varsel' ||
    !erVederlagsvarselhjemmel(element.utsagn.hjemmel)
  )
    throw new KanIkkeUttrykkes(`svaret gjelder ${s.gjelder}, som ikke er et varsel i vederlaget`);
  const { hjemmel, arbeid } = element.utsagn;
  const overskrift = BLANKETT.varselnavn[hjemmel];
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
    BLANKETT.svarerPaaVarselet(hjemmel, arbeid, b.brevetMed(s.gjelder)),
    { krav: ledd(overskrift), svar: varselsvaretISammendraget(sammenhengen, []) }
  );
}

/**
 * Setningen om hvilke varsler svaret gjelder (VS-U96 punkt 39), med brevet varselet for hver post
 * ble gitt i når et av dem er et annet enn kravet (VS-U113).
 */
function hvilkeVarsler(
  s: Svar,
  krav: Krav,
  poster: readonly PostenIOversikten[],
  b: Blankettbygger
): Setning {
  const varslene = poster.flatMap((p) => {
    const varselet = b.t.saken.varseletISvaret[postenId(p)];
    return varselet && s.standpunkter.some((x) => postenSomStandpunktetGjelder(x) === postenId(p))
      ? [{ navn: postnavnet(p), krav: varselet.krav }]
      : [];
  });
  const kravet = b.brevetMed(krav.id);
  return varslene.every((v) => v.krav === krav.id)
    ? BLANKETT.svarerBarePaaVarselet(kravet)
    : BLANKETT.svarerPaaVarslenePerPost(
        varslene.map((v) => [v.navn, v.krav === krav.id ? null : b.brevetMed(v.krav)] as const),
        kravet
      );
}

/**
 * Standpunktene til varslene i sammendraget (BL-11), per post når svaret gjelder poster, med det
 * justeringen forutsetter (LV-U107).
 */
function varselsvaretISammendraget(
  { s, felles, b }: Svarsammenhengen,
  poster: readonly PostenIOversikten[]
): Blankettledd[] {
  const { rettidigheten, justeringen, ingen } = BLANKETT.varselISammendraget;
  const ordene = (standpunkter: readonly Standpunkt[]) => {
    const forSent = standpunkter.some(
      (x) => x.art === 'rettidighet' && x.hjemmel === '34.3.3' && !x.iTide
    );
    const vilkaarene = [...felles, ...(forSent ? [{ hvis: BLANKETT.komITide('34.3.3') }] : [])];
    return standpunkter.flatMap((x) => {
      if (x.art === 'justering')
        return [justeringen(x.godtar, x.godtar && vilkaarene.length ? b.hvis(vilkaarene) : null)];
      if (x.art !== 'rettidighet' || utelates(x, b.t)) return [];
      return [rettidigheten(x.hjemmel, x.iTide)];
    });
  };
  const iPosten = (p: PostenIOversikten) => (x: Standpunkt) =>
    postenSomStandpunktetGjelder(x) === postenId(p);
  const setningene = [
    ...ordene(s.standpunkter.filter((x) => !poster.some((p) => iPosten(p)(x)))),
    ...poster.flatMap((p) => {
      const iRuten = ordene(s.standpunkter.filter(iPosten(p)));
      return iRuten.length ? [`${stor(postnavnet(p))}: ${iRuten.join(' ')}`] : [];
    }),
  ];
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
