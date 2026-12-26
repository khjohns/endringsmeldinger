/**
 * Radene og summene i rapporten for prosjektet (#3098, BF-53). Tallene kommer fra telleregelen
 * (`telling.ts`), så rapporten og Excel-fila viser de samme. Feltnavnene er en kontrakt med klienten.
 * Beløp er i kroner, og et ukjent beløp er `null` og ikke 0 (MM-U45 punkt 2). Serveren legger til
 * koden og opprettelsesdatoen, som leses av lagringen. Ingen regel leser radene (B-10, B-20);
 * arkitekturtesten håndhever det.
 */

import { datoenDetBleSendt } from './dagene.ts';
import { registrertDato, sakstittelen } from '../format/leser.ts';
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
import {
  endringsordrebrevet,
  erstatter,
  gjeldendeKravene,
  postensNavn,
  utsagneneIEndringsordren,
  type UtsagnIEndringsordren,
} from './endringsordre.ts';
import { venterPaaSvar } from './predikater.ts';
import { kjedene, type Kjede } from './kjedene.ts';
import {
  kroner,
  summene,
  telling,
  type Differansen,
  type EndringsordrenITellingen,
  type KoenITellingen,
  type SakITellingen,
  type Stilling,
} from './telling.ts';
import { erFradrag } from './oppgjoeret.ts';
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
  /** Postene som står bak det bestridte. */
  staar: Utsagnsnavn[];
  /** Det totalentreprenøren krever at postene skal bli. */
  etter_kravet: number | null;
  kravet_har_beloep: boolean;
  i_endringsordren: number | null;
  /** 0 når partene er enige om svaret på kravet (EO-U74). */
  differanse: number | null;
  enige: boolean;
}

/** Raden for en KOE. */
export interface Koerad {
  sak_id: string;
  sakstittel: string | null;
  /** `null` når totalentreprenøren ikke har sendt noen påberopelse. Saken er da ikke med i summene. */
  gruppe: Hovedkategori | null;
  underkategori: string | null;
  /**
   * MM-U22. Den sier at påberopelsen er trukket eller avslaget godtatt også når saken ikke har noe
   * krav, og `stilling` er `ikke_krevd` (U-8 i BF-53, MM-U45 punkt 8).
   */
  saksbetegnelse: Sakslinje['saksbetegnelse'];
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

export interface Utsagnsrad {
  id: string;
  svarer_paa: Kravhenvisning[];
  erstatter: Utsagnsnavn[];
  /** Tomt når utsagnet ikke er erstattet. */
  erstattet_av: Utsagnsnavn[];
  /** KOE-en som bestrider utsagnet, til en ny endringsordre har gjort bestridelsen opp. */
  bestridt_i: string | null;
}

/**
 * Tillegget for gruppen av poster som erstatter (EO-U61). Det står ved den siste posten i gruppen.
 * `beloep` er `null` når tillegget ikke kan regnes.
 */
export interface Tillegget {
  beloep: number | null;
  erstattet: Utsagnsnavn[];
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
  /** `null` når tillegget står ved en annen post, eller posten ikke erstatter noe. */
  tillegg: Tillegget | null;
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
  /** Kjedene etter U-18 i BF-53. En sak kan stå i flere. */
  kjedene: Kjede[];
  /** Sakene kjernen ikke forstår: uten tall, og ikke med i summene (S-5 A, MM-U45 punkt 11). */
  ikke_forstaatt: { sak_id: string; sakstittel: string | null }[];
}

const dagerMellom = (fra: string, til: string): number =>
  Math.round((Date.parse(til) - Date.parse(fra)) / 86_400_000);

/** Kravet i sporet uten registrert svar, med datoen og dagene til `dato`. */
function utenSvar(u: Utledning, spor: Spor, dato: string): UtenSvar | null {
  const krav = u.spor[spor].gjeldendeKrav;
  if (!krav || !venterPaaSvar(u, spor)) return null;
  const gjelder = datoenDetBleSendt(u, krav);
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

const differanserad = (d: Differansen, navn: ReadonlyMap<string, Utsagnsnavn>): Differanserad => ({
  bestridt: d.bestridt,
  staar: d.staar.flatMap((id) => navn.get(id) ?? []),
  etter_kravet: kroner(d.etterKravet),
  kravet_har_beloep: d.kravetHarBeloep,
  i_endringsordren: kroner(d.iEndringsordren),
  differanse: kroner(d.beloep),
  enige: d.enige,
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
  return new Map(
    [...eo.utsagn.values()].map((x) => [
      x.id,
      {
        id: x.id,
        sak_id: eo.sak.sakId,
        navn: x.art === 'post' ? postensNavn(eo.utsagn.values(), x) : null,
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
    saksbetegnelse: linja.saksbetegnelse,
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
      differansene: telt.bestridelse.differansene.map((d) => differanserad(d, navn)),
    },
  };
}

/** Summene for KOE-ene og endringsordrene i kroner. */
function rapportsummene(
  koene: readonly KoenITellingen[],
  endringsordrene: readonly EndringsordrenITellingen[]
): Rapportsummer {
  const s = summene(koene, endringsordrene);
  return {
    saker: { krav: koene.length, endringsordrer: endringsordrene.length },
    krevd: {
      sum: tilTall(s.summenAvKravene),
      krav: s.kravMedBeloep,
      uten_beloep: s.kravUtenBeloep,
      kravposter_uten_beloep: s.kravposterUtenBeloep,
      varslet: s.varsler.vederlag,
      bestrider: s.uenigheten.bestrider,
    },
    i_endringsordrer: {
      sum: tilTall(s.summenAvEndringsordrene),
      poster: s.posterMedBeloep,
      endringsordrer: s.endringsordrerMedBeloep,
      uten_beloep: s.posterUtenBeloep,
      overslag: { sum: tilTall(s.overslagene.sum), poster: s.overslagene.poster },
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
  kravene: ReadonlyMap<string, Kravhenvisning>;
  /** KOE-en som bestrider utsagnet nå. */
  bestridtI: ReadonlyMap<string, string>;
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
    erstatter: navnene(erstatter(x)),
    erstattet_av: navnene(telt.erstattetAv[x.id]),
    bestridt_i: bestridtI.get(x.id) ?? null,
  });
  const tillegget = (id: string): Tillegget | null => {
    const t = telt.tilleggene.get(id);
    return t ? { beloep: kroner(t.tillegg), erstattet: navnene(t.erstattet) } : null;
  };
  const poster: Vederlagspostrad[] = [];
  const fristposter: Fristpostrad[] = [];
  const avslag: Utsagnsrad[] = [];
  for (const x of eo.utsagn.values()) {
    if (x.art === 'avslag') {
      avslag.push(rad(x));
      continue;
    }
    const felles = { ...rad(x), navn: navn.get(x.id)!.navn!, omtale: x.omtale ?? null };
    if (x.spor === 'frist') {
      fristposter.push({
        ...felles,
        frister: x.frister.map((f) => ({ betegnelse: betegnelsen(f), dager: f.dager })),
      });
      continue;
    }
    poster.push({
      ...felles,
      oppgjoersform: x.oppgjoersform,
      justert: x.justert ?? false,
      beloep: x.beloep ?? null,
      fradrag: erFradrag(x),
      overslag: x.overslag ?? null,
      telles: telt.postene.medBeloep.includes(x.id) ? x.beloep! : 0,
      tillegg: tillegget(x.id),
    });
  }
  const medBeloep = poster.flatMap((p) => (p.beloep === null ? [] : [p.beloep]));
  return {
    sak_id: eo.sak.sakId,
    sakstittel: sakstittelen(eo.sak.lest),
    gruppe: gruppenFor(eo.omfatter, koerader),
    dato: eo.dato,
    omfatter: eo.omfatter,
    i_brevet: medBeloep.length
      ? tilTall(medBeloep.reduce((sum, b) => sum + beloep(b)!, NULL_OERE))
      : null,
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
  const koerader = new Map(
    telt.koene.map((k) => [k.sak, koerad(sakene.get(k.sak)!, k, dato, navn, eoene)])
  );
  const oppslag: Oppslag = {
    navn,
    kravene: kravhenvisningene(telt.koene.map((k) => sakene.get(k.sak)!)),
    bestridtI: new Map(
      telt.koene.flatMap((k) => (k.bestridelse?.bestridt ?? []).map((id) => [id, k.sak] as const))
    ),
  };
  const endringsordrerader = new Map(
    telt.endringsordrene.map((e) => [
      e.sak,
      endringsordrerad(eoene.get(e.sak)!, e, oppslag, koerader),
    ])
  );
  // KT-U12 punkt 4: en topic er ikke et krav, så saken er ikke med før påberopelsen er sendt.
  const paaberopte = telt.koene.filter((k) => koerader.get(k.sak)!.gruppe !== null);
  return {
    dato,
    hele_prosjektet: rapportsummene(paaberopte, telt.endringsordrene),
    gruppene: RAPPORTGRUPPER.map((gruppe) => ({
      gruppe,
      summer: rapportsummene(
        telt.koene.filter((k) => koerader.get(k.sak)!.gruppe === gruppe),
        telt.endringsordrene.filter((e) => endringsordrerader.get(e.sak)!.gruppe === gruppe)
      ),
    })),
    koene: [...koerader.values()],
    endringsordrene: [...endringsordrerader.values()],
    kjedene: kjedene({
      koene: new Map(telt.koene.map((k) => [k.sak, sakene.get(k.sak)!])),
      utsagn: new Map([...eoene.values()].flatMap((e) => [...e.utsagn])),
      navn,
      kravene: oppslag.kravene,
      koerader,
      datoer: new Map([...eoene].map(([sakId, e]) => [sakId, e.dato])),
      tilleggene: new Map(telt.endringsordrene.flatMap((e) => [...e.tilleggene])),
    }),
    ikke_forstaatt: saker
      .filter((s) => !s.u.forstaatt)
      .map((s) => ({ sak_id: s.sakId, sakstittel: sakstittelen(s.lest) })),
  };
}
