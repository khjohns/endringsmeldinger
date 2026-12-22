/**
 * Radene og summene i rapporten for prosjektet (#3098, BF-53). Tallene kommer fra telleregelen
 * (`telling.ts`), så rapporten og Excel-fila viser de samme. Feltnavnene er en kontrakt med klienten.
 * Beløp er i kroner, og et ukjent beløp er `null` og ikke 0 (MM-U45 punkt 2). Serveren legger til
 * koden og opprettelsesdatoen, som leses av lagringen. Ingen regel leser radene (B-10, B-20);
 * arkitekturtesten håndhever det.
 */

import { registrertDato, sakstittelen } from '../format/leser.ts';
import { ENDRINGSORDRENS_ORD } from '../frosset/ordlyd.ts';
import { beloep, NULL_OERE, tilTall } from '../regler/beloep.ts';
import { KATEGORIER, type Hovedkategori } from '../regler/typer.ts';
import { forholdetIRapporten, type ForholdetIRapporten } from '../spor/forhold/visning.ts';
import { betegnelsen } from '../spor/frist/format.ts';
import {
  fristenIRapporten,
  type Fristdager,
  type FristenIRapporten,
} from '../spor/frist/visning.ts';
import { innholdIVederlaget } from '../spor/vederlag/format.ts';
import { vederlagetIRapporten, type VederlagetIRapporten } from '../spor/vederlag/visning.ts';
import { type Oppgjoersform, type Part, type Spor } from '../typer.ts';
import { gjortOpp } from './bestridelsen.ts';
import { datoenSomGjelder } from './dagene.ts';
import {
  endringsordrebrevet,
  erFradrag,
  gjeldendeKravene,
  utsagneneIEndringsordren,
  type UtsagnIEndringsordren,
} from './endringsordre.ts';
import { venterPaaSvar } from './predikater.ts';
import {
  summene,
  telling,
  tilleggeneIEndringsordren,
  type Differansen,
  type EndringsordrenITellingen,
  type KoenITellingen,
  type SakITellingen,
  type Stilling,
} from './telling.ts';
import type { Utledning } from './typer.ts';
import { enighetene, sakslinjen, type Sakslinje } from './visning.ts';

/**
 * Gruppene i rapporten (U-2 i BF-53): forholdet i KOE-en, og for en endringsordre forholdet sakene
 * den omfatter har felles, eller en av de to siste (S-3 B).
 */
export const RAPPORTGRUPPER = [
  ...(Object.keys(KATEGORIER) as Hovedkategori[]),
  'flere_forhold',
  'uten_krav',
] as const;
export type Rapportgruppe = (typeof RAPPORTGRUPPER)[number];

/** Kravet eller påberopelsen byggherren ikke har svart på (S-4 A, U-9). */
export interface UtenSvar {
  /**
   * Datoen kravet ble sendt. To datoer, med parten som oppga dem, når partene har oppgitt hver sin
   * for samme korrespondanse (OV-U123 punkt 11). Den første gjelder. `null` når datoen ikke kan leses.
   */
  sendt: { dato: string | null; oppgitt_av: Part | null }[];
  /** Kalenderdagene fra datoen som gjelder, til datoen rapporten er regnet for. */
  dager: number | null;
}

/** Differansen i kroner (`Differansen` i `telling.ts`). */
export interface Differanserad {
  bestridt: string[];
  krevd: number | null;
  i_endringsordren: number | null;
  differanse: number | null;
}

/** Raden for en KOE. */
export interface Koerad {
  sak_id: string;
  sakstittel: string | null;
  gruppe: Hovedkategori | null;
  underkategori: string | null;
  siste_brev: Sakslinje['siste_brev'];
  forhold: ForholdetIRapporten & { uten_svar: UtenSvar | null };
  vederlag: VederlagetIRapporten & { stilling: Stilling; uten_svar: UtenSvar | null };
  frist: FristenIRapporten & { stilling: Stilling; uten_svar: UtenSvar | null };
  /**
   * Endringsordren saken inngår i, og datoen den ble sendt. Svarene i raden er gitt før den, og
   * byggherrens svar på kravene står i den (J-2 A).
   */
  inngaar_i: { sak_id: string; dato: string | null } | null;
  /** De bestridte utsagnene som virker, og differansen per vederlagsgruppe (EO-U59 regel 3 og 4). */
  bestrider: { utsagn: Utsagnsnavn[]; differansene: Differanserad[] } | null;
}

/** Et utsagn i en endringsordre, slik en annen rad viser til det. */
export interface Utsagnsnavn {
  id: string;
  sak_id: string;
  /** V1 eller F1, som i brevet, eller `null` for et avslag. */
  navn: string | null;
  beloep: number | null;
}

/** Kravet eller kravposten et utsagn i endringsordren svarer på. */
export interface Kravhenvisning {
  sak_id: string;
  spor: 'vederlag' | 'frist';
  saerskilt?: 'produktivitet';
  /** Kravposten: P1 og beskrivelsen. `null` for fristkravet og den særskilte vederlagsjusteringen. */
  betegnelse: string | null;
  beskrivelse: string | null;
}

interface Utsagnsrad {
  id: string;
  svarer_paa: Kravhenvisning[];
  erstatter: Utsagnsnavn[];
  /** Tomt når utsagnet ikke er erstattet. */
  erstattet_av: Utsagnsnavn[];
  /** KOE-en som bestrider utsagnet, til en ny endringsordre har gjort bestridelsen opp. */
  bestridt_i: string | null;
}

/** Raden for en post om vederlag, også i arket «Poster» i Excel-fila (U-16, U-20). */
export interface Vederlagspostrad extends Utsagnsrad {
  navn: string;
  omtale: string | null;
  oppgjoersform: Oppgjoersform;
  justert: boolean;
  /** Under 0 for et fradrag med beløp. */
  beloep: number | null;
  fradrag: boolean;
  /** Overslaget i brevet, en opplysning som ikke er med i summene (EO-U49 punkt 24). */
  overslag: number | null;
  /** Det posten teller i summen av endringsordrene: 0 når den er erstattet eller uten beløp. */
  telles: number;
  /**
   * Tillegget for gruppen av utsagn som erstatter (EO-U61), ved den siste posten i gruppen, og
   * `null` ved de andre. `beloep` er `null` når tillegget ikke kan regnes.
   */
  tillegg: { beloep: number | null; erstattet: Utsagnsnavn[] } | null;
}

export interface Fristpostrad extends Utsagnsrad {
  navn: string;
  omtale: string | null;
  /** Dagene per frist, som ikke legges sammen (MM-U45 punkt 7). */
  frister: Fristdager[];
}

/** Raden for en endringsordre. */
export interface Endringsordrerad {
  sak_id: string;
  sakstittel: string | null;
  gruppe: Rapportgruppe;
  dato: string;
  omfatter: string[];
  /** Summen av postene om vederlag med beløp i brevet, eller `null` når ingen har beløp. */
  i_brevet: number | null;
  /** Summen av dem som ikke er erstattet (EO-U64). */
  telles: number;
  gir_fristforlengelse: boolean;
  poster: Vederlagspostrad[];
  fristposter: Fristpostrad[];
  avslag: Utsagnsrad[];
}

/** Summene og antallene for prosjektet eller en gruppe. Ingen sum av svarene, enighetene eller dagene. */
export interface Rapportsummer {
  saker: { krav: number; endringsordrer: number };
  /** Vederlaget krevd utenfor endringsordrene. `bestrider` er KOE-ene som bestrider et utsagn om vederlag. */
  krevd: {
    sum: number;
    krav: number;
    uten_beloep: number;
    kravposter_uten_beloep: number;
    varslet: number;
    bestrider: number;
  };
  /** `overslag` er summen av overslagene i postene uten beløp, og antallet poster den gjelder. */
  i_endringsordrer: {
    sum: number;
    poster: number;
    endringsordrer: number;
    uten_beloep: number;
    overslag: { sum: number; poster: number };
    fradrag_uten_beloep: number;
  };
  /** Differansene, som ikke legges til de andre summene (EO-U59 regel 4). */
  uenighet: { sum: number; regnet: number; kan_ikke_regnes: number };
  frist: { krav: number; varslet: number; bestrider: number; endringsordrer: number };
}

export interface Rapporten {
  /** Datoen rapporten er regnet for, `ÅÅÅÅ-MM-DD`. */
  dato: string;
  hele_prosjektet: Rapportsummer;
  gruppene: { gruppe: Rapportgruppe; summer: Rapportsummer }[];
  koene: Koerad[];
  endringsordrene: Endringsordrerad[];
  /** Sakene kjernen ikke forstår: uten tall, og ikke med i summene (S-5 A, MM-U45 punkt 11). */
  ikke_forstaatt: { sak_id: string; sakstittel: string | null }[];
}

const kroner = (oere: bigint | null): number | null => (oere === null ? null : tilTall(oere));

const sumKroner = (beloepene: readonly number[]): number =>
  tilTall(beloepene.reduce((sum, b) => sum + beloep(b)!, NULL_OERE));

const dagerMellom = (fra: string, til: string): number =>
  Math.round((Date.parse(til) - Date.parse(fra)) / 86_400_000);

/** Kravet i sporet uten registrert svar, med datoen og dagene til `dato`. */
function utenSvar(u: Utledning, spor: Spor, dato: string): UtenSvar | null {
  const krav = u.spor[spor].gjeldendeKrav;
  if (!krav || !venterPaaSvar(u, spor)) return null;
  const gjelder = datoenSomGjelder(u, krav);
  const oppgitt =
    u.sammeKorrespondanse.find((s) => [s.dokument, ...s.ogsaa].includes(krav.dokument))?.datoer ??
    [];
  const andre = oppgitt.filter((d) => d.dokument !== krav.dokument && d.sendt !== gjelder);
  const egen = oppgitt.find((d) => d.dokument === krav.dokument);
  return {
    sendt: [
      { dato: gjelder, oppgitt_av: andre.length ? (egen?.oppgittAv ?? null) : null },
      ...andre.map((d) => ({ dato: d.sendt, oppgitt_av: d.oppgittAv })),
    ],
    dager: gjelder === null ? null : dagerMellom(gjelder, dato),
  };
}

const differanserad = (d: Differansen): Differanserad => ({
  bestridt: d.bestridt,
  krevd: kroner(d.krevd),
  i_endringsordren: kroner(d.iEndringsordren),
  differanse: kroner(d.beloep),
});

/** En endringsordre med brevet, lest for radene. */
interface Endringsordrebrev {
  sak: SakITellingen;
  dato: string;
  omfatter: string[];
  utsagn: Map<string, UtsagnIEndringsordren>;
}

function lesEndringsordre(sak: SakITellingen): Endringsordrebrev | null {
  const brevet = endringsordrebrevet(sak.lest);
  const forst = brevet?.utsagn[0];
  if (!brevet || forst?.art !== 'endringsordre') return null;
  return {
    sak,
    dato: registrertDato(brevet),
    omfatter: forst.omfatter,
    utsagn: utsagneneIEndringsordren(brevet),
  };
}

/** Navnet på utsagnene i brevet med endringsordren, etter ID-en: V1 og F1 (EO-U49 punkt 21). */
function navneneIBrevet(eo: Endringsordrebrev): Map<string, Utsagnsnavn> {
  const nummer = { vederlag: 0, frist: 0 };
  return new Map(
    [...eo.utsagn.values()].map((x) => [
      x.id,
      {
        id: x.id,
        sak_id: eo.sak.sakId,
        navn: x.art === 'post' ? ENDRINGSORDRENS_ORD.poster.navn(x.spor, ++nummer[x.spor]) : null,
        beloep: x.art === 'post' && x.spor === 'vederlag' ? (x.beloep ?? null) : null,
      },
    ])
  );
}

/** Kravene og kravpostene i KOE-ene, etter nøkkelen utsagnene i en endringsordre viser til dem med. */
function kravhenvisningene(koene: readonly SakITellingen[]): Map<string, Kravhenvisning> {
  return new Map(
    koene.flatMap(({ sakId, u }) => {
      const krav = u.spor.vederlag.gjeldendeKrav;
      const kravposter = krav ? innholdIVederlaget(krav).kravposter : [];
      return gjeldendeKravene(u).map((k): [string, Kravhenvisning] => [
        k.gjelder,
        {
          sak_id: sakId,
          spor: k.spor,
          ...(k.saerskilt ? { saerskilt: k.saerskilt } : {}),
          betegnelse: k.betegnelse ?? null,
          beskrivelse: kravposter.find((p) => p.id === k.gjelder)?.beskrivelse ?? null,
        },
      ]);
    })
  );
}

/** S-3 B og T-1 A: forholdet KOE-ene endringsordren omfatter har felles, ellers `flere_forhold`. */
function gruppenFor(
  omfatter: readonly string[],
  koerader: ReadonlyMap<string, Koerad>
): Rapportgruppe {
  if (!omfatter.length) return 'uten_krav';
  const [forst, ...andre] = new Set(omfatter.map((id) => koerader.get(id)?.gruppe ?? null));
  return andre.length || forst === null ? 'flere_forhold' : forst;
}

function koerad(
  sak: SakITellingen,
  telt: KoenITellingen,
  dato: string,
  navn: ReadonlyMap<string, Utsagnsnavn>,
  endringsordrene: ReadonlyMap<string, Endringsordrebrev>
): Koerad {
  const { u } = sak;
  const linja = sakslinjen(u);
  const inngaarI = u.inngaarIEndringsordre?.sak;
  return {
    sak_id: sak.sakId,
    sakstittel: linja.sakstittel,
    gruppe: linja.hovedkategori as Hovedkategori | null,
    underkategori: linja.underkategori,
    siste_brev: linja.siste_brev,
    forhold: { ...forholdetIRapporten(u), uten_svar: utenSvar(u, 'forhold', dato) },
    vederlag: {
      stilling: telt.vederlag,
      ...vederlagetIRapporten(u, enighetene(u, 'vederlag')),
      uten_svar: utenSvar(u, 'vederlag', dato),
    },
    frist: {
      stilling: telt.frist,
      ...fristenIRapporten(u, enighetene(u, 'frist')),
      uten_svar: utenSvar(u, 'frist', dato),
    },
    inngaar_i: inngaarI
      ? { sak_id: inngaarI, dato: endringsordrene.get(inngaarI)?.dato ?? null }
      : null,
    bestrider: telt.bestridelse && {
      utsagn: telt.bestridelse.bestridt.flatMap((id) => navn.get(id) ?? []),
      differansene: telt.bestridelse.differansene.map(differanserad),
    },
  };
}

/** Summene for KOE-ene og endringsordrene i `koene` og `endringsordrene`, med radene deres. */
function rapportsummene(
  koene: readonly KoenITellingen[],
  endringsordrene: readonly { telt: EndringsordrenITellingen; rad: Endringsordrerad }[]
): Rapportsummer {
  const s = summene(
    koene,
    endringsordrene.map((e) => e.telt)
  );
  const overslagene = endringsordrene.flatMap(({ rad }) =>
    rad.poster.flatMap((p) =>
      p.beloep === null && p.overslag !== null && !p.erstattet_av.length ? [p.overslag] : []
    )
  );
  return {
    saker: { krav: koene.length, endringsordrer: endringsordrene.length },
    krevd: {
      sum: tilTall(s.summenAvKravene),
      krav: s.kravMedBeloep,
      uten_beloep: s.kravUtenBeloep,
      kravposter_uten_beloep: s.kravposterUtenBeloep,
      varslet: s.varsler.vederlag,
      bestrider: koene.filter((k) => k.bestridelse?.differansene.length).length,
    },
    i_endringsordrer: {
      sum: tilTall(s.summenAvEndringsordrene),
      poster: s.posterMedBeloep,
      endringsordrer: endringsordrene.filter((e) => e.telt.postene.medBeloep.length).length,
      uten_beloep: s.posterUtenBeloep,
      overslag: { sum: sumKroner(overslagene), poster: overslagene.length },
      fradrag_uten_beloep: s.fradragUtenBeloep,
    },
    uenighet: {
      sum: tilTall(s.uenigheten.sum),
      regnet: s.uenigheten.regnet,
      kan_ikke_regnes: s.uenigheten.kanIkkeRegnes,
    },
    frist: {
      krav: s.fristen.krav,
      varslet: s.varsler.frist,
      bestrider: s.fristen.bestrider,
      endringsordrer: s.fristen.endringsordrer,
    },
  };
}

/** Det radene for endringsordrene slår opp på tvers av sakene i prosjektet. */
interface Oppslag {
  navn: ReadonlyMap<string, Utsagnsnavn>;
  utsagn: ReadonlyMap<string, UtsagnIEndringsordren>;
  kravene: ReadonlyMap<string, Kravhenvisning>;
  /** KOE-en som bestrider utsagnet nå. */
  bestridtI: ReadonlyMap<string, string>;
  koene: readonly SakITellingen[];
}

/** Tilleggene i endringsordren (EO-U61), med det KOE-ene den omfatter bestred, lest av journalen. */
function tilleggeneI(eo: Endringsordrebrev, { utsagn, koene }: Oppslag) {
  const bestridt = new Map(
    koene.flatMap(({ u }) =>
      u.inngaarIEndringsordre?.sak === eo.sak.sakId
        ? gjortOpp(u).flatMap(({ id }) => {
            const x = utsagn.get(id);
            return x
              ? [[id, { utsagn: x, kravene: gjeldendeKravene(u).map((k) => k.gjelder) }] as const]
              : [];
          })
        : []
    )
  );
  return tilleggeneIEndringsordren([...eo.utsagn.values()], bestridt);
}

function endringsordrerad(
  eo: Endringsordrebrev,
  telt: EndringsordrenITellingen,
  oppslag: Oppslag,
  koerader: ReadonlyMap<string, Koerad>
): Endringsordrerad {
  const { navn, kravene, bestridtI } = oppslag;
  const navnene = (ider: readonly string[] = []) => ider.flatMap((id) => navn.get(id) ?? []);
  const rad = (x: UtsagnIEndringsordren): Utsagnsrad => ({
    id: x.id,
    svarer_paa: [x.gjelder].flat().flatMap((id) => kravene.get(id) ?? []),
    erstatter: navnene(x.erstatter),
    erstattet_av: navnene(telt.erstattetAv[x.id]),
    bestridt_i: bestridtI.get(x.id) ?? null,
  });
  const tilleggene = tilleggeneI(eo, oppslag);
  const poster: Vederlagspostrad[] = [];
  const fristposter: Fristpostrad[] = [];
  const avslag: Utsagnsrad[] = [];
  [...eo.utsagn.values()].forEach((x, i) => {
    if (x.art === 'avslag') {
      avslag.push(rad(x));
      return;
    }
    const felles = { ...rad(x), navn: navn.get(x.id)!.navn!, omtale: x.omtale ?? null };
    if (x.spor === 'frist') {
      fristposter.push({
        ...felles,
        frister: x.frister.map((f) => ({ betegnelse: betegnelsen(f), dager: f.dager })),
      });
      return;
    }
    const tillegg = tilleggene.get(i);
    poster.push({
      ...felles,
      oppgjoersform: x.oppgjoersform,
      justert: x.justert ?? false,
      beloep: x.beloep ?? null,
      fradrag: erFradrag(x),
      overslag: x.overslag ?? null,
      telles: telt.postene.medBeloep.includes(x.id) ? x.beloep! : 0,
      tillegg: tillegg
        ? { beloep: kroner(tillegg.tillegg), erstattet: navnene(tillegg.erstattet) }
        : null,
    });
  });
  const medBeloep = poster.flatMap((p) => (p.beloep === null ? [] : [p.beloep]));
  return {
    sak_id: eo.sak.sakId,
    sakstittel: sakstittelen(eo.sak.lest),
    gruppe: gruppenFor(eo.omfatter, koerader),
    dato: eo.dato,
    omfatter: eo.omfatter,
    i_brevet: medBeloep.length ? sumKroner(medBeloep) : null,
    telles: tilTall(telt.telles),
    gir_fristforlengelse: telt.girFristforlengelse,
    poster,
    fristposter,
    avslag,
  };
}

/**
 * Rapporten for sakene i prosjektet, regnet for `dato` (`ÅÅÅÅ-MM-DD`). Radene står i rekkefølgen
 * sakene kommer i.
 */
export function rapporten(saker: readonly SakITellingen[], dato: string): Rapporten {
  const telt = telling(saker);
  const sakene = new Map(saker.map((s) => [s.sakId, s]));
  const eoene = new Map(
    telt.endringsordrene.map((e) => [e.sak, lesEndringsordre(sakene.get(e.sak)!)!])
  );
  const navn = new Map([...eoene.values()].flatMap((e) => [...navneneIBrevet(e)]));
  const koene = telt.koene.map((k) => sakene.get(k.sak)!);
  const koerader = new Map(
    telt.koene.map((k) => [k.sak, koerad(sakene.get(k.sak)!, k, dato, navn, eoene)])
  );
  const oppslag: Oppslag = {
    navn,
    utsagn: new Map([...eoene.values()].flatMap((e) => [...e.utsagn])),
    kravene: kravhenvisningene(koene),
    bestridtI: new Map(
      telt.koene.flatMap((k) => (k.bestridelse?.bestridt ?? []).map((id) => [id, k.sak] as const))
    ),
    koene,
  };
  const endringsordrene = telt.endringsordrene.map((e) => ({
    telt: e,
    rad: endringsordrerad(eoene.get(e.sak)!, e, oppslag, koerader),
  }));
  return {
    dato,
    hele_prosjektet: rapportsummene(telt.koene, endringsordrene),
    gruppene: RAPPORTGRUPPER.map((gruppe) => ({
      gruppe,
      summer: rapportsummene(
        telt.koene.filter((k) => koerader.get(k.sak)!.gruppe === gruppe),
        endringsordrene.filter((e) => e.rad.gruppe === gruppe)
      ),
    })),
    koene: [...koerader.values()],
    endringsordrene: endringsordrene.map((e) => e.rad),
    ikke_forstaatt: saker
      .filter((s) => !s.u.forstaatt)
      .map((s) => ({ sak_id: s.sakId, sakstittel: sakstittelen(s.lest) })),
  };
}
