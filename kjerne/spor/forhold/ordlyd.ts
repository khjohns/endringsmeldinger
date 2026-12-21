import type { Underkategori } from '../../format/koder.ts';
import { kravenesOmtale, opplistet } from '../../frosset/ordlyd.ts';
import type { Kravspor, Standpunkt } from '../../typer.ts';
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

/** Påberopelsen i første brev (LV-U41, LV-U43) og i et nytt brev (LV-U56). */
export const PAABEROPELSENS_ORDLYD = {
  sakstittel: (tittel: string, kode: string) => `«${tittel}» i sak ${kode}`,
  mottattEndringsordre: (saken: string, endringsordre: string | null, hjemmel: string) => [
    `Totalentreprenøren gjør gjeldende krav som følge av en endringsordre fra byggherren for ${saken} (NS 8407 punkt ${hjemmel}).`,
    `Totalentreprenøren viser til endringsordren «${endringsordre}».`,
  ],
  oppdatertEndringsordre: (saken: string, endringsordre: string | null, hjemmel: string) =>
    `Påberopelsen gjelder endringsordre «${endringsordre}» fra byggherren (NS 8407 punkt ${hjemmel}) for ${saken}.`,
  kreverEndringsordre: (sak: string, navn: string, hjemmel: string) =>
    `Totalentreprenøren krever endringsordre i ${sak} for ${navn.toLowerCase()} etter NS 8407 punkt ${hjemmel}.`,
  /** Kravet og varselet etter punkt 32.2 sier det samme om pålegget, så de står sammen (#2857). */
  kreverEndringsordreOgVarsler: (sak: string, navn: string, hjemmel: string) =>
    `Totalentreprenøren påberoper seg at pålegget i ${sak} innebærer en endring, og krever endringsordre for ${navn.toLowerCase()} etter NS 8407 punkt ${hjemmel}. Brevet er varsel etter NS 8407 punkt 32.2.`,
  oppdatertEndring: (saken: string, navn: string, hjemmel: string) =>
    `Påberopelsen gjelder ${navn.toLowerCase()} (NS 8407 punkt ${hjemmel}) for ${saken}.`,
  risiko: (sak: string, navn: string, henvisning: string) =>
    `Totalentreprenøren påberoper ${navn.toLowerCase()} i ${sak} etter NS 8407 ${henvisning}.`,
  oppdatertRisiko: (saken: string, navn: string, henvisning: string) =>
    `Påberopelsen gjelder ${navn.toLowerCase()} (NS 8407 ${henvisning}) for ${saken}.`,
  dato: (gjelder: string, dato: string) => `${gjelder} ${dato}.`,
  datoIBrevet: (dato: string, brev: string) => `${dato} i ${brev}`,
  tidligereDatoer: (datoene: string[]) =>
    `Totalentreprenøren oppga tidligere ${opplistet(datoene)}.`,
};

export const FORHOLDSSVARETS_ORDLYD = {
  varseletISvaret: { '32.2': 'totalentreprenørens varsel etter NS 8407 punkt 32.2' },
  // LV-U41: bestemt form i aksepten, som i trekket.
  svaretGjelder: (navn: string) => `påberopelsen av ${navn.toLowerCase()}`,
  paaberopelsen,
  innledning: (navn: string, brev: string) =>
    `Byggherren svarer på totalentreprenørens ${paaberopelsen(navn)} i ${brev}.`,
  // LV-U34: punktene i byggherrens svar, som i skjemaet.
  varseloverskrift: 'Varselet etter punkt 32.2',
  forholdsoverskrift: 'Forholdet',
};

/** Endringsordren som følger av godkjenningen (GR-U14, GR-U15, GR-U32 og LV-U36). */
export const endringsordrensOrdlyd = (brev: string, beskrivelse: string | null): string => {
  const kravet = `totalentreprenørens krav i ${brev}`;
  const innledning =
    'svaret er en endringsordre etter NS 8407 punkt 32.3 første ledd a, jf. punkt 31.3: byggherren krever at endringen utføres slik pålegget er beskrevet i';
  return beskrivelse === null
    ? `${innledning} ${kravet}.`
    : `${innledning} ${kravet}: «${beskrivelse}».`;
};

/** Standpunktet ved svikt og andre forhold (LV-U41). */
export const risikoensOrdlyd = (harRisikoen: boolean, hjemmel: string): string =>
  `byggherren har ${harRisikoen ? '' : 'ikke '}risikoen for forholdet (NS 8407 punkt ${hjemmel}).`;

/** De øvrige standpunktene, med kontraktens ord (GR-U32, LV-U41). */
export const FORHOLDSSTANDPUNKTETS_ORDLYD = {
  frafall:
    'byggherren frafaller pålegget mot å utstede endringsordre for allerede utført arbeid (NS 8407 punkt 32.3 første ledd c).',
  enig_i_endring: 'byggherren er enig i at pålegget innebærer en endring.',
  enig_31_3: 'byggherren er enig i at forholdet er en endringsordre (NS 8407 punkt 31.3).',
  avslag_endringsordre:
    'byggherren avslår kravet på endringsordre (NS 8407 punkt 32.3 første ledd b).',
  avslag: 'byggherren avslår forholdet.',
} satisfies Record<
  Exclude<Forholdstilfelle, 'endringsordre' | 'har_risikoen' | 'har_ikke_risikoen'>,
  string
>;

/** Svaret på forholdet med ordene i brevet (#628). */
export const SVARET_PAA_PAABEROPELSEN: Record<
  Extract<Standpunkt, { art: 'forhold' }>['resultat'],
  string
> = {
  godkjent: 'godkjent',
  avslaatt: 'avslått',
  paalegg_frafalt: 'pålegget frafalt (punkt 32.3 første ledd c)',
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
  kreverEndringsordreOgVarsler: (navn: string, hjemmel: string) =>
    `Totalentreprenøren påberoper seg at pålegget innebærer en endring, og krever endringsordre for ${navn.toLowerCase()} etter NS 8407 punkt ${hjemmel}. Brevet er varsel etter NS 8407 punkt 32.2.`,
  risiko: (navn: string, henvisning: string) =>
    `Totalentreprenøren påberoper ${navn.toLowerCase()} etter NS 8407 ${henvisning}.`,
  /** En ny versjon sier bare hva påberopelsen gjelder (LV-U56). */
  nyVersjon: (navn: string, henvisning: string) =>
    `Påberopelsen gjelder ${navn.toLowerCase()} (NS 8407 ${henvisning}).`,
  nyVersjonEtterEndringsordre: (hjemmel: string) =>
    `Påberopelsen gjelder en endringsordre fra byggherren (NS 8407 punkt ${hjemmel}).`,
  tidligereDatoer: <L>(datoene: readonly { dato: string; brevet: L }[]): (string | L)[] => [
    '. Totalentreprenøren oppga tidligere ',
    ...datoene.flatMap(({ dato, brevet }, i): (string | L)[] => [
      `${i === 0 ? '' : i === datoene.length - 1 ? ' og ' : ', '}${dato} i `,
      brevet,
    ]),
    '.',
  ],

  varselet: 'Varselet',
  varseletsHjemmel: 'punkt 32.2',
  /** Varselet i brevet det står i, etter «Byggherren gjør gjeldende at». */
  omVarselet: <L>(brevet: L): (string | L)[] => ['varselet i ', brevet],
  svaret: 'Byggherrens svar',
  /** LV-U107: svaret på forholdet når byggherren også gjør gjeldende at varselet kom for sent. */
  forutsetterVarselet:
    'Svaret på forholdet gjelder bare dersom innsigelsen om for sent varsel etter punkt 32.2 ikke fører frem.',
  risikoen: (har: boolean, hjemmel: string) =>
    `Byggherren ${har ? 'har' : 'bestrider å ha'} risikoen for forholdet (NS 8407 punkt ${hjemmel}, jf. punkt 34.1.2)`,
  /** Standpunktet i sammendraget (eksempel 5). */
  risikoenISammendraget: (har: boolean) =>
    `Byggherren ${har ? 'har' : 'bestrider å ha'} risikoen for forholdet.`,
  varseletISammendraget:
    'Byggherren gjør gjeldende at varselet etter punkt 32.2 kom for sent. Hvis varselet kom i tide: ',
  erEndringsordre: 'Svaret er en endringsordre.',
  /** Følgen av avslaget for kravene brevet også svarer på (eksempel 5). */
  avslaarOgsaa: (kravene: readonly string[], avslaarKravet: boolean) =>
    ` og ${avslaarKravet ? 'derfor også' : 'avslår derfor'} ${kravenesOmtale(kravene)}`,
  endringsordre: <L>(brevet: L, beskrivelse: string | null): (string | L)[] => [
    'Svaret er en endringsordre etter NS 8407 punkt 32.3 første ledd a, jf. punkt 31.3. Byggherren krever at endringen utføres slik pålegget er beskrevet i totalentreprenørens krav i ',
    brevet,
    beskrivelse === null ? '.' : `: «${beskrivelse}».`,
  ],

  paaberoptI: 'Påberopt i',
  forholdet: 'Forholdet',
  navnet: (navn: string, hjemmel: string) => `${navn} (NS 8407 punkt ${hjemmel})`,
  navnetISammendraget: (navn: string, hjemmel: string) => `${navn} (punkt ${hjemmel})`,
  tidligereSvar: 'Tidligere svar',
  tidligerePaaberopelse: <L>(brevet: L, navn: string): (string | L)[] => [
    'I ',
    brevet,
    ` påberopte totalentreprenøren ${navn.toLowerCase()}.`,
  ],
  /** Det byggherren sa om forholdet i et tidligere brev, i preteritum med kilden (BL-19, MM-U50). */
  svarteTidligere: <L>(brevet: L, handling: Tidligerehandling): (string | L)[] => [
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
  henvisningen: <L>(navn: string, kravbrevet: L, dokumentet: string | L): (string | L)[] => [
    `For byggherrens standpunkt til totalentreprenørens ${paaberopelsen(navn)} i `,
    kravbrevet,
    ' vises det til ',
    dokumentet,
    '.',
  ],
  henvisningenEndrerIkke:
    'Henvisningen og forbeholdet endrer ikke byggherrens tidligere meddelte standpunkt til forholdet.',

  /** Forutsetningene fra svaret på forholdet (BL-3, LV-U107). */
  forutsetninger: {
    prekludert: {
      foer: 'innsigelsen om for sent varsel etter punkt 32.2',
      etter: ' ikke fører frem',
      hvis: 'varselet etter punkt 32.2 kom i tide',
    },
    risikoen: {
      foer: 'byggherren har risikoen for forholdet',
      hvis: 'byggherren har risikoen',
    },
    endringsordren: {
      foer: 'pålegget innebærer en endring',
      hvis: 'pålegget innebærer en endring',
    },
    forholdet: {
      foer: 'forholdet gir grunnlag for kravet',
      hvis: 'forholdet gir grunnlag for kravet',
    },
  },
  avslagetFoererIkkeFrem: (prekludert: boolean, avslaatt: boolean): [string, string] => [
    `${[
      ...(prekludert ? ['innsigelsen om for sent varsel etter punkt 32.2'] : []),
      ...(avslaatt ? ['avslaget'] : []),
    ].join(' og ')} i del `,
    ' ikke fører frem',
  ],
};

/** Det byggherren gjorde i et tidligere svar på forholdet. */
export type Tidligerehandling = Forholdstilfelle | 'prekludert';

const TIDLIGEREHANDLINGENE: Record<Tidligerehandling, string> = {
  prekludert:
    'gjorde byggherren gjeldende at totalentreprenørens varsel etter punkt 32.2 kom for sent',
  endringsordre: 'ga byggherren endringsordre for forholdet',
  enig_i_endring: 'svarte byggherren at pålegget innebærer en endring',
  enig_31_3: 'svarte byggherren at forholdet er en endringsordre',
  har_risikoen: 'svarte byggherren at byggherren har risikoen for forholdet',
  har_ikke_risikoen: 'bestred byggherren å ha risikoen for forholdet',
  avslag_endringsordre: 'avslo byggherren kravet på endringsordre',
  avslag: 'avslo byggherren forholdet',
  frafall: 'frafalt byggherren pålegget mot å utstede endringsordre for allerede utført arbeid',
};
