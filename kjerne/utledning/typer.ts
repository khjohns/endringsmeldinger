/**
 * Typene utledningen gir: `Utledning`, sporene, svarberegningene og elementene, og
 * grensesnittet for kontrollene i et spor (`Sporskontroller`).
 */

import type { Subsidiaergrunn } from '../regler/forhold.ts';
import type { ForesporselOgSvar } from '../spor/frist/frysing.ts';
import type {
  BestridtUtsagn,
  Dokument,
  Domenehendelse,
  Enighetsgrunnlag,
  IkkeFyltUt,
  Innsigelseshjemmel,
  Krav,
  Kravpostvarselhjemmel,
  OppgittDatofelt,
  Opplysning,
  Part,
  Spor,
  Standpunktsvirkning,
  Svar,
  Utsagn as Utsagnet,
  Varselhjemmel,
  Vedlegg,
} from '../typer.ts';
import type { Retting } from './rettingen.ts';

export type LestVarsel = Extract<Utsagnet, { art: 'varsel' }>;
/** Et varsel byggherren tar stilling til, eller et krav eller en begrunnelse som regnes som varselet. */
export interface Varselet {
  hjemmel: Innsigelseshjemmel;
  /** Kravposten som viser til varselet, eller `null` når standpunktet gjelder varselet selv. */
  post: string | null;
  varsel: string;
}
export interface VarseletVedSvaret extends Varselet {
  /** Dagen varselet ble sendt, etter rettingene før svaret. */
  sendt: string | null;
}
/** Hjemlene saken har høyst ett varsel etter (SK-12). */
export type Enkeltvarselhjemmel = Exclude<Varselhjemmel, Kravpostvarselhjemmel>;

export interface Svarberegning {
  svar: Svar;
  /** Virkningen standpunktene hadde slik brevet uttrykte dem (MM-U9). */
  virkninger: Standpunktsvirkning[];
  /**
   * Standpunktene etter § 33.4 og § 34.1.2 som gjelder et annet varsel enn det som er
   * registrert nå.
   * Svaret står med sin virkning (OV-U5), og bare visningen leser dette.
   */
  gjaldtEtAnnetVarsel: string[];
  /**
   * Designdelen i samlevedtaket for retting av sendt brev (MM-U59): TEs opplysning om datoen
   * etter VS-U26 som var TEs siste da svaret på grunnlaget ble gitt (`Datoopplysning.id`).
   * `null` i de andre sporene og når TE ikke hadde oppgitt datoen.
   */
  datoopplysning: string | null;
  /**
   * TEs opplysning om datoen TE ble klar over at utgiftene etter § 34.1.3 annet ledd ville påløpe,
   * som var TEs siste da svaret i vederlaget ble gitt (`Kunnskapsopplysning.id`, VS-U86 punkt
   * 15, U-8 i BF-48). `null` i de andre sporene og når TE ikke hadde oppgitt datoen.
   */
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
  /** Dokumentet opplysningen står i. */
  dokument: string;
  dato: string;
  /**
   * Opplysningen ble TEs siste da den ble gitt: den første i løsningen og hvert eget utsagn.
   * Datoen i et varsel lagt til etter det står som opplysningen i det brevet (VS-U85).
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
 * Trekket av et krav eller av påberopelsen, eller aksepten av byggherrens avslag på forholdet, som
 * noe i saken falt bort ved (OV-U144 punkt 2).
 */
export interface Avslutning {
  utsagn: string;
  dokument: string;
  /** Dagen det ble sendt (OV-U98). */
  sendt: string | null;
  art: 'trekk' | 'aksept';
  /** Sporet til kravet som er trukket, og forholdet for aksepten. */
  spor: Spor;
}

/** Det et element falt bort ved, og saksversjonen det falt bort i. */
export interface Bortfall extends Avslutning {
  versjon: number;
  /**
   * Dagen elementet falt bort: dagen for trekket eller aksepten, og for påberopelsen og varselet før en
   * aksept dagen forholdet ble påberopt eller varslet på nytt (OV-U144 punkt 3).
   */
  fra: string | null;
}

export interface Sporutledning {
  krav: Krav[];
  /**
   * OV-U102: kravene sendt før totalentreprenørens siste krav i sporet, i rekkefølgen de ble lagt
   * til. De blir ikke gjeldende, men datoen regnes med for hvilket varsel som kom først
   * (`kravSomVarsler`).
   */
  kravUtenforRekken: Krav[];
  gjeldendeKrav: Krav | null;
  svar: Svar[];
  /**
   * OV-U103: byggherrens svar sendt før det gjeldende svaret på samme kravversjon, i rekkefølgen
   * de ble lagt til. De blir ikke gjeldende og erstatter ikke det nyere svaret.
   */
  svarUtenforRekken: Svar[];
  gjeldendeSvar: Svar | null;
  /** Byggherrens siste svar i sporet: `gjeldendeSvar`, ellers svaret på den siste besvarte versjonen. */
  sisteSvar: Svar | null;
  /** Enigheten om gjeldende svar (2.5). Om den har virkning, avgjør `enighetHarVirkning`. */
  enighet: Enighet | null;
  /**
   * OV-U110, KA-U52 punkt 5, OV-U103: enighetene om byggherrens svar som ikke er det gjeldende, i
   * rekkefølgen svarene ble lagt til. Bare visningen leser dem; utledningen av sporet bygger på
   * `enighet`.
   */
  enigheterOmEldreSvar: Enighet[];
  /**
   * De registrerte varslene i sporet, ett per hjemmel (SK-12): § 32.2 i forholdet (VS-U34),
   * § 33.4 i fristen, § 34.1.2 og § 34.1.3 i vederlaget (OV-U5, OV-U25).
   */
  varsler: Partial<Record<Enkeltvarselhjemmel, LestVarsel>>;
  /**
   * Varslene etter § 34.3.3 første ledd og § 34.4, sendt eller registrert, i rekkefølgen i
   * journalen. Saken kan ha flere (VS-U48, VS-U52); bare vederlaget har dem.
   */
  kravpostvarsler: LestVarsel[];
  /**
   * Varslene som falt bort før et nytt varsel etter samme bestemmelse også falt bort (OV-U144). Bare i
   * `Utledning.bortfalt`, for ellers har saken høyst ett varsel per bestemmelse (SK-12).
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
}

/** Hvem som sa et element, i hvilken hendelse, og hva elementet er (4.2). */
export interface Element {
  hendelse: string;
  part: Part;
  art: 'dokument' | 'krav' | 'svar' | 'standpunkt' | 'opplysning' | Utsagnet['art'];
}

/** Datoen én side oppga at korrespondansen ble sendt (OV-U123 punkt 11). */
export interface OppgittDato {
  dokument: string;
  /** Kalenderdagen, eller `null` når den oppgitte datoen ikke kan leses. */
  sendt: string | null;
  oppgittAv: Part;
}

/**
 * OV-U132, U-10 i BF-49: de gjeldende registreringene av samme korrespondanse. Tråden viser den én
 * gang, ved avsenderens siste registrering (`dokument`), med datoen hver registrering oppga
 * (`datoer`, i journalens rekkefølge). `ogsaa` er de andre registreringene. `henvisningFra` er
 * sidene som oppga at det er samme korrespondanse (OV-U134).
 */
export interface SammeKorrespondanse {
  dokument: string;
  ogsaa: string[];
  datoer: OppgittDato[];
  henvisningFra: Part[];
}

/**
 * OV-U4, OV-U16: et brev registrert som dokumentasjon, slik den som registrerte oppga det.
 * Appen utleder ingenting av det. `rettetAv` er rettingen etter OV-U17 eller OV-U18.
 */
export interface RegistrertBrev {
  dokument: string;
  /** Parten som sendte brevet (OV-U79). */
  avsender: Part;
  /** Parten som la til brevet og kan rette registreringen (OV-U17). */
  lagtTilAv: Part;
  sendt: string;
  beskrivelse: string;
  spor: Spor[];
  dokumentasjon: Vedlegg[];
  rettetAv: string | null;
  /** D-12 i BF-49: skjemaet parten avbrøt, for merket i visningen. Ingen regel leser det. */
  ikkeFyltUt: IkkeFyltUt | null;
}

export interface DatoVedSvar {
  gjelder: string;
  dato: string;
  dokument: string;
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
  utsagn: BestridtUtsagn[];
}

export interface Utledning {
  versjon: number;
  regelversjon: number;
  forstaatt: boolean;
  begrensninger: { hendelse: string; grunn: string }[];
  journal: Domenehendelse[];
  svar: Record<string, Svarberegning>;
  /** Opplysningene om dokumentene. */
  opplysninger: { opplysning: Opplysning }[];
  /** Hvert element i saken, også de uten virkning. */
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
  /**
   * Punkt 8 og 18 i samlevedtaket for retting av sendt brev (MM-U59): TEs rettinger av datoen
   * for et varsel eller et krav lagt til som korrespondanse, i rekkefølgen i journalen. Datoen
   * som gjelder, står i `datoenSomGjelder`.
   */
  rettinger: Retting[];
  /** Varslene hvert svar tar stilling til, slik saken var da svaret ble sendt (VS-U137 punkt 13). */
  varsleneVedSvaret: Record<string, VarseletVedSvaret[]>;
  /** U-7 i BF-50: dato og kilde ved svarbrevet, når datoen ble rettet etter svaret. */
  datoerVedSvar: Record<string, DatoVedSvar[]>;
  /**
   * MM-U43 punkt 9: elementer i et registrert brev
   * som strider mot en enighet eller mot at saken er sperret. Brevet bevares og
   * vises, elementet har ingen virkning på utfallet, og ingenting sperres. Det er
   * appens vurdering, atskilt fra det parten sa (HF-U2, MM-U12 (opphevet av MM-U50)).
   */
  utenVirkning: { element: string; hendelse: string; grunn: string }[];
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
   * forholdet avklart ved frafallet (GR-U23).
   */
  forholdAvklart: boolean;
  /**
   * HF-U35 punkt 9, HF-U37: TE har godtatt byggherrens avslag på forholdet, også subsidiært til en
   * påberopt preklusjon, og byggherren har ikke svart noe annet enn avslag etterpå. Det sperrer ikke
   * for nye brev (OV-U144).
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
   * preklusjon etter § 32.2. Saken er ikke lukket når svaret godkjenner forholdet subsidiært.
   */
  preklusjonGodtatt: boolean;
  /**
   * GR-U3, GR-U9: byggherren har frafalt pålegget (§ 32.3 c). Er ikke en enighet. Gjelder
   * også mens en ny påberopelsesversjon venter på svar etter et frafall (GR-U23).
   */
  frafalt: boolean;
  /**
   * Om byggherren har godkjent forholdet i et svar som er en endringsordre etter
   * § 32.3 første ledd a med § 31.3 (GR-U10, GR-U12, GR-U13): godkjent uten påberopt
   * preklusjon i en kategori § 32.2 gjaldt for, i et brev sendt fra appen. Det gjelder
   * også når svaret er erstattet eller kravet har fått en ny versjon (EO-U12). En
   * registrert endringsordre etter OV-U6 er `nei`: opplysningen fra byggherren
   * vises, men gir ingen egen virkning i appen.
   */
  endringsordre: 'ja' | 'nei';
  /**
   * OV-U4, OV-U16: brevene registrert som dokumentasjon, også når saken ikke er forstått.
   * Ingen regel leser dem; visningen viser dem.
   */
  registrerteBrev: RegistrertBrev[];
  /**
   * OV-U130–OV-U132: korrespondansen begge sider har lagt til, og som en av dem har oppgitt er samme
   * korrespondanse, også når saken ikke er forstått. Ingen regel leser den; visningen og merknaden
   * etter OV-U86 leser den.
   */
  sammeKorrespondanse: SammeKorrespondanse[];
  /** OV-U19, OV-U21: de registrerte brevene appen ikke vurderer innholdet i. Leses av visningen. */
  ikkeVurderteBrev: string[];
  /**
   * OV-U104: et element i et brev lagt til med datoen det ble sendt, som utledningen sammenliknet
   * med et element sendt samme dag (`med`). Rekkefølgen innen dagen er ukjent.
   */
  sendtSammeDag: { element: string; med: string }[];
  /**
   * OV-U89 punkt 13, OV-U15: påberopelsesversjonene der saken gjelder en endring, så § 34.1.2 ikke
   * krever varsel (`hjemmelenGjelder`). Leses gjennom `varselEtter3412KrevesIkke`.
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
 * `til` var falt bort før `fra` ble skrevet, eller falt bort med brevet `fra` står i, som når
 * forholdet påberopes på nytt (OV-U144). For trekket og aksepten den falt bort ved, sto den.
 */
export type FaltFoer = (fra: string, til: string) => boolean;
/** Dagen som gjaldt for varselet eller kravet `v` da svaret `svar` ble sendt (`datoEtterRettingene`). */
export type GjaldtVedSvaret = (
  v: Pick<Krav, 'id' | 'dokument'>,
  svar: Pick<Krav, 'id' | 'dokument'>
) => string | null;

/**
 * Lesereglene i 4.2 som er sporets egne, og det utledningen ellers leser av sporet. Hver
 * leseregel gir en begrensning med `ugyldig`, eller `null` for kravversjonen.
 */
export interface Sporskontroller {
  /**
   * Hvorfor kravversjonen `k` strider mot de tidligere versjonene i sporet, etter «som». `andre` er
   * de andre kravversjonene i sporet (`kravversjoneneKravetProevesMot`).
   */
  kravet(k: Krav, tidligere: readonly Krav[], andre: readonly Krav[]): string | null;
  /**
   * Kravversjonene i sporet og kravene utenfor rekken (`utenfor`) mot varslene. `eldre` gir kravene utenfor rekken sendt før
   * kravversjonen og lagt til før den, i rekkefølgen de ble sendt. `sendtFoerKravet` sier om
   * varselet er sendt samme dag som kravversjonen eller før, med datoen som gjaldt den dagen.
   */
  kravene(
    krav: readonly Krav[],
    utenfor: readonly Krav[],
    varsler: readonly LestVarsel[],
    bakover: Bakover,
    ugyldig: Ugyldig,
    eldre: (k: Krav) => readonly Krav[],
    sendtFoerKravet: (v: LestVarsel, k: Krav) => boolean
  ): void;
  /** Svaret `s` mot kravversjonen det gjelder. */
  svaret(s: Svar, krav: Krav, ugyldig: Ugyldig): void;
  /**
   * Svaret `s` bare på varselet i kravversjonen det gjelder (VS-U96 punkt 38): standpunktene
   * gjelder bare varselet, som i svaret på kravet.
   */
  svaretBarePaaVarselet(s: Svar, krav: Krav, ugyldig: Ugyldig): void;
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
  /** Dokumentet i hver hendelse i journalen, i rekkefølge. */
  dokumenter: readonly Dokument[];
  foresporsler: readonly Utsagn<'foresporsel'>[];
  henvisninger: readonly Henvisning[];
  elementer: Record<string, Element>;
  /** Hvert krav i saken, også de uten virkning (MM-U43 punkt 9). */
  kravMedUten: ReadonlyMap<string, Krav>;
  besvart: readonly ForesporselOgSvar[];
}
