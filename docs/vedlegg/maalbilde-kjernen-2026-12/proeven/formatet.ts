/**
 * Formatet i ../formatet.md som typer. Prøvekode, ikke produksjon. Navnene er forslag og ikke vedtatt.
 * Bestemmelsene i vedtakene er P1–P20 og V1–V8 i VS-U146 og OV-U150.
 *
 * To former som ikke kan stå samtidig, utelukker hverandre med `never`. Det typen ikke kan se, for eksempel om en ID
 * finnes, om et beløp er over 0 eller om dagene er hele, kontrollerer `formatkontroll.ts`.
 */

export type ID = string;
export type Dato = string;
export type Part = 'TE' | 'BH';
export type Spor = 'forhold' | 'vederlag' | 'frist';
export type Hjemmel = '32.2' | '33.4' | '33.6.1' | '33.6.2' | '34.1.2' | '34.1.3' | '34.3.3' | '34.4';
type Minst1<T> = [T, ...T[]];
/** De to typene utgifter i 34.1.3 (V6). */
export type Utgiftstype = 'produktivitet' | 'rigg_og_drift';

// ── Henvisningen og varselet ────────────────────────────────────────────────────────────────

/** Et brev eller et dokument, med datoen slik den var da parten viste til det. Også brevet henvisningen selv står i. */
export interface Henvisning {
  hendelse: ID;
  /** Kravet, svaret, utsagnet eller punktet i `hendelse`, når den har flere. */
  element?: ID;
  /** Dagen brevet eller dokumentet ble sendt. */
  dato: Dato;
  /** En annen sak i prosjektet, med det brevet eller dokumentet kalles der. */
  sak?: { id: ID; betegnelse: string };
}

/** Et element i en annen sak. */
export type HenvisningTilAnnenSak = Required<Henvisning>;
/** En forespørsel etter 33.6.2 i et brev. */
export type HenvisningTilForespoersel = Henvisning & { element: ID };

/**
 * Varselhenvisningen, den eneste formen. ID-en følger varselet i alle versjoner og i andre saker, også når
 * datoen rettes (P11). Står varselet i et punkt i et dokument, er ID-en `varsel_id` i punktet. Den samme e-posten brukt
 * etter to bestemmelser er to varsler med hver sin ID (P8).
 */
export type Varsel = { id: ID; henvisning: Henvisning } & (
  /** `gjelder` er grunnen, utgiftene eller arbeidet (P8). En sak kan ha flere varsler etter 33.4, ett for hver grunn. */
  | { hjemmel: '33.4'; gjelder: string; forespoersel_om_dagene?: ForespoerselOmDagene }
  | { hjemmel: '34.3.3' | '34.4'; gjelder: string }
  /** `utgifter` skiller de to typene i V6, så løsningen ikke må tolke `gjelder`. */
  | { hjemmel: '34.1.3'; utgifter: Utgiftstype; gjelder: string; klar_over_utgiftene?: Dato }
  /**
   * Det første svaret på forespørselen (V4), også når det står i et dokument. Det første brevet der totalentreprenøren krever
   * dager på varselet, har det alltid, også i en annen sak enn forespørselen (VS-U151). Løsningen setter det inn.
   */
  | { hjemmel: '33.6.2'; svarer_paa: Minst1<BesvartForespoersel>; svarte: 'dager' | 'begrunnelse' }
  | { hjemmel: '32.2' | '33.6.1' | '34.1.2'; gjelder?: string }
);

/**
 * `mottatt` er dagen totalentreprenøren oppgir at de mottok forespørselen. Oppgir de den ikke, viser løsningen `dato`, og
 * sier at det er dagen den ble sendt (VS-U157, LV-U86).
 */
export type BesvartForespoersel = Henvisning & { mottatt?: Dato };

/**
 * Forespørselen som følger varselet fra en annen sak, også en åpen eller stengt (V4, VS-U151), med ID-ene derfra.
 * Serveren henter den når kravet sendes, og parten skriver den ikke. Ingen regel leser den. Løsningen viser den.
 */
export interface ForespoerselOmDagene {
  henvisning: Henvisning;
  /** Det totalentreprenøren har oppgitt i et av sine brev, og hvilket. */
  mottatt?: { dato: Dato; oppgitt_i: Henvisning };
  /** Det første svaret på den. Mangler det, er forespørselen ikke besvart. */
  svar?: { id: ID; henvisning: Henvisning } & (
    /** Dagene i svaret for hver frist som bygger på varselet (VS-U154). De mangler når svaret står i et dokument. */
    | { svarte: 'dager'; dager?: Minst1<{ post: ID; dager: number }> }
    | { svarte: 'begrunnelse'; dager?: never }
  );
}

/** Hvor og når standpunktet først ble gitt (P3, P13). */
export interface FoerstGitt {
  henvisning: Henvisning;
  /** Varselet innsigelsen da gjaldt, når det var et annet. */
  gjaldt?: Varsel;
  /** Det dokumentet svarte på, når det ikke var det siste kravet. */
  svarte_paa?: Henvisning;
}
interface KanVaereGittFoer {
  foerst_gitt?: FoerstGitt;
}

// ── Påberopelsen og kravet ──────────────────────────────────────────────────────────────────

interface Versjonshode extends KanVaereGittFoer {
  id: ID;
  erstatter?: ID;
}

/** Saken den nye saken kommer fra. De to utelukker hverandre. */
type KommerFra =
  /** Trekket eller godtakelsen som avsluttet saken forholdet tas opp igjen fra (P20). */
  | { tar_opp: HenvisningTilAnnenSak & { ved: 'trekk' | 'godtatt_avslag' }; fra_sak?: never }
  /** Påberopelsen i saken et annet forhold ble påberopt fra (GR-U40 punkt 9). Den er ikke avsluttet av det. */
  | { fra_sak: HenvisningTilAnnenSak; tar_opp?: never }
  | { tar_opp?: never; fra_sak?: never };

/** `varsler` er varslene påberopelsen bygger på. Er den selv varselet, står den der med sitt eget brev (V1). */
export type Paaberopelse = Versjonshode & KommerFra & {
  spor: 'forhold';
  varsler?: Minst1<Varsel>;
  underkategori: string;
} & (
    | { hovedkategori: string; paalegg_mottatt: Dato; klar_over_forholdet?: never; endringsordre?: never }
    | { hovedkategori: string; klar_over_forholdet: Dato; paalegg_mottatt?: never; endringsordre?: never }
    | { hovedkategori: 'endring'; endringsordre: string; paalegg_mottatt?: never; klar_over_forholdet?: never }
  );

interface Posthode extends KanVaereGittFoer {
  /** Følger posten gjennom versjonene. En ny sak gir nye ID-er. */
  id: ID;
  /** Kravposten eller fristen i den avsluttede saken som denne tar opp igjen. */
  tar_opp?: HenvisningTilAnnenSak;
  /** Postene eller avslagene i endringsordrene som kravet bestrider (EO-U75). En frist kan bestride flere (RS-41). */
  bestrider?: Minst1<ID>;
}

/** `varsler` på en post er ID-ene til varslene i kravet den bygger på. */
export type Vederlagspost = Posthode & {
  varsler?: Minst1<ID>;
  betegnelse: string;
  beskrivelse: string;
} & (
    | ({ saerskilt?: 'produktivitet'; pns?: string } & (
        | { oppgjoersform: 'tilbud'; beloep: number }
        | { oppgjoersform: 'enhetspriser'; justert?: never; enhetspriser?: Minst1<string>; anslag?: number }
        | { oppgjoersform: 'enhetspriser'; justert: true; enhetspriser: Minst1<string>; anslag?: number }
        | { oppgjoersform: 'regningsarbeid'; kostnadsoverslag?: number }
      ))
    /** Rigg og drift har bare et beløp, og det er ikke et tilbud (OV-U89 punkt 17, OV-U115 punkt 4). */
    | { saerskilt: 'rigg_og_drift'; beloep: number; oppgjoersform?: never; pns?: string }
  );

export type Fristpost = Posthode & {
  varsler: Minst1<ID>;
  frist: Frist;
  dager: number;
};
/** En frist i prosjektet. `frist_id` mangler når fristen ikke er registrert (VS-U88 punkt 13). */
export interface Frist {
  frist_id?: number;
  nummer?: string;
  navn: string;
}

/** Postene i endringsordren som en tidligere versjon bestred, og som ikke lenger er bestridt (EO-U76 punkt 1 a). */
type OmBestridelsen = { bestrider_ikke_lenger?: Minst1<ID> };
export type Vederlagskrav = Versjonshode & OmBestridelsen & {
  spor: 'vederlag';
  varsler?: Minst1<Varsel>;
  poster: Minst1<Vederlagspost>;
  trekker?: Minst1<ID>;
};
export type Fristkrav = Versjonshode & OmBestridelsen & {
  spor: 'frist';
  varsler: Minst1<Varsel>;
  poster: Minst1<Fristpost>;
  trekker?: Minst1<ID>;
  /** Forespørslene kravet ikke er svaret på, med dagen totalentreprenøren oppgir at de mottok dem (VS-U157). Høyst én for hver. */
  mottatte_forespoersler?: Minst1<HenvisningTilForespoersel & { mottatt: Dato }>;
};
export type Krav = Paaberopelse | Vederlagskrav | Fristkrav;

// ── Svaret ──────────────────────────────────────────────────────────────────────────────────

/** Varselet, eller forespørselen etter 33.6.2, og aldri svaret på den. */
type OmVarselet =
  | { varsel: ID; foresporsel?: never }
  /** Kravet kan bygge på et annet varsel, og forespørselen kan stå i en annen sak (VS-U157, VS-U151). */
  | { foresporsel: HenvisningTilForespoersel; varsel?: never };

export type Innsigelse = KanVaereGittFoer & { mener: 'for_sent' | 'mangler' } & (
    | { varsel: ID; foresporsel?: never; dager_paa_varselet?: never }
    /**
     * `dager_paa_varselet` er hvor mange av de krevde dagene byggherren mener bygger på varselet de spurte om (VS-U157).
     * Den står bare når ingen av tallene i svaret på fristen har `deler`, altså når alle er 0.
     */
    | { foresporsel: HenvisningTilForespoersel; varsel?: never; dager_paa_varselet?: number }
  );

/** Det svareren sier uten noen følge: V8, og at en begrunnelse ikke er et svar (VS-U95). */
export type Merknad = KanVaereGittFoer & { varsel: ID; mener: 'for_sent' | 'mangler' | 'ikke_et_svar' };

/** Byggherren avslår justeringen og gjør innsigelsen etter 34.3.3. Brevet sier ikke noe om resten (VS-U158). */
export type IkkeSagt = { ikke_sagt: true };
/** Kravet er tapt, når posten ikke har et beløp eller dager å sette til 0. */
export type KravetTapt = KanVaereGittFoer & { kravet_tapt: true };
/** Byggherren avslår oppgjørsformen uten å si hvilken de mener gjelder (OV-U115 punkt 5 og 5a). */
export type FormenAvslaatt = KanVaereGittFoer & { oppgjoersform_avslaatt: true };
export type OmForholdet = KanVaereGittFoer & { resultat: 'godkjent' | 'avslaatt' | 'frafalt' };
/** Beløpet, eller delene av det for hvert varsel. Hver del kan ha sin egen opprinnelse. Summen lagres ikke. */
export type OmBeloepet =
  | (KanVaereGittFoer & { beloep: number; blir_null?: never; deler?: never })
  /** Posten skal bli 0 kr, og det er ikke et avslag (EO-U73). */
  | (KanVaereGittFoer & { beloep: 0; blir_null: true; deler?: never })
  | { deler: Minst1<KanVaereGittFoer & { varsel: ID; beloep: number }>; beloep?: never; blir_null?: never; foerst_gitt?: never };
export type OmDagene =
  | (KanVaereGittFoer & { dager: number; blir_null?: never; deler?: never })
  | (KanVaereGittFoer & { dager: 0; blir_null: true; deler?: never })
  | { deler: Minst1<KanVaereGittFoer & { varsel: ID; dager: number }>; dager?: never; blir_null?: never; foerst_gitt?: never };
/**
 * Oppgjørsformen, uten et beløp. `begrenset_av` er varslene som begrenser den: etter 34.1.3 gjelder den ikke
 * de påløpte utgiftene, og etter 34.3.3 justeres prisene bare slik svareren måtte forstå (VS-U148, VS-U153).
 */
export type OmFormen = KanVaereGittFoer & { begrenset_av?: Minst1<ID> } & (
    | { oppgjoersform: 'enhetspriser'; justert?: true }
    | { oppgjoersform: 'regningsarbeid'; justert?: never }
  );
export type OmVederlaget = OmBeloepet | OmFormen | FormenAvslaatt | IkkeSagt;

/**
 * Det som godkjennes hvis `hvis` fører fram, og leddene foran ikke gjør det (P15). Et ledd med flere innsigelser gjelder når
 * alle fører fram. De andre kombinasjonene står i begrunnelsen (arbeidsvalget i VS-U146).
 */
export type Ledd<G, H extends string> = { id: ID; godkjenner: G | KravetTapt } & (
  | { hvis: 'varselet'; innsigelser: Minst1<Innsigelse> }
  | (KanVaereGittFoer & { hvis: H; innsigelser?: never })
);
/** Det annet enn varselet et ledd kan forutsette i hvert spor. */
export type HvisIVederlaget = 'annen_oppgjoersform' | 'ingen_justering';
export type HvisIFristen = 'ikke_hindret';

/** Leddene i rekkefølge, og det som godkjennes når ingen av dem fører fram. */
export interface Standpunkt<G, H extends string> {
  ledd?: Minst1<Ledd<G, H>>;
  ellers: G | KravetTapt;
  merknader?: Minst1<Merknad>;
}
export type Fristpostsvar = Standpunkt<OmDagene, HvisIFristen> & { id: ID; post: ID };
export type Vederlagspostsvar = { id: ID; post: ID } & (
  | (Standpunkt<OmVederlaget, HvisIVederlaget> & { krever_tilbud?: never })
  /** Byggherren krever et tilbud. Da godkjenner de ikke formen det er krevd etter (OV-U115 punkt 5a). */
  | (Standpunkt<OmVederlaget, HvisIVederlaget> & { ellers: OmFormen | FormenAvslaatt; krever_tilbud: KanVaereGittFoer })
);

interface Svarhode {
  id: ID;
  gjelder: ID;
  erstatter?: ID;
  /** Påkrevd i dag. Et svar på et krav fra byggherren har den ikke (#2714). */
  paaberopelse?: ID;
  regelversjon: number;
}
export type Forholdssvar = Svarhode & { spor: 'forhold'; varslingsplikt?: true; akseptfrist?: Dato } & Standpunkt<OmForholdet, never>;
/**
 * `godkjenner_hele_kravet` står alltid, så fravær ikke kan bety noe. Et svar som gjør det, har ingen akseptfrist (HF-U23).
 * `maa_godtas_paa_nytt` står når totalentreprenøren alt har godtatt et annet svar på kravet (P12, F4). Ingen regel leser den.
 */
type OmHeleKravet =
  | { godkjenner_hele_kravet: false; akseptfrist?: Dato; maa_godtas_paa_nytt?: never }
  | { godkjenner_hele_kravet: true; akseptfrist?: never; maa_godtas_paa_nytt?: true };
export type Vederlagssvar = Svarhode & OmHeleKravet & { spor: 'vederlag'; poster: Minst1<Vederlagspostsvar> };
export type Fristsvar = Svarhode & OmHeleKravet & { spor: 'frist'; poster: Minst1<Fristpostsvar> };
export type Svar = Forholdssvar | Vederlagssvar | Fristsvar;

// ── Utfallet i godtakelsen og trekket ───────────────────────────────────────────────────────

/**
 * Det totalentreprenøren hadde krevd for kravposten eller fristen, og det de godtar. `ledd` er leddet i svaret som
 * bestemmer det, og mangler når svaret ikke har noe ledd. `innsigelser` er alle innsigelsene i svaret på posten, for hele
 * svaret godtas (P12). Hver er ID-en til varselet, eller til forespørselen etter 33.6.2.
 */
type Postutfall<Krevd, Godtatt> = { post: ID; krevd: Krevd; godtatt: Godtatt; ledd?: ID; innsigelser?: Minst1<ID> };
export type Vederlagsutfall = Postutfall<
  { beloep: number } | { oppgjoersform: 'enhetspriser'; justert?: true } | { oppgjoersform: 'regningsarbeid' },
  /** Byggherren har krevd et tilbud: Kravposten er ikke gjort opp (OV-U115 punkt 5a). */
  Exclude<OmVederlaget, IkkeSagt> | KravetTapt | { venter_paa: 'tilbud' }
>;
export type Fristutfall = Postutfall<{ dager: number }, OmDagene>;
/**
 * Det brevet fører til. Utfallsdelen regner det før brevet låses, og teksten og tabellen lages av det.
 * Ingen regel leser det: Et senere utfall regnes av kravet, svaret og godtakelsen.
 */
export type Utfall =
  /** `betinget`: Sammenfallet er betinget til forholdet er avklart (KA-U88 punkt 12). */
  | { poster: Minst1<Vederlagsutfall> | Minst1<Fristutfall>; betinget?: true; faller_bort?: never; saken?: never; forholdet?: never }
  /** Et krav er trukket. */
  | { faller_bort: Minst1<ID>; poster?: never; saken?: never; forholdet?: never }
  /** Innsigelsen etter 32.2 er godtatt. Saken er fortsatt åpen (P20). */
  | { forholdet: 'tapt'; faller_bort?: Minst1<ID>; poster?: never; saken?: never }
  /** Påberopelsen er trukket, eller avslaget på forholdet er godtatt (P20). */
  | { saken: 'avsluttet'; faller_bort?: Minst1<ID>; poster?: never; forholdet?: never };

// ── Utsagnene ───────────────────────────────────────────────────────────────────────────────

export type Utsagn =
  /** Henvisningen er alltid brevet varselet sendes i. Sto det i et dokument først, sier `foerst_gitt` det (P3). */
  | ({ art: 'varsel' } & KanVaereGittFoer & Varsel)
  /**
   * Ett varsel eller én forespørsel om gangen, og bare før noe som står, bygger på det (P16). Uten `mener` er innsigelsen
   * frafalt. `justering` bare etter V7. De to kan være gitt hver sin gang.
   */
  | ({ id: ID; art: 'svar_paa_varsel' } & OmVarselet &
      ((KanVaereGittFoer & { mener: Merknad['mener'] }) | { mener?: never; foerst_gitt?: never }) & {
        justering?: KanVaereGittFoer & { justeres: boolean };
      })
  /** Forespørselen etter 33.6.2 gjelder ett varsel etter 33.4 (oppdragsgiver 25.12). Varselet kan stå i et dokument. */
  | (KanVaereGittFoer & { id: ID; art: 'foresporsel'; varsel: Varsel })
  /** Postene, fristene eller påberopelsen bygger på andre varsler enn før (P11). */
  | { id: ID; art: 'bytte_av_varsel'; poster: Minst1<ID>; fra: ID; til: Minst1<Varsel> }
  /** Datoen for varselet i hele denne saken, og bare den (P11, M5). Brevene som er sendt, beholder datoen de har. */
  | { id: ID; art: 'retting_av_varseldato'; varsel: ID; fra: Dato; til: Dato }
  | (KanVaereGittFoer & { id: ID; art: 'trekk'; gjelder: ID; utfall: Utfall })
  | (KanVaereGittFoer & { id: ID; art: 'aksept'; gjelder: ID; regelversjon: number; utfall: Utfall })
  | { id: ID; art: 'korrigering'; gjelder: ID; paalegg_mottatt: Dato; klar_over_forholdet?: never }
  | { id: ID; art: 'korrigering'; gjelder: ID; klar_over_forholdet: Dato; paalegg_mottatt?: never }
  | { id: ID; art: 'kunnskapsdato'; varsel: ID; klar_over_utgiftene: Dato }
  | { id: ID; art: 'innlegg'; gjelder: ID; ber_om_brev?: true }
  /**
   * `omfatter` er sakene som stenges. `gjelder_ogsaa` er sakene brevet også gjelder, uten at de stenges: Saken er avsluttet
   * (EO-U78), eller den bestrider en post endringsordren ikke sier noe om (EO-U49 punkt 57). `paalegger_endring` står når
   * ingen av sakene gjelder en endring (EO-U71).
   */
  | {
      id: ID;
      art: 'endringsordre';
      omfatter: ID[];
      beskrivelse: string;
      paalegger_endring?: boolean;
      gjelder_ogsaa?: Minst1<{ id: ID; betegnelse: string; hvorfor: 'avsluttet' | 'bestrider' }>;
    }
  | Ordrepost
  | { id: ID; art: 'avslag'; gjelder: ID }
  /** `ubesvart` er kravene en endringsordre på papir ikke svarte på (EO-U49 punkt 35). */
  | ({ id: ID; art: 'bestridelse_av_utsagn'; endringsordre: ID } & (
      | { utsagn: Minst1<BestridtUtsagn>; ubesvart?: Minst1<ID> }
      | { utsagn?: never; ubesvart: Minst1<ID> }
    ));

/** Posten eller avslaget som bestrides. `staar` er postene som står bak et avslag, slik de var da bestridelsen ble sendt. */
export interface BestridtUtsagn {
  id: ID;
  spor: 'vederlag' | 'frist';
  staar?: Minst1<{ id: ID; navn: string; endringsordre: string } & (({ spor: 'vederlag' } & Ordrevederlag) | { spor: 'frist'; frister: Ordrefrister })>;
}

type Ordrefrister = Minst1<Frist & { dager: number }>;
/** Et fradrag med beløp er under 0 kr (GFK-U37). */
type Ordrevederlag =
  | { oppgjoersform: 'tilbud'; beloep: number; saerskilt?: 'produktivitet'; justert?: never; fradrag?: never; overslag?: never }
  | { oppgjoersform: 'enhetspriser'; beloep?: number; justert?: true; saerskilt?: 'produktivitet'; fradrag?: never; overslag?: never }
  /** Et fradrag uten beløp gjøres opp etter enhetsprisene (GFK-U38). */
  | { oppgjoersform: 'enhetspriser'; fradrag: true; beloep?: never; justert?: true; saerskilt?: never; overslag?: never }
  /** Overslaget er en opplysning og ikke et tilbud (EO-U49 punkt 24). */
  | { oppgjoersform: 'regningsarbeid'; beloep?: number; overslag?: number; saerskilt?: 'produktivitet'; justert?: never; fradrag?: never }
  | { saerskilt: 'rigg_og_drift'; beloep: number; oppgjoersform?: never; justert?: never; fradrag?: never; overslag?: never };

/** `gjelder` er kravpostene eller fristkravene posten svarer på. Uten dem sier `omtale` hva den gjelder. */
export type Ordrepost = { id: ID; art: 'post'; gjelder: ID[]; omtale?: string; erstatter?: Minst1<ID> } & (
  | { spor: 'frist'; frister: Ordrefrister; gjengir?: ID }
  /** `pns` kan være en annen enn i kravet (OV-U115 punkt 22). */
  | ({ spor: 'vederlag'; pns?: string } & Ordrevederlag)
);

// ── Hendelsene ──────────────────────────────────────────────────────────────────────────────

/** `id`, `part` og `dato` står på raden, ikke i `data`. */
interface Rad {
  id: ID;
  part: Part;
  dato: Dato;
}

/**
 * Det dokumentet sier, for hver part som har sagt noe. Ingen regel om utfallet leser det. ID-en beholdes når dokumentet
 * rettes, og når det legges til i en sak til.
 */
export type Dokumentpunkt = {
  /** Så et brev kan vise til ett av punktene, og lista til de andre (OV-U150 punkt 3, 4 og 8). */
  id: ID;
  avsender: Part;
  spor?: Spor;
  hjemmel?: Hjemmel;
  utgifter?: Utgiftstype;
  gjelder?: string;
  svarer_paa?: Henvisning;
} & (
  /** Et brev som bruker varselet etter den samme bestemmelsen, viser til det med `varsel_id`, også i en annen sak. */
  | { art: 'varsel'; varsel_id: ID }
  | { art: 'krav' | 'svar' | 'godtakelse' | 'trekk' | 'foresporsel' | 'annet'; varsel_id?: never }
);

/** GFK-U34 punkt 5 og 6. Serveren stempler den. Avsenderen på raden er godkjenneren. */
export interface Godkjenning {
  saksbehandler: ID;
  lagt_fram: string;
  godkjenner: ID;
  godkjent: string;
}
/** En underskriver i brevhodet, frosset med navnet og stillingen de hadde oppgitt. */
export interface Underskriver<R extends string> {
  rolle: R;
  navn: string;
  stilling: string | null;
}
/** Et godkjent brev har én saksbehandler og én godkjenner (GFK-U34). Et annet brev har én eller flere avsendere (LV-U88 punkt 6). */
type Underskriften =
  | { godkjenning: Godkjenning; underskrivere: [Underskriver<'saksbehandler'>, Underskriver<'godkjenner'>] }
  | { godkjenning?: never; underskrivere: Minst1<Underskriver<'avsender'>> };

export type Brev = Rad & Underskriften & {
  type: 'brev';
  dokumentasjon?: Minst1<ID>;
  krav?: Minst1<Krav>;
  svar?: Minst1<Svar>;
  utsagn?: Minst1<Utsagn>;
};
export type Dokument = Rad & { type: 'dokument' } & (
    | ({
        innhold: Minst1<Dokumentpunkt>;
        /** Et dokument har alltid en fil, også når noe bare er sagt (OV-U79, OV-U153). Serveren kontrollerer at den er en PDF. */
        dokumentasjon: Minst1<ID>;
        sendt: Dato;
        beskrivelse: string;
        merking?: string;
        samme_korrespondanse?: ID;
        /** Dokumentet i en annen sak som er det samme. Er det ikke sagt, er varslene i dem to varsler. */
        samme_som?: Required<Pick<Henvisning, 'hendelse' | 'sak'>>;
        retter?: ID;
        ikke_i_saken?: never;
      } & (
        | { korrespondansetype: 'brev'; sendemaate?: 'post' | 'pdf_e_post' | 'prosjekthotell' | 'annen_maate' }
        | { korrespondansetype: 'e_post' | 'moetereferat' | 'notat'; sendemaate?: never }
      ))
    | { retter: ID; ikke_i_saken: true }
  );
/**
 * Endringsordren på papir i EO-saken. Den virker, så den er ikke et dokument (P7). `sendt` er datoen på brevet, og `dato` på
 * raden er dagen registreringen ble godkjent. Underskriftene på papiret står i fila (EO-U49 punkt 51 og 52).
 */
export type Papirordre = Rad & {
  type: 'papirordre';
  sendt: Dato;
  dokumentkode: string;
  dokumentasjon: Minst1<ID>;
  godkjenning: Godkjenning;
  utsagn: Minst1<Extract<Utsagn, { art: 'endringsordre' | 'post' | 'avslag' }>>;
};
export type Hendelse = Brev | Dokument | Papirordre;

/** Kilden til en henvisning i blanketten, også når parten holder fast ved noe derfra. */
export interface Brevhenvisning {
  tekst: string;
  kilde: Henvisning;
  erklaering?: 'fastholder' | 'endrer';
}
