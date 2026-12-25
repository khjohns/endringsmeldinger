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
/** De to typene utgifter i 34.1.3 (V6). */
export type Utgiftstype = 'produktivitet' | 'rigg_og_drift';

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
  /** `utgifter` skiller de to typene i V6, så løsningen ikke må tolke `gjelder`. */
  | { hjemmel: '34.1.3'; utgifter: Utgiftstype; gjelder: string; klar_over_utgiftene?: Dato }
  /** Det første svaret på forespørselen: dagene, eller hvorfor de ikke kan beregnes (V4). */
  | { hjemmel: '33.6.2'; svarer_paa: Minst1<Sted> }
  | { hjemmel: '32.2' | '33.6.1' | '34.1.2'; gjelder?: string }
);

/**
 * Forespørselen som følger varselet fra en annen sak, også en åpen eller stengt (V4, VS-U151), med ID-ene derfra.
 * Serveren henter den når kravet sendes, og parten skriver den ikke. Ingen regel leser den. Løsningen viser den.
 */
export interface Forespurt {
  /** Forespørselen, med datoen totalentreprenøren mottok den. */
  sted: Sted;
  /** Det første svaret på den. Mangler det, er forespørselen ikke besvart. */
  svar?: {
    /** Varselet etter 33.6.2. */
    id: ID;
    sted: Sted;
    /** Dagene i svaret for hver frist som bygger på varselet (VS-U154). */
    dager?: Minst1<{ post: ID; dager: number }>;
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
  /** Postene eller avslagene i endringsordrene som kravet bestrider (EO-U75). En frist kan bestride flere (RS-41). */
  bestrider?: Minst1<ID>;
}

export type Vederlagspost = Posthode & {
  betegnelse: string;
  beskrivelse: string;
  saerskilt?: Utgiftstype;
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
    /**
     * Innsigelsen etter 33.6.2 viser alltid til forespørselen, og ikke til svaret på den. Kravet kan bygge på et annet
     * varsel, og forespørselen kan stå i en annen sak (svar 71 B, VS-U151).
     */
    | { foresporsel: Sted & { element: ID }; mener: 'for_sent' | 'mangler' }
  );

/** Det svareren sier uten noen følge: V8, og at en begrunnelse ikke er et svar (VS-U95). */
export type Merknad = KanVaereGittFoer & { varsel: ID; mener: 'for_sent' | 'mangler' | 'ikke_et_svar' };

/** Byggherren avslår justeringen og gjør innsigelsen etter 34.3.3. Brevet sier ikke noe om resten (svar 72 B). */
export type IkkeSagt = { ikke_sagt: true };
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
export type OmVederlaget = OmBeloepet | OmFormen | IkkeSagt;

/** Det som godkjennes hvis `hvis` fører fram, og leddene foran ikke gjør det (P15). */
export type Ledd<G> = { id: ID; godkjenner: G | Ingenting } & (
  | { hvis: 'varselet'; innsigelser: Minst1<Innsigelse> }
  | (KanVaereGittFoer & { hvis: 'ikke_hindret' | 'annen_oppgjoersform' | 'ingen_justering' })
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

/** Det totalentreprenøren hadde krevd for kravposten eller fristen, og det de godtar. */
export interface Postutfall {
  post: ID;
  krevd: OmVederlaget | OmDagene;
  /** Byggherren har bedt om et tilbud: Kravposten er ikke gjort opp (OV-U115 punkt 5a). */
  godtatt: OmVederlaget | OmDagene | Ingenting | { venter_paa: 'tilbud' };
  /** Varslene innsigelsene som godtas, gjelder, eller forespørselen etter 33.6.2. */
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
  /**
   * `paalegger_endring` står når ingen av sakene gjelder en endring (EO-U71). `gjelder_avsluttet` er sakene
   * endringsordren også gjelder, men ikke tar med (EO-U78).
   */
  | {
      id: ID;
      art: 'endringsordre';
      omfatter: ID[];
      beskrivelse: string;
      paalegger_endring?: boolean;
      gjelder_avsluttet?: Minst1<{ id: ID; betegnelse: string }>;
    }
  | Ordrepost
  | { id: ID; art: 'avslag'; gjelder: ID }
  /** `ubesvart` er kravene en endringsordre på papir ikke svarte på (EO-U49 punkt 35). */
  | { id: ID; art: 'bestridelse_av_utsagn'; endringsordre: ID; utsagn?: Minst1<ID>; ubesvart?: Minst1<ID> };

export type Ordrepost = { id: ID; art: 'post'; gjelder: ID[]; erstatter?: Minst1<ID> } & (
  | { spor: 'frist'; frister: Minst1<{ navn: string; dager: number }>; gjengir?: ID }
  | {
      spor: 'vederlag';
      saerskilt?: Utgiftstype;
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
  /** Så et brev kan vise til ett av punktene, og lista til de andre (OV-U150 punkt 3, 4 og 8). */
  id: ID;
  avsender: Part;
  art: 'varsel' | 'krav' | 'svar' | 'godtakelse' | 'trekk' | 'foresporsel' | 'annet';
  spor?: Spor;
  hjemmel?: Hjemmel;
  utgifter?: Utgiftstype;
  gjelder?: string;
  svarer_paa?: Sted;
}

/** GFK-U34 punkt 5 og 6. Serveren stempler den. Avsenderen på raden er godkjenneren. */
export interface Godkjenning {
  saksbehandler: ID;
  lagt_fram: string;
  godkjenner: ID;
  godkjent: string;
}
/** Underskriverne i brevhodet, frosset med navnet og stillingen de hadde oppgitt. Et brev uten godkjenning har én. */
export interface Underskriver {
  rolle: 'avsender' | 'saksbehandler' | 'godkjenner';
  navn: string;
  stilling: string | null;
}
export type Brev = Rad & { type: 'brev'; godkjenning?: Godkjenning; underskrivere?: Minst1<Underskriver>; krav?: Minst1<Krav>; svar?: Minst1<Svar>; utsagn?: Minst1<Utsagn> };
export type Dokument = Rad & { type: 'dokument' } & (
    | {
        innhold: Minst1<Dokumentpunkt>;
        /** Et dokument har alltid en fil, også når noe bare er sagt (OV-U79, svar 73 B). */
        dokumentasjon: Minst1<ID>;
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
