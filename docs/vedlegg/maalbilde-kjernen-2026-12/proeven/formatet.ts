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

/** Et element i en annen sak. */
export type Annensak = Required<Sted>;

/**
 * Varselhenvisningen, den eneste formen. ID-en følger varselet i alle versjoner og i andre saker, også når
 * datoen rettes (P11). Den samme e-posten brukt etter to bestemmelser er to varsler med hver sin ID (P8).
 */
export type Varsel = { id: ID; sted: Sted } & (
  /** `gjelder` er grunnen, utgiftene eller arbeidet (P8). En sak kan ha flere varsler etter 33.4, ett for hver grunn. */
  | { hjemmel: '33.4'; gjelder: string; forespurt?: Forespurt }
  | { hjemmel: '34.3.3' | '34.4'; gjelder: string }
  | { hjemmel: '34.1.3'; gjelder: string; klar_over_utgiftene?: Dato }
  /** Det første svaret på forespørselen: dagene, eller hvorfor de ikke kan beregnes (V4). */
  | { hjemmel: '33.6.2'; svarer_paa: Minst1<Sted> }
  /**
   * `bygger_paa` er varslene etter 33.4 dagene gjaldt. Står bare i et krav som svarer på en forespørsel, når dagene
   * ble krevd før den (VS-U150).
   */
  | { hjemmel: '33.6.1'; gjelder?: string; bygger_paa?: Minst1<ID> }
  | { hjemmel: '32.2' | '34.1.2'; gjelder?: string }
);

/**
 * Forespørselen som følger varselet fra en avsluttet sak (P20), med ID-ene derfra. Serveren henter den fra den gamle
 * saken når kravet sendes. Parten skriver den ikke.
 */
export interface Forespurt {
  /** Forespørselen, med datoen totalentreprenøren mottok den. */
  sted: Sted;
  /** Det første svaret på den. Mangler det, er forespørselen ikke besvart. */
  svar?: {
    /** Varselet etter 33.6.2. */
    id: ID;
    sted: Sted;
    /** Dagene i svaret som bygger på varselet, for hver frist. `krevd_foer` er varselet etter 33.6.1 når de ble krevd før. */
    dager?: Minst1<{ post: ID; dager: number; krevd_foer?: Varsel }>;
  };
}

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

export type Paaberopelse = Kravhode & {
  spor: 'forhold';
  underkategori: string;
  /** Trekket eller godtakelsen som avsluttet saken forholdet tas opp igjen fra (P20). */
  tar_opp?: Annensak & { ved: 'trekk' | 'godtatt_avslag' };
} & (
    | { hovedkategori: string; paalegg_mottatt: Dato }
    | { hovedkategori: string; klar_over_forholdet: Dato }
    | { hovedkategori: 'endring'; endringsordre: string }
  );

interface Posthode extends KanVaereGittFoer {
  /** Følger posten gjennom versjonene. En ny sak gir nye ID-er. */
  id: ID;
  varsler?: Minst1<ID>;
  /** Kravposten eller fristen i den avsluttede saken som denne tar opp igjen. */
  tar_opp?: Annensak;
  /** Posten eller avslaget i endringsordren som kravet bestrider (EO-U75). */
  bestrider?: ID;
}

export type Vederlagspost = Posthode & {
  betegnelse: string;
  beskrivelse: string;
  saerskilt?: 'produktivitet' | 'rigg_og_drift';
  pns?: string;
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

/** Postene i endringsordren som en tidligere versjon bestred, og som ikke lenger er bestridt (EO-U76 punkt 1 a). */
type OmBestridelsen = { bestrider_ikke_lenger?: Minst1<ID> };
export type Vederlagskrav = Kravhode & OmBestridelsen & { spor: 'vederlag'; poster?: Minst1<Vederlagspost>; trekker?: Minst1<ID> };
export type Fristkrav = Kravhode & OmBestridelsen & { spor: 'frist'; poster: Minst1<Fristpost>; trekker?: Minst1<ID> };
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
/**
 * `maa_godtas` står når svaret godkjenner hele kravet etter at totalentreprenøren har godtatt et annet svar på det
 * (P12, F4). Brevet sier det. Ingen regel leser det.
 */
type OmHeleKravet = { godkjenner_alt?: true; maa_godtas?: never } | { godkjenner_alt: true; maa_godtas: true };
export type Vederlagssvar = Svarhode & OmHeleKravet & {
  spor: 'vederlag';
  poster: Minst1<Postsvar<OmVederlaget> & { krever_tilbud?: true }>;
};
export type Fristsvar = Svarhode & OmHeleKravet & { spor: 'frist'; poster: Minst1<Postsvar<OmDagene>> };
export type Svar = Forholdssvar | Vederlagssvar | Fristsvar;

// ── Utfallet i godtakelsen og trekket ───────────────────────────────────────────────────────

/** Det totalentreprenøren godtar for kravposten eller fristen, og det de hadde krevd. Forskjellen er gitt opp. */
export interface Postutfall {
  post: ID;
  krevd: OmVederlaget | OmDagene;
  /** Byggherren har bedt om et tilbud: Kravposten er ikke gjort opp (OV-U115 punkt 5a). */
  godtatt: OmVederlaget | OmDagene | Ingenting | { venter_paa: 'tilbud' };
  /** Varslene innsigelsene som godtas, gjelder. */
  innsigelser?: Minst1<ID>;
}
/**
 * Det brevet fører til. Utfallsdelen regner det før brevet låses, og teksten og tabellen lages av det.
 * Ingen regel leser det: Et senere utfall regnes av kravet, svaret og godtakelsen.
 */
export interface Utfall {
  poster?: Minst1<Postutfall>;
  /** Sammenfallet er betinget til forholdet er avklart (KA-U88 punkt 12). */
  betinget?: true;
  /** Kravene som faller bort. */
  faller_bort?: Minst1<ID>;
  saken?: 'avsluttet';
}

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
  | (KanVaereGittFoer & { id: ID; art: 'trekk'; gjelder: ID; utfall: Utfall })
  | (KanVaereGittFoer & { id: ID; art: 'aksept'; gjelder: ID; regelversjon: number; utfall: Utfall })
  | { id: ID; art: 'korrigering'; gjelder: ID; paalegg_mottatt: Dato }
  | { id: ID; art: 'korrigering'; gjelder: ID; klar_over_forholdet: Dato }
  | { id: ID; art: 'kunnskapsdato'; varsel: ID; klar_over_utgiftene: Dato }
  | { id: ID; art: 'innlegg'; gjelder: ID; ber_om_brev?: true }
  /** `paalegger_endring` står når ingen av sakene gjelder en endring (EO-U71). */
  | { id: ID; art: 'endringsordre'; omfatter: ID[]; beskrivelse: string; paalegger_endring?: boolean }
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
