/** De tre slagene utsagn i modellen for hele saken (#3462). Bare formatet, ingen regler. */
import type { Dag, Varsel } from './format.ts';

export type Spor = 'vederlag' | 'frist';
export interface Post { id: string; beloep: number; /** Varslene kravposten bygger på. */ varsler: Varsel[] }

/** Spørsmålet et svar og en godtakelse gjelder. */
export type Spoersmaal =
  /** Gir forholdet rett til noe? */
  | { forholdet: string }
  /** Kom varselet i tide? Uten `post`: for alle kravpostene som bygger på det, også nye. */
  | { varsel: Varsel; post?: string }
  /** Hva er beløpet når nøyaktig varslene i `forutsetter` kom for sent? Tom liste: når alle kom i tide. */
  | { versjon: string; post: string; forutsetter: Varsel[] };

export type Sagt =
  // 1. Det totalentreprenøren legger fram, i versjoner
  | { hva: 'påberoper'; versjon: string; /** Brevet sier at forholdet påberopes på nytt, og ikke bare at påberopelsen rettes eller utfylles. */ paaNytt?: true }
  | { hva: 'krever'; spor: Spor; versjon: string; poster: Post[]; /** Påberopelsen kravet er sendt under. Uten: den siste som var sendt da. */ under?: string }
  | { hva: 'trekker'; versjon: string }
  /** Sier at datoen for et brev som er brukt som varsel, var feil. */
  | { hva: 'retter datoen'; varselbrev: string }
  // 2. Byggherrens svar på ett spørsmål
  | { hva: 'svarer'; om: Spoersmaal; svar: number | 'ja' | 'nei' | 'frafaller' }
  // 3. Godtakelsen av ett bestemt svar. `svaret` er brevet svaret står i. Uten: det byggherren sist hadde sagt da.
  | { hva: 'godtar'; om: Spoersmaal; svaret?: string }
  // Endringsordren
  | { hva: 'gir endringsordre' };

export type Utsagn = Sagt & { fra: 'TE' | 'BH'; dag: Dag; brev: string };

/** Det løsningen viser. */
export interface Sak {
  forholdet: 'ikke påberopt' | 'trukket' | 'venter på svar' | 'godkjent' | 'avslått' | 'frafalt' | 'enige om avslaget' | 'ikke avklart hva som gjelder';
  /** Kravet som står i hvert spor, byggherrens siste beløp for det tilfellet som gjelder, og beløpet som er avklart. */
  vederlag: KravSvar;
  frist: KravSvar;
  aapen: boolean;
  endringsordre: boolean;
}
export type KravSvar = null | 'ikke avklart hvilken versjon' | { versjon: string; svar: number | null; avklart: number | null };
