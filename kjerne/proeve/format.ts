/**
 * Det nye formatet i #3498 som typer, slik det måtte bli for forløpet i prøven. Prøvekode: Grenen
 * merges ikke, og navnene er ikke vedtatt. Utgangspunktet er `proeven/formatet.ts` på
 * `claude/maalbilde-kjernen-3498`. FUNN merker det som måtte endres der.
 */
import type { Avsnitt, Blankettramme, Brevhode, Part, Vedlegg } from '../typer.ts';

export type { Part };
export type ID = string;
export type Dato = string;
export type Minst1<T> = [T, ...T[]];

/** Brevet eller dokumentet noe står i, med datoen slik den var da parten viste til det. */
export interface Sted {
  hendelse: ID;
  dato: Dato;
}

/** De særskilte utgiftene i punkt 34.1.3, bokstav for bokstav i kontrakten. */
export type Utgift = 'produktivitet' | 'rigg_og_drift';
export type Vederlagshjemmel = '34.1.2' | '34.1.3' | '34.3.3' | '34.4';

/**
 * Varselhenvisningen. ID-en følger varselet gjennom versjonene.
 * FUNN 1: `gjelder` etter punkt 34.1.3 er `utgifter`, en av to verdier, og ikke tekst. Skjemaet må
 * vite om varselet gjelder utgiftene i kravposten for å foreslå det.
 */
export type Varsel = { id: ID; sted: Sted } & (
  | { hjemmel: '34.1.2'; gjelder?: string }
  | { hjemmel: '34.1.3'; utgifter: Utgift; klar_over_utgiftene?: Dato }
  | { hjemmel: '34.3.3' | '34.4'; gjelder: string }
);

/** Hvor og når standpunktet først ble gitt (P3, P13). */
export interface FoerstGitt {
  sted: Sted;
}

// ── Kravet ──

export interface Paaberopelse {
  id: ID;
  spor: 'forhold';
  hovedkategori: string;
  underkategori: string;
  klar_over_forholdet: Dato;
}

export type Vederlagspost = {
  /** Følger kravposten gjennom versjonene. */
  id: ID;
  betegnelse: string;
  beskrivelse: string;
  saerskilt?: Utgift;
  /** ID-ene til varslene i kravet som posten bygger på. */
  varsler?: Minst1<ID>;
} & (
  | { oppgjoersform: 'tilbud'; beloep: number }
  | { oppgjoersform: 'enhetspriser'; justert?: true; anslag?: number }
  | { oppgjoersform: 'regningsarbeid'; kostnadsoverslag?: number }
);

export interface Vederlagskrav {
  id: ID;
  spor: 'vederlag';
  erstatter?: ID;
  /** Alle varslene kravet bygger på. */
  varsler?: Minst1<Varsel>;
  poster: Minst1<Vederlagspost>;
}
export type Krav = Paaberopelse | Vederlagskrav;

// ── Svaret ──

export interface Innsigelse {
  varsel: ID;
  mener: 'for_sent' | 'mangler';
}
export interface Ingenting {
  ingenting: true;
}
export type OmForholdet = { resultat: 'godkjent' | 'avslaatt' | 'frafalt' };
export type OmVederlaget =
  | { beloep: number }
  | { oppgjoersform: 'enhetspriser'; justert?: true; begrenset_av?: Minst1<ID> }
  | { oppgjoersform: 'regningsarbeid'; begrenset_av?: Minst1<ID> };

/** Det byggherren godkjenner hvis innsigelsene fører fram, og leddene foran ikke gjør det (P15). */
export interface Ledd<G> {
  hvis: 'varselet';
  innsigelser: Minst1<Innsigelse>;
  godkjenner: G | Ingenting;
}
export interface Standpunkt<G> {
  ledd?: Minst1<Ledd<G>>;
  ellers: G | Ingenting;
}
export type Postsvar = Standpunkt<OmVederlaget> & { post: ID };

interface Svarhode {
  id: ID;
  gjelder: ID;
  regelversjon: number;
}
export type Forholdssvar = Svarhode & { spor: 'forhold' } & Standpunkt<OmForholdet>;
export type Vederlagssvar = Svarhode & {
  spor: 'vederlag';
  /** Svaret godkjenner hele kravet (HF-U23, MM-U60 punkt 3). Det er ikke det samme som sammenfall. */
  godkjenner_alt?: true;
  poster: Minst1<Postsvar>;
};
export type Svar = Forholdssvar | Vederlagssvar;

// ── Utsagnene ──

/**
 * Det partene er enige om for én kravpost etter en godtakelse, og det totalentreprenøren har gitt opp.
 * FUNN 2: Formatet hadde bare `gjelder`. `gitt_opp` er kravet fratrukket enigheten, og bare for et
 * krav med et beløp. For en oppgjørsform sier ikke vedtakene hva som er gitt opp.
 */
export interface Enighet {
  post: ID;
  enige_om: OmVederlaget | Ingenting;
  gitt_opp?: { beloep: number };
  godtar?: Minst1<Innsigelse>;
}

export type Utsagn =
  | ({ art: 'varsel' } & Varsel)
  | {
      id: ID;
      art: 'aksept';
      gjelder: ID;
      regelversjon: number;
      utfall: Minst1<Enighet>;
      foerst_gitt?: FoerstGitt;
    };
export type Aksept = Extract<Utsagn, { art: 'aksept' }>;

// ── Hendelsene ──

interface Rad {
  id: ID;
  part: Part;
  dato: Dato;
}

/** Det løsningen fryser med brevet, i de feltene brevet har i dag (FM-09, uendret). */
export interface Frosset {
  brevtekst: Minst1<Avsnitt>;
  brevtittel: string;
  traadtittel: string;
  brevnummer: number;
  merking: string | null;
  brevhode: Brevhode | null;
  blankettramme: Blankettramme;
  dokumentasjon: Vedlegg[];
}

export type Brev = Rad & {
  type: 'brev';
  krav?: Minst1<Krav>;
  svar?: Minst1<Svar>;
  utsagn?: Minst1<Utsagn>;
  frosset: Frosset;
};

export type Dokumentart = 'varsel' | 'krav' | 'svar' | 'godtakelse' | 'annet';
/** Noe som er sagt utenfor løsningen (P1). Ingen regel om utfallet leser det. */
export type Dokument = Rad & {
  type: 'dokument';
  sendt: Dato;
  korrespondansetype: 'brev' | 'e_post' | 'moetereferat';
  innhold: Minst1<{ avsender: Part; art: Dokumentart; spor?: 'forhold' | 'vederlag' }>;
  beskrivelse?: string;
};
export type Hendelse = Brev | Dokument;

export const vederlagskravI = (b: Brev): Vederlagskrav | undefined =>
  b.krav?.find((k): k is Vederlagskrav => k.spor === 'vederlag');
export const vederlagssvarI = (b: Brev): Vederlagssvar | undefined =>
  b.svar?.find((s): s is Vederlagssvar => s.spor === 'vederlag');
export const akseptI = (b: Brev): Aksept | undefined =>
  b.utsagn?.find((u): u is Aksept => u.art === 'aksept');
export const varslerI = (b: Brev): Varsel[] => [
  ...(b.utsagn ?? []).flatMap((u) => (u.art === 'varsel' ? [u] : [])),
  ...(vederlagskravI(b)?.varsler ?? []).filter((v) => v.sted.hendelse === b.id),
];
