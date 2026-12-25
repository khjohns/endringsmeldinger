/**
 * Typene prøvene av målbildet deler (#3498 del C). Prøvekode, ikke en mal for kjernen.
 * Punktene er punktene i utkast 14.
 */

export type Part = 'TE' | 'BH';
export type Slag = 'vederlag' | 'frist';
/** Kalenderdagen, `MM-DD` i forløpene og `YYYY-MM-DD` i journalene. */
export type Dag = string;
/** ID-en til et brev eller et registrert dokument. */
export type DokId = string;

export type Hjemmel =
  | '32.2'
  | '33.4'
  | '33.6.1'
  | '33.6.2'
  | '34.1.2'
  | '34.1.3'
  | '34.3.3'
  | '34.4';

/** Kolonnen «Følgen» i tabellen over varslene. */
export const FOELGE: Record<Hjemmel, 'tapt' | 'begrenset' | 'merknad'> = {
  '32.2': 'tapt',
  '33.4': 'tapt',
  '33.6.2': 'tapt',
  '34.1.2': 'tapt',
  '33.6.1': 'begrenset',
  '34.1.3': 'begrenset',
  '34.3.3': 'begrenset',
  '34.4': 'merknad',
};

export interface Varsel {
  id: string;
  hjemmel: Hjemmel;
  /** Hva varselet gjelder. `null` når dokumentet ikke sier det (punkt 18). */
  gjelder: string | null;
}

/** En kravpost, eller dagene for én frist. */
export interface Post {
  id: string;
  slag: Slag;
}

/**
 * Det byggherren kan gjøre gjeldende mot et beløp i tillegg til forholdet: et varsel, fremdriften
 * (punkt 33.1) eller en annen forutsetning (punkt 5). En forutsetning er at innsigelsen ikke fører
 * fram.
 */
export type Innsigelse = `varsel:${string}` | 'ikke hindret' | `ikke oppfylt:${string}`;

/** Beløpet hvis nettopp innsigelsene i `hvis` fører fram. `null` er et tilfelle uten beløp. */
export interface Linje {
  hvis: readonly Innsigelse[];
  beloep: number | null;
}

export type Gjelder = 'alle' | readonly string[];

export type UtsagnFraTE =
  | {
      art: 'paaberoper';
      varsler?: readonly Varsel[];
      endringsordre?: true;
      /** Svikt, force majeure eller et annet forhold: sperren i KA-U51 punkt 7 gjelder ikke. */
      ikkeEnEndring?: true;
    }
  | { art: 'trekker_paaberopelsen' }
  | { art: 'godtar_avslaget'; svar: DokId }
  | {
      art: 'krever';
      post: Post;
      beloep: number | null;
      form?: string;
      varsler: readonly Varsel[];
      /** Dagene er svaret på forespørselen (punkt 33.6.2). */
      svarerPaaForespoerselen?: true;
    }
  | { art: 'trekker'; post: Post }
  | { art: 'trekker_alt'; slag: Slag }
  | { art: 'bygger_paa'; ting: 'forholdet' | string; varsler: readonly Varsel[] }
  | { art: 'godtar'; post: Post; svar: DokId; hvis?: readonly (readonly Innsigelse[])[] }
  | { art: 'godtar_innsigelsen'; innsigelse: Innsigelse; for: Gjelder; i?: DokId }
  | { art: 'varsler'; varsel: Varsel };

export type UtsagnFraBH =
  | {
      art: 'svarer_forholdet';
      paa: DokId;
      svar: 'godkjent' | 'avslaatt' | 'frafalt';
      for?: Slag;
    }
  | {
      art: 'svarer';
      post: Post;
      krav: DokId;
      linjer: readonly Linje[];
      form?: string;
      /** Byggherren krever en annen oppgjørsform eller et tilbud, og svaret kan ikke godtas (KA-U72). */
      utenTilbud?: true;
    }
  | { art: 'om_innsigelsen'; innsigelse: Innsigelse; for: Gjelder; staar: boolean }
  | { art: 'godtar_trekket'; dokument: DokId; post: Post | 'paaberopelsen' }
  | { art: 'endringsordre'; dager: readonly { post: Post; dager: number }[] };

export type Utsagn = UtsagnFraTE | UtsagnFraBH;

interface Felles {
  id: DokId;
  part: Part;
  dag: Dag;
  utsagn: readonly Utsagn[];
}

/** Et brev sendt fra løsningen, slik parten sendte det. */
export interface Brev extends Felles {
  kanal: 'brev';
}

/** Et dokument sendt eller sagt utenfor løsningen, og registrert etterpå. */
export interface Registrert extends Felles {
  kanal: 'registrert';
  /** Antallet brev som var sendt da dokumentet ble registrert. */
  brevFoer: number;
  /** Den som la det til. Et dokument om det den andre har sagt, er dokumentasjon (punkt 7). */
  lagtTilAv: Part;
  /** Ikke godkjent etter fullmakten, eller et beløp som ikke er fordelt på sakene (punkt 7). */
  ikkeKlart?: true;
}

export type Dokument = Brev | Registrert;

/** Det brevet tar opp fra et registrert dokument (punkt 10), slik det sto da brevet ble sendt. */
export interface TattOpp {
  dokument: DokId;
  part: Part;
  dag: Dag;
  utsagn: readonly Utsagn[];
}

export interface LinjeUtfall {
  beloep: number | null;
  /** Innsigelsene som må føre fram for at beløpet gjelder. */
  hvis: Innsigelse[];
  /** Innsigelsene som ikke må føre fram. */
  hvisIkke: Innsigelse[];
  godtatt: boolean;
}

export interface Postutfall {
  /** Kravversjonen utfallet gjelder, eller `null` uten et krav i utfallet. */
  krav: DokId | null;
  krevd: number | null;
  trukket: boolean;
  /** Svaret utfallet gjelder. `null` er ubesvart. */
  svar: DokId | null;
  linjer: LinjeUtfall[];
  godtatt: boolean;
  /** Ett beløp, uten en åpen innsigelse, som begge er enige om (punkt 12). */
  sammenfall: boolean;
  formen: boolean;
  /** Gjelder bare hvis forholdet gir rett (punkt 5). */
  hvisForholdet: boolean;
  iSummen: boolean;
  /** Et krav sendt etter det godtatte svaret (punkt 12). */
  nyereKrav: DokId | null;
  /** Varslene kravposten bygger på, i utfallet. */
  varsler: string[];
}

export interface Utfall {
  forholdet: Record<Slag, 'ubesvart' | 'godkjent' | 'avslaatt' | 'frafalt' | 'endringsordre'>;
  paaberopt: DokId | null;
  avslagetGodtatt: boolean;
  avsluttet: boolean;
  poster: Record<string, Postutfall>;
  sum: number;
  /** Dagene i endringsordren. */
  fristene: Record<string, number>;
  stengt: boolean;
}

export const varselet = (v: Pick<Varsel, 'id'> | string): Innsigelse =>
  `varsel:${typeof v === 'string' ? v : v.id}`;
/** Versjonen av fristkravet er selv varselet etter punkt 33.6.1 (raden V3). */
export const dagene = (krav: DokId): Varsel => ({
  id: `dagene:${krav}`,
  hjemmel: '33.6.1',
  gjelder: 'dagene i kravet',
});
export const omfatter = (g: Gjelder, post: string): boolean => g === 'alle' || g.includes(post);
export const sammeTilfelle = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((x) => b.includes(x));
