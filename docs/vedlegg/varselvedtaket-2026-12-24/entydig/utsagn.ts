/** De tre slagene utsagn i modellen for hele saken (#3462). Bare formatet, ingen regler. */
import type { Dag, Varsel } from './format.ts';

export type Spor = 'vederlag' | 'frist';
/** Hvordan en kravpost gjøres opp. Et tall er en fast sum eller dager. Etter en beregningsregel er det ikke noe beløp (OV-U115 punkt 2 og 5). */
export type Oppgjoer = number | 'enhetspriser' | 'justerte enhetspriser' | 'regningsarbeid';
/** `krevd` er `null` når kravet er strøket (`stryk` i `saken.ts`). */
export interface Post { id: string; krevd: Oppgjoer | null; /** En opplysning. Ingen definisjon leser den (OV-U115 punkt 19). */ anslag?: number; /** Varslene kravposten bygger på. */ varsler: Varsel[] }

/** Spørsmålet et svar og en godtakelse gjelder. */
export type Spoersmaal =
  /** Gir forholdet rett til noe? */
  | { forholdet: string }
  /** Kom varselet i tide? Uten `post`: for alle kravpostene som bygger på det, også nye. */
  | { varsel: Varsel; post?: string }
  /** Hvordan skal kravposten gjøres opp når nøyaktig varslene i `forutsetter` kom for sent? Tom liste: når alle kom i tide. Et beløp må ha lista. Uten den gjelder svaret uansett, som for en oppgjørsform. */
  | { versjon: string; post: string; forutsetter?: Varsel[] };

export type Sagt =
  // 1. Det totalentreprenøren legger fram, i versjoner
  | { hva: 'påberoper'; versjon: string; /** Varslene etter 32.2 når forholdet påberopes som en endring. */ varsler?: Varsel[] }
  | { hva: 'krever'; spor: Spor; versjon: string; poster: Post[] }
  | { hva: 'trekker'; versjon: string }
  /** Et varsel sendt uten et krav. */
  | { hva: 'varsler'; varsel: Varsel }
  /** Sier at datoen for et brev som er brukt som varsel, var feil. */
  | { hva: 'retter datoen'; varselbrev: string }
  // 2. Byggherrens svar på ett spørsmål
  | { hva: 'svarer'; om: Spoersmaal; svar: Oppgjoer | 'krever tilbud' | 'ja' | 'nei' | 'frafaller' }
  // 3. Godtakelsen av ett bestemt svar. `svaret` er brevet svaret står i. Uten: det byggherren sist hadde sagt da.
  | { hva: 'godtar'; om: Spoersmaal; svaret?: string; /** Påberopelsen brevet nevner når avslaget på forholdet godtas. */ oppgir?: string }
  // Endringsordren
  | { hva: 'gir endringsordre'; vederlag?: number; frist?: number };

export type Utsagn = Sagt & { fra: 'TE' | 'BH'; dag: Dag; brev: string; /** Brevet er sendt utenfor løsningen og lagt til. */ utenfor?: true };

/** Det løsningen viser. */
export interface Sak {
  forholdet: 'ikke påberopt' | 'trukket' | 'venter på svar' | 'godkjent' | 'avslått' | 'frafalt' | 'enige om avslaget' | 'ikke avklart hva som gjelder' | 'avgjort i endringsordren';
  /** Om forholdet gir rett til noe. `null` når endringsordren gjelder. */
  girRett: 'ja' | 'nei' | 'tapt' | 'ikke avklart hva som gjelder' | null;
  /** Kravet som står i hvert spor, byggherrens siste beløp for det tilfellet som gjelder, og det partene er enige om. */
  vederlag: KravSvar;
  frist: KravSvar;
  aapen: boolean;
  /** Endringsordren som omfatter saken, med det den sier. */
  endringsordre: null | { vederlag: number | null; frist: number | null };
}
export type KravSvar = null | 'ikke avklart hvilken versjon' | {
  versjon: string; /** Det som er krevd for hver kravpost. `null`: Totalentreprenøren har bare godtatt et svar etter avkallet. */ krevd: Record<string, Oppgjoer | null>; svar: number | null;
  /** Summen når partene er enige om alle kravpostene, hvis forholdet gir rett. Ellers `null`. */
  enige: number | null;
  /** Det samme når forholdet også er avklart. */
  avklart: number | null;
  /** De faste summene som er avklart, lagt sammen, også når noe annet ikke er avklart. */
  sum: number;
  /** Dagene som regnes med i fristen. Bare i fristsporet. */
  iFristen?: number;
  /** Kravpostene partene er enige om uten et beløp, og de som partene ikke er enige om. */
  utenBeloep: string[]; uenige: string[];
};
