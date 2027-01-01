/**
 * Typene utledningen gir: `Utledning`, sporene, svarberegningene og elementene, og
 * grensesnittet for kontrollene i et spor (`Sporskontroller`).
 */

import type { Subsidiaergrunn } from '../regler/forhold.ts';
import type { ForesporselOgSvar } from './foresporsler.ts';
import type {
  LagtTil,
  BestridtUtsagn,
  Dokument,
  Domenehendelse,
  Enighetsgrunnlag,
  Innsigelseshjemmel,
  Krav,
  Kravpostvarselhjemmel,
  OppgittDatofelt,
  Part,
  Spor,
  Svar,
  Utsagn as Utsagnet,
  Varselhjemmel,
} from '../typer.ts';

export type LestVarsel = Extract<Utsagnet, { art: 'varsel' }>;
/** Et varsel byggherren tar stilling til, eller et krav eller en begrunnelse som regnes som varselet. */
export interface Varselet {
  hjemmel: Innsigelseshjemmel;
  /** Kravposten som viser til varselet, eller `null` når standpunktet gjelder varselet selv. */
  post: string | null;
  varsel: string;
}
export interface VarseletVedSvaret extends Varselet {
  /** TE kan ha skilt to varsler i samme brev ved å oppgi hva de gjelder. */
  om?: string;
  /** Nummer i dokumentet som lå til grunn da byggherren svarte. */
  punkt?: number;
  /** Utgiftene skiller varsler om samme arbeid etter 34.1.3. */
  utgifter?: LestVarsel['utgifter'];
  /** Varsel-ID når varsel viser til kravet eller påberopelsen som varselet står i. */
  varselId?: string;
  /** Brevet eller dokumentversjonen svaret bygget på. Mangler når varselet ikke finnes. */
  dokument?: string;
  /** Elementet i brevet eller varsel-ID-en i dokumentet, også ved bruk etter en annen bestemmelse. */
  element?: string;
  kilde: 'brev' | 'dokument';
  kunnskapsdato: string | null;
  /** Dagen varselet ble sendt, etter rettingene før svaret. */
  sendt: string | null;
}
/** Hjemlene saken har høyst ett varsel etter (SK-12). */
export type Enkeltvarselhjemmel = Exclude<Varselhjemmel, Kravpostvarselhjemmel>;

export type Varselendring = 'varselet_byttet' | 'varseldatoen_rettet';

export interface Svarberegning {
  svar: Svar;
  /**
   * Designdelen i samlevedtaket for retting av sendt brev (MM-U59): TEs opplysning om datoen
   * etter VS-U26 som var TEs siste da svaret på grunnlaget ble gitt (`Datoopplysning.id`).
   * `null` i de andre sporene og når TE ikke hadde oppgitt datoen.
   */
  datoopplysning: string | null;
  /**
   * VS-U146 punkt 11: det totalentreprenøren har endret i varslene påberopelsen bygger på, etter svaret på
   * forholdet. Svaret gjelder fortsatt varslene slik de var da det ble sendt.
   */
  varselendringer: Varselendring[];
  /** ID-en til opplysningen når svaret gjelder ett varsel etter punkt 34.1.3. Datoene står i varsleneVedSvaret. */
  kunnskapsdato: string | null;
  /**
   * Svaret på forholdet hvis grunner brevet satte foran sporet, som frysingen regnet dem:
   * svaret på forholdet i samme dokument, ellers svaret på påberopelsesversjonen svaret ble
   * regnet mot som gjaldt før dokumentet (OV-U32, OV-U33, svaret i #1199). Et svar på
   * påberopelsen revidert etter brevet endrer ikke det brevet sa. `null` for forholdet og når
   * brevet ikke hadde noe svar på forholdet foran seg.
   */
  forholdssvaret: string | null;
}

/**
 * Punkt 10 i samlevedtaket for retting av sendt brev (MM-U59): én opplysning fra TE om datoen
 * etter VS-U26, i grunnlagskravet eller i en korrigering. En ny kravversjon som gjengir TEs
 * siste opplysning, er ikke en ny opplysning.
 */
export interface Datoopplysning {
  /** Kravet eller korrigeringen med opplysningen. */
  id: string;
  /** Dokumentet opplysningen står i. */
  dokument: string;
  felt: OppgittDatofelt;
  dato: string;
  korrigering: boolean;
}

/**
 * VS-U86 punkt 12–14 (VS-U82, VS-U85): én opplysning fra TE om datoen TE ble klar over at økte
 * utgifter etter § 34.1.3 annet ledd ville påløpe, i varselet etter § 34.1.3, i vederlagskravet
 * eller i det egne utsagnet.
 */
export interface Kunnskapsopplysning {
  /** Varselet, kravet eller utsagnet med opplysningen. */
  id: string;
  /** Varselet etter § 34.1.3 opplysningen gjelder (VS-U146 punkt 17). */
  varsel: string;
  /** Dokumentet opplysningen står i. */
  dokument: string;
  dato: string;
  /**
   * Opplysningen ble TEs siste om varselet da den ble gitt: den første og hvert eget utsagn.
   */
  blirSiste: boolean;
}

export interface Enighet {
  grunnlag: Enighetsgrunnlag;
  /** Hendelsen som holder enighetsgrunnlaget: aksepten, eller svaret ved sammenfall. */
  holder: string;
  /** Aksepten, eller `null` ved sammenfall. */
  aksept: string | null;
}

/**
 * Trekket av et krav eller av påberopelsen, aksepten av byggherrens avslag på forholdet, eller
 * aksepten av innsigelsen etter punkt 32.2, som noe i saken falt bort ved (OV-U144 punkt 2, VS-U146
 * punkt 12 og V1).
 */
export interface Avslutning {
  utsagn: string;
  dokument: string;
  /** Dagen det ble sendt. */
  sendt: string | null;
  art: 'trekk' | 'aksept' | 'godtatt_innsigelse';
  /** Sporet til kravet som er trukket, og forholdet for aksepten. */
  spor: Spor;
}

/** Det et element falt bort ved, og saksversjonen det falt bort i. */
export interface Bortfall extends Avslutning {
  versjon: number;
}

export interface Sporutledning {
  krav: Krav[];
  gjeldendeKrav: Krav | null;
  svar: Svar[];
  gjeldendeSvar: Svar | null;
  /** Byggherrens siste svar i sporet: `gjeldendeSvar`, ellers svaret på den siste besvarte versjonen. */
  sisteSvar: Svar | null;
  /** Enigheten om gjeldende svar (2.5). Om den har virkning, avgjør `enighetHarVirkning`. */
  enighet: Enighet | null;
  /**
   * OV-U110, KA-U52 punkt 5: enighetene om byggherrens svar som ikke er det gjeldende, i
   * rekkefølgen svarene ble sendt. Bare visningen leser dem; utledningen av sporet bygger på
   * `enighet`.
   */
  enigheterOmEldreSvar: Enighet[];
  /**
   * Det siste varselet i et eget brev i sporet etter hver hjemmel: § 33.4 i fristen, § 34.1.2 og § 34.1.3 i vederlaget (OV-U5, OV-U25).
   */
  varsler: Partial<Record<Enkeltvarselhjemmel, LestVarsel>>;
  /**
   * Varslene etter § 34.3.3 første ledd og § 34.4, i rekkefølgen i
   * journalen. Saken kan ha flere (VS-U48, VS-U52); bare vederlaget har dem.
   */
  kravpostvarsler: LestVarsel[];
  /**
   * Varslene før det siste etter samme bestemmelse. I vederlaget kan saken ha flere (VS-U146 V6, VS-U164). I de andre
   * sporene er de bare i `Utledning.bortfalt` (OV-U144).
   */
  tidligereVarsler: LestVarsel[];
  /**
   * Byggherrens svar på et varsel i vederlaget som står alene, i rekkefølgen i journalen.
   * `gjelder` er varselet (VS-U87 punkt 30–35, VS-U79). Svarene på hvert
   * varsel er én kjede, som svarene på en kravversjon. Bare vederlaget har dem, og de står ikke i
   * `svar`.
   */
  svarPaaVarsler: Svar[];
  /** § 33.6.2: forespørslene og det som svarte på dem; bare fristen. */
  foresporsler: ForesporselOgSvar[];
  /** Hvorfor hele svaret i sporet er subsidiært til forholdet; tomt for forholdet. */
  subsidiaer: Subsidiaergrunn[];
  /** Brevet med svaret på forholdet som kravsporet nå leses mot (GR-U34 punkt 12–14). */
  forholdsbrev?: string;
}

/** Hvem som sa et element, i hvilken hendelse, og hva elementet er (4.2). */
export interface Element {
  hendelse: string;
  part: Part;
  art: 'dokument' | 'krav' | 'svar' | 'standpunkt' | Utsagnet['art'];
}

/**
 * OV-U132, U-10 i BF-49: de gjeldende dokumentene som er samme korrespondanse. Tråden viser den én
 * gang, ved avsenderens siste (`dokument`), med datoen hvert dokument oppga (`datoer`, i journalens
 * rekkefølge). `ogsaa` er de andre. `henvisningFra` er sidene som oppga at det er det samme (OV-U134).
 */
export interface SammeKorrespondanse {
  dokument: string;
  ogsaa: string[];
  datoer: { dokument: string; sendt: string; oppgittAv: Part }[];
  henvisningFra: Part[];
}

/** Et dokument i saken. `rettetAv` er rettingen av det (OV-U17, OV-U18). */
export interface DokumentISaken extends LagtTil {
  rettetAv: string | null;
}

/** EO-saken og brevet med endringsordren saken inngår i, og henvisningsraden i saken. */
export interface InngaarIEndringsordre {
  sak: string;
  hendelse: string;
  henvisning: string;
}

/**
 * EO-U54, EO-U55: utsagnene i endringsordren i EO-saken `endringsordre` som KOE-en bestrider, fra
 * brevet med den første påberopelsen. `dokument` er brevet.
 */
export interface Bestridelsen {
  endringsordre: string;
  /** Endringsordren hadde ikke noe pålegg (EO-U87). */
  utenPaalegg: boolean;
  utsagn: BestridtUtsagn[];
}

export interface Utledning {
  versjon: number;
  regelversjon: number;
  forstaatt: boolean;
  begrensninger: { hendelse: string; grunn: string }[];
  journal: Domenehendelse[];
  svar: Record<string, Svarberegning>;
  /** Hvert element i brevene i saken. */
  elementer: Record<string, Element>;
  /**
   * Punkt 10 i samlevedtaket for retting av sendt brev (MM-U59): TEs opplysninger om datoen
   * etter VS-U26, i rekkefølgen i journalen. Den siste med et felt er TEs siste opplysning om
   * den datoen, og de andre er de tidligere (designdelen). Løsningen avgjør ikke hvilken som er
   * riktig (punkt 11).
   */
  datoopplysninger: Datoopplysning[];
  /**
   * VS-U86 punkt 12–14 og designdelen: TEs opplysninger om datoen TE ble klar over at utgiftene
   * etter § 34.1.3 annet ledd ville påløpe, i rekkefølgen i journalen. Den siste som `blirSiste`,
   * er TEs siste opplysning (`sisteKunnskapsdato`). Løsningen avgjør ikke hvilken som er riktig
   * (punkt 16).
   */
  kunnskapsdatoer: Kunnskapsopplysning[];
  /** Varslene hvert svar tar stilling til, slik saken var da svaret ble sendt (VS-U137 punkt 13). */
  varsleneVedSvaret: Record<string, VarseletVedSvaret[]>;
  /** Sporene med det som står. Det som er falt bort, står i `bortfalt` (OV-U144). */
  spor: Record<Spor, Sporutledning>;
  /**
   * OV-U144 punkt 2: kravene, varslene og svarene som er falt bort, med enighetene om dem. Ingen regel
   * regner et nytt krav eller svar av dem; visningen viser dem.
   */
  bortfalt: Record<Spor, Sporutledning>;
  /** Trekket eller aksepten hvert element i `bortfalt` falt bort ved, etter ID-en. */
  bortfall: Record<string, Bortfall>;
  /**
   * GR-U7: byggherren har godkjent forholdet uten virksom preklusjon etter
   * § 32.2, eller frafalt pålegget, etter brevet eller enigheten om det. Venter en ny
   * påberopelsesversjon på svar, og var det siste svaret et frafall, er
   * forholdet avklart ved frafallet (GR-U23). En endringsordre fra løsningen som omfatter
   * saken, avklarer det når forholdet er en endring (`endringsordrenGirEnighet`).
   */
  forholdAvklart: boolean;
  /** Endringsordren saken inngår i, avklarte forholdet (`endringsordrenGirEnighet`). */
  avklartVedEndringsordren: boolean;
  /**
   * HF-U35 punkt 9, HF-U37: TE har godtatt byggherrens avslag på forholdet, også subsidiært til en
   * påberopt preklusjon, og det er byggherrens siste svar. Saken er da avsluttet (VS-U146
   * punkt 20, `avsluttetAvTe`).
   */
  forholdAvvist: boolean;
  /**
   * EO-U49 punkt 9 og 12: saken inngår i en endringsordre byggherren har sendt i en EO-sak, etter
   * henvisningsraden i saken (#2998). Saken er sperret. Merket i visningen leses av denne, og ingen
   * regel leser merket (EO-U13).
   */
  inngaarIEndringsordre: InngaarIEndringsordre | null;
  /** EO-U54: utsagnene i en endringsordre KOE-en bestrider, eller `null` når den ikke bestrider noe. */
  bestridelsen: Bestridelsen | null;
  /**
   * HF-U35 punkt 10, MM-U13: TE har godtatt et svar på påberopelsen som prinsipalt påberoper
   * preklusjon etter § 32.2, og det er byggherrens siste svar. Saken er ikke lukket når svaret
   * godkjenner forholdet subsidiært.
   */
  preklusjonGodtatt: boolean;
  /**
   * GR-U3, GR-U9: byggherren har frafalt pålegget (§ 32.3 c). Er ikke en enighet. Gjelder
   * også mens en ny påberopelsesversjon venter på svar etter et frafall (GR-U23).
   */
  frafalt: boolean;
  /**
   * Svaret der byggherren godkjente forholdet, når det er en endringsordre etter
   * § 32.3 første ledd a med § 31.3 (GR-U10, GR-U12, GR-U13): godkjent uten påberopt
   * preklusjon i en kategori § 32.2 gjaldt for, i et brev sendt fra appen. Det gjelder
   * også når svaret er erstattet eller kravet har fått en ny versjon (EO-U12).
   * Et senere svar som godkjenner, er ikke en ny (GR-U46). `null` uten en endringsordre.
   */
  endringsordre: string | null;
  /**
   * Dokumentene partene har lagt til, også når saken ikke er forstått. Ingen regel om utfallet leser dem
   * (OV-U150 punkt 1).
   */
  dokumentene: DokumentISaken[];
  /** Dokumentene en part har oppgitt er samme korrespondanse (OV-U130 til OV-U132). Bare visningen leser det. */
  sammeKorrespondanse: SammeKorrespondanse[];
  /**
   * OV-U89 punkt 13, OV-U15: påberopelsesversjonene der saken gjelder en endring, så § 34.1.2 ikke
   * krever varsel (`svarplikt3412`). Leses gjennom `varselEtter3412KrevesIkke`.
   */
  paaberopelserUtenVarsel3412: string[];
}

export type Utsagn<A extends Utsagnet['art']> = Extract<Utsagnet, { art: A }>;
export type Henvisning = Utsagn<'foresporselssvar' | 'innlegg'>;
/** Fører en begrensning for elementet `id` etter lesereglene i 4.2. */
export type Ugyldig = (id: string, grunn: string) => void;
/** `fra` viser til `til` med lavere saksversjon. */
export type Bakover = (fra: string, til: string) => boolean;
/**
 * `til` var falt bort før `fra` ble skrevet, eller falt bort med brevet `fra` står i (OV-U144). For
 * trekket og aksepten den falt bort ved, sto den.
 */
export type FaltFoer = (fra: string, til: string) => boolean;
/**
 * Lesereglene i 4.2 som er sporets egne, og det utledningen ellers leser av sporet. Hver
 * leseregel gir en begrensning med `ugyldig`, eller `null` for kravversjonen.
 */
export interface Sporskontroller {
  /** Regn ut svaret fra standpunktene og saken før brevet. */
  utledSvar(svar: Svar, krav: Krav | undefined, foer: Utledning): Svar;
  /**
   * Hvorfor kravversjonen `k` strider mot de tidligere versjonene i sporet, etter «som». `andre` er
   * de andre kravversjonene i sporet (`kravversjoneneKravetProevesMot`).
   */
  kravet(k: Krav, tidligere: readonly Krav[], andre: readonly Krav[]): string | null;
  /** Kravversjonene i sporet mot varslene. */
  kravene(
    krav: readonly Krav[],
    varsler: readonly LestVarsel[],
    bakover: Bakover,
    ugyldig: Ugyldig
  ): void;
  /** Svaret `s` mot kravversjonen det gjelder. */
  svaret(s: Svar, krav: Krav, ugyldig: Ugyldig): void;
  /** Svaret leser TEs opplysning om datoen (`Svarberegning.datoopplysning`). */
  leserDatoen: boolean;
  /** TE kan godta svaret i sporet som ellers kan godtas (`svarIkkeGodtatt`). */
  svaretKanGodtas(u: Utledning): boolean;
  /**
   * Lesereglene i 4.2 for utsagnene i saken som er sporets egne, som forespørselen i fristen. `stod` er
   * `bakover` for det som ikke var falt bort (OV-U144).
   */
  saken(s: Saksutsagn, bakover: Bakover, stod: Bakover, ugyldig: Ugyldig): void;
}

/** Utsagnene i saken en kontroll i sporet (`Sporskontroller.saken`) kan lese. */
export interface Saksutsagn {
  /** Brevene i journalen, i rekkefølge. */
  dokumenter: readonly Dokument[];
  henvisninger: readonly Henvisning[];
  elementer: Record<string, Element>;
  /** Hvert krav i saken. */
  alleKrav: ReadonlyMap<string, Krav>;
  besvart: readonly ForesporselOgSvar[];
}
