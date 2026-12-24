/** De tre slagene utsagn i modellen for hele saken (#3462). Bare formatet, ingen regler. */
import type { Dag, Varsel } from './format.ts';

export type Spor = 'vederlag' | 'frist';
/** Hvordan en kravpost gjøres opp. Et tall er en fast sum eller dager. Etter en beregningsregel er det ikke noe beløp (OV-U115 punkt 2 og 5). */
export type Oppgjoer = number | 'enhetspriser' | 'justerte enhetspriser' | 'regningsarbeid';
export interface Post { id: string; krevd: Oppgjoer; /** En opplysning. Ingen definisjon leser den (OV-U115 punkt 19). */ anslag?: number; /** Varslene kravposten bygger på. */ varsler: Varsel[] }

/** Spørsmålet et svar og en godtakelse gjelder. */
export type Spoersmaal =
  /** Gir forholdet rett til noe? */
  | { forholdet: string }
  /** Kom varselet i tide? Uten `post`: for alle kravpostene som bygger på det, også nye. */
  | { varsel: Varsel; post?: string }
  /** Hvordan skal kravposten gjøres opp når nøyaktig varslene i `forutsetter` kom for sent? Tom liste: når alle kom i tide. */
  | { versjon: string; post: string; forutsetter: Varsel[] };

export type Sagt =
  // 1. Det totalentreprenøren legger fram, i versjoner
  | { hva: 'påberoper'; versjon: string }
  | { hva: 'krever'; spor: Spor; versjon: string; poster: Post[]; /** Påberopelsen kravet er sendt under. Uten: den siste som var sendt da. */ under?: string }
  | { hva: 'trekker'; versjon: string }
  /** Sier at datoen for et brev som er brukt som varsel, var feil. */
  | { hva: 'retter datoen'; varselbrev: string }
  // 2. Byggherrens svar på ett spørsmål
  | { hva: 'svarer'; om: Spoersmaal; svar: Oppgjoer | 'krever tilbud' | 'ja' | 'nei' | 'frafaller' }
  // 3. Godtakelsen av ett bestemt svar. `svaret` er brevet svaret står i. Uten: det byggherren sist hadde sagt da.
  | { hva: 'godtar'; om: Spoersmaal; svaret?: string; /** Den siste påberopelsen som gis opp når avslaget på forholdet godtas. */ oppgir?: string }
  // Endringsordren
  | { hva: 'gir endringsordre' };

export type Utsagn = Sagt & { fra: 'TE' | 'BH'; dag: Dag; brev: string; /** Brevet er sendt utenfor løsningen og lagt til. */ utenfor?: true };

/** Det løsningen viser. */
export interface Sak {
  forholdet: 'ikke påberopt' | 'trukket' | 'venter på svar' | 'godkjent' | 'avslått' | 'frafalt' | 'enige om avslaget' | 'ikke avklart hva som gjelder';
  /** Kravet som står i hvert spor, byggherrens siste beløp for det tilfellet som gjelder, og beløpet som er avklart. */
  vederlag: KravSvar;
  frist: KravSvar;
  aapen: boolean;
  endringsordre: boolean;
}
export type KravSvar = null | 'ikke avklart hvilken versjon' | {
  versjon: string; svar: number | null;
  /** Summen når alle kravpostene er avklart, og ellers `null`. */
  avklart: number | null;
  /** De faste summene som er avklart, lagt sammen, også når noe annet ikke er avklart. */
  sum: number;
  /** Kravpostene som er avklart uten et beløp, og de som ikke er avklart. */
  utenBeloep: string[]; uavklart: string[];
};
