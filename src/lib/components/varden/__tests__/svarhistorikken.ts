/** Byggherrens tidligere svar slik skjemaet viser dem (VS-U178). */
import { iUlikeBrev, SVARHISTORIKK } from '../tekster';
import type { SvarISkjemaet } from '../innsigelser';

const ren = (tekst: string | null) => (tekst ?? '').replace(/\s+/g, ' ').trim();

/** Svarene som korte linjer, slik de beskriver spørsmålet for en skjermleser. */
export const historikklinjene = (rot: ParentNode = document) =>
  [...rot.querySelectorAll('.historikk [hidden] p')].map((p) => ren(p.textContent));

/** De synlige radene, hver med datoen, brevet, standpunktet og det svaret gjaldt. */
export const historikkradene = (rot: ParentNode = document) =>
  [...rot.querySelectorAll('.historikk li')].map((li) =>
    [...li.querySelectorAll('p')].map((p) => ren(p.textContent))
  );

export const linjenFor = (x: SvarISkjemaet) => ren(SVARHISTORIKK.linje(x, iUlikeBrev([x])));
