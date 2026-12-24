/**
 * Formatet for prøven av om utkast 10 er entydig, etter runde 5 (#3462). Her står hvordan en sak og et svar skrives, og ingen regler.
 * Gir ikke `vedtaket.md` et svar, skrives `U` («teksten sier det ikke»).
 */
export const U = 'teksten sier det ikke' as const;
/** Vedtaket sier uttrykkelig at det ikke er avklart hva som gjelder. Det er noe annet enn `U`. */
export const UAVKLART = 'ikke avklart hva som gjelder' as const;
export type Ukjent = typeof U;
export type Uavklart = typeof UAVKLART;

/** Heltall. Samme tall er samme dag. */
export type Dag = number;
/** Et varsel er et brev og en bestemmelse, skrevet `bestemmelse:brev`, for eksempel `34.1.2:A`. Er kravet selv varselet, er brevet versjonen av kravet (`34.1.2:K1`). */
export type Varsel = string;
/** Et tall er kroner eller dager. */
export type Oppgjoer = number | 'enhetspriser' | 'justerte enhetspriser' | 'regningsarbeid';
export interface Kravpost { id: string; krevd: Oppgjoer; /** Alle varslene kravposten bygger på, også når kravet selv er varselet. */ varsler: Varsel[] }

export type Spoersmaal =
  /** Gir forholdet rett til noe? `forholdet` er id-en til påberopelsen. */
  | { forholdet: string }
  /** Kom varselet i tide? `post` mangler når ingen kravpost er nevnt. */
  | { varsel: Varsel; post?: string }
  /** Hvordan skal kravposten i den versjonen gjøres opp? `forutsetter` er innsigelsene et beløp forutsetter. Tom liste: hvis alle varslene kom i tide. Den kan mangle når svaret er en oppgjørsform. */
  | { versjon: string; post: string; forutsetter?: Varsel[] };

export type Utsagn = { fra: 'TE' | 'BH'; dag: Dag; /** Id-en til brevet. */ brev: string } & (
  // Totalentreprenøren
  /** Påberoper forholdet. `versjon` er id-en til påberopelsen. `varsler` er varslene etter 32.2 den bygger på. */
  | { hva: 'påberoper'; versjon: string; varsler?: Varsel[] }
  | { hva: 'krever'; spor: 'vederlag' | 'frist'; versjon: string; poster: Kravpost[] }
  /** Trekker en påberopelse eller en versjon av et krav. `versjon` er id-en til den. */
  | { hva: 'trekker'; versjon: string }
  /** Sier at datoen for et brev som er brukt som varsel, var feil. */
  | { hva: 'retter datoen'; varselbrev: string }
  /** Godtar et svar på spørsmålet. `svaret` er brevet svaret står i, når godtakelsen sier det. `oppgir` er påberopelsen brevet nevner når avslaget på forholdet godtas. */
  | { hva: 'godtar'; om: Spoersmaal; svaret?: string; oppgir?: string }
  // Byggherren
  /** Om forholdet: ja, nei eller «frafaller» (pålegget). Om et varsel: ja eller nei. Om oppgjøret: et oppgjør. */
  | { hva: 'svarer'; om: Spoersmaal; svar: Oppgjoer | 'ja' | 'nei' | 'frafaller' }
  /** En endringsordre som omfatter saken. */
  | { hva: 'gir endringsordre' }
);

export interface Svar {
  /** `true` når en endringsordre er det som gjelder for saken. Da er `forholdet`, `vederlag` og `frist` `null`. */
  endringsordre: boolean;
  /** «enige om avslaget»: Totalentreprenøren har godtatt avslaget, og godtakelsen gjelder nå. De andre er det byggherren sier nå, eller at de ikke har svart. */
  forholdet: null | 'ikke påberopt' | 'trukket' | 'venter på svar' | 'godkjent' | 'avslått' | 'frafalt' | 'enige om avslaget' | Uavklart | Ukjent;
  /** `null` når det ikke er noe krav. */
  vederlag: KravSvar;
  frist: KravSvar;
}
export type KravSvar = null | Uavklart | Ukjent | {
  versjon: string;
  /** Kravpostene som står. */
  poster: Record<string, PostSvar | Ukjent>;
  /** Summen av beløpene som er avklart. */
  sum: number | Ukjent;
  /** Dagene som regnes med i fristen. Bare for frist. */
  iFristen?: number | Ukjent;
};
export interface PostSvar {
  /** Er kravposten krevd, eller står den bare fordi totalentreprenøren har godtatt et svar på den? */
  krevd: boolean | Ukjent;
  /** Innsigelsene som gjelder kravposten nå, etter varselet. En som er gitt opp, og en merknad, er ikke med. `Uavklart`: Det er ikke avklart om det er en innsigelse. */
  innsigelser: Record<Varsel, 'åpen' | 'godtatt' | Uavklart | Ukjent> | Ukjent;
  /** Varslene løsningen spør byggherren om for kravposten, sortert. */
  spoer: Varsel[] | Ukjent;
  /** Oppgjøret partene er enige om hvis alle varslene kom i tide. `null` når de ikke er enige. */
  enigeHvisITide: Oppgjoer | null | Uavklart | Ukjent;
  /** Oppgjøret partene er enige om med innsigelsene som står, når ingen av dem er åpen, og hvis forholdet gir rett. Null når kravposten er tapt. `null` når de ikke er enige. */
  enigeHvisForholdet: Oppgjoer | null | Ukjent;
  /** Oppgjøret kravposten er avklart til. `null` når den ikke er avklart, uansett grunn. */
  avklart: Oppgjoer | null | Ukjent;
}
/** Fila fra hver leser. */
export interface Leser {
  /** `utsagn` står i tilfeldig rekkefølge. */
  les(utsagn: Utsagn[]): Svar;
  /** Stedene der teksten ikke ga svaret eller kan leses på flere måter, med setningen det gjelder og et kort forløp. */
  hull: { setning: string; forloep: string; lesninger: string[] }[];
}
