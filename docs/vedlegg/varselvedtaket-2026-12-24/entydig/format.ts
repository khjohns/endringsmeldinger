/**
 * Formatet for prøven av om vedtaket er entydig (#3462). Her står hvordan et forløp og et svar skrives,
 * og ingen regler. Gir ikke `vedtaket.md` et svar, skrives `U` («teksten sier det ikke»).
 */

/** «Teksten sier det ikke.» Brukes når vedtaket ikke gir ett svar. Velg aldri selv. */
export const U = 'teksten sier det ikke' as const;
export type Ukjent = typeof U;
/** Vedtaket sier uttrykkelig at det ikke er avklart hva som gjelder. Det er noe annet enn `U`. */
export const UAVKLART = 'ikke avklart hva som gjelder' as const;
export type Uavklart = typeof UAVKLART;

/** Dagen brevet ble sendt, eller dagen det ble sagt i løsningen. Heltall. Samme tall er samme dag. */
export type Dag = number;
export type Punkt = '32.2' | '33.4' | '33.6.1' | '33.6.2' | '34.1.2' | '34.1.3' | '34.3.3' | '34.4';

/**
 * Et varsel er et brev og en bestemmelse, skrevet `punkt:brev`, for eksempel `34.1.2:A`. Brevet er et av
 * `Forloep.varselbrev`, eller id-en til et brev med et krav når kravet selv er varselet (`34.1.2:K1`).
 */
export type Varsel = `${Punkt}:${string}`;

export interface Kravpost {
  id: string;
  /** Kroner eller dager. */
  beloep: number;
  /** Bestemmelsen kravposten krever et varsel etter. For et krav på dager står 33.4 her. */
  punkt: Punkt;
  /** Varslene totalentreprenøren sier at kravposten bygger på. `null`: Brevet viser ikke til noe varsel. */
  varsler: Varsel[] | null;
}

export type Utsagn =
  // Totalentreprenøren
  /** Et krav på vederlag, eller på dager. `versjon` er id-en til kravet. En senere versjon har hele kravet, med alle kravpostene. */
  | { hva: 'krever'; versjon: string; poster: Kravpost[] }
  /** Trekker den versjonen av kravet. */
  | { hva: 'trekker kravet'; versjon: string }
  /** Godtar beløpene i svaret, for alle kravpostene svaret har et beløp for, eller bare for `poster`. */
  | { hva: 'godtar beløpet'; svar: string; poster?: string[] }
  /** Sier uttrykkelig at de godtar det byggherren har sagt om varselet: at det kom for sent, eller at det ikke er varslet. */
  | { hva: 'godtar innsigelsen'; varsel: Varsel; /** Brevet med innsigelsen. Uten: det byggherren sist hadde sagt da. */ svar?: string; poster?: string[] }
  /** Sier at den opprinnelige datoen for et av `Forloep.varselbrev` var feil. */
  | { hva: 'retter datoen'; brev: string; til: Dag }
  /** Trekker påberopelsen av forholdet. Kravene i saken er da også trukket, uansett om byggherren har gitt en endringsordre (et annet vedtak). */
  | { hva: 'trekker påberopelsen' }
  | { hva: 'påberoper på nytt' }
  /** Kravene i saken er da trukket, uansett om byggherren har gitt en endringsordre (et annet vedtak). */
  | { hva: 'godtar avslaget på forholdet' }
  /** Sier at byggherrens innsigelse mot varselet selv kom for sent. */
  | { hva: 'innsigelsen kom for sent'; varsel: Varsel }
  // Byggherren
  /**
   * Sier noe om et varsel. `poster` mangler når byggherren ikke har nevnt noen kravpost.
   */
  | { hva: 'om varselet'; varsel: Varsel; sier: 'for sent' | 'ikke varslet' | 'i tide'; poster?: string[] }
  /**
   * Svarer på beløpet i en versjon av kravet. `beloep` er det byggherren godtar når varselet kom i tide, for
   * hver kravpost brevet nevner. `hvisForSent` er det byggherren oppgir for det tilfellet at varselet kom for sent.
   * `forutsetter` sier for hver kravpost hvilke varsler det er. Det mangler i brevene leserne fikk.
   */
  | { hva: 'svarer på beløpet'; versjon: string; beloep: Record<string, number>; hvisForSent?: Record<string, number>; forutsetter?: Record<string, Varsel[]> }
  | { hva: 'avslår forholdet' }
  | { hva: 'gir endringsordre' };

export interface Brev {
  id: string;
  fra: 'TE' | 'BH';
  dag: Dag;
  /** `false`: Brevet ble sendt utenfor løsningen og er lagt til av avsenderen dagen `lagtTil`. */
  iLoesningen: boolean;
  lagtTil?: Dag;
  /** Alt brevet sier. Rekkefølgen i lista betyr ikke noe. Er påberopelsen trukket og forholdet påberopt på nytt samme dag, kom trekket først. Et krav fra den dagen hører til den nye påberopelsen. */
  utsagn: Utsagn[];
}

export interface Forloep {
  /** Brevene totalentreprenøren har sendt som varsel før kravet, med datoen. Punktene de kan brukes etter, sier kravene. */
  varselbrev: Record<string, { dag: Dag }>;
  /** I tilfeldig rekkefølge. */
  brev: Brev[];
}

/** Hva løsningen viser når alle brevene er lagt til. */
export interface Svar {
  /** Versjonen av kravet som gjelder. `null` når det ikke er noe krav. */
  krav: string | null | Uavklart | Ukjent;
  /** En post for hver kravpost i versjonen som gjelder. Tom når `krav` ikke er en versjon. */
  poster: Record<string, PostSvar>;
  /** Summen av det som er avklart i versjonen som gjelder. Uten noe avklart er den 0. */
  sum: number | Ukjent;
  /** Om en endringsordre er gitt og står. */
  endringsordre: boolean | Uavklart | Ukjent;
}

export interface PostSvar {
  /**
   * Innsigelsene som gjelder kravposten nå, også en totalentreprenøren har godtatt. En innsigelse byggherren har
   * gitt opp, er ikke med. En merknad som ikke er en innsigelse, er ikke med.
   * Nøkkelen er varselet. Er det `UAVKLART` om det i det hele tatt er en innsigelse, skrives det som `status` og som `datoer`. `datoer` er datoene innsigelsen mot det varselet er sagt for denne kravposten, stigende.
   */
  innsigelser: Record<string, { status: 'åpen' | 'godtatt' | Uavklart | Ukjent; datoer: Dag[] | Uavklart | Ukjent }> | Uavklart | Ukjent;
  /** Varslene løsningen spør byggherren om for kravposten, sortert. */
  spoersmaal: Varsel[] | Uavklart | Ukjent;
  /** Beløpet partene er enige om hvis varselet kom i tide, uansett om det er en innsigelse. `null` når de ikke er enige. */
  enigeHvisITide: number | null | Uavklart | Ukjent;
  /** Beløpene byggherren sier nå, i det tilfellet som gjelder. To når de har sagt to ulike samme dag. Leserne har det ikke med. */
  oppgitt?: number[];
  /** Beløpet kravposten er avklart til. `null` når den ikke er avklart, uansett grunn. */
  avklart: number | null | Ukjent;
}

/** Fila fra hver leser. */
export interface Leser {
  les(forloep: Forloep): Svar;
  /** Stedene der teksten ikke ga svaret eller kan leses på flere måter, med setningen det gjelder og et kort forløp. */
  hull: { setning: string; forloep: string; lesninger: string[] }[];
}
