/**
 * Skjemaet for endringsordren (BF-06, #3000): utfyllingen, kommandoen kjernen tar
 * (`utstede_endringsordre`, #2999) og KOE-sakene slik skjemaet har lest dem. Byggherren legger
 * til hele KOE-saker (EO-U39 punkt 5), og serveren prøver dem igjen med versjonene skjemaet leste
 * (EO-U25).
 */

import type { LestKoeSak, Utstedelse } from '#kjerne/kommandoer/endringsordre.ts';
import type { ForhaandsvistBrev } from '#kjerne/kommandoer/kommando.ts';
import type { Konsekvenser } from '#kjerne/typer.ts';
import { sakensKode, type SakIProsjektet } from '#lib/kjernesak/endringsordre.ts';
import { ENDRINGSORDREN, SAKSLISTE } from './tekster';

/** En KOE-sak byggherren har lagt til, med journalen og versjonen skjemaet leste. */
export type KoeISkjemaet = SakIProsjektet;

/**
 * En KOE-sak i velgeren, med sporene der et krav står (`kravet_staar` i linja i sakslisten).
 * Endringsordren har ingen poster ennå (del 2 av #2999), så den svarer ikke på dem.
 */
export type Kandidat = Pick<SakIProsjektet, 'sakId' | 'tittel' | 'sakskode'> & {
  kravUtenSvar: ('vederlag' | 'frist')[];
};

export interface EoUtfylling {
  tittel: string;
  beskrivelse: string;
  /** Svaret på om endringen har konsekvenser, eller `null` før byggherren har svart. */
  harKonsekvenser: boolean | null;
  sha: boolean;
  kvalitet: boolean;
  annet: boolean;
  konsekvensbeskrivelse: string;
}

/** Saken slik skjemaet og brevkontrollen omtaler den: «KOE-17», eller tittelen uten kode. */
export const sakensNavn = (s: Pick<KoeISkjemaet, 'sakskode' | 'tittel'>) =>
  s.sakskode ? sakensKode(s.sakskode) : (s.tittel ?? SAKSLISTE.utenTittel);

const konsekvensene = (u: EoUtfylling): Konsekvenser | undefined => {
  if (u.harKonsekvenser === null) return undefined;
  if (!u.harKonsekvenser) return { sha: false, kvalitet: false, annet: false };
  const beskrivelse = u.konsekvensbeskrivelse.trim();
  return {
    sha: u.sha,
    kvalitet: u.kvalitet,
    annet: u.annet,
    ...(beskrivelse ? { beskrivelse } : {}),
  };
};

/** Kommandoen kjernen tar, uten brevet byggherren kontrollerer. */
export function kommandoen(u: EoUtfylling, sakene: readonly KoeISkjemaet[]): Utstedelse {
  const konsekvenser = konsekvensene(u);
  return {
    type: 'utstede_endringsordre',
    sakstittel: u.tittel.trim(),
    omfatter: sakene.map((s) => s.sakId),
    beskrivelse: u.beskrivelse,
    ...(konsekvenser ? { konsekvenser } : {}),
  };
}

/** Sakene slik `utstedelse` i kjernen tar dem. */
export const omfattet = (sakene: readonly KoeISkjemaet[]): Map<string, LestKoeSak> =>
  new Map(sakene.map((s) => [s.sakId, { journal: s.journal, sakskode: s.sakskode }]));

/** Versjonen skjemaet leste av hver sak, som serveren prøver (EO-U25). */
export const versjonene = (sakene: readonly KoeISkjemaet[]) =>
  sakene.map((s) => ({ sak_id: s.sakId, versjon: s.versjon }));

/** Det endringsordren sier om konsekvensene, i panelet (skissen versjon 12). */
export function konsekvenstekst(u: EoUtfylling): string {
  if (u.harKonsekvenser === null) return ENDRINGSORDREN.ubesvart;
  if (!u.harKonsekvenser) return ENDRINGSORDREN.ingenKonsekvenser;
  const hva = [
    u.sha && ENDRINGSORDREN.sha,
    u.kvalitet && ENDRINGSORDREN.kvalitet,
    u.annet && ENDRINGSORDREN.annet,
  ].filter((x): x is string => !!x);
  return hva.join(', ') || ENDRINGSORDREN.ubesvart;
}

/** Forsøket som sendes, og sendes uendret igjen etter et usikkert utfall (#418). */
export interface Utstedelsesforsoek {
  sakId: string;
  kommando: Utstedelse & ForhaandsvistBrev;
  versjoner: { sak_id: string; versjon: number }[];
}

export type SendEndringsordre = (f: Utstedelsesforsoek) => Promise<{ sakId: string }>;
