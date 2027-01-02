/**
 * Kommandoene i kjernen, slik klienten sender dem, og kontrollen av formen mot
 * skjemaene her (`feilI`). Aksepten bærer svaret og regelversjonen TE fikk se
 * (KA-U10, MM-U50); det har ikke `kontrakt.json` (#304). Innholdet i et krav har
 * feltene i formatet (`KRAVINNHOLD` i `format.ts`). Vurderingene i et svar har
 * navnene reglene regner med, og blir standpunkter og utregning når brevet
 * skrives.
 */

import { hjemmelForFristutkast } from '../utledning/varslene.ts';
import { FORESPORSLER } from '../spor/frist/format.ts';
import type { Foresporselshenvisning } from '../typer.ts';
import type { Bestrider } from './bestridelse.ts';
import { KRAVFORM_I_VEDERLAGET, varselvalgeneI } from '../spor/vederlag/kommando.ts';
import { iSporet } from '../frosset/byggeklosser.ts';
import {
  AVSNITTSOPPBYGNING,
  BLANKETTRAMME,
  BREVHODE,
  PUNKTFELT,
  RAMMETEKST,
} from '../format/format.ts';
import { vedleggsnoekkel } from '../format/vedlegg.ts';
import {
  DATO,
  erKalenderdato,
  erObjekt,
  feilI,
  ID,
  KALENDERDAG,
  liste,
  objekt,
  TEKST,
  type Skjema,
} from '../format/skjema.ts';
import type { Svarvurdering } from '../frosset/byggeklosser.ts';
import {
  KRAVSPOR,
  SPOR as SPORENE,
  VARSELSPOR,
  erKravpostvarselhjemmel,
  type Avsnitt,
  type Blankettramme,
  type Brevhode,
  type Rammetekst,
  type Kravspor,
  type Spor,
  type Kravvarselhjemmel,
  type Dokumentpunkt,
  type Kravpostvarsel,
  KORRESPONDANSETYPER,
  SENDEMAATER,
  type Korrespondansetype,
  type Sendemaate,
} from '../typer.ts';
import { KRAVFORM_I_FORHOLDET, korrigertDato } from '../spor/forhold/kommando.ts';
import { KRAVFORM_I_FRISTEN } from '../spor/frist/kommando.ts';
import { FRISTDOKUMENTVALG } from '../spor/frist/format.ts';
import { VEDERLAGSVARSELVALG } from '../spor/vederlag/format.ts';

export interface Svarutkast {
  spor: Spor;
  /** Kravversjonen eller varselet svaret gjelder. */
  gjelder: string;
  regelversjon: number;
  vurderinger: Svarvurdering;
  /** Klientens utregning, som serveren regner på nytt (B-13). */
  resultat: Record<string, unknown>;
  /** Byggherrens utdypning under den låste teksten, også begrunnelsen (KA-U18, KA-U24 (opphevet av KA-U46)). Appen tolker den ikke (KA-U19). */
  utdypning?: string;
  /** Byggherrens utdypning per punkt i svaret, med punktet som nøkkel (LV-U71). */
  utdypninger?: Record<string, string>;
  /** Akseptfristen, som en kalenderdag (HF-U23 punkt 1 og 2). Kontrolleres når brevet skrives. */
  akseptfrist?: string;
}

/** Det avsenderen har sett. Registrert korrespondanse har ingen av feltene (MM-U58, LV-U2). */
export interface ForhaandsvistBrev {
  brevtittel: string | null;
  brevhode?: Brevhode;
  merking: string | null;
  deres_ref: string[];
  brevtekst: string[];
  /** Ordene rundt brevteksten i et brev i format 3 (LV-U100). Datoen settes når brevet sendes. */
  rammetekst?: Rammetekst;
  /** Ledeteksten i hvert avsnitt i `brevtekst`, i samme rekkefølge, i format 3 (LV-U100). */
  ledetekster?: (string | null)[];
  /** Inndelingen av hvert avsnitt i `brevtekst`, i samme rekkefølge (#3164). */
  inndeling: Avsnittsinndeling[];
  /** Ordene rundt et brev i blankettform (#3160), i stedet for `rammetekst`. */
  blankettramme?: Blankettramme;
}

/**
 * Det som gir ordene og tallene i et avsnitt mening: elementet avsnittet gjelder, punktet,
 * oppbygningen og partens egen tekst (#3164). ID-ene serveren lager for elementene i brevet, er
 * nye ved sendingen, så de står med plassen i brevet (`inndelingen` i `skriving.ts`).
 */
export type Avsnittsinndeling = Pick<
  Avsnitt,
  'gjelder' | 'punkt' | 'overskrift' | 'poster' | 'oppbygning' | 'utdypning'
>;

/**
 * Ett varsel i brevet, etter hjemmelen. Sporet følger hjemmelen (`VARSELSPOR`, OV-U5). Brevet kan
 * ha flere varsler (beslutningsdelen i VS-U87). Påberopelsen er varselet etter § 32.2 (GR-U31).
 */
export interface Varselposten<H extends Kravvarselhjemmel = Kravvarselhjemmel> {
  hjemmel: H;
  /** VS-U87 punkt 27: arbeidet varselet etter § 34.3.3 eller § 34.4 gjelder. */
  arbeid?: string;
  /** Utgiftene varselet etter § 34.1.3 gjelder (VS-U146 punkt 8). */
  gjelder?: string;
  utgifter?: Kravpostvarsel['utgifter'];
  /** VS-U86 punkt 12: datoen varselet etter § 34.1.3 oppga. */
  klar_over_utgiftene?: string;
}

/**
 * Et punkt i dokumentet parten legger til (`Dokumentpunkt`). Løsningen gir punktet ID-en. I en retting er
 * `id` punktet i dokumentet som rettes, og det beholder ID-ene.
 */
export type Punktutkast = Omit<Dokumentpunkt, 'id' | 'varsel_id'> & { id?: string };

/**
 * Et varsel påberopelsen bygger på: påberopelsen selv, et varsel eller et krav i et brev i saken, eller et
 * varsel i et dokument. `varsel` er ID-en til varselet eller kravet, og i et dokument `varsel_id` på
 * punktet. En ny versjon kan også bruke ID-en til det samme varselet i påberopelsen.
 * `dato` er datoen totalentreprenøren oppgir for varselet i dokumentet.
 */
export type Varselvalg =
  | 'paaberopelsen'
  | { varsel: string }
  | { varsel: string; dokument: string; dato: string };

/** Varselet når det ikke er påberopelsen eller kravet selv. */
export type Tidligerevalg = Exclude<Varselvalg, 'paaberopelsen'>;
export type Fristdokumentvalg = Extract<Tidligerevalg, { dokument: string }>;

/** Et varsel vederlagskravet viser til: kravet selv, eller et varsel gitt før (VS-U146 punkt 9 og 10). */
export type Vederlagsvarselvalg = { kravet: true } | Tidligerevalg;

/** Varselet en kravpost bygger på (`Kravpost.varsler` i kommandoen). */
export type Kravpostvarselvalg = Vederlagsvarselvalg &
  Pick<Kravpostvarsel, 'hjemmel' | 'gjelder' | 'klar_over_utgiftene' | 'utgifter'>;

export type Kommando = (
  | {
      type: 'krav';
      spor: Spor;
      innhold: Record<string, unknown>;
      /**
       * Vedleggene til påberopelsen, som ID-er i mellomlageret (LV-U14). Dokumentet med
       * varselet etter punkt 32.2 TE alt har sendt, legges ved påberopelsen (VS-U38).
       */
      dokumentasjon?: string[];
      /**
       * TEs utdypning under den låste teksten: beskrivelsen av forholdet i
       * forholdet (GR-U15), begrunnelsen i fristkravet (KA-U33). Appen tolker den
       * ikke (KA-U19).
       */
      utdypning?: string;
      /**
       * TEs utdypning per punkt i kravet, med punktet som nøkkel: for en kravpost betegnelsen
       * (LV-U71). Brevteksten setter den under punktet.
       */
      utdypninger?: Record<string, string>;
      /** Forbeholdet i kravet om fristforlengelse eller vederlagsjustering (KA-U82, LV-U74). */
      forbehold?: string;
      /**
       * Varslene etter punkt 32.2 påberopelsen bygger på (VS-U146 punkt 9 og 10). Uten feltet er den første
       * påberopelsen varselet. En ny versjon har det alltid når forholdet krever et varsel.
       */
      varsler?: Varselvalg[];
      /** EO-U54, EO-U55: utsagnene i en endringsordre den første påberopelsen bestrider. */
      bestrider?: Bestrider;
      /** EO-U73 ledd 3: kravet skal være lavere enn posten eller dagene som står. */
      bekrefter_lavere_krav?: true;
      /** EO-U95, EO-U96: bestridte utsagn totalentreprenøren trekker bestridelsen av i samme brev. */
      trekker_bestridelsen?: string[];
    }
  | { type: 'brev'; svar: Svarutkast[] }
  | { type: 'revisjon'; erstatter: string; svar: Svarutkast }
  | {
      type: 'aksept';
      spor: Spor;
      svar: string;
      regelversjon: number;
      /** Som i kravet (EO-U95, EO-U97). */
      trekker_bestridelsen?: string[];
    }
  /** `trekker_bestridelsen` som i kravet (EO-U95). */
  | { type: 'trekk'; spor: Spor; trekker_bestridelsen?: string[] }
  /** EO-U95: totalentreprenøren trekker bare bestridelsen av utsagnene i `utsagn`. */
  | { type: 'trekk_av_bestridelse'; utsagn: string[] }
  /**
   * OV-U150 punkt 2, OV-U153: et dokument partene har skrevet eller sagt utenfor løsningen, med det hver
   * part har sagt i det (`innhold`), datoen, beskrivelsen med egne ord og filen. Det endrer ikke
   * utfallet. Med `retter` er det en retting av det dokumentet (OV-U17).
   */
  | {
      type: 'registrert_brev';
      innhold: Punktutkast[];
      sendt: string;
      korrespondansetype: Korrespondansetype;
      sendemaate?: Sendemaate;
      beskrivelse: string;
      dokumentasjon: string[];
      retter?: string;
      samme_korrespondanse?: string;
    }
  /** OV-U18: dokumentet `retter` hører ikke til saken. */
  | { type: 'ikke_i_saken'; retter: string }
  /** Frittstående varsler i ett brev, uten dager eller beløp (VS-U127, VS-U146 punkt 8). */
  | { type: 'send_varsel'; varsler: Varselposten[] }
  /** KA-U12: TE krever ikke noe i et spor som ikke er sendt. Avvises etter OV-U7 og OV-U99 punkt 2. */
  | { type: 'ingen_krav'; spor: Kravspor }
  /** § 33.6.2 første ledd (VS-U19): byggherren ber TE angi og begrunne antall dager. */
  | {
      type: 'foresporsel';
      spor: 'frist';
      hjemmel: '33.6.2';
      gjelder: string;
      /** Byggherrens valgfrie begrunnelse (VS-U181). Løsningen tolker den ikke. */
      utdypning?: string;
    }
  /**
   * § 33.6.2 annet ledd b (VS-U17, VS-U27): TE begrunner hvorfor grunnlaget for å beregne
   * kravet ikke foreligger. Brevet identifiserer hver forespørsel det svarer på (FM-27).
   */
  | { type: 'foresporselssvar'; utdypning: string; svarer_paa: Foresporselshenvisning[] }
  /**
   * Punkt 10 i samlevedtaket for retting av sendt brev (MM-U59): TE korrigerer sin opplysning
   * etter VS-U26 i et eget brev. `gjelder` er elementet med TEs siste opplysning, og datoen står
   * i feltet kravet har for kategorien.
   */
  | {
      type: 'korrigering';
      gjelder: string;
      paalegg_mottatt?: string;
      klar_over_forholdet?: string;
      /** MM-U53: TEs valgfrie forklaring under den vedtatte teksten. Løsningen tolker den ikke. */
      utdypning?: string;
    }
  /**
   * VS-U146 punkt 11: den gjeldende påberopelsen skal bygge på varslene i `til` i stedet for `fra`, som er
   * ID-en til et av varslene den bygger på.
   */
  | {
      type: 'bytte_av_varsel';
      fra: string;
      poster?: string[];
      til: (Exclude<Varselvalg, 'paaberopelsen'> & { gjelder?: string })[];
      /** Forklaringen, som i korrigeringen (MM-U53). Løsningen tolker den ikke. */
      utdypning?: string;
    }
  /** VS-U146 punkt 11: den riktige datoen for et varsel i et dokument. */
  | { type: 'retting_av_varseldato'; varsel: string; til: string; utdypning?: string }
  /** VS-U163 punkt 2, VS-U164: det siste kravet i sporet bygger også på varslene i `til`. */
  | { type: 'viser_til_varsel'; spor?: never; til: Tidligerevalg[]; utdypning?: string }
  | { type: 'viser_til_varsel'; spor: 'frist'; til: Fristdokumentvalg[]; utdypning?: string }
  /**
   * VS-U86 punkt 14 (VS-U82): TE supplerer eller endrer datoen TE ble klar over at økte utgifter
   * etter § 34.1.3 annet ledd ville påløpe, i et eget brev. `gjelder` er varselet etter § 34.1.3.
   */
  | {
      type: 'kunnskapsdato';
      gjelder: string;
      klar_over_utgiftene: string;
      /** Arbeidsvalget D-5 i BF-48, etter MM-U53: TEs valgfrie forklaring. Løsningen tolker den ikke. */
      utdypning?: string;
    }
  /**
   * Innlegget i fritekst fra en av partene (OV-U97, MM-U47 punkt 1–6, MM-U56). `gjelder` er brevet
   * eller dokumentet det viser til, `tittel` tittelen parten skriver, og `utdypning` teksten som følger
   * henvisningen (punkt 2 og designdelen). `dokumentasjon` er vedleggene (G-6 i BF-03).
   */
  | {
      type: 'innlegg';
      gjelder: string;
      tittel: string;
      utdypning: string;
      dokumentasjon?: string[];
    }
) &
  Partial<ForhaandsvistBrev>;

const SPOR = { enum: [...SPORENE] };
/** LV-U45, D1 A i #1497: påkrevd for et dokument. */
const KORRESPONDANSETYPE = { enum: [...KORRESPONDANSETYPER] };
/** OV-U79: sendemåten for et brev sendt utenfor løsningen (`dokumentet`). */
const SENDEMAATE = { enum: [...SENDEMAATER] };
/** LV-U71: partens utdypning per punkt, med punktet som nøkkel. */
const UTDYPNINGER = { type: 'object', additionalProperties: TEKST };
const SVARUTKAST = objekt(
  {
    spor: SPOR,
    gjelder: ID,
    regelversjon: { type: 'integer' },
    vurderinger: { type: 'object' },
    resultat: { type: 'object' },
    utdypning: TEKST,
    utdypninger: UTDYPNINGER,
    akseptfrist: KALENDERDAG,
  },
  ['spor', 'gjelder', 'regelversjon', 'vurderinger', 'resultat']
);

export const BREVFELT = {
  brevtittel: { type: ['string', 'null'] },
  brevhode: BREVHODE,
  merking: { type: ['string', 'null'] },
  deres_ref: { type: 'array', items: TEKST },
  brevtekst: liste(TEKST),
  rammetekst: RAMMETEKST,
  ledetekster: { type: 'array', items: { anyOf: [TEKST, { type: 'null' }] } },
  inndeling: liste(
    objekt(
      {
        gjelder: ID,
        punkt: ID,
        overskrift: TEKST,
        poster: liste(ID),
        oppbygning: AVSNITTSOPPBYGNING,
        utdypning: TEKST,
      },
      ['gjelder']
    )
  ),
  blankettramme: BLANKETTRAMME,
};
export const BREVFELTENE = Object.keys(BREVFELT);
/** Varslene i brevet, minst ett (`Varselposten`). */
const varslene = (hjemler: string[]) => ({
  varsler: {
    type: 'array',
    minItems: 1,
    items: objekt(
      {
        hjemmel: { enum: hjemler },
        arbeid: TEKST,
        gjelder: TEKST,
        utgifter: { enum: ['produktivitet', 'rigg_og_drift'] },
        klar_over_utgiftene: DATO,
      },
      ['hjemmel']
    ),
  },
});

/** `Punktutkast`. */
const PUNKTUTKAST = objekt(
  Object.fromEntries(Object.entries(PUNKTFELT).filter(([felt]) => felt !== 'varsel_id')),
  ['avsender', 'art']
);

/** `Varselvalg` når varselet er sendt før. */
const TIDLIGERE_VARSEL: Skjema[] = [
  objekt({ varsel: ID }, ['varsel']),
  objekt({ varsel: ID, dokument: ID, dato: KALENDERDAG }, ['varsel', 'dokument', 'dato']),
];

/** Bestridte utsagn totalentreprenøren trekker bestridelsen av (EO-U95). */
const UTSAGNENE: Skjema = { ...liste(ID), minItems: 1, uniqueItems: true };

const SKJEMA: Record<Kommando['type'], Skjema> = {
  krav: objekt(
    {
      type: { const: 'krav' },
      spor: SPOR,
      innhold: { type: 'object' },
      utdypning: TEKST,
      utdypninger: UTDYPNINGER,
      forbehold: TEKST,
      bestrider: objekt({ endringsordre: ID, utsagn: { type: 'array', minItems: 1, items: ID } }, [
        'endringsordre',
        'utsagn',
      ]),
      varsler: liste({
        anyOf: [{ const: 'paaberopelsen' }, ...TIDLIGERE_VARSEL],
      }),
      bekrefter_lavere_krav: { const: true },
      trekker_bestridelsen: UTSAGNENE,
      dokumentasjon: liste(ID),
      ...BREVFELT,
    },
    ['type', 'spor', 'innhold']
  ),
  brev: objekt(
    {
      type: { const: 'brev' },
      svar: { type: 'array', items: SVARUTKAST },
      ...BREVFELT,
    },
    ['type', 'svar']
  ),
  revisjon: objekt(
    {
      type: { const: 'revisjon' },
      erstatter: ID,
      svar: SVARUTKAST,
      ...BREVFELT,
    },
    ['type', 'erstatter', 'svar']
  ),
  aksept: objekt(
    {
      type: { const: 'aksept' },
      spor: SPOR,
      svar: ID,
      regelversjon: { type: 'integer' },
      trekker_bestridelsen: UTSAGNENE,
      ...BREVFELT,
    },
    ['type', 'spor', 'svar', 'regelversjon']
  ),
  trekk: objekt(
    { type: { const: 'trekk' }, spor: SPOR, trekker_bestridelsen: UTSAGNENE, ...BREVFELT },
    ['type', 'spor']
  ),
  trekk_av_bestridelse: objekt(
    { type: { const: 'trekk_av_bestridelse' }, utsagn: UTSAGNENE, ...BREVFELT },
    ['type', 'utsagn']
  ),
  registrert_brev: objekt(
    {
      type: { const: 'registrert_brev' },
      innhold: liste(PUNKTUTKAST),
      sendt: DATO,
      korrespondansetype: KORRESPONDANSETYPE,
      sendemaate: SENDEMAATE,
      beskrivelse: TEKST,
      dokumentasjon: liste(ID),
      retter: ID,
      samme_korrespondanse: ID,
    },
    ['type', 'innhold', 'sendt', 'korrespondansetype', 'beskrivelse', 'dokumentasjon']
  ),
  ikke_i_saken: objekt({ type: { const: 'ikke_i_saken' }, retter: ID }, ['type', 'retter']),
  send_varsel: objekt(
    {
      type: { const: 'send_varsel' },
      ...varslene(Object.keys(VARSELSPOR).filter((h) => h !== '32.2')),
      ...BREVFELT,
    },
    ['type', 'varsler']
  ),
  ingen_krav: objekt(
    { type: { const: 'ingen_krav' }, spor: { enum: [...KRAVSPOR] }, ...BREVFELT },
    ['type', 'spor']
  ),
  foresporsel: objekt(
    {
      type: { const: 'foresporsel' },
      spor: { const: 'frist' },
      hjemmel: { const: '33.6.2' },
      gjelder: { type: 'string', pattern: '\\S' },
      utdypning: { type: 'string', pattern: '\\S' },
      ...BREVFELT,
    },
    ['type', 'spor', 'hjemmel', 'gjelder']
  ),
  foresporselssvar: objekt(
    {
      type: { const: 'foresporselssvar' },
      svarer_paa: FORESPORSLER,
      utdypning: { type: 'string', pattern: '\\S' },
      ...BREVFELT,
    },
    ['type', 'svarer_paa', 'utdypning']
  ),
  korrigering: objekt(
    {
      type: { const: 'korrigering' },
      gjelder: ID,
      paalegg_mottatt: DATO,
      klar_over_forholdet: DATO,
      utdypning: TEKST,
      ...BREVFELT,
    },
    ['type', 'gjelder'],
    [
      { required: ['paalegg_mottatt'], properties: { klar_over_forholdet: { enum: [] } } },
      { required: ['klar_over_forholdet'], properties: { paalegg_mottatt: { enum: [] } } },
    ]
  ),
  bytte_av_varsel: objekt(
    {
      type: { const: 'bytte_av_varsel' },
      fra: ID,
      poster: { ...liste(ID), minItems: 1, uniqueItems: true },
      til: {
        ...liste({
          anyOf: [
            objekt({ varsel: ID, gjelder: TEKST }, ['varsel']),
            objekt({ varsel: ID, dokument: ID, dato: KALENDERDAG, gjelder: TEKST }, [
              'varsel',
              'dokument',
              'dato',
            ]),
          ],
        }),
        minItems: 1,
      },
      utdypning: TEKST,
      ...BREVFELT,
    },
    ['type', 'fra', 'til']
  ),
  retting_av_varseldato: objekt(
    {
      type: { const: 'retting_av_varseldato' },
      varsel: ID,
      til: KALENDERDAG,
      utdypning: TEKST,
      ...BREVFELT,
    },
    ['type', 'varsel', 'til']
  ),
  viser_til_varsel: {
    anyOf: [
      objekt(
        {
          type: { const: 'viser_til_varsel' },
          til: liste(VEDERLAGSVARSELVALG(false)),
          utdypning: TEKST,
          ...BREVFELT,
        },
        ['type', 'til']
      ),
      objekt(
        {
          type: { const: 'viser_til_varsel' },
          spor: { const: 'frist' },
          til: liste(FRISTDOKUMENTVALG),
          utdypning: TEKST,
          ...BREVFELT,
        },
        ['type', 'spor', 'til']
      ),
    ],
  },
  kunnskapsdato: objekt(
    {
      type: { const: 'kunnskapsdato' },
      gjelder: ID,
      klar_over_utgiftene: DATO,
      utdypning: TEKST,
      ...BREVFELT,
    },
    ['type', 'gjelder', 'klar_over_utgiftene']
  ),
  innlegg: objekt(
    {
      type: { const: 'innlegg' },
      gjelder: ID,
      tittel: TEKST,
      utdypning: TEKST,
      dokumentasjon: liste(ID),
      ...BREVFELT,
    },
    ['type', 'gjelder', 'tittel', 'utdypning']
  ),
};

/** Den seneste kunnskapsdatoen etter § 34.1.3 i kommandoen, eller `undefined` (VS-U146 punkt 17). */
export function kunnskapsdatoIKommandoen(k: Kommando): string | undefined {
  if (k.type === 'kunnskapsdato') return k.klar_over_utgiftene;
  const varslene =
    k.type === 'send_varsel'
      ? k.varsler
      : k.type === 'krav' && k.spor === 'vederlag'
        ? varselvalgeneI(k.innhold)
        : [];
  return varslene
    .flatMap((v) => v.klar_over_utgiftene ?? [])
    .sort()
    .at(-1);
}

/** Kommandotypene kjernen tar imot, med et skjema for hver. */
export const KOMMANDOTYPER = Object.keys(SKJEMA) as Kommando['type'][];

export type Innhold = Record<string, unknown>;

/** Vedleggene kommandoen viser til. */
export const vedleggI = (k: Kommando): string[] => ('dokumentasjon' in k && k.dokumentasjon) || [];

/** De bestridte utsagnene kommandoen trekker bestridelsen av (EO-U95). */
export const trekkerBestridelsenAv = (k: Kommando): readonly string[] =>
  k.type === 'trekk_av_bestridelse'
    ? k.utsagn
    : (k.type === 'krav' || k.type === 'trekk' || k.type === 'aksept') && k.trekker_bestridelsen
      ? k.trekker_bestridelsen
      : [];

/** Det som er sporets eget i formen på et krav (#1783). */
export interface Kravform {
  /** Feilene i innholdet i kravet, med stien fra `$.innhold`. */
  feil(innhold: unknown): string[];
}

/** Formen på kravet i hvert spor. */
const KRAVFORM: Record<Spor, Kravform> = {
  forhold: KRAVFORM_I_FORHOLDET,
  vederlag: KRAVFORM_I_VEDERLAGET,
  frist: KRAVFORM_I_FRISTEN,
};

/**
 * Feilene i varslene i brevet. Bare varselet etter § 34.1.3 har kunnskapsdatoen (VS-U86 punkt 12).
 * Arbeidet står bare i varselet etter § 34.3.3 og § 34.4, der det er påkrevd (VS-U87
 * punkt 27). Varselet etter § 34.1.3 sier hvilke utgifter det gjelder. To varsler etter samme bestemmelse er bare
 * mulig etter disse tre (VS-U146 punkt 8).
 */
function varselfeil(k: Pick<Extract<Kommando, { type: 'send_varsel' }>, 'varsler'>): string[] {
  const feil: string[] = [];
  const sett = new Set<string>();
  k.varsler.forEach((v, i) => {
    const sti = `$.varsler[${i}]`;
    if (v.hjemmel !== '34.1.3' && v.klar_over_utgiftene !== undefined)
      feil.push(
        `${sti}.klar_over_utgiftene: bare varselet etter punkt 34.1.3 har datoen totalentreprenøren ble klar over at utgiftene ville påløpe`
      );
    else if (v.klar_over_utgiftene !== undefined && !erKalenderdato(v.klar_over_utgiftene))
      feil.push(
        `${sti}.klar_over_utgiftene: ${JSON.stringify(v.klar_over_utgiftene)} er ikke en dato på formen ÅÅÅÅ-MM-DD`
      );
    const kravpost = erKravpostvarselhjemmel(v.hjemmel);
    if (!kravpost && v.arbeid !== undefined)
      feil.push(
        `${sti}.arbeid: varselet etter punkt ${v.hjemmel} har ingen beskrivelse av arbeidet`
      );
    if (kravpost && !v.arbeid?.trim())
      feil.push(
        `${sti}.arbeid: mangler: et varsel etter punkt ${v.hjemmel} fra løsningen har en beskrivelse`
      );
    const saerskilt = v.hjemmel === '34.1.3';
    if (!saerskilt && v.utgifter !== undefined)
      feil.push(sti + '.utgifter: gjelder bare varselet etter punkt 34.1.3');
    if (!saerskilt && v.gjelder !== undefined)
      feil.push(
        `${sti}.gjelder: bare varselet etter punkt 34.1.3 sier hvilke utgifter det gjelder`
      );
    if (saerskilt && !v.gjelder?.trim())
      feil.push(
        `${sti}.gjelder: mangler: et varsel etter punkt 34.1.3 fra løsningen sier hvilke utgifter det gjelder`
      );
    if (!kravpost && !saerskilt && sett.has(v.hjemmel))
      feil.push(`${sti}.hjemmel: brevet har alt et varsel etter punkt ${v.hjemmel}`);
    sett.add(v.hjemmel);
  });
  return feil;
}

/** Feilene i formen, tomme når kommandoen kan vurderes. */
export function formfeil(kommando: unknown): string[] {
  if (!erObjekt(kommando)) return ['Kommandoen må være et objekt.'];
  const type = (kommando as { type?: unknown }).type;
  if (typeof type !== 'string' || !Object.hasOwn(SKJEMA, type))
    return [`Ukjent kommando: ${String(type)}`];
  const feil = feilI(kommando, SKJEMA[type as Kommando['type']]);
  for (const kontroll of FORMKONTROLLENE) {
    if (feil.length) break;
    feil.push(...kontroll(kommando, type as Kommando['type']));
  }
  return feil;
}

/**
 * En kontroll av formen etter skjemaet. `formfeil` kjører den neste bare når de foregående
 * ikke fant noen feil, i rekkefølgen i `FORMKONTROLLENE`.
 */
type Formkontroll = (kommando: Record<string, unknown>, type: Kommando['type']) => string[];

const formenIKravet: Formkontroll = (kommando, type) => {
  if (type !== 'krav') return [];
  const k = kommando as { spor: Spor; innhold: unknown };
  const feil = iSporet(KRAVFORM, k.spor).feil(k.innhold);
  // KA-U82: forbeholdet gjelder ikke påberopelsen av forholdet.
  if (k.spor === 'forhold' && 'forbehold' in k)
    feil.push('$.forbehold: påberopelsen av forholdet har ikke noe forbehold');
  const { varsler } = kommando as Pick<Extract<Kommando, { type: 'krav' }>, 'varsler'>;
  if (varsler && k.spor !== 'forhold')
    feil.push('$.varsler: bare påberopelsen av forholdet viser til varslene her');
  if (!feil.length && k.spor === 'frist') {
    const { viser_til: til } = k.innhold as {
      viser_til?: (Fristdokumentvalg | { kravet: true })[];
    };
    return datofeilIVarslene('innhold.viser_til', til ?? []);
  }
  return [...feil, ...datofeilIVarslene('varsler', varsler ?? [])];
};

const datofeilIVarslene = (
  felt: string,
  varslene: readonly (Varselvalg | Vederlagsvarselvalg)[]
): string[] =>
  varslene.flatMap((v) =>
    typeof v === 'object' && 'dato' in v && !erKalenderdato(v.dato) ? ikkeEnDato(felt, v.dato) : []
  );

const ikkeEnDato = (felt: string, dato: string): string[] => [
  `$.${felt}: ${JSON.stringify(dato)} er ikke en dato på formen ÅÅÅÅ-MM-DD`,
];

const formenIVarselet: Formkontroll = (kommando, type) =>
  type === 'send_varsel'
    ? varselfeil(kommando as unknown as Extract<Kommando, { type: 'send_varsel' }>)
    : [];

const kunnskapsdatoen: Formkontroll = (kommando) => {
  // VS-U86 punkt 12 og 14: datoen er en kalenderdag. I vederlagskravet kontrollerer sporet den.
  const kunnskapsdato = kommando.klar_over_utgiftene;
  return typeof kunnskapsdato === 'string' && !erKalenderdato(kunnskapsdato)
    ? [
        `$.klar_over_utgiftene: ${JSON.stringify(kunnskapsdato)} er ikke en dato på formen ÅÅÅÅ-MM-DD`,
      ]
    : [];
};

const svareneIBrevet: Formkontroll = (kommando, type) => {
  if (type !== 'brev') return [];
  const feil: string[] = [];
  const svar = (kommando as { svar: Svarutkast[] }).svar;
  if (!svar.length) feil.push('$.svar: brevet har ingen svar');
  // #2451. Nyttelasten prøver at hvert varsel står alene.
  // To ulike hjemler kan ha samme ID etter trekk. Om svarene gjelder et krav som
  // fortsatt står, avgjøres mot saken i svarbrevet (VS-U146 punkt 16).
  const maal = svar.map((s) =>
    JSON.stringify([s.spor, s.gjelder, s.spor === 'frist' && hjemmelForFristutkast(s.vurderinger)])
  );
  if (new Set(maal).size !== svar.length)
    feil.push('$.svar: to svar i samme spor gjelder det samme');
  return feil;
};

const vedleggene: Formkontroll = (kommando) => {
  const vedlegg = vedleggI(kommando as unknown as Kommando);
  return new Set(vedlegg.map(vedleggsnoekkel)).size !== vedlegg.length
    ? ['$.dokumentasjon: samme vedlegg står to ganger']
    : [];
};

/**
 * OV-U79, OV-U150 punkt 2: dokumentet har en dato, en beskrivelse som ikke er tom, og sendemåten når det
 * er et brev. Et varsel gjelder én bestemmelse (VS-U146 punkt 8). Bare et punkt i en retting har ID-en til punktet det retter.
 */
const dokumentet: Formkontroll = (kommando, type) => {
  if (type !== 'registrert_brev') return [];
  const k = kommando as unknown as Extract<Kommando, { type: 'registrert_brev' }>;
  const ider = k.innhold.flatMap((p) => p.id ?? []);
  return [
    ...(erKalenderdato(k.sendt)
      ? []
      : [`$.sendt: ${JSON.stringify(k.sendt)} er ikke en dato på formen ÅÅÅÅ-MM-DD`]),
    ...(k.beskrivelse.trim() ? [] : ['$.beskrivelse: dokumentet har ingen beskrivelse']),
    ...(k.korrespondansetype === 'brev' && k.sendemaate === undefined
      ? ['$.sendemaate: sendemåten for brevet mangler']
      : []),
    ...(k.korrespondansetype !== 'brev' && k.sendemaate !== undefined
      ? ['$.sendemaate: bare et brev har sendemåten']
      : []),
    ...(ider.length && k.retter === undefined
      ? ['$.innhold: bare et punkt i en retting har en ID']
      : []),
    ...(new Set(ider).size !== ider.length ? ['$.innhold: to punkter har samme ID'] : []),
    ...k.innhold.flatMap((p, i) => {
      if (p.utgifter !== undefined && (p.art !== 'varsel' || p.hjemmel !== '34.1.3'))
        return ['Bare varselet etter punkt 34.1.3 angir typen utgifter.'];
      if (p.art !== 'varsel') return [];
      if (p.hjemmel === undefined)
        return [`$.innhold[${i}].hjemmel: varselet har ingen bestemmelse`];
      return p.spor === undefined || p.spor === VARSELSPOR[p.hjemmel]
        ? []
        : [`$.innhold[${i}].spor: varselet etter punkt ${p.hjemmel} står i et annet spor`];
    }),
  ];
};

const formenIInnlegget: Formkontroll = (kommando, type) => {
  if (type !== 'innlegg') return [];
  const feil: string[] = [];
  // MM-U47 punkt 2 og designdelen: innlegget har en tittel og en tekst.
  const tittel = kommando.tittel as string;
  if (!tittel.trim()) feil.push('$.tittel: innlegget har ingen tittel');
  // Tittelen står på én linje i brevhodet, over referansene (LV-U23).
  else if (/[\t\n\v\f\r]/.test(tittel)) feil.push('$.tittel: tittelen må stå på én linje');
  if (!(kommando.utdypning as string).trim()) feil.push('$.utdypning: innlegget har ingen tekst');
  return feil;
};

/** Påberopelsen, og trekket eller godtakelsen som gjelder den, endrer ikke bestridelsen av en post. */
const trekketAvBestridelsenISporet: Formkontroll = (kommando) =>
  kommando.trekker_bestridelsen !== undefined && kommando.spor === 'forhold'
    ? ['$.trekker_bestridelsen: bestridelsen av en post trekkes ikke i et brev om forholdet']
    : [];

const datoenIKorrigeringen: Formkontroll = (kommando, type) => {
  if (type !== 'korrigering') return [];
  const { felt, dato } = korrigertDato(
    kommando as unknown as Extract<Kommando, { type: 'korrigering' }>
  );
  return erKalenderdato(dato)
    ? []
    : [`$.${felt}: ${JSON.stringify(dato)} er ikke en dato på formen ÅÅÅÅ-MM-DD`];
};

const datoeneIVarselendringen: Formkontroll = (kommando) => {
  const k = kommando as unknown as Kommando;
  if (k.type === 'bytte_av_varsel' || k.type === 'viser_til_varsel')
    return datofeilIVarslene('til', k.til);
  return k.type === 'retting_av_varseldato' && !erKalenderdato(k.til)
    ? ikkeEnDato('til', k.til)
    : [];
};

const FORMKONTROLLENE: readonly Formkontroll[] = [
  formenIKravet,
  formenIVarselet,
  kunnskapsdatoen,
  svareneIBrevet,
  vedleggene,
  dokumentet,
  formenIInnlegget,
  datoenIKorrigeringen,
  trekketAvBestridelsenISporet,
  datoeneIVarselendringen,
];
