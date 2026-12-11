/**
 * Vederlagets brevpunkter, standpunkter og ledd i linjen for byggherrens standpunkt.
 * Ordlyden for sporet ligger i `ordlyd.ts`. `frosset/brevtekst.ts` slår
 * opp her gjennom `BREVTEKST` og `I_SPORENE`, og `frosset/linje.ts` gjennom `LINJE` (#1783).
 */

import { INNSIGELSEN_MOT, punktum } from '../../frosset/ordlyd.ts';
import { beloep, tilTall, type Oere } from '../../regler/beloep.ts';
import { varslerOgsaaEtter3412 } from '../../regler/vederlag.ts';
import {
  eksMva,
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
import { OVERSIKTEN } from '../../format/brevet.ts';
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
import { erKravpostvarselhjemmel, etterBeregningsregel, utenGren } from '../../typer.ts';
import type {
  Krav,
  Kravpost,
  Kravpostvarselet,
  Oppgjoersform,
  Standpunkt,
  Standpunktsvirkning,
  Utsagn,
  Virkning,
} from '../../typer.ts';

// ---------- Brevteksten (LV-U4) ----------

/** Punktet i kravet med setningen om merverdiavgiften over tabellen (V12 i brevform C). */
const BELOEPENE = 'beloepene';
const RIGG_OG_DRIFT = 'rigg_og_drift';

const kravpostbeskrivelsen = (p: Kravpost) => punktum(p.beskrivelse).slice(0, -1);
/** Betegnelsen og beskrivelsen av kravposten, uten punktum: «P1 Ny fundamentering» (KA-U53). */
const kravpostnavnet = (p: Kravpost) => `${p.betegnelse} ${kravpostbeskrivelsen(p)}`;

/**
 * Avsnittet for en kravpost etter en beregningsregel, under overskriften med posten. Ordlyden er
 * design (U-6 i BF-14, #2857); budskapet
 * står i KA-U61 og KA-U66. Beløpet står i tabellen, og en post med tilbud har ikke noe avsnitt
 * (LV-U97 punkt 6, svar 2 A 07.12 i #2739).
 */
function kravposttekst(
  p: Kravpost,
  varselet: Kravpostvarselet | undefined,
  t: Pick<Tekst, 'j' | 'saken' | 'nytt'>
): string {
  const deler: string[] = [];
  if (p.oppgjoersform === 'tilbud')
    throw new KanIkkeUttrykkes(`kravposten ${p.betegnelse} har et tilbud og ikke noe avsnitt`);
  else if (p.oppgjoersform === 'enhetspriser') {
    deler.push(kravordlyd.enhetspriser(p.betegnelse, p.justert));
    if (varselet)
      deler.push(
        varselet.art === 'kravet'
          ? kravordlyd.varslerOmEnhetspriser
          : gitt(varselet.varsel, kravordlyd.varselOmEnhetspriser, t)
      );
    if (p.anslag !== undefined) deler.push(kravordlyd.anslag(kroner(p.anslag)));
  } else if (p.oppgjoersform === 'regningsarbeid') {
    deler.push(kravordlyd.regningsarbeid(p.betegnelse));
    if (varselet)
      deler.push(
        varselet.art === 'kravet'
          ? kravordlyd.varslerOmRegningsarbeid
          : gitt(varselet.varsel, kravordlyd.varselOmRegningsarbeid, t)
      );
    if (p.kostnadsoverslag !== undefined)
      deler.push(kravordlyd.kostnadsoverslag(kroner(p.kostnadsoverslag)));
  } else utenGren(p.oppgjoersform);
  return deler.join(' ');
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
  // Svar A 11.12 i #2857: innledningen sier hva brevet krever, med «eks. mva.» én gang i brevet.
  const punkter: Brevpunkt[] = [
    {
      punkt: INNLEDNINGEN,
      overskrift: null,
      avsnitt: [
        [
          kravordlyd.innledning(t.sak),
          ...(k.erstatter ? [kravetErstatter(k.erstatter, j)] : []),
        ].join(' '),
      ],
    },
  ];
  // VS-U3, OV-U15: varselet etter § 34.1.2 nevnes der varslingsplikten gjelder forholdet.
  if (hjemmelenGjelder('34.1.2', saken.paaberopelse, regler))
    punkter.push(varselpunkt('34.1.2', t));
  if (saerskilt) punkter.push(varselpunkt('34.1.3', t, kunnskapsdatoIKravet(k)));

  // LV-U97 punkt 6: de krevde beløpene står i tabellen under overskriften.
  punkter.push(
    { punkt: BELOEPENE, overskrift: kravordlyd.justeringsoverskrift, avsnitt: [] },
    { punkt: OVERSIKTEN, overskrift: null, avsnitt: [], oversikt: kravtabellen(k) }
  );
  const slutt: string[] = [];
  const tilbud = poster.filter((p) => p.oppgjoersform === 'tilbud').map((p) => p.betegnelse);
  if (post !== null) tilbud.push(kravordlyd.saerskiltPost);
  if (tilbud.length) slutt.push(kravordlyd.tilbudtePoster(tilbud));
  const regel = poster.filter(etterBeregningsregel).map((p) => p.betegnelse);
  if (saerskilt && post === null) regel.push(kravordlyd.saerskiltPost);
  if (regel.length) slutt.push(kravordlyd.posterEtterBeregningsregel(regel));
  if (slutt.length) punkter.push({ punkt: 'tilbud', overskrift: null, avsnitt: [slutt.join(' ')] });
  const forrige = tidligere(k, j).at(-1);
  const innhold = innholdIVederlaget(k);
  for (const id of innhold.trekker) {
    const p = forrige && kravposterI(forrige).find((q) => q.id === id);
    if (!p)
      throw new KanIkkeUttrykkes(
        `trekket gjelder kravposten ${id}, som ikke står i forrige kravversjon`
      );
    punkter.push({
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
  // LV-U70: en kravpost etter en beregningsregel er et eget punkt etter tabellen, med posten som
  // overskrift, så utdypningen står under posten (#1823 punkt 1, svar B 11.12 i #2857). Punktet er
  // betegnelsen, som avsenderen ser før serveren gir en ny post `id` (KA-U53). En post med tilbud
  // har bare raden i tabellen (svar 2 A 07.12 i #2739).
  for (const p of poster)
    if (etterBeregningsregel(p))
      punkter.push({
        punkt: p.betegnelse,
        overskrift: kravordlyd.kravpostoverskrift(
          kravpostnavnet(p),
          p.pns,
          p.oppgjoersform,
          p.justert
        ),
        avsnitt: [kravposttekst(p, saken.kravpostvarsler[p.id], t)],
      });
  // OV-U115 punkt 3, OV-U106: «i tillegg» når vederlagsjusteringen har minst én kravpost, og
  // oppgjørsformen uten fast sum. Beløpet står i tabellen.
  if (saerskilt)
    punkter.push({
      punkt: 'produktivitet',
      overskrift: kravordlyd.saerskiltOverskrift,
      avsnitt: [saerskiltTekst(saerskilt, poster.length > 0)],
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
  return punkter;
}

/** Kravet om den særskilte vederlagsjusteringen, med oppgjørsformen uten fast sum (OV-U106). */
function saerskiltTekst(p: Produktivitetspost, medKravposter: boolean): string {
  if (p.oppgjoersform === 'tilbud') return kravordlyd.saerskilt(medKravposter);
  const deler = [kravordlyd.saerskiltEtterRegel(p.oppgjoersform, medKravposter)];
  if (p.oppgjoersform === 'enhetspriser' && p.anslag !== undefined)
    deler.push(kravordlyd.anslag(kroner(p.anslag)));
  if (p.oppgjoersform === 'regningsarbeid' && p.kostnadsoverslag !== undefined)
    deler.push(kravordlyd.kostnadsoverslag(kroner(p.kostnadsoverslag)));
  return deler.join(' ');
}

/**
 * LV-U97 punkt 6: tabellen over de krevde beløpene i kravet, med kolonnen «Krevd» som i svaret
 * (`oversikt`). Rigg og drift er en rad med fast sum (svar 3 A 07.12 i #2739), og en post uten fast
 * sum har oppgjørsformen i cellen (svar 1 A). Summen står med minst to poster med beløp (V7).
 */
function kravtabellen(k: Krav): Oversikten {
  const poster = posteneIOversikten(k);
  const rader = poster.map((p) => [
    // Cellen er én linje (`AVSNITTSOPPBYGNING`), også når prisnummeret har tabulator eller linjeskift.
    p.kravpost?.pns ? `${p.navn} (PNS ${p.kravpost.pns.replace(/\s+/g, ' ')})` : p.navn,
    krevdICellen(p),
  ]);
  const beloepene = poster.flatMap((p) => (p.krevd === null ? [] : [p.krevd]));
  const rigg = krevdRigg(k);
  if (rigg !== null) {
    rader.push([kravordlyd.riggoverskrift, kroner(tilTall(rigg))]);
    beloepene.push(rigg);
  }
  const sum = beloepene.reduce((a, b) => a + b, 0n);
  return {
    rader: [
      [svarordlyd.oversiktPost, svarordlyd.oversiktKrevd],
      ...rader,
      ...(beloepene.length < 2 ? [] : [[svarordlyd.oversiktSum, kroner(tilTall(sum))]]),
    ],
    poster: [...poster.map((p) => p.post), ...(rigg === null ? [] : [RIGG_OG_DRIFT])],
  };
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
      s.art === 'oppgjoersform' && postenIStandpunktet(s) === (p.kravpost?.id ?? p.post)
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
    beloep(iUtregningen.get(p.kravpost?.id ?? p.post)?.[Math.max(lag, 1) - 1]);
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
