/**
 * Formatet i ../formatet.md som typer. Prøvekode, ikke produksjon. Navnene er forslag og ikke vedtatt.
 * Bestemmelsene i vedtakene er P1–P19 og V1–V8 i VS-U146 og OV-U150.
 */

export type ID = string;
export type Dato = string;
export type Part = 'TE' | 'BH';
export type Spor = 'forhold' | 'vederlag' | 'frist';
export type Hjemmel = '32.2' | '33.4' | '33.6.1' | '33.6.2' | '34.1.2' | '34.1.3' | '34.3.3' | '34.4';
type Minst1<T> = [T, ...T[]];

// ── Stedet og varselet ──────────────────────────────────────────────────────────────────────

/** Et brev eller et dokument, med datoen slik den var da parten viste til det. Også brevet stedet selv står i. */
export interface Sted {
  hendelse: ID;
  /** Kravet, svaret eller utsagnet i brevet, når brevet har flere. */
  element?: ID;
  dato: Dato;
  /** En annen sak i prosjektet, med det brevet eller dokumentet kalles der. */
  sak?: { id: ID; betegnelse: string };
}

/**
 * Varselhenvisningen, den eneste formen. ID-en følger varselet i alle versjoner og i andre saker, også når
 * datoen rettes (P11). Den samme e-posten brukt etter to bestemmelser er to varsler med hver sin ID (P8).
 */
export type Varsel = { id: ID; sted: Sted } & (
  /** `gjelder` er grunnen, utgiftene eller arbeidet (P8). En sak kan ha flere varsler etter 33.4, ett for hver grunn. */
  | { hjemmel: '33.4' | '34.3.3' | '34.4'; gjelder: string }
  | { hjemmel: '34.1.3'; gjelder: string; klar_over_utgiftene?: Dato }
  /** Det første svaret på forespørselen: dagene, eller hvorfor de ikke kan beregnes (V4). */
  | { hjemmel: '33.6.2'; svarer_paa: Minst1<Sted> }
  /**
   * `bygger_paa` er varslene etter 33.4 dagene gjaldt. Står bare i et krav som svarer på en forespørsel, når dagene
   * ble krevd før den. Avhenger av spørsmål 60 i #3462.
   */
  | { hjemmel: '33.6.1'; gjelder?: string; bygger_paa?: Minst1<ID> }
  | { hjemmel: '32.2' | '34.1.2'; gjelder?: string }
);

/** Hvor og når standpunktet først ble gitt (P3, P13). */
export interface FoerstGitt {
  sted: Sted;
  /** Varselet innsigelsen da gjaldt, når det var et annet. */
  gjaldt?: Varsel;
  /** Det dokumentet svarte på, når det ikke var det siste kravet. */
  svarte_paa?: Sted;
}
interface KanVaereGittFoer {
  foerst_gitt?: FoerstGitt;
}

// ── Påberopelsen og kravet ──────────────────────────────────────────────────────────────────

/** `varsler` er alle varslene kravet eller påberopelsen bygger på. Postene viser til dem med ID. */
interface Kravhode extends KanVaereGittFoer {
  id: ID;
  erstatter?: ID;
  varsler?: Minst1<Varsel>;
}

export type Paaberopelse = Kravhode & { spor: 'forhold'; underkategori: string } & (
    | { hovedkategori: string; paalegg_mottatt: Dato }
    | { hovedkategori: string; klar_over_forholdet: Dato }
    | { hovedkategori: 'endring'; endringsordre: string }
  );

interface Posthode extends KanVaereGittFoer {
  /** Følger posten gjennom versjonene. */
  id: ID;
  varsler?: Minst1<ID>;
}

export type Vederlagspost = Posthode & {
  betegnelse: string;
  beskrivelse: string;
  saerskilt?: 'produktivitet' | 'rigg_og_drift';
  pns?: string;
  bestrider?: ID;
} & (
    | { oppgjoersform: 'tilbud'; beloep: number }
    | { oppgjoersform: 'enhetspriser'; anslag?: number }
    | { oppgjoersform: 'enhetspriser'; justert: true; enhetspriser: Minst1<string>; anslag?: number }
    | { oppgjoersform: 'regningsarbeid'; kostnadsoverslag?: number }
  );

export type Fristpost = Posthode & {
  frist: { frist_id?: number; nummer?: string; navn: string };
  dager: number;
  /**
   * Står når kravet svarer på en forespørsel: hvor mange av dagene som bygger på varselet etter 33.4 det ble
   * spurt om. Resten trenger ikke fordeles, og hindringene kan overlappe, så delene må ikke bli `dager`.
   */
  svarte_dager?: Minst1<{ varsel: ID; dager: number }>;
};

export type Vederlagskrav = Kravhode & { spor: 'vederlag'; poster?: Minst1<Vederlagspost>; trekker?: Minst1<ID> };
export type Fristkrav = Kravhode & { spor: 'frist'; poster: Minst1<Fristpost>; trekker?: Minst1<ID> };
export type Krav = Paaberopelse | Vederlagskrav | Fristkrav;

// ── Svaret ──────────────────────────────────────────────────────────────────────────────────

export type Innsigelse = KanVaereGittFoer &
  (
    | { varsel: ID; mener: 'for_sent' | 'mangler' }
    /** Forespørselen etter 33.6.2 er ikke besvart, så det finnes ikke noe varsel å vise til. */
    | { foresporsel: ID; mener: 'mangler' }
  );

/** Det svareren sier uten noen følge: V8, og at en begrunnelse ikke er et svar (VS-U95). */
export type Merknad = KanVaereGittFoer & { varsel: ID; mener: 'for_sent' | 'mangler' | 'ikke_et_svar' };

/** Kravet er tapt, når posten ikke har et beløp eller dager å sette til 0. */
export type Ingenting = KanVaereGittFoer & { ingenting: true };
export type OmForholdet = KanVaereGittFoer & { resultat: 'godkjent' | 'avslaatt' | 'frafalt' };
export type OmBeloepet = KanVaereGittFoer &
  ({ beloep: number; blir_null?: true } | { deler: Minst1<{ varsel: ID; beloep: number }> });
export type OmDagene = KanVaereGittFoer &
  ({ dager: number; blir_null?: true } | { deler: Minst1<{ varsel: ID; dager: number }> });
/**
 * Oppgjørsformen, uten et beløp. `begrenset_av` er varslene som begrenser den: etter 34.1.3 gjelder den ikke
 * de påløpte utgiftene, og etter 34.3.3 justeres prisene bare slik svareren måtte forstå (VS-U148).
 */
export type OmFormen = KanVaereGittFoer & { begrenset_av?: Minst1<ID> } & (
    | { oppgjoersform: 'enhetspriser'; justert?: true }
    | { oppgjoersform: 'regningsarbeid' }
  );
export type OmVederlaget = OmBeloepet | OmFormen;

/** Det som godkjennes hvis `hvis` fører fram, og leddene foran ikke gjør det (P15). */
export type Ledd<G> = { id: ID; godkjenner: G | Ingenting } & (
  | { hvis: 'varselet'; innsigelser: Minst1<Innsigelse> }
  | (KanVaereGittFoer & { hvis: 'ikke_hindret' | 'annen_oppgjoersform' })
);

/** Leddene i rekkefølge, og det som godkjennes når ingen av dem fører fram. */
export interface Standpunkt<G> {
  ledd?: Minst1<Ledd<G>>;
  ellers: G | Ingenting;
  merknader?: Minst1<Merknad>;
}
export type Postsvar<G> = Standpunkt<G> & { id: ID; post: ID };

interface Svarhode {
  id: ID;
  gjelder: ID;
  erstatter?: ID;
  /** Påkrevd i dag. Et svar på et krav fra byggherren har den ikke (#2714). */
  paaberopelse?: ID;
  akseptfrist?: Dato;
  regelversjon: number;
}
export type Forholdssvar = Svarhode & { spor: 'forhold'; varslingsplikt?: true } & Standpunkt<OmForholdet>;
export type Vederlagssvar = Svarhode & {
  spor: 'vederlag';
  godkjenner_alt?: true;
  poster: Minst1<Postsvar<OmVederlaget> & { krever_tilbud?: true }>;
};
export type Fristsvar = Svarhode & { spor: 'frist'; godkjenner_alt?: true; poster: Minst1<Postsvar<OmDagene>> };
export type Svar = Forholdssvar | Vederlagssvar | Fristsvar;

// ── Utsagnene ───────────────────────────────────────────────────────────────────────────────

export type Utsagn =
  | ({ art: 'varsel' } & Varsel)
  /** Ett varsel om gangen, og bare før noe som står, bygger på det (P16). `justeres` bare etter V7. */
  | (KanVaereGittFoer & {
      id: ID;
      art: 'svar_paa_varsel';
      varsel: ID;
      mener?: Merknad['mener'];
      justeres?: boolean;
    })
  /** Forespørselen etter 33.6.2 gjelder ett varsel etter 33.4 (oppdragsgiver 25.12). Varselet kan stå i et dokument. */
  | (KanVaereGittFoer & { id: ID; art: 'foresporsel'; varsel: Varsel })
  /** Byttet og rettingen av datoen (P11). En rettet dato er det samme varselet, altså samme ID, med ny dato. */
  | { id: ID; art: 'varselbytte'; poster: Minst1<ID>; fra: ID; til: Minst1<Varsel> }
  | (KanVaereGittFoer & { id: ID; art: 'trekk'; gjelder: ID })
  | (KanVaereGittFoer & { id: ID; art: 'aksept'; gjelder: ID; regelversjon: number })
  | { id: ID; art: 'korrigering'; gjelder: ID; paalegg_mottatt: Dato }
  | { id: ID; art: 'korrigering'; gjelder: ID; klar_over_forholdet: Dato }
  | { id: ID; art: 'kunnskapsdato'; varsel: ID; klar_over_utgiftene: Dato }
  | { id: ID; art: 'innlegg'; gjelder: ID; ber_om_brev?: true }
  | { id: ID; art: 'endringsordre'; omfatter: ID[]; beskrivelse: string }
  | Ordrepost
  | { id: ID; art: 'avslag'; gjelder: ID }
  /** `ubesvart` er kravene en endringsordre på papir ikke svarte på (EO-U49 punkt 35). */
  | { id: ID; art: 'bestridelse_av_utsagn'; endringsordre: ID; utsagn?: Minst1<ID>; ubesvart?: Minst1<ID> };

export type Ordrepost = { id: ID; art: 'post'; gjelder: ID[]; erstatter?: Minst1<ID> } & (
  | { spor: 'frist'; frister: Minst1<{ navn: string; dager: number }>; gjengir?: ID }
  | {
      spor: 'vederlag';
      saerskilt?: 'produktivitet' | 'rigg_og_drift';
      oppgjoersform: 'tilbud' | 'enhetspriser' | 'regningsarbeid';
      justert?: true;
      beloep?: number;
    }
);

// ── Hendelsene ──────────────────────────────────────────────────────────────────────────────

/** `id`, `part` og `dato` står på raden, ikke i `data`. */
interface Rad {
  id: ID;
  part: Part;
  dato: Dato;
}

/** Det dokumentet sier, for hver part som har sagt noe. Ingen regel om utfallet leser det. */
export interface Dokumentpunkt {
  avsender: Part;
  art: 'varsel' | 'krav' | 'svar' | 'godtakelse' | 'trekk' | 'foresporsel' | 'annet';
  spor?: Spor;
  hjemmel?: Hjemmel;
  gjelder?: string;
  svarer_paa?: Sted;
}

export type Brev = Rad & { type: 'brev'; krav?: Minst1<Krav>; svar?: Minst1<Svar>; utsagn?: Minst1<Utsagn> };
export type Dokument = Rad & { type: 'dokument' } & (
    | {
        innhold: Minst1<Dokumentpunkt>;
        sendt: Dato;
        korrespondansetype: 'brev' | 'e_post' | 'moetereferat' | 'notat';
        beskrivelse?: string;
        merking?: string;
        samme_korrespondanse?: ID;
        retter?: ID;
      }
    | { retter: ID; ikke_i_saken: true }
  );
/** Endringsordren på papir i EO-saken. Den virker, så den er ikke et dokument (P7). */
export type Papirordre = Rad & {
  type: 'papirordre';
  sendt: Dato;
  dokumentkode: string;
  utsagn: Minst1<Extract<Utsagn, { art: 'endringsordre' | 'post' | 'avslag' }>>;
};
export type Hendelse = Brev | Dokument | Papirordre;

/** Kilden til en henvisning i blanketten. Den er et sted, også når parten holder fast ved noe derfra. */
export interface Brevhenvisning {
  tekst: string;
  kilde: Sted;
  erklaering?: 'fastholder' | 'endrer';
}
