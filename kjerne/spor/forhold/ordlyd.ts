import type { Underkategori } from '../../format/koder.ts';
import type { Setning } from '../../frosset/blankettdeler.ts';
import {
  FEILET_VED_VARSELET,
  feiletVedVarselet,
  kravenesOmtale,
  skillet,
} from '../../frosset/ordlyd.ts';
import type { Blankettledd, Kravspor, MenerOmVarselet, Standpunkt } from '../../typer.ts';
import type { Forholdsgruppe, Forholdstilfelle } from './tekst.ts';

/**
 * Navnene på gruppene og forholdene (OV-U77, OV-U78). Brevteksten og brevtittelen bruker navnet på
 * forholdet. Kodene, gruppene og hjemlene står i sammensetningen (`FORHOLDSGRUPPER` i `tekst.ts`,
 * #2596).
 */
export const FORHOLDSGRUPPENES_NAVN: Record<Forholdsgruppe, string> = {
  endring: 'Endringer, jf. punkt 31 og 32',
  svikt: 'Forsinkelse eller svikt ved byggherrens ytelser etter punkt 22, 23 og 24',
  andre_forhold: 'Andre forhold byggherren har risikoen for',
};

export const FORHOLDENES_NAVN: Record<Underkategori, string> = {
  irregulaer_endring: 'Irregulær endring',
  valg_av_loesning: 'Begrensning av valgrett',
  samordning: 'Samordning',
  svar_paa_varsel: 'Endring ved svar på varsel',
  endringsordre: 'Endringsordre',
  lovendring_gjenstand: 'Endringer i lover og vedtak for kontraktsgjenstanden',
  lovendring_prosess: 'Endringer i lover og vedtak for prosessen',
  gebyrer_og_avgifter: 'Endrede offentlige gebyrer og avgifter',
  medvirkning: 'Manglende medvirkning eller leveranser fra byggherren',
  grunnforhold: 'Uforutsette forhold ved grunnen',
  prosjektering: 'Svikt i byggherrens prosjektering',
  kulturminner: 'Funn av kulturminner',
  skade_fra_byggherren: 'Skade forårsaket av byggherren eller byggherrens kontraktsmedhjelpere',
  nektet_kontraktsmedhjelper: 'Nektet valg av kontraktsmedhjelper',
  brukstakelse: 'Urettmessig brukstakelse',
  stans_ved_betalingsmislighold: 'Stans ved betalingsmislighold',
  annet_forhold: 'Annet forhold byggherren har risikoen for',
};

/** Tittelen på totalentreprenørens brev om forholdet (GR-U31). */
export const paaberopelsenAv = (navn: string) => `Påberopelse av ${navn.toLowerCase()}`;

const paaberopelsen = (navn: string) => paaberopelsenAv(navn).toLowerCase();

export const FORHOLDSSVARETS_ORDLYD = {
  varseletISvaret: { '32.2': 'totalentreprenørens varsel etter NS 8407 punkt 32.2' },
  // LV-U41: bestemt form i aksepten, som i trekket.
  svaretGjelder: (navn: string) => `påberopelsen av ${navn.toLowerCase()}`,
  paaberopelsen,
  // LV-U34: punktene i byggherrens svar, som i skjemaet.
  varseloverskrift: 'Varselet punkt 32.2',
  forholdsoverskrift: 'Forholdet',
};

/** De øvrige standpunktene, med kontraktens ord (GR-U32, LV-U41). */
export const FORHOLDSSTANDPUNKTETS_ORDLYD = {
  frafall:
    'byggherren frafaller pålegget mot å utstede endringsordre for allerede utført arbeid (NS 8407 punkt 32.3 første ledd c).',
  enig_i_endring: 'byggherren er enig i at pålegget innebærer en endring.',
  enig_i_endring_uten_paalegg: 'byggherren er enig i at forholdet innebærer en endring.',
  enig_31_3: 'byggherren er enig i at forholdet er en endringsordre (NS 8407 punkt 31.3).',
  avslag_endringsordre:
    'byggherren avslår kravet på endringsordre (NS 8407 punkt 32.3 første ledd b).',
  avslag: 'byggherren avslår forholdet.',
} satisfies Record<
  | Exclude<
      Forholdstilfelle,
      'endringsordre' | 'endringsordren_staar' | 'har_risikoen' | 'har_ikke_risikoen'
    >
  | 'enig_i_endring_uten_paalegg',
  string
>;

/** Det korte brevet om varselet påberopelsen bygger på (VS-U146 punkt 11). */
export const VARSELENDRINGENES_ORDLYD = {
  /** `fra` er brevet eller dokumentet før byttet, eller `null` når påberopelsen selv var varselet. */
  bytte: (til: readonly string[], paaberopelsen: string, fra: string | null) =>
    `Totalentreprenøren viser nå til ${til.map((sted, i) => `${skillet(i, til.length)}${sted}`).join('')} som varsel etter punkt 32.2 for påberopelsen i ${paaberopelsen}. Tidligere ${fra === null ? 'var påberopelsen selv varselet' : `viste totalentreprenøren til ${fra}`}.`,
  retting: (varselet: string, dato: string, brevet: string, tidligere: string) =>
    `Totalentreprenøren har i ${brevet} oppgitt at varselet etter punkt 32.2 i ${varselet} ble sendt ${tidligere}. Datoen er feil. Varselet ble sendt ${dato}.`,
};

/** Svaret på forholdet med ordene i brevet (#628). */
export const SVARET_PAA_PAABEROPELSEN: Record<
  Extract<Standpunkt, { art: 'forhold' }>['resultat'],
  string
> = {
  godkjent: 'godkjent',
  avslaatt: 'avslått',
  paalegg_frafalt: 'pålegget frafalt (punkt 32.3 første ledd c)',
};

/** Innsigelsen etter punkt 32.2 der brevet viser til den (VS-U146 punkt 14). */
const INNSIGELSEN: Record<MenerOmVarselet, string> = {
  for_sent: 'innsigelsen om for sent varsel etter punkt 32.2',
  mangler: 'innsigelsen om manglende varsel etter punkt 32.2',
  for_sent_og_mangler: 'innsigelsen om manglende eller for sent varsel etter punkt 32.2',
};

/** Det som gjelder når innsigelsen ikke fører fram, etter «varselet». */
const VARSELET_BLE_GITT: Record<MenerOmVarselet, string> = {
  for_sent: 'kom i tide',
  mangler: 'ble gitt',
  for_sent_og_mangler: 'ble gitt i tide',
};

/**
 * Påberopelsen og svaret på forholdet i blankettform, og «Forholdet» i brevene om vederlaget og
 * fristen (eksempel 1–5, 7–9 og 11 i `docs/design/prototyper/brevblankett.html`). Saken og brevet det
 * svares på, står i tittelen og hodet. En setning med en henvisning til et brev er delt i leddene,
 * med henvisningen som `L`.
 */
export const FORHOLDET_I_BLANKETTEN = {
  overskrift: 'Forholdet',
  kravetOm: {
    vederlag: 'vederlagsjustering',
    frist: 'fristforlengelse',
  } satisfies Record<Kravspor, string>,
  beskrivelse: 'Totalentreprenørens beskrivelse',
  endringsordren: 'Endringsordren',
  mottattEndringsordre: (hjemmel: string) =>
    `Totalentreprenøren gjør gjeldende krav som følge av en endringsordre fra byggherren (NS 8407 punkt ${hjemmel}).`,
  kreverEndringsordre: (navn: string, hjemmel: string) =>
    `Totalentreprenøren krever endringsordre for ${navn.toLowerCase()} etter NS 8407 punkt ${hjemmel}.`,
  /** `paalegg` er om det er et pålegg (VS-U146 punkt 17 og V1). */
  kreverEndringsordreEtterVarsel: (navn: string, hjemmel: string, paalegg: boolean) =>
    `Totalentreprenøren påberoper seg at ${paalegg ? 'pålegget' : 'forholdet'} innebærer en endring, og krever endringsordre for ${navn.toLowerCase()} etter NS 8407 punkt ${hjemmel}.`,
  erVarselet: 'Brevet er varsel etter NS 8407 punkt 32.2.',
  risiko: (navn: string, henvisning: string) =>
    `Totalentreprenøren påberoper ${navn.toLowerCase()} etter NS 8407 ${henvisning}.`,
  /** LV-U119: brevet med den forrige versjonen. */
  nyVersjonAv: (brevet: Blankettledd): Setning => ['Ny versjon av påberopelsen i ', brevet, '.'],
  /** Det totalentreprenøren viser til som varsel, når det er et krav eller et varsel etter en annen bestemmelse. */
  viserTil: (stedene: readonly Blankettledd[]): Setning => [
    'Totalentreprenøren viser til ',
    ...stedene.flatMap((sted, i): Setning => [skillet(i, stedene.length), sted]),
    ' som varsel etter punkt 32.2.',
  ],
  /** Varslene etter punkt 32.2 påberopelsen bygger på (VS-U146 punkt 9 og V1). */
  byggerPaa: (varslene: readonly Blankettledd[]): Setning => [
    `Påberopelsen bygger på ${varslene.length > 1 ? 'varslene' : 'varselet'} etter punkt 32.2 i `,
    ...varslene.flatMap((sted, i): Setning => [skillet(i, varslene.length), sted]),
    '.',
  ],
  /** Hva en ny versjon av påberopelsen gjelder (LV-U56). */
  nyVersjon: (navn: string, henvisning: string) =>
    `Påberopelsen gjelder ${navn.toLowerCase()} (NS 8407 ${henvisning}).`,
  nyVersjonEtterEndringsordre: (hjemmel: string) =>
    `Påberopelsen gjelder en endringsordre fra byggherren (NS 8407 punkt ${hjemmel}).`,
  /** `gjelder` er med når en av datoene gjaldt noe annet enn den siste, som at pålegget ble mottatt. */
  tidligereDatoer: (
    datoene: readonly { dato: string; brevet: Blankettledd; gjelder: string | null }[]
  ): Setning => [
    '. Totalentreprenøren oppga tidligere ',
    ...datoene.flatMap(
      ({ dato, brevet, gjelder }, i): Setning => [
        `${skillet(i, datoene.length)}${gjelder === null ? '' : `at ${gjelder} `}${dato} i `,
        brevet,
      ]
    ),
    '.',
  ],

  varselet: 'Varselet',
  /**
   * Varselet i brevet det står i, etter «Byggherren gjør gjeldende at». Bygger påberopelsen på flere,
   * gjelder innsigelsen alle (VS-U166).
   */
  omVarselet: (brevene: readonly Blankettledd[]): Setning => [
    brevene.length > 1 ? 'varslene i ' : 'varselet i ',
    ...brevene.flatMap((brevet, i): Setning => [skillet(i, brevene.length), brevet]),
  ],
  /**
   * `foer` er brevet innsigelsen først ble gjort i, med det den da gikk ut på, og `annetVarsel` når den
   * da ikke gjaldt det samme varselet (VS-U146 punkt 13). `om` er `null` uten et varsel å vise til.
   */
  innsigelsen: (
    mener: MenerOmVarselet,
    om: Setning | null,
    foer: {
      brevet: Blankettledd;
      mente: MenerOmVarselet;
      annetVarsel: { om: Setning | null } | null;
    } | null
  ): Setning => [
    'Byggherren gjør gjeldende at ',
    ...feiletVedVarselet(mener, om),
    ...(foer === null ? [] : [', jf. innsigelsen i ', foer.brevet]),
    ...(foer?.annetVarsel
      ? [' om at ', ...feiletVedVarselet(foer.mente, foer.annetVarsel.om)]
      : foer && foer.mente !== mener
        ? [` om at varselet ${FEILET_VED_VARSELET[foer.mente]}`]
        : []),
    '.',
  ],
  /** `mente` er alt byggherren har ment i innsigelsen de gir opp. */
  girOppInnsigelsen: (
    mente: MenerOmVarselet,
    om: Setning | null,
    brevet: Blankettledd
  ): Setning => [
    'Byggherren gir opp innsigelsen i ',
    brevet,
    ' og gjør ikke gjeldende at ',
    ...(mente === 'for_sent_og_mangler'
      ? ['varselet etter punkt 32.2 mangler eller kom for sent']
      : feiletVedVarselet(mente, om)),
    '.',
  ],
  svaret: 'Byggherrens svar',
  /** LV-U107: svaret på forholdet når byggherren også har en innsigelse mot varselet. */
  forutsetterVarselet: (mener: MenerOmVarselet) =>
    `Svaret på forholdet gjelder bare dersom ${INNSIGELSEN[mener]} ikke fører frem.`,
  risikoen: (har: boolean, hjemmel: string) =>
    `Byggherren ${har ? 'har' : 'bestrider å ha'} risikoen for forholdet (NS 8407 punkt ${hjemmel}, jf. punkt 34.1.2)`,
  /** Standpunktet i sammendraget (eksempel 5). */
  risikoenISammendraget: (har: boolean) =>
    `Byggherren ${har ? 'har' : 'bestrider å ha'} risikoen for forholdet.`,
  varseletISammendraget: (mener: MenerOmVarselet) =>
    `Byggherren gjør gjeldende at varselet etter punkt 32.2 ${FEILET_VED_VARSELET[mener]}. Hvis varselet ${VARSELET_BLE_GITT[mener]}: `,
  erEndringsordre: 'Svaret er en endringsordre.',
  /** Følgen av avslaget for kravene brevet også svarer på (eksempel 5). */
  avslaarOgsaa: (kravene: readonly string[], avslaarKravet: boolean) =>
    ` og ${avslaarKravet ? 'derfor også' : 'avslår derfor'} ${kravenesOmtale(kravene)}`,
  endringsordre: (
    brevet: Blankettledd,
    beskrivelse: string | null,
    utenPaalegg: boolean
  ): Setning => [
    `Svaret er en endringsordre etter NS 8407 punkt 32.3 første ledd a, jf. punkt 31.3. Byggherren krever at endringen utføres slik ${utenPaalegg ? 'forholdet' : 'pålegget'} er beskrevet i totalentreprenørens krav i `,
    brevet,
    beskrivelse === null ? '.' : `: «${beskrivelse}».`,
  ],
  /** GR-U46: et nytt svar når byggherren fortsatt er enig. */
  endringsordrenStaar: (brevet: Blankettledd): Setning => [
    'Endringsordren i ',
    brevet,
    ' står. Svaret er ikke en ny endringsordre.',
  ],

  paaberoptI: 'Påberopt i',
  forholdet: 'Forholdet',
  navnet: (navn: string, hjemmel: string) => `${navn} (NS 8407 punkt ${hjemmel})`,
  navnetISammendraget: (navn: string, hjemmel: string) => `${navn} (punkt ${hjemmel})`,
  tidligereSvar: 'Tidligere svar',
  tidligerePaaberopelse: (brevet: Blankettledd, navn: string): Setning => [
    'I ',
    brevet,
    ` påberopte totalentreprenøren ${navn.toLowerCase()}.`,
  ],
  /** Det byggherren sa om forholdet i et tidligere brev, i preteritum med kilden (BL-19, MM-U50). */
  svarteTidligere: (brevet: Blankettledd, handling: Tidligerehandling): Setning => [
    'I ',
    brevet,
    ` ${TIDLIGEREHANDLINGENE[handling]}.`,
  ],
  avslaar: (kravene: readonly string[]) => `Byggherren avslår ${kravenesOmtale(kravene)}.`,
  avslaarDerfor: (kravene: readonly string[]) =>
    `Byggherren avslår derfor ${kravenesOmtale(kravene)}.`,
  ikkeGrunnlag: (flere: boolean) =>
    `Byggherren mener derfor at det ikke er grunnlag for ${flere ? 'kravene' : 'kravet'}.`,

  /** GR-U45, BL-10. */
  forbeholdet: (flere: boolean) =>
    `Byggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for ${flere ? 'kravene' : 'kravet'}.`,
  /** GR-U34 punkt 6. */
  henvisningen: (
    navn: string,
    kravbrevet: Blankettledd,
    dokumentet: string | Blankettledd
  ): Setning => [
    `For byggherrens standpunkt til totalentreprenørens ${paaberopelsen(navn)} i `,
    kravbrevet,
    ' vises det til ',
    dokumentet,
    '.',
  ],
  henvisningenEndrerIkke:
    'Henvisningen og forbeholdet endrer ikke byggherrens tidligere meddelte standpunkt til forholdet.',

  /** Forutsetningen fra innsigelsen mot varselet, og de fra svaret på forholdet (BL-3, LV-U107). */
  forutsetterInnsigelsen: (mener: MenerOmVarselet) => ({
    foer: INNSIGELSEN[mener],
    etter: ' ikke fører frem',
    hvis: `varselet etter punkt 32.2 ${VARSELET_BLE_GITT[mener]}`,
  }),
  forutsetninger: {
    risikoen: {
      foer: 'byggherren har risikoen for forholdet',
      hvis: 'byggherren har risikoen',
    },
    endringsordren: {
      foer: 'pålegget innebærer en endring',
      hvis: 'pålegget innebærer en endring',
    },
    endringen_uten_paalegg: {
      foer: 'forholdet innebærer en endring',
      hvis: 'forholdet innebærer en endring',
    },
    forholdet: {
      foer: 'forholdet gir grunnlag for kravet',
      hvis: 'forholdet gir grunnlag for kravet',
    },
  },
  avslagetFoererIkkeFrem: (
    innsigelsen: MenerOmVarselet | null,
    avslaatt: boolean
  ): [string, string] => [
    `${[...(innsigelsen ? [INNSIGELSEN[innsigelsen]] : []), ...(avslaatt ? ['avslaget'] : [])].join(
      ' og '
    )} i del `,
    ' ikke fører frem',
  ],
};

/** Det byggherren gjorde i et tidligere svar på forholdet. */
export type Tidligerehandling = Forholdstilfelle | 'enig_i_endring_uten_paalegg' | MenerOmVarselet;

const TIDLIGEREHANDLINGENE: Record<Tidligerehandling, string> = {
  for_sent:
    'gjorde byggherren gjeldende at totalentreprenørens varsel etter punkt 32.2 kom for sent',
  mangler: 'gjorde byggherren gjeldende at totalentreprenørens varsel etter punkt 32.2 manglet',
  for_sent_og_mangler:
    'gjorde byggherren gjeldende at totalentreprenørens varsel etter punkt 32.2 manglet og uansett kom for sent',
  endringsordre: 'ga byggherren endringsordre for forholdet',
  endringsordren_staar: 'svarte byggherren at den tidligere endringsordren står',
  enig_i_endring: 'svarte byggherren at pålegget innebærer en endring',
  enig_i_endring_uten_paalegg: 'svarte byggherren at forholdet innebærer en endring',
  enig_31_3: 'svarte byggherren at forholdet er en endringsordre',
  har_risikoen: 'svarte byggherren at byggherren har risikoen for forholdet',
  har_ikke_risikoen: 'bestred byggherren å ha risikoen for forholdet',
  avslag_endringsordre: 'avslo byggherren kravet på endringsordre',
  avslag: 'avslo byggherren forholdet',
  frafall: 'frafalt byggherren pålegget mot å utstede endringsordre for allerede utført arbeid',
};
