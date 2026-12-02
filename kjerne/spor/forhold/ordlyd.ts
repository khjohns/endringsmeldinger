import type { Underkategori } from '../../format/koder.ts';
import { opplistet } from '../../frosset/ordlyd.ts';
import type { Standpunkt } from '../../typer.ts';
import type { Forholdstilfelle } from './tekst.ts';

/**
 * Forholdene har kjernens kode, navnet og hjemmelen i NS 8407, i gruppene og rekkefølgen fra
 * skissen versjon 3 (BF-05). Gruppen har kontraktens henvisning (OV-U77), og navnet er forholdet
 * selv (OV-U78). Brevteksten og brevtittelen bruker navnet, og Varden leser lista herfra (svaret
 * på Q3 i #1488). Force majeure har ingen kode i kjernen ennå (#367).
 */
export interface Forholdet {
  kode: Underkategori;
  navn: string;
  hjemmel: string;
}

export const FORHOLDSGRUPPER: { navn: string; forhold: Forholdet[] }[] = [
  {
    navn: 'Endringer, jf. punkt 31 og 32',
    forhold: [
      { kode: 'irregulaer_endring', navn: 'Irregulær endring', hjemmel: '32.1' },
      { kode: 'valg_av_loesning', navn: 'Begrensning av valgrett', hjemmel: '14.6' },
      { kode: 'samordning', navn: 'Samordning', hjemmel: '21.4' },
      { kode: 'svar_paa_varsel', navn: 'Endring ved svar på varsel', hjemmel: '24.2.2' },
      { kode: 'endringsordre', navn: 'Endringsordre', hjemmel: '31.3' },
      {
        kode: 'lovendring_gjenstand',
        navn: 'Endringer i lover og vedtak for kontraktsgjenstanden',
        hjemmel: '14.4',
      },
      {
        kode: 'lovendring_prosess',
        navn: 'Endringer i lover og vedtak for prosessen',
        hjemmel: '15.2',
      },
      {
        kode: 'gebyrer_og_avgifter',
        navn: 'Endrede offentlige gebyrer og avgifter',
        hjemmel: '26.3',
      },
    ],
  },
  {
    navn: 'Forsinkelse eller svikt ved byggherrens ytelser etter punkt 22, 23 og 24',
    forhold: [
      {
        kode: 'medvirkning',
        navn: 'Manglende medvirkning eller leveranser fra byggherren',
        hjemmel: '22',
      },
      { kode: 'grunnforhold', navn: 'Uforutsette forhold ved grunnen', hjemmel: '23.1' },
      { kode: 'prosjektering', navn: 'Svikt i byggherrens prosjektering', hjemmel: '24.1' },
      { kode: 'kulturminner', navn: 'Funn av kulturminner', hjemmel: '23.3' },
    ],
  },
  {
    navn: 'Andre forhold byggherren har risikoen for',
    forhold: [
      {
        kode: 'skade_fra_byggherren',
        navn: 'Skade forårsaket av byggherren eller byggherrens kontraktsmedhjelpere',
        hjemmel: '19.1',
      },
      {
        kode: 'nektet_kontraktsmedhjelper',
        navn: 'Nektet valg av kontraktsmedhjelper',
        hjemmel: '10.2',
      },
      { kode: 'brukstakelse', navn: 'Urettmessig brukstakelse', hjemmel: '38.1 annet ledd' },
      {
        kode: 'stans_ved_betalingsmislighold',
        navn: 'Stans ved betalingsmislighold',
        hjemmel: '29.2',
      },
      {
        kode: 'annet_forhold',
        navn: 'Annet forhold byggherren har risikoen for',
        hjemmel: '33.1 c',
      },
    ],
  },
];

/** Tittelen på totalentreprenørens brev om forholdet (GR-U31). */
export const paaberopelsenAv = (navn: string) => `Påberopelse av ${navn.toLowerCase()}`;

const paaberopelsen = (navn: string) => paaberopelsenAv(navn).toLowerCase();

/** Påberopelsen i første brev (LV-U41, LV-U43) og i et nytt brev (LV-U56). */
export const PAABEROPELSENS_ORDLYD = {
  sakstittel: (tittel: string, kode: string) => `«${tittel}» i sak ${kode}`,
  mottattEndringsordre: (saken: string, endringsordre: string | null) => [
    `Totalentreprenøren gjør gjeldende krav som følge av en endringsordre fra byggherren for ${saken} (NS 8407 punkt 31.3).`,
    `Totalentreprenøren viser til endringsordren «${endringsordre}».`,
  ],
  oppdatertEndringsordre: (saken: string, endringsordre: string | null) =>
    `Påberopelsen gjelder endringsordre «${endringsordre}» fra byggherren (NS 8407 punkt 31.3) for ${saken}.`,
  kreverEndringsordre: (saken: string, navn: string, hjemmel: string) =>
    `Totalentreprenøren krever endringsordre for ${saken} som ${navn.toLowerCase()} (NS 8407 punkt ${hjemmel}).`,
  oppdatertEndring: (saken: string, navn: string, hjemmel: string) =>
    `Påberopelsen gjelder ${navn.toLowerCase()} (NS 8407 punkt ${hjemmel}) for ${saken}.`,
  varsel:
    'Totalentreprenøren varsler etter NS 8407 punkt 32.2 at totalentreprenøren påberoper seg at pålegget innebærer en endring.',
  risiko: (saken: string, navn: string, hjemmel: string, ledd: string, nyVersjon: boolean) => {
    const fellesHjemmel = `punkt 33.1 ${ledd} og 34.1.2`;
    const henvisning =
      hjemmel === `33.1 ${ledd}` ? fellesHjemmel : `punkt ${hjemmel}, jf. ${fellesHjemmel}`;
    return nyVersjon
      ? `Påberopelsen gjelder ${navn.toLowerCase()} (NS 8407 ${henvisning}) for ${saken}.`
      : `Totalentreprenøren påberoper ${navn.toLowerCase()} (NS 8407 ${henvisning}) for ${saken}.`;
  },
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
