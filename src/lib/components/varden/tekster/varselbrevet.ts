import type { Brevref } from '../lesing';
import {
  KORTBREV,
  SAKEN_ER,
  type Lukning,
  VARSELNAVN,
  brevref,
  brevrefMedDatoen,
  brevrefMedDatoenStor,
} from './felles';
import { dato, haerdet, oppramset } from './format';
import type { Kravvarselhjemmel, Vederlagsvarselhjemmel } from '#kjerne/typer.ts';
import { VARSELVALGET, hvorOgsaaVarslet, hvorVarslet } from './varselvalget';

/** Et varsel med datoen totalentreprenøren oppgir, og brevet eller dokumentet det står i. */
export interface Varselref {
  brev: Brevref;
  dato: string;
}

const varselet = (v: Varselref) => brevrefMedDatoen(v.brev, v.dato);

/** Det svaret gjelder når varselet er byttet eller datoen er rettet etter det. */
const DET_GAMLE = {
  varselet: 'det gamle varselet',
  datoen: 'den gamle datoen',
  begge: 'det gamle varselet og den gamle datoen',
};
export type DetGamle = keyof typeof DET_GAMLE;

const medFlere = (antall: number, hjelp: string) =>
  [VARSELVALGET.flere(antall), hjelp].filter(Boolean).join(' ');

/** Varselet totalentreprenøren kan vise til i et kort brev etter kravet. */
const HENVISNINGEN = {
  frist: { hjemmel: '33.4', navn: 'Fristforlengelsen' },
  vederlag: { hjemmel: '34.1.2', navn: 'Vederlagsjusteringen' },
} as const;
type Kravspor = keyof typeof HENVISNINGEN;

/** Det korte brevet der totalentreprenøren bytter varselet eller retter datoen for det (VS-U146 punkt 11). */
export const VARSELBREVET = haerdet({
  /** Hva svaret gjelder etterpå. `kanGodtas` når totalentreprenøren kan godta svaret nå. */
  svaretGjelder: (svar: Brevref, gammelt: DetGamle, kanGodtas: boolean) =>
    `Svaret i ${brevref(svar)} gjelder ${DET_GAMLE[gammelt]} til byggherren har svart på nytt.${kanGodtas ? ' Totalentreprenøren kan fortsatt godta svaret.' : ''}`,
  /** Under handlingen i «Det du kan gjøre nå». */
  gjelder: (v: Varselref) => `Gjelder varselet i ${varselet(v)}.`,
  /** Som `gjelder`, for et varsel kravet bygger på. */
  gjelderEtter: (hjemmel: Kravvarselhjemmel, v: Varselref) =>
    `Gjelder varselet etter punkt ${hjemmel} i ${varselet(v)}.`,
  /** Handlingen for et varsel i kravet. Kravet kan bygge på flere, også i samme dokument. */
  rettDatoen: (hjemmel: Kravvarselhjemmel, gjelder: string | null, v: Varselref) =>
    `Rett datoen for varselet etter punkt ${hjemmel}${hjemmel === '33.4' ? ` i ${varselet(v)}` : gjelder ? ` om «${gjelder}»` : ''}`,
  /** En kravpost kan bygge på varsler etter flere bestemmelser. */
  bytt: (hjemmel: Vederlagsvarselhjemmel, poster: string[]) =>
    `Bytt varselet etter punkt ${hjemmel} for ${oppramset(poster)}`,
  paaberopelsen: 'Påberopelsen',
  kravet: 'Kravet',
  varselet: 'Varselet',
  navnet: (hjemmel: Kravvarselhjemmel, gjelder: string | null) =>
    `${VARSELNAVN[hjemmel]} (punkt ${hjemmel})${gjelder ? `: ${gjelder}` : ''}`,
  staarI: 'Varselet står i',
  brevet: (v: Varselref) => brevrefMedDatoenStor(v.brev, v.dato),
});

export const VARSELBYTTE = haerdet({
  ...KORTBREV,
  utfallet: 'Byttet endrer ikke utfallet, og påberopelsen sendes ikke på nytt.',
  hjelp: (paaberopelsen: Varselref, antall: number) =>
    medFlere(
      antall,
      `Varselet må være sendt senest samme dag som påberopelsen, ${dato(paaberopelsen.dato)}.`
    ),
  ingen:
    'Saken har ingen andre varsler som er sendt senest samme dag som påberopelsen. Står varselet i et dokument, må du legge til dokumentet i saken først.',
  forklaringHjelp: 'Forklaringen står i brevet under byttet.',
  forkastTekst:
    'Valget og forklaringen du har skrevet i utkastet, slettes. Det kan ikke gjøres om.',
  endret: 'Ett eller flere av varslene du valgte, kan ikke lenger brukes for påberopelsen.',
  velgPaaNytt: 'Velg varslene på nytt',
  panel: 'Hovedlinjene i byttet',
  panelTom: 'Velg ett eller flere varsler, så står byttet her.',
  linjeNy: (v: Varselref) => `Nytt varsel: ${varselet(v)}`,
  linjeTidligere: (v: Varselref) => `Tidligere varsel: ${varselet(v)}`,
  linjeForklaring: 'Forklaringen din står under byttet',
  sendTekst: 'Send byttet til byggherren',
  kvittering: (varsler: Varselref[]) =>
    `Byttet er sendt til byggherren. ${varsler.length > 1 ? 'De nye varslene' : 'Det nye varselet'} står i ${oppramset(varsler.map(varselet))}.`,
});

/** Byttet av et varsel kravposter i vederlagskravet bygger på. */
export const VARSELBYTTE_I_KRAVET = haerdet({
  ...VARSELBYTTE,
  utfallet: 'Byttet endrer ikke utfallet, og kravet sendes ikke på nytt.',
  poster: 'Hvilke kravposter gjelder byttet?',
  endret: 'Ett eller flere av varslene du valgte, kan ikke lenger brukes for disse kravpostene.',
  manglerPost: 'Velg minst én kravpost.',
  spoersmaal: hvorVarslet,
  hjelp: (kravet: Varselref, antall: number) =>
    medFlere(antall, `Varselet må være sendt senest samme dag som kravet, ${dato(kravet.dato)}.`),
  ingen: (poster: string[]) =>
    `Saken har ingen andre varsler du kan vise til for ${oppramset(poster)}. Varselet må være sendt senest samme dag som kravet. Står varselet i et dokument, må du legge til dokumentet i saken først.`,
});

/** Det korte brevet som viser til varsler kravet også bygger på (VS-U163 punkt 2, VS-U164). */
export const VARSELHENVISNING = haerdet({
  ...KORTBREV,
  visTilFrist: 'Vis til et varsel etter punkt 33.4',
  utfallet: 'Henvisningen endrer ikke utfallet, og kravet sendes ikke på nytt.',
  spoersmaal: (spor: Kravspor) => hvorOgsaaVarslet(HENVISNINGEN[spor].hjemmel),
  hjelp: VARSELBYTTE_I_KRAVET.hjelp,
  mangler: VARSELVALGET.mangler,
  ingen:
    'Saken har ingen andre varsler du kan vise til. Varselet må være sendt senest samme dag som kravet. Står varselet i et dokument, må du legge til dokumentet i saken først.',
  forklaringHjelp: 'Forklaringen står i brevet under henvisningen.',
  forkastTekst: VARSELBYTTE.forkastTekst,
  panel: 'Hovedlinjene i brevet',
  panelTom: 'Velg varselet, så står henvisningen her.',
  linje: (spor: Kravspor, v: Varselref) =>
    `${HENVISNINGEN[spor].navn} er også varslet i ${varselet(v)}`,
  linjeForklaring: 'Forklaringen din står under henvisningen',
  sendTekst: 'Send henvisningen til byggherren',
  kvittering: (varslene: Varselref[]) =>
    `Henvisningen er sendt til byggherren. ${varslene.length > 1 ? 'Varslene' : 'Varselet'} står i ${oppramset(varslene.map(varselet))}.`,
});

export const VARSELRETTING = haerdet({
  ...KORTBREV,
  utfallet: (lukning: Lukning | null) =>
    `${lukning ? `${SAKEN_ER[lukning]} ` : ''}Rettingen endrer ikke utfallet, og påberopelsen sendes ikke på nytt.`,
  oppgitt: 'Oppgitt dato',
  dato,
  nyDato: 'Ny dato for når varselet ble sendt',
  datoHjelp: 'Datoen kan ikke være etter dagen påberopelsen ble sendt.',
  skrivDatoen: 'Skriv datoen varselet ble sendt.',
  uendret: (d: string) =>
    `Totalentreprenøren har alt oppgitt ${dato(d)}. Skriv datoen varselet ble sendt.`,
  etterPaaberopelsen: (paaberopelsen: Varselref) =>
    `Datoen er etter påberopelsen i ${varselet(paaberopelsen)}. Skriv en dato fram til den dagen.`,
  forklaringHjelp: 'Forklaringen står i brevet under den nye datoen.',
  forkastTekst:
    'Datoen og forklaringen du har skrevet i utkastet, slettes. Det kan ikke gjøres om.',
  panel: 'Hovedlinjene i rettingen',
  panelTom: 'Skriv den nye datoen, så står rettingen her.',
  linjeNy: (d: string) => `Ny dato for når varselet ble sendt: ${dato(d)}`,
  linjeTidligere: (d: string) => `Tidligere oppgitt ${dato(d)}`,
  linjeForklaring: 'Forklaringen din står under den nye datoen',
  iTidslinja: 'Varselet sendt',
  sendTekst: 'Send rettingen til byggherren',
  kvittering: (d: string, lukket: boolean) =>
    `Rettingen er sendt til byggherren. Det står nå i saken at varselet ble sendt ${dato(d)}.${lukket ? ' Utfallet er det samme.' : ''}`,
});

/** Rettingen av datoen for et varsel kravet bygger på. */
export const VARSELRETTING_I_KRAVET = haerdet({
  ...VARSELRETTING,
  utfallet: (lukning: Lukning | null) =>
    `${lukning ? `${SAKEN_ER[lukning]} ` : ''}Rettingen endrer ikke utfallet, og kravet sendes ikke på nytt.`,
  datoHjelp: 'Datoen kan ikke være etter dagen kravet ble sendt.',
  etterPaaberopelsen: (kravet: Varselref) =>
    `Datoen er etter kravet i ${varselet(kravet)}. Skriv en dato fram til den dagen.`,
});

/** Merket ved svaret når varselet er byttet eller datoen rettet etter det (VS-U146 punkt 11). */
export const VARSELENDRINGEN = haerdet({
  byttet: (fra: Varselref[], til: Varselref[]) =>
    fra.length
      ? `Etter svaret har totalentreprenøren byttet varselet fra ${oppramset(fra.map(varselet))} til ${oppramset(til.map(varselet))}.`
      : `Etter svaret har totalentreprenøren også vist til ${oppramset(til.map(varselet))} som varsel.`,
  rettet: (fra: string, til: string) =>
    `Etter svaret har totalentreprenøren rettet datoen for varselet fra ${dato(fra)} til ${dato(til)}.`,
  gjelder: (gammelt: DetGamle, lukket: boolean) =>
    `Svaret gjelder ${DET_GAMLE[gammelt]}${lukket ? '' : ' til byggherren har svart på nytt'}.`,
  /** Leddene i datolinja ved svaret, som «oppdatert i brev 5». */
  byttetI: 'varselet byttet i ',
  rettetI: 'datoen for varselet rettet i ',
});
