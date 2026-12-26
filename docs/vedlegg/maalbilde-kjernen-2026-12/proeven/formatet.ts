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
/** Varselet gjelder forholdet, altså årsaken. Kravet viser til alle i saken, og ingen post er knyttet til ett av dem (76 D og 77 D). */
export type OmAarsaken = '33.4' | '34.1.2';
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
/** En forespørsel etter 33.6.2, i et brev med ID-en, eller i et dokument med datoen byggherren oppgir. Partene avgjør om dokumentet er nok (VS-U156 og 83 A). */
export type HenvisningTilForespoersel = Henvisning;

/**
 * Varselhenvisningen, den eneste formen. ID-en følger varselet i alle versjoner og i andre saker, også når
 * datoen rettes (P11). Står varselet i et punkt i et dokument, er ID-en `varsel_id` i punktet. Den samme e-posten brukt
 * etter to bestemmelser er to varsler med hver sin ID (P8).
 */
export type Varsel = { id: ID; henvisning: Henvisning } & (
  | { hjemmel: '34.3.3' | '34.4'; gjelder: string }
  /** `utgifter` skiller de to typene i V6, så løsningen ikke må tolke `gjelder`. */
  | { hjemmel: '34.1.3'; utgifter: Utgiftstype; gjelder: string; klar_over_utgiftene?: Dato }
  | { hjemmel: '32.2' | '33.6.1' | OmAarsaken; gjelder?: string }
);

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

/** `varsler` på en post er ID-ene til varslene i kravet den bygger på, unntatt dem etter 33.4 og 34.1.2: De gjelder hele kravet. */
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
  /** Etter 34.1.2 er det alle i saken til og med kravet (77 D). Ved en endring er det ingen. */
  varsler?: Minst1<Varsel>;
  poster: Minst1<Vederlagspost>;
  trekker?: Minst1<ID>;
};
export type Fristkrav = Versjonshode & OmBestridelsen & {
  spor: 'frist';
  /** Etter 33.4 er det alle i saken til og med kravet (76 D punkt 2). */
  varsler: Minst1<Varsel>;
  /** Forespørslene totalentreprenøren sier at brevet svarer på, også i en annen sak eller et dokument (76 D punkt 4). */
  svarer_paa?: Minst1<Henvisning>;
  poster: Minst1<Fristpost>;
  trekker?: Minst1<ID>;
};
export type Krav = Paaberopelse | Vederlagskrav | Fristkrav;

// ── Svaret ──────────────────────────────────────────────────────────────────────────────────

type Mening = KanVaereGittFoer & { mener: 'for_sent' | 'mangler' };
/** Etter 32.2, 33.4, 33.6.1, 33.6.2 og 34.1.2 kan byggherren mene begge deler. De har én innsigelse, og skriver ett tall som gjelder når begge fører fram. */
type SamletMening = KanVaereGittFoer & { mener: 'for_sent' | 'mangler' | 'for_sent_og_mangler'; varsel?: never };
/** Byggherren svarer samlet på om forholdet ble varslet i tide. Kom ett av varslene i tide, har de ingen innsigelse (svar 80 A). */
export type InnsigelseMotForholdet = SamletMening & { hjemmel: '32.2' };
/**
 * Innsigelsen mot én kravpost eller frist. Den etter 34.1.3 eller 34.3.3 gjelder ett varsel. Bygger ikke kravposten på et slikt varsel, viser
 * innsigelsen til bestemmelsen (svar 83 A). Den etter 33.6.1 gjelder fristen, og har dagene byggherren godkjenner hvis den fører fram.
 */
export type Innsigelse = (Mening & { varsel: ID; hjemmel?: never; godkjenner?: never }) | (Mening & { hjemmel: '34.1.3' | '34.3.3'; varsel?: never; godkjenner?: never }) | (SamletMening & { hjemmel: '33.6.1'; godkjenner: Dager });

/**
 * Det innsigelsen mot hele kravet betyr for én kravpost eller frist. Hver post i kravet står i lista, så byggherren har alltid sagt en av delene:
 * tallet, at innsigelsen ikke gjelder posten, eller ingenting. Skriver de ikke noe, er tallet 0 (78 C).
 */
type ForPosten<Tall> = { post: ID } & KanVaereGittFoer & (Tall | Bare<{ gjelder_ikke: true }> | Bare<{ ikke_skrevet: true; foerst_gitt?: never }>);
type Bare<T> = T & { [P in Exclude<'beloep' | 'dager' | 'staar_igjen' | 'gjelder_ikke' | 'ikke_skrevet', keyof T>]?: never };
/** Etter 34.1.2 er det beløpet, eller med ord det som står igjen når byggherren godkjenner en oppgjørsform og ikke et beløp. */
export type InnsigelseMotVederlaget = SamletMening & { hjemmel: '34.1.2'; poster: Minst1<ForPosten<Bare<{ beloep: number }> | Bare<{ staar_igjen: string }>>>; foresporsler?: never };
/** `foresporsler` er alle forespørslene innsigelsen gjelder, også i en annen sak (76 D punkt 5). Hvilken frist hver av dem gjelder, står i begrunnelsen. */
export type InnsigelseMotFristen = SamletMening & { poster: Minst1<ForPosten<Bare<{ dager: number }>>> } &
  ({ hjemmel: '33.4'; foresporsler?: never } | { hjemmel: '33.6.2'; foresporsler: Minst1<HenvisningTilForespoersel> });
/** Standpunktet til hele kravet. Hvert tall forutsetter at innsigelsen og alle de neste fører fram, og at de foran ikke gjør det. */
export type Kravinnsigelse = InnsigelseMotVederlaget | InnsigelseMotFristen;

/** Det svareren sier uten noen følge. V8 er det eneste varselet det gjelder (VS-U146 punkt 12), og innsigelsen etter de andre er aldri en merknad. */
export type MerknadOmVarselet = KanVaereGittFoer & { mener: 'for_sent' | 'mangler'; begrunnelse?: never } & ({ varsel: ID; hjemmel?: never } | { hjemmel: '34.4'; varsel?: never });
/** Begrunnelsen for at dagene ikke kan beregnes, er ikke et svar (VS-U95). */
export type MerknadOmBegrunnelsen = KanVaereGittFoer & { begrunnelse: ID; mener: 'ikke_et_svar'; varsel?: never; hjemmel?: never };

/** Byggherren avslår oppgjørsformen uten å si hvilken de mener gjelder (OV-U115 punkt 5 og 5a). */
export type FormenAvslaatt = KanVaereGittFoer & { oppgjoersform_avslaatt: true };
export type OmForholdet = KanVaereGittFoer & { resultat: 'godkjent' | 'avslaatt' | 'frafalt' };
export type Beloep = KanVaereGittFoer & { beloep: number };
export type Dager = KanVaereGittFoer & { dager: number };
/** Posten skal bli 0, og det er ikke et avslag (EO-U73). */
export type OmBeloepet = (Beloep & { blir_null?: never }) | (KanVaereGittFoer & { beloep: 0; blir_null: true });
export type OmDagene = (Dager & { blir_null?: never }) | (KanVaereGittFoer & { dager: 0; blir_null: true });
/** Oppgjørsformen, uten et beløp. */
export type OmFormen = KanVaereGittFoer & ({ oppgjoersform: 'enhetspriser'; justert?: true } | { oppgjoersform: 'regningsarbeid'; justert?: never });

interface Postsvar<M> {
  id: ID;
  post: ID;
  innsigelser?: Minst1<Innsigelse>;
  merknader?: Minst1<M>;
}
/** `godkjenner` er når ingen innsigelse fører fram. */
export type Fristpostsvar = Postsvar<MerknadOmBegrunnelsen> & { godkjenner: OmDagene; begrenset?: never; begrenset_justering?: never };
/** Svaret er en oppgjørsform, og ikke et beløp: Kravposten er uten beløp, eller byggherren mener at en annen form gjelder. */
export type Formsvar = Postsvar<MerknadOmVarselet> & {
  /** Formen byggherren mener gjelder. */
  godkjenner: OmFormen | FormenAvslaatt;
  /** Det de mener om enhetsprisene hvis kravets oppgjørsform likevel gjelder (V31). */
  hvis_kravets_oppgjoersform?: OmFormen;
  /** Byggherren krever et tilbud. Da er ikke `godkjenner` formen det er krevd etter (OV-U115 punkt 5a). Det de sier for det tilfellet at standpunktet ikke fører fram, er uendret (svar 81 A). */
  krever_tilbud?: KanVaereGittFoer;
  begrenset?: never;
  begrenset_justering?: never;
};
/**
 * `begrenset` er det byggherren godkjenner hvis innsigelsene etter 34.1.3 fører fram, og `begrenset_justering` hvis innsigelsen etter 34.3.3 gjør
 * det og de foran ikke gjør det (OV-U115 punkt 23 og svar 83 A). Beløpet deles ikke innenfor kravposten (78 C).
 */
export type Beloepssvar = Postsvar<MerknadOmVarselet> & { godkjenner: OmBeloepet; begrenset?: Beloep; begrenset_justering?: Beloep; krever_tilbud?: never; hvis_kravets_oppgjoersform?: never };
export type Vederlagspostsvar = Beloepssvar | Formsvar;

interface Svarhode {
  id: ID;
  gjelder: ID;
  erstatter?: ID;
  /** Påkrevd i dag. Et svar på et krav fra byggherren har den ikke (#2714). */
  paaberopelse?: ID;
  regelversjon: number;
}
export type Forholdssvar = Svarhode & { spor: 'forhold'; innsigelser?: [InnsigelseMotForholdet]; varslingsplikt?: true; akseptfrist?: Dato; godkjenner: OmForholdet };
/**
 * `godkjenner_hele_kravet` står alltid, så fravær ikke kan bety noe. Et svar som gjør det, har ingen akseptfrist (HF-U23).
 * `maa_godtas_paa_nytt` står når totalentreprenøren alt har godtatt et annet svar på kravet (P12, F4). Ingen regel leser den.
 */
type OmHeleKravet =
  | { godkjenner_hele_kravet: false; akseptfrist?: Dato; maa_godtas_paa_nytt?: never }
  | { godkjenner_hele_kravet: true; akseptfrist?: never; maa_godtas_paa_nytt?: true };
export type Vederlagssvar = Svarhode & OmHeleKravet & { spor: 'vederlag'; innsigelser?: [InnsigelseMotVederlaget]; poster: Minst1<Vederlagspostsvar> };
/** `ikke_hindret`: Byggherren mener at fremdriften ikke ble hindret (33.1). De svarer på det én gang for hele kravet (KA-U80, VS-U88 punkt 17). */
export type Fristsvar = Svarhode & OmHeleKravet & { spor: 'frist'; innsigelser?: Minst1<InnsigelseMotFristen>; ikke_hindret?: KanVaereGittFoer; poster: Minst1<Fristpostsvar> };
export type Svar = Forholdssvar | Vederlagssvar | Fristsvar;

// ── Utfallet i godtakelsen og trekket ───────────────────────────────────────────────────────

/**
 * Det totalentreprenøren hadde krevd for kravposten eller fristen, og det de godtar: det første leddet i svaret. `innsigelser`
 * er alle innsigelsene i svaret som gjelder posten, for hele svaret godtas (P12): varselet, eller bestemmelsen når innsigelsen
 * ikke gjelder ett varsel.
 */
export type OmInnsigelsen = { varsel: ID; hjemmel?: never } | { hjemmel: NonNullable<(Innsigelse | Kravinnsigelse)['hjemmel']>; varsel?: never };
type Postutfall<Krevd, Godtatt> = { post: ID; krevd: Krevd; godtatt: Godtatt; innsigelser?: Minst1<OmInnsigelsen> };
/** Kravposten er tapt: Byggherren godkjenner ikke et beløp som kan settes til 0, og har ikke skrevet hva som står igjen. */
export type KravetTapt = { kravet_tapt: true };
/**
 * `begrenset_av` er varslene, eller bestemmelsen når kravposten ikke bygger på et varsel, som begrenser formen: Etter 34.1.3 gjelder den ikke de påløpte utgiftene, og etter 34.3.3 justeres
 * prisene bare slik svareren måtte forstå (VS-U148, VS-U153). `staar_igjen` er det svareren skrev om innsigelsen etter 34.1.2.
 */
export type GodtattForm = (OmFormen & { begrenset_av?: Minst1<OmInnsigelsen>; staar_igjen?: string }) | (FormenAvslaatt & { begrenset_av?: never; staar_igjen?: string });
export type Vederlagsutfall = Postutfall<
  { beloep: number } | { oppgjoersform: 'enhetspriser'; justert?: true } | { oppgjoersform: 'regningsarbeid' },
  /** Byggherren har krevd et tilbud: Kravposten er ikke gjort opp (OV-U115 punkt 5a). */
  OmBeloepet | GodtattForm | KravetTapt | { venter_paa: 'tilbud' }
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
   * Totalentreprenøren viser til et varsel om årsaken i et dokument eller i en annen sak, også etter kravet. Det endrer ikke
   * kravet, svaret eller retten til å godta svaret (76 D punkt 2).
   */
  | { id: ID; art: 'viser_til_varsel'; varsel: Varsel & { hjemmel: OmAarsaken } }
  /**
   * Ett varsel, én forespørsel eller én begrunnelse om gangen, og bare før noe krav som står, viser til varselet (P16, 76 D punkt 2).
   * Uten `mener` er innsigelsen frafalt. `justering` bare etter V7. De to kan være gitt hver sin gang.
   */
  | ({ id: ID; art: 'svar_paa_varsel' } & (
      | (({ varsel: ID; foresporsel?: never } | { foresporsel: HenvisningTilForespoersel; varsel?: never }) & { begrunnelse?: never } &
          (Mening | { mener?: never; foerst_gitt?: never }))
      | (MerknadOmBegrunnelsen & { foresporsel?: never })
    ) & { justering?: KanVaereGittFoer & { justeres: boolean } })
  /** Byggherren ber om dagene etter 33.6.2, og skriver hva forespørselen gjelder. Den er ikke knyttet til et varsel (76 D punkt 4). */
  | (KanVaereGittFoer & { id: ID; art: 'foresporsel'; gjelder: string })
  /** Totalentreprenøren svarer på forespørselen med hvorfor dagene ikke kan beregnes ennå (33.6.2 andre ledd). */
  | (KanVaereGittFoer & { id: ID; art: 'kan_ikke_beregne_dagene'; svarer_paa: Minst1<Henvisning> })
  /** Postene, fristene eller påberopelsen bygger på andre varsler enn før (P11). Gjelder ikke varslene etter 33.4 og 34.1.2. */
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
