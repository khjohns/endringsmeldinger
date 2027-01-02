/**
 * Skjemaet for ny sak i Varden (BF-05, #1481): forholdene TE kan påberope, kommandoene
 * skjemaet bygger av kjernens typer, og grensen det sender gjennom. Saken, korrespondansen
 * og den første påberopelsen lagres i én handling (KT-U11), så skjemaet sender begge
 * kommandoene samlet. Demoruta fyller grensen i minnet, og saksruta med kommandoen fra #1487.
 */

import { KRAV_STRUKTUR_NS8407 } from '#lib/constants/categories.ts';
import { getKontraktsregel, type Kontraktsregel } from '#lib/constants/kontraktsregler.ts';
import type {
  Avsnittsinndeling,
  ForhaandsvistBrev,
  Varselvalg,
} from '#kjerne/kommandoer/kommando.ts';
import { kravMotNySak, type Brev, type Saksmerking } from '#lib/kjernesak/brevtekst.ts';
import {
  PROGRAMFEIL,
  type Programfeil,
  type Sendeavvisning,
} from '#lib/kjernesak/kontekst.svelte.ts';
import { datofeltene, type OppgittDato } from '#kjerne/spor/forhold/format.ts';
import { FORHOLDSGRUPPER } from '#kjerne/spor/forhold/tekst.ts';
import {
  kategoriFraKatalogen,
  tilKatalogen,
  UNDERKATEGORI_FRA_KATALOGEN,
} from '#kjerne/format/koder.ts';
import type { Kjerne } from '#kjerne/versjon.ts';
import { registreringen, type Korrespondansevalg } from './korrespondansen';
import { NYSAK } from './tekster/nysak';
import type {
  Avsnitt,
  Blankettramme,
  Brevhode,
  Korrespondansetype,
  Part,
  Rammetekst,
  Vedlegg,
} from '#kjerne/typer.ts';

/** Brevet avsenderen kontrollerer i brevkontrollen. */
export type Kontrollbrev = {
  avsnitt: Avsnitt[];
  brevhode?: Brevhode;
  merking: string | null;
  deresRef: string[];
  tittel: string | null;
  rammetekst?: Rammetekst;
  blankettramme?: Blankettramme;
  inndeling: Avsnittsinndeling[];
};

/** Varselet etter punkt 32.2 som er gitt før, slik serveren tar det (`VARSEL_I_NY_SAK`). */
export type VarseletINySak = Pick<
  ReturnType<typeof registreringen>,
  'sendt' | 'sendemaate' | 'dokumentasjon'
> & { korrespondansetype: Korrespondansetype; beskrivelse: string };

/** Opprettelsen og påberopelsen, med brevteksten kjernen laget i brevkontrollen. */
export interface NySak {
  /** ID-en saken får, bestemt før sendingen (LV-U4). */
  sakId: string;
  opprettelse: { type: 'opprett_sak'; sakstittel: string };
  paaberopelse: Paaberopelse;
  /** Dokumentet med varselet, lagt til før påberopelsen (VS-U146 punkt 10). */
  varsel?: VarseletINySak;
  /** Saken den nye kommer fra (GR-U40 punkt 9). Brevet nevner den ikke. */
  fraSak?: string;
  brev: ForhaandsvistBrev;
  /** Brevet avsenderen så, når forsøket skal gjenopptas etter ny innlasting. */
  kontrollertBrev?: Kontrollbrev;
  /** Skjemaet slik det var sendt, så et nytt forsøk etter ny innlasting sender det samme (#1526). */
  utkast: Utfylling;
  /** Virkningene i brevkontrollen. Et forsøk fra før feltet kom, har dem ikke. */
  virkninger?: string[];
}

/** Det brevet, virkningene og sendingen er laget av, slik skjemaet var da parten ba om brevet (#3745). */
export type NySakGrunnlag = Omit<NySak, 'sakId' | 'brev' | 'kontrollertBrev'>;

export type Paaberopelse = {
  type: 'krav';
  spor: 'forhold';
  innhold: Record<string, unknown>;
  utdypning?: string;
  /** Vedleggene lastet opp før saken finnes (#1037). */
  dokumentasjon?: string[];
  /** Bare i en sak som finnes. En ny sak har dokumentet i `varsel`. */
  varsler?: Varselvalg[];
};

/** Vedlegget i mellomlageret, med størrelsen, som `Kjernevedlegg` i `#lib/api/kjerne.ts`. */
export type Kjernevedlegg = Vedlegg & { stoerrelse: number };

/** Vedleggene kommandoen viser til, med ID-en som nøkkel, så kjernen kan lage brevet (VS-U53). */
/** Feltet kommandoen viser til vedleggene med. Uten vedlegg står det ikke. */
export const vedleggsfelt = (vedlegg: readonly Kjernevedlegg[]) =>
  vedlegg.length ? { dokumentasjon: vedlegg.map((v) => v.vedlegg_id) } : {};

export const vedleggskart = (vedlegg: readonly Kjernevedlegg[]) =>
  new Map(
    vedlegg.map(({ vedlegg_id, filnavn, innhold_sha256 }) => [
      vedlegg_id,
      { vedlegg_id, filnavn, innhold_sha256 },
    ])
  );

/**
 * Grensen for vedleggene i et utkast. Før saken finnes (#1037), er den `lastOppVedleggForNySak` og
 * `slettVedleggForNySak` i saksruta, og minnet i demoruta. I en sak er den `utkastvedlegg`.
 */
export interface VedleggForNySak {
  lastOpp(fil: File): Promise<Kjernevedlegg>;
  slett(vedleggId: string): Promise<unknown>;
}

/** Filnavnene som lastes opp, og feilene fra den siste opplastingen, slik filvalget viser dem. */
export interface Opplastingsstatus {
  venter: string[];
  feil: string[];
}

/**
 * Grensen skjemaet sender gjennom, som `send?` i `lagKjernesak`. Den gir saken som ble
 * opprettet, eller kaster med meldingen som vises i sendepanelet. Ingen sak finnes etter
 * en avvisning (KT-U11).
 */
export type SendNySak = (nySak: NySak) => Promise<{ sakId: string }>;

/**
 * Ett forhold i velgeren, med katalogens koder kjernen oversetter (`kategoriFraKatalogen`).
 * `punkt` er hjemmelen kjernen setter i brevet (`kjerne/spor/forhold/tekst.ts`, #1533).
 */
export interface Forholdet {
  gruppe: string;
  kode: string;
  navn: string;
  punkt: string;
  beskrivelse: string;
  regel: Kontraktsregel | null;
}

/**
 * Forholdene i kjernens grupper (OV-U77, OV-U78), så brevet og velgeren sier det samme (svaret på
 * Q3 i #1488). Regelen slås opp med punktet kjernen skriver (#1845); beskrivelsen er katalogens.
 */
export const FORHOLDENE: { navn: string; forhold: Forholdet[] }[] = FORHOLDSGRUPPER.map((g) => ({
  navn: g.navn,
  forhold: g.forhold.map((f) => {
    const kode = tilKatalogen(UNDERKATEGORI_FRA_KATALOGEN, f.kode) as string;
    const gruppe = KRAV_STRUKTUR_NS8407.find((k) => k.hjemler.some((h) => h.kode === kode))!;
    return {
      gruppe: gruppe.kode,
      kode,
      navn: f.navn,
      punkt: f.hjemmel,
      beskrivelse: gruppe.hjemler.find((h) => h.kode === kode)!.beskrivelse,
      regel: getKontraktsregel(f.hjemmel),
    };
  }),
}));

export interface Forholdsvalg {
  gruppe: string;
  kode: string;
}

/** Forholdene der feltene heter «pålegget» (F-5, VS-U26): punkt 32.1, 14.6, 24.2.2 og offentlig myndighet. */
const PAALEGG = (kode: string) =>
  ['IRREG', 'VALGRETT', 'SVAR_VARSEL'].includes(kode) || kode.startsWith('LOV_');

export interface Feltene {
  dato: OppgittDato | null;
  /** Den andre datoen kategorien kan ha i stedet (VS-U146 punkt 17). */
  annenDato: OppgittDato | null;
  beskrivelse: string;
  datotekst: string | null;
  /** Feilmeldingen når datoen mangler, med samme hendelse som ledeteksten. */
  datoMangler: string | null;
  /** Brevet sier at TE varsler etter punkt 32.2, der bestemmelsen gjelder (GR-U31, F-5). */
  punkt322: boolean;
  endringsordre: boolean;
}

/**
 * Feltene før forholdet er valgt: ledetekstene for et pålegg, som i skissen versjon 3. De
 * følger forholdet når det er valgt (F-5, akseptkriterium 1 i #1481).
 */
export const FELTENE_UTEN_FORHOLD: Feltene = {
  dato: null,
  annenDato: null,
  beskrivelse: 'Beskrivelse av pålegget',
  datotekst: NYSAK.datoen(true),
  datoMangler: NYSAK.oppgiDatoen(true),
  punkt322: false,
  endringsordre: false,
};

export const kategoriFor = (valg: Forholdsvalg) =>
  kategoriFraKatalogen({ hovedkategori: valg.gruppe, underkategori: valg.kode });

/**
 * Ledetekstene og feltene som følger forholdet (F-5, VS-U26, GR-U16), og datoen totalentreprenøren har valgt når
 * kategorien kan ha begge (VS-U146 punkt 17).
 */
export function feltene(valg: Forholdsvalg, kjerne: Kjerne, valgtDato?: OppgittDato): Feltene {
  const { hovedkategori, underkategori } = kategoriFor(valg);
  const datoene = datofeltene(hovedkategori, underkategori);
  const vanlig = PAALEGG(valg.kode) ? 'paalegg_mottatt' : 'klar_over_forholdet';
  const dato =
    datoene.find((d) => d === valgtDato) ?? datoene.find((d) => d === vanlig) ?? datoene[0] ?? null;
  const paalegg = datoene.length > 1 ? dato === 'paalegg_mottatt' : PAALEGG(valg.kode);
  return {
    dato,
    annenDato: datoene.find((d) => d !== dato) ?? null,
    beskrivelse: paalegg ? 'Beskrivelse av pålegget' : 'Beskrivelse av forholdet',
    datotekst: dato === null ? null : NYSAK.datoen(paalegg),
    datoMangler: dato === null ? null : NYSAK.oppgiDatoen(paalegg),
    punkt322: kjerne.regler.gjelderVarslingsplikten(hovedkategori, underkategori),
    endringsordre: underkategori === 'endringsordre',
  };
}

export function forholdet(valg: Forholdsvalg) {
  return FORHOLDENE.flatMap((g) => g.forhold).find((f) => f.kode === valg.kode)!;
}

export interface Utfylling {
  forhold: Forholdsvalg;
  tittel: string;
  beskrivelse: string;
  dato: string;
  /** Datoen totalentreprenøren har valgt når kategorien kan ha begge. */
  datofelt?: OppgittDato;
  endringsordre: string;
  vedlegg: Kjernevedlegg[];
  /** Varselet etter punkt 32.2 som er gitt før, i et dokument som legges ved. Bare i en ny sak. */
  varsel?: Korrespondansevalg | null;
  /** Saken den nye kommer fra. Bare i en ny sak. */
  fraSak?: string;
  /** Varslene påberopelsen bygger på i en sak som finnes (`valgteVarsler`). */
  varsler?: string[];
}

/** Skjemaet mens det fylles ut, også før forholdet er valgt. */
export interface Paaberopelsesskjema extends Omit<Utfylling, 'forhold'> {
  forhold: Forholdsvalg | null;
  /** Statusen for filvalget, som står når TE forlater skjemaet. */
  opplasting: Opplastingsstatus;
}

export const tomtPaaberopelsesskjema = (start: Partial<Utfylling> = {}): Paaberopelsesskjema => ({
  forhold: null,
  tittel: '',
  beskrivelse: '',
  dato: '',
  endringsordre: '',
  vedlegg: [],
  ...start,
  opplasting: { venter: [], feil: [] },
});

/** TE har ikke valgt, skrevet eller lagt ved noe. */
export const erTomtPaaberopelsesskjema = (s: Paaberopelsesskjema) =>
  !s.forhold &&
  !s.varsel &&
  !s.vedlegg.length &&
  !(s.beskrivelse + s.dato + s.endringsordre).trim();

/** Vedleggene til påberopelsen. Dokumentet med varselet ligger også ved den. */
const alleVedleggene = (u: Utfylling, varsel: Korrespondansevalg | null) => [
  ...u.vedlegg,
  ...(varsel?.vedlegg ?? []),
];

/**
 * Kommandoene for utfyllingen. Tittelen er sakstittelen (avgjørelse 2 i #666, G-3). `varsler` er varslene i en
 * sak som finnes.
 */
export function kommandoene(u: Utfylling, kjerne: Kjerne, varsler?: Varselvalg[]) {
  const kategori = kategoriFor(u.forhold);
  const f = feltene(u.forhold, kjerne, u.datofelt);
  const gittFoer = u.varsel || null;
  const vedlegg = alleVedleggene(u, gittFoer);
  const utdypning = u.beskrivelse.trim();
  const opprettelse = { type: 'opprett_sak' as const, sakstittel: u.tittel.trim() };
  const paaberopelse: Paaberopelse = {
    type: 'krav',
    spor: 'forhold',
    innhold: {
      hovedkategori: kategori.hovedkategori,
      underkategori: kategori.underkategori,
      ...(f.dato && u.dato ? { [f.dato]: u.dato } : {}),
      ...(f.endringsordre && u.endringsordre.trim()
        ? { endringsordre: u.endringsordre.trim() }
        : {}),
    },
    ...(utdypning ? { utdypning } : {}),
    ...vedleggsfelt(vedlegg),
    ...(varsler ? { varsler } : {}),
  };
  // Skjemaet krever typen og beskrivelsen før brevet lages (`korrespondansefeilene`).
  const varsel = gittFoer && (registreringen(gittFoer) as VarseletINySak);
  return { opprettelse, paaberopelse, vedlegg, ...(varsel ? { varsel } : {}) };
}

/**
 * Brevet kjernen lager for påberopelsen mot en ny sak, prøvd med `sendes` (#1271, GR-U15).
 * Kjernen slår opp vedleggene påberopelsen binder, som serveren gjør (#1037). En programfeil i
 * kjernen blir `PROGRAMFEIL`, som i `brev` i `lagKjernesak`, så skjemaet ikke velter (#898).
 */
export function brevet(
  u: Utfylling,
  sakId: string,
  merking: Saksmerking,
  kjerne: Kjerne
): Brev | Programfeil {
  try {
    const { opprettelse, paaberopelse, vedlegg, varsel } = kommandoene(u, kjerne);
    return kravMotNySak(
      opprettelse,
      paaberopelse,
      'TE',
      merking,
      kjerne,
      vedleggskart(vedlegg),
      sakId,
      varsel
    );
  } catch (e) {
    console.error(e);
    return { programfeil: PROGRAMFEIL };
  }
}

/**
 * Det brevkontrollen trenger av saken: `Kjernesakkontekst` for en sak som finnes, og
 * skjemaets sending for en ny sak, der saken først finnes etter sendingen (KT-U11).
 */
export interface Brevsending {
  readonly part: Part | null;
  readonly saksbilde: { tittel: string | null } | null;
  readonly sender: boolean;
  readonly feil: string | null;
  /** Sikker avvisning fra serveren i en eksisterende sak. */
  readonly sendeavvisning?: Sendeavvisning | null;
  readonly nummerEndret?: boolean;
  readonly usikkertUtfall?: boolean;
  /** Det usikre utfallet gjelder `kommando`, så «Prøv å sende igjen» sender det samme brevet. */
  venterPaa?(kommando: Record<string, unknown>): boolean;
  provIgjen?(): Promise<boolean>;
  send(kommando: Record<string, unknown>, brev?: ForhaandsvistBrev): Promise<boolean>;
  fjernFeil(): void;
}
