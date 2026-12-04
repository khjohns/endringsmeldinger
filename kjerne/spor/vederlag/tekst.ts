/**
 * Vederlagets brevpunkter, standpunkter og ledd i linjen for byggherrens standpunkt.
 * Ordlyden for sporet ligger i `ordlyd.ts`. `frosset/brevtekst.ts` slår
 * opp her gjennom `BREVTEKST` og `I_SPORENE`, og `frosset/linje.ts` gjennom `LINJE` (#1783).
 */

import { etikett, INNSIGELSEN_MOT, punktum, stor } from '../../frosset/ordlyd.ts';
import { beloep, tilTall, type Oere } from '../../regler/beloep.ts';
import { erBeloepetGodkjentFullt, varslerOgsaaEtter3412 } from '../../regler/vederlag.ts';
import { dagenSendt, erRegistrert } from '../../format/leser.ts';
import {
  sisteStandpunktTilVarslene,
  utenStandpunkterForanEldreKrav,
  type StandpunktTilVarselet,
} from '../../frosset/standpunkt.ts';
import {
  eksMva,
  erSvarPaaVarselet,
  gitt,
  KanIkkeUttrykkes,
  kravetErstatter,
  kravpostenI,
  kunnskapsdatoTekst,
  tidligere,
  type Brevpunkt,
  type Lagbeloep,
  type Oversikten,
  type Tema,
  type Kravsporsbrevtekst,
  type Standpunktstekster,
  type Journalen,
  type Tekst,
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

import { FORHOLDET, INNLEDNINGEN, kroner } from '../../frosset/tekst.ts';
import { begrensningen } from './frysing.ts';
import {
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
} from './ordlyd.ts';
import { erKravpostvarselhjemmel, utenGren } from '../../typer.ts';
import type {
  Avsnittsdel,
  Krav,
  Kravpost,
  Kravpostvarselet,
  Standpunkt,
  Standpunktsvirkning,
  Utsagn,
  Virkning,
} from '../../typer.ts';

// ---------- Brevteksten (LV-U4) ----------

const kravpostbeskrivelsen = (p: Kravpost) => punktum(p.beskrivelse).slice(0, -1);
/** Betegnelsen og beskrivelsen av kravposten, uten punktum: «P1 Ny fundamentering» (KA-U53). */
const kravpostnavnet = (p: Kravpost) => `${p.betegnelse} ${kravpostbeskrivelsen(p)}`;

/** Avsnittet for én kravpost. Ordlyden er design (U-6 i BF-14); budskapet står i KA-U61 og KA-U66. */
function kravposttekst(
  p: Kravpost,
  varselet: Kravpostvarselet | undefined,
  t: Pick<Tekst, 'j' | 'saken' | 'nytt'>
): Avsnittsdel {
  const deler = [kravordlyd.kravpostbeskrivelse(kravpostbeskrivelsen(p), p.pns)];
  if (p.oppgjoersform === 'tilbud') deler.push(kravordlyd.tilbud(eksMva(p.beloep!)));
  else if (p.oppgjoersform === 'enhetspriser') {
    deler.push(kravordlyd.enhetspriser(p.betegnelse, p.justert));
    if (varselet)
      deler.push(
        varselet.art === 'kravet'
          ? kravordlyd.varslerOmEnhetspriser
          : gitt(varselet.varsel, kravordlyd.varselOmEnhetspriser, t)
      );
    if (p.anslag !== undefined) deler.push(kravordlyd.anslag(eksMva(p.anslag)));
  } else if (p.oppgjoersform === 'regningsarbeid') {
    deler.push(kravordlyd.regningsarbeid(p.betegnelse));
    if (varselet)
      deler.push(
        varselet.art === 'kravet'
          ? kravordlyd.varslerOmRegningsarbeid
          : gitt(varselet.varsel, kravordlyd.varselOmRegningsarbeid, t)
      );
    if (p.kostnadsoverslag !== undefined)
      deler.push(kravordlyd.kostnadsoverslag(eksMva(p.kostnadsoverslag)));
  } else utenGren(p.oppgjoersform);
  return { art: 'kravpost', betegnelse: p.betegnelse, fortsettelse: ` ${deler.join(' ')}` };
}

/**
 * Varselet etter § 34.1.2 eller § 34.1.3 tredje ledd i punktet for varselet: brevet det ble gitt
 * i, som for varselet for en kravpost (`gitt`), eller at kravet varsler nå (U-7 og prototype v4
 * i BF-14, VS-U51). Ordlyden er design.
 */
function varselpunkt(hjemmel: '34.1.2' | '34.1.3', t: Tekst, kunnskapsdato?: string): Brevpunkt {
  const ordene = kravordlyd.varslene[hjemmel];
  const foer = t.saken.varsletFoer[hjemmel];
  return {
    punkt: hjemmel,
    overskrift: ordene.overskrift,
    avsnitt: [
      [
        foer === undefined ? ordene.naa : gitt(foer, ordene.gitt, t),
        // U-3 i BF-48 og designdelen i VS-U86: datoen etter varselet, når kravet er varselet.
        ...(kunnskapsdato === undefined ? [] : [kunnskapsdatoTekst(kunnskapsdato)]),
      ].join(' '),
    ],
  };
}

/**
 * Vederlagskravet i punkter med overskrift (#1824, prototype v4 i BF-14): kravet det erstatter
 * (KA-U52 punkt 4), varslene, kravpostene med trekket (KA-U56), postene utenfor kravpostene
 * (OV-U115 punkt 3, OV-U89 punkt 17) med trekket av den særskilte (KA-U83), og hvilke poster som
 * er tilbud etter § 34.2.1 (KA-U61, KA-U65). Rigg og drift kalles ikke tilbud. Partene skrives fullt ut (`docs/sprak.md`).
 */
function vederlagstekst(k: Krav, t: Tekst, regler: Regelsett): Brevpunkt[] {
  const { j, saken } = t;
  const poster = kravposterI(k);
  const saerskilt = produktivitetspostI(k);
  const post = krevdProduktivitet(k);
  const rigg = krevdRigg(k);
  if (!poster.length && !saerskilt && rigg === null)
    throw new KanIkkeUttrykkes('vederlagskravet har ingen poster');
  const punkter: Brevpunkt[] = [];
  if (k.erstatter)
    punkter.push({
      punkt: INNLEDNINGEN,
      overskrift: null,
      avsnitt: [kravetErstatter(k.erstatter, j)],
    });
  // VS-U3, OV-U15: varselet etter § 34.1.2 nevnes der varslingsplikten gjelder forholdet.
  if (hjemmelenGjelder('34.1.2', saken.paaberopelse, regler))
    punkter.push(varselpunkt('34.1.2', t));
  if (saerskilt) punkter.push(varselpunkt('34.1.3', t, kunnskapsdatoIKravet(k)));

  // LV-U70: hver kravpost og hvert trekk er et punkt, så utdypningen står under posten
  // (#1823 punkt 1). Punktet er betegnelsen, som avsenderen ser før serveren gir en ny post
  // `id` (KA-U53). Overskriften står over den første.
  const justering: Brevpunkt[] = poster.map((p) => ({
    punkt: p.betegnelse,
    overskrift: null,
    avsnitt: [kravposttekst(p, saken.kravpostvarsler[p.id], t)],
  }));
  const forrige = tidligere(k, j).at(-1);
  const innhold = innholdIVederlaget(k);
  for (const id of innhold.trekker) {
    const p = forrige && kravposterI(forrige).find((q) => q.id === id);
    if (!p)
      throw new KanIkkeUttrykkes(
        `trekket gjelder kravposten ${id}, som ikke står i forrige kravversjon`
      );
    justering.push({
      punkt: p.betegnelse,
      overskrift: null,
      avsnitt: [
        {
          art: 'kravpost',
          betegnelse: p.betegnelse,
          fortsettelse: kravordlyd.trukketPost(
            kravpostbeskrivelsen(p),
            p.betegnelse,
            j.brevet(forrige.dokument)
          ),
        },
      ],
    });
  }
  if (justering.length) {
    justering[0].overskrift = kravordlyd.justeringsoverskrift;
    punkter.push(...justering);
  }
  // OV-U115 punkt 3, OV-U106: «i tillegg» når vederlagsjusteringen har minst én kravpost, og
  // oppgjørsformen i stedet for beløpet uten fast sum.
  if (saerskilt)
    punkter.push({
      punkt: 'produktivitet',
      overskrift: kravordlyd.saerskiltOverskrift,
      avsnitt: [saerskiltTekst(saerskilt, post, poster.length > 0)],
    });
  // KA-U83.
  if (innhold.trekker_saerskilt.includes('produktivitet')) {
    if (!forrige || !harProduktivitetspost(forrige))
      throw new KanIkkeUttrykkes(
        'trekket gjelder den særskilte vederlagsjusteringen, som ikke står i forrige kravversjon'
      );
    punkter.push({
      punkt: 'produktivitet',
      overskrift: kravordlyd.saerskiltOverskrift,
      avsnitt: [kravordlyd.trukketSaerskilt(j.brevet(forrige.dokument))],
    });
  }
  if (rigg !== null)
    punkter.push({
      punkt: 'rigg_og_drift',
      overskrift: kravordlyd.riggoverskrift,
      avsnitt: [kravordlyd.rigg(eksMva(tilTall(rigg)))],
    });

  const slutt: string[] = [];
  const tilbud = poster.filter((p) => p.oppgjoersform === 'tilbud').map((p) => p.betegnelse);
  if (post !== null) tilbud.push(kravordlyd.saerskiltPost);
  if (tilbud.length) slutt.push(kravordlyd.tilbudtePoster(tilbud));
  const regel = poster.filter((p) => p.oppgjoersform !== 'tilbud').map((p) => p.betegnelse);
  if (saerskilt && post === null) regel.push(kravordlyd.saerskiltPost);
  if (regel.length) slutt.push(kravordlyd.posterEtterBeregningsregel(regel));
  if (slutt.length) punkter.push({ punkt: 'tilbud', overskrift: null, avsnitt: [slutt.join(' ')] });
  return punkter;
}

/** Kravet om den særskilte vederlagsjusteringen, med beløpet eller oppgjørsformen (OV-U106). */
function saerskiltTekst(p: Produktivitetspost, krevd: Oere | null, medKravposter: boolean): string {
  if (p.oppgjoersform === 'tilbud')
    return kravordlyd.saerskilt(eksMva(tilTall(krevd!)), medKravposter);
  const deler = [kravordlyd.saerskiltEtterRegel(p.oppgjoersform, medKravposter)];
  if (p.oppgjoersform === 'enhetspriser' && p.anslag !== undefined)
    deler.push(kravordlyd.anslag(eksMva(p.anslag)));
  if (p.oppgjoersform === 'regningsarbeid' && p.kostnadsoverslag !== undefined)
    deler.push(kravordlyd.kostnadsoverslag(eksMva(p.kostnadsoverslag)));
  return deler.join(' ');
}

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

/** LV-U38: følgen av påberopelsen etter § 34.1.2 for postene i kravet, når svaret ikke har tabell. */
function ingenBeloep(krav: Krav): string {
  return svarordlyd.ingenBeloep(kravposterI(krav).length > 0, harProduktivitetspost(krav));
}

/** En post i kravet, med navnet oversiktstabellen gir raden for den. */
export interface PostenIOversikten {
  /** Punktet for posten i svaret (`punktet`): betegnelsen, eller `'produktivitet'`. */
  post: string;
  /** `null` for den særskilte justeringen etter § 34.1.3 annet ledd. */
  kravpost: Kravpost | null;
  /**
   * Betegnelsen når kravet har flere kravposter, og ellers «Vederlagsjustering» (OV-U73).
   */
  navn: string;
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

/** Postene i kravet, i rekkefølgen i oversiktstabellen, med den særskilte sist (OV-U73). */
export function posteneIOversikten(krav: Krav): PostenIOversikten[] {
  const kravposter = kravposterI(krav);
  const produktivitet = krevdProduktivitet(krav);
  return [
    ...kravposter.map((p) => ({
      post: p.betegnelse,
      kravpost: p,
      navn: kravposter.length > 1 ? p.betegnelse : kravordlyd.justeringsoverskrift,
      krevd: krevdIKravposten(krav, p),
    })),
    ...(harProduktivitetspost(krav)
      ? [
          {
            post: 'produktivitet',
            kravpost: null,
            navn: kravordlyd.saerskiltOverskrift,
            krevd: produktivitet,
          },
        ]
      : []),
  ];
}

/**
 * OV-U73 og KA-U57 (e): tabellen med én rad per post med fast beløp, det krevde beløpet og det
 * byggherren godkjenner i hvert lag, og en sumrad, når svaret har minst to slike poster og minst
 * to lag. I et lag før postens første beløp er beløpet 0 kr (LV-U33), og ellers det siste
 * beløpet for posten i laget eller før (arbeidsvalg 2 i #1433). Cellene står som tekst, adskilt
 * med tabulator, så tabellen fryses med brevteksten, med nøkkelen til posten i hver rad (svaret
 * 16.11 i #1997).
 */
function oversikt(
  krav: Krav,
  beloepene: Lagbeloep[],
  lagene: number,
  forskyvning: number
): Oversikten | null {
  const poster = posteneIOversikten(krav).filter(
    (p): p is PostenIOversikten & { krevd: Oere } =>
      p.krevd !== null && beloepene.some((b) => b.post === p.post)
  );
  if (poster.length < 2 || lagene < 2) return null;
  const iLaget = (post: string, lag: number) =>
    beloepene
      .filter((b) => b.post === post && (b.plass ?? 0) <= lag)
      .sort((a, b) => (a.plass ?? 0) - (b.plass ?? 0))
      .at(-1)?.beloep ?? 0;
  const kolonner = Array.from({ length: lagene }, (_, i) => i + 1);
  const rader = poster.map((p) => [
    p.navn,
    kroner(tilTall(p.krevd)),
    ...kolonner.map((lag) => kroner(iLaget(p.post, lag))),
  ]);
  // B-13, OV-U59: summen regnes i hele øre.
  const iOere = (n: number): Oere => beloep(n)!;
  const sum = [
    svarordlyd.oversiktSum,
    kroner(tilTall(poster.reduce((s, p) => s + p.krevd, 0n))),
    ...kolonner.map((lag) =>
      kroner(tilTall(poster.reduce((s, p) => s + iOere(iLaget(p.post, lag)), 0n)))
    ),
  ];
  return {
    rader: [
      [
        svarordlyd.oversiktPost,
        svarordlyd.oversiktKrevd,
        ...kolonner.map((lag) => stor(etikett(lag + forskyvning))),
      ],
      ...rader,
      sum,
    ],
    poster: poster.map((p) => p.post),
  };
}

/**
 * Byggherrens innsigelse mot varselet standpunktet `p` gjelder, fra et tidligere svar i vederlaget,
 * når den står før brevet (`sisteStandpunktTilVarslene`, VS-U87 punkt 9, 10 og 34), ellers
 * `undefined`.
 */
function innsigelsenFoer(
  p: Extract<Standpunkt, { art: 'rettidighet' }>,
  poster: readonly Kravpost[],
  { j, saken, nytt }: Pick<Tekst, 'j' | 'saken' | 'nytt'>
): StandpunktTilVarselet | undefined {
  const plass = new Map(j.dokumenter.map((d, i) => [d.id, i]));
  return sisteStandpunktTilVarslene(
    j.dokumenter
      .filter((d) => d.id !== nytt.id)
      .flatMap((d) =>
        d.svar
          .filter((x) => x.spor === 'vederlag' && !saken.utenVirkning.includes(x.id))
          .map((x) => ({
            s: utenStandpunkterForanEldreKrav(
              x,
              saken.varslerIEldreKrav,
              plass,
              saken.varslerIEldreKravVedSvaret[x.id]
            ),
            dag: dagenSendt({ id: x.id, dokument: d.id }, d) ?? '',
            lagtTil: erRegistrert(d.opplysninger),
            paaVarselet: erSvarPaaVarselet(x, j),
          }))
      ),
    poster
  ).find((x) => x.gjelder === p.gjelder && x.hjemmel === p.hjemmel && !x.iTide);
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
  krav: vederlagstekst,
  // LV-U74: utdypningen for hele kravet er begrunnelsen, foran «Forbehold».
  utdypningensPunkt: { punkt: 'begrunnelse', overskrift: kravordlyd.begrunnelse },
  kravetOm: kravordlyd.kravetOm,
  innledning: (krav, { j }) => svarordlyd.innledning(j.brevet(krav.dokument)),
  temaer: (krav, { saken }, regler) => svarpunkteneIVederlaget(krav, saken.paaberopelse, regler),
  punktet: svarpunktet,
  vilkaaret,
  posten,
  oversikt,
  ingenBeloep,
  enigI: svarordlyd.enigI,
  trukket: kravetsBeloep,
  varseletISvaret: svarordlyd.varseletISvaret,
  foelgenAvSentVarsel: svarordlyd.foelgenAvSentVarsel,
  // VS-U87 punkt 34: innsigelsen i svaret på varselet etter § 34.1.2 eller § 34.1.3.
  innsigelsenFoer: (p, t, poster = []) => innsigelsenFoer(p, poster, t)?.dokument,
  annetVarsel,
} satisfies Kravsporsbrevtekst;

/**
 * Standpunktene i artene bare vederlagssporet har (LV-U4 punkt 5, LV-U5), med partene skrevet
 * fullt ut (`docs/sprak.md`) og «punkt» (LV-U39). Beløpene står uten «eks. mva.», som står i
 * innledningen (LV-U34).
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
  beloep: (p, krav) => {
    // Standpunktet har et beløp, fordi `harTekst` har tatt bort standpunktene uten (KA-U72).
    // Resultatet regnes i hele øre (B-13, OV-U59). LV-U34: beløpet står under punktet for
    // posten, så setningen nevner ikke posten eller hjemmelen.
    const krevd = p.saerskilt ? krevdProduktivitet(krav)! : krevdeKravpost(krav, p.gjelder!)[1];
    const godkjent = beloep(p.godkjent)!;
    const resultat = erBeloepetGodkjentFullt(krevd, godkjent)
      ? 'godkjent'
      : godkjent === 0n
        ? 'avslaatt'
        : 'delvis_godkjent';
    return svarordlyd[resultat](kroner(p.godkjent!), kroner(tilTall(krevd)));
  },
} satisfies Standpunktstekster<'oppgjoersform' | 'justering' | 'beloep'>;

/** Kravposten med fast sum standpunktet til beløpet gjelder, og det krevde beløpet (KA-U57 (c)). */
function krevdeKravpost(krav: Krav, gjelder: string): [Kravpost, Oere] {
  const post = kravpostenI(krav, gjelder);
  const krevd = krevdIKravposten(krav, post);
  if (krevd === null)
    throw new KanIkkeUttrykkes(`kravposten ${post.betegnelse} har ikke et krevd beløp`);
  return [post, krevd];
}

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
