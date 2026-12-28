import type { Brevref } from '../lesing';
import { KORTBREV, VARSELNAVN, brevref, brevrefMedDatoen, brevrefMedDatoenStor } from './felles';
import { dato, haerdet, oppramset } from './format';
import type { Vederlagsvarselhjemmel } from '#kjerne/typer.ts';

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

const LUKKET = 'Saken står lukket.';

/** Det korte brevet der totalentreprenøren bytter varselet eller retter datoen for det (VS-U146 punkt 11). */
export const VARSELBREVET = haerdet({
  /** Hva svaret gjelder etterpå. `kanGodtas` når totalentreprenøren kan godta svaret nå. */
  svaretGjelder: (svar: Brevref, gammelt: DetGamle, kanGodtas: boolean) =>
    `Svaret i ${brevref(svar)} gjelder ${DET_GAMLE[gammelt]} til byggherren har svart på nytt.${kanGodtas ? ' Totalentreprenøren kan fortsatt godta svaret.' : ''}`,
  /** Under handlingen i «Det du kan gjøre nå». */
  gjelder: (v: Varselref) => `Gjelder varselet i ${varselet(v)}.`,
  /** Som `gjelder`, for et varsel vederlagskravet bygger på. En kravpost kan bygge på varsler etter flere bestemmelser. */
  gjelderEtter: (hjemmel: Vederlagsvarselhjemmel, v: Varselref) =>
    `Gjelder varselet etter punkt ${hjemmel} i ${varselet(v)}.`,
  /** Handlingen for et varsel i vederlaget. Kravet kan bygge på flere, også i samme dokument. */
  rettDatoen: (hjemmel: Vederlagsvarselhjemmel, gjelder: string | null) =>
    `Rett datoen for varselet etter punkt ${hjemmel}${gjelder ? ` om «${gjelder}»` : ''}`,
  /** En kravpost kan bygge på varsler etter flere bestemmelser. */
  bytt: (hjemmel: Vederlagsvarselhjemmel, poster: string[]) =>
    `Bytt varselet etter punkt ${hjemmel} for ${oppramset(poster)}`,
  paaberopelsen: 'Påberopelsen',
  kravet: 'Kravet',
  varselet: 'Varselet',
  navnet: (hjemmel: Vederlagsvarselhjemmel, gjelder: string | null) =>
    `${VARSELNAVN[hjemmel]} (punkt ${hjemmel})${gjelder ? `: ${gjelder}` : ''}`,
  staarI: 'Varselet står i',
  brevet: (v: Varselref) => brevrefMedDatoenStor(v.brev, v.dato),
});

export const VARSELBYTTE = haerdet({
  ...KORTBREV,
  utfallet: 'Byttet endrer ikke utfallet, og påberopelsen sendes ikke på nytt.',
  spoersmaal: 'Hvilket varsel bygger påberopelsen på?',
  hjelp: (paaberopelsen: Varselref) =>
    `Varselet må være sendt senest samme dag som påberopelsen, ${dato(paaberopelsen.dato)}.`,
  ingen:
    'Saken har ingen andre varsler som er sendt senest samme dag som påberopelsen. Står varselet i et dokument, må du legge til dokumentet i saken først.',
  forklaringHjelp: 'Forklaringen står i brevet under det nye varselet.',
  forkastTekst:
    'Valget og forklaringen du har skrevet i utkastet, slettes. Det kan ikke gjøres om.',
  panel: 'Hovedlinjene i byttet',
  panelTom: 'Velg det nye varselet, så står byttet her.',
  linjeNy: (v: Varselref) => `Nytt varsel: ${varselet(v)}`,
  linjeTidligere: (v: Varselref) => `Tidligere varsel: ${varselet(v)}`,
  linjeForklaring: 'Forklaringen din står under det nye varselet',
  sendTekst: 'Send byttet til byggherren',
  kvittering: (v: Varselref) =>
    `Byttet er sendt til byggherren. Det nye varselet står i ${varselet(v)}.`,
});

/** Byttet av et varsel kravposter i vederlagskravet bygger på. */
export const VARSELBYTTE_I_KRAVET = haerdet({
  ...VARSELBYTTE,
  utfallet: 'Byttet endrer ikke utfallet, og kravet sendes ikke på nytt.',
  poster: 'Hvilke kravposter gjelder byttet?',
  forklaringHjelp: 'Forklaringen står i brevet under byttet.',
  panelTom: 'Velg ett eller flere varsler, så står byttet her.',
  linjeForklaring: 'Forklaringen din står under byttet',
  kvittering: (varsler: Varselref[]) =>
    `Byttet er sendt til byggherren. ${varsler.length > 1 ? 'De nye varslene' : 'Det nye varselet'} står i ${oppramset(varsler.map(varselet))}.`,
  endret: 'Ett eller flere av varslene du valgte, kan ikke lenger brukes for disse kravpostene.',
  velgPaaNytt: 'Velg varslene på nytt',
  manglerPost: 'Velg minst én kravpost.',
  spoersmaal: (poster: string[]) => `Hvilke varsler bygger ${oppramset(poster)} på?`,
  hjelp: (kravet: Varselref) =>
    `Varselet må være sendt senest samme dag som kravet, ${dato(kravet.dato)}.`,
  mangler: (poster: string[]) => `Velg minst ett varsel ${oppramset(poster)} bygger på.`,
  ingen: (poster: string[]) =>
    `Saken har ingen andre varsler ${oppramset(poster)} kan bygge på, som er sendt senest samme dag som kravet. Står varselet i et dokument, må du legge til dokumentet i saken først.`,
});

/** Det korte brevet som viser til varsler etter punkt 34.1.2 kravet også bygger på (VS-U163 punkt 2, VS-U164). */
export const VARSELHENVISNING = haerdet({
  ...KORTBREV,
  utfallet: 'Henvisningen endrer ikke utfallet, og kravet sendes ikke på nytt.',
  spoersmaal: 'Hvilke varsler bygger kravet også på?',
  hjelp: VARSELBYTTE_I_KRAVET.hjelp,
  mangler: 'Velg varselet kravet bygger på.',
  ingen:
    'Saken har ingen andre varsler kravet kan bygge på, som er sendt senest samme dag som kravet. Står varselet i et dokument, må du legge til dokumentet i saken først.',
  forklaringHjelp: 'Forklaringen står i brevet under henvisningen.',
  forkastTekst: VARSELBYTTE.forkastTekst,
  panel: 'Hovedlinjene i brevet',
  panelTom: 'Velg varselet, så står henvisningen her.',
  linje: (v: Varselref) => `Kravet bygger også på varselet i ${varselet(v)}`,
  linjeForklaring: 'Forklaringen din står under henvisningen',
  sendTekst: 'Send henvisningen til byggherren',
  kvittering: (varslene: Varselref[]) =>
    `Henvisningen er sendt til byggherren. ${varslene.length > 1 ? 'Varslene' : 'Varselet'} står i ${oppramset(varslene.map(varselet))}.`,
});

export const VARSELRETTING = haerdet({
  ...KORTBREV,
  utfallet: (lukket: boolean) =>
    `${lukket ? `${LUKKET} ` : ''}Rettingen endrer ikke utfallet, og påberopelsen sendes ikke på nytt.`,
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
    `Rettingen er sendt til byggherren. Det står nå i saken at varselet ble sendt ${dato(d)}.${lukket ? ` ${LUKKET} Utfallet er det samme.` : ''}`,
});

/** Rettingen av datoen for et varsel vederlagskravet bygger på. */
export const VARSELRETTING_I_KRAVET = haerdet({
  ...VARSELRETTING,
  utfallet: (lukket: boolean) =>
    `${lukket ? `${LUKKET} ` : ''}Rettingen endrer ikke utfallet, og kravet sendes ikke på nytt.`,
  datoHjelp: 'Datoen kan ikke være etter dagen kravet ble sendt.',
  etterPaaberopelsen: (kravet: Varselref) =>
    `Datoen er etter kravet i ${varselet(kravet)}. Skriv en dato fram til den dagen.`,
});

/** Merket ved svaret når varselet er byttet eller datoen rettet etter det (VS-U146 punkt 11). */
export const VARSELENDRINGEN = haerdet({
  byttet: (fra: Varselref[], til: Varselref[]) =>
    `Etter svaret har totalentreprenøren byttet varselet fra ${oppramset(fra.map(varselet))} til ${oppramset(til.map(varselet))}.`,
  rettet: (fra: string, til: string) =>
    `Etter svaret har totalentreprenøren rettet datoen for varselet fra ${dato(fra)} til ${dato(til)}.`,
  gjelder: (gammelt: DetGamle, lukket: boolean) =>
    `Svaret gjelder ${DET_GAMLE[gammelt]}${lukket ? '' : ' til byggherren har svart på nytt'}.`,
  /** Leddene i datolinja ved svaret, som «oppdatert i brev 5». */
  byttetI: 'varselet byttet i ',
  rettetI: 'datoen for varselet rettet i ',
});
