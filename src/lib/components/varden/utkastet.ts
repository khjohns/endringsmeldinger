/**
 * TEs påbegynte påberopelse, lagret i nettleseren på maskinen der den skrives (svaret 2A i
 * #1450, #1508). Etter KT-U11 finnes ingen sak før påberopelsen er sendt, så utkastet er
 * ingen sak og sendes aldri til serveren.
 *
 * Lagringen er per bruker og prosjekt, så sakslisten viser utkastet bare for den som skrev
 * det, og en annen bruker på samme maskin ser det ikke. Den står når fanen lukkes og når TE
 * logger ut, og fjernes når påberopelsen er sendt eller TE forkaster utkastet. Uten en
 * innlogget bruker lagres og leses ingenting, og skjemaet virker uten lagringen.
 */

import { FORHOLDENE, type Utfylling } from './nysak';

const UTKAST = 'nysak:utkast:';

const noekkel = (brukerId: string, prosjektId: string) => `${UTKAST}${brukerId}:${prosjektId}`;

const kjentForhold = (u: Utfylling) =>
  FORHOLDENE.some((g) => g.forhold.some((f) => f.kode === u.forhold?.kode));

export function lesUtkast(brukerId: string | undefined, prosjektId: string): Utfylling | null {
  if (!brukerId) return null;
  try {
    const lagret = localStorage.getItem(noekkel(brukerId, prosjektId));
    if (!lagret) return null;
    const utkast = JSON.parse(lagret) as Utfylling;
    // Et utkast med et forhold katalogen ikke kjenner lenger, kan ikke åpnes i skjemaet.
    return kjentForhold(utkast) ? utkast : null;
  } catch {
    return null;
  }
}

export function lagreUtkast(brukerId: string | undefined, prosjektId: string, utkast: Utfylling) {
  if (!brukerId) return;
  try {
    localStorage.setItem(noekkel(brukerId, prosjektId), JSON.stringify(utkast));
  } catch {
    // Uten lagringen står utkastet bare i skjemaet.
  }
}

export function fjernUtkast(brukerId: string | undefined, prosjektId: string) {
  if (!brukerId) return;
  try {
    localStorage.removeItem(noekkel(brukerId, prosjektId));
  } catch {
    // Som over.
  }
}
