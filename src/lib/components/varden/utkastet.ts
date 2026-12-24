/**
 * TEs påbegynte påberopelse, lagret i nettleseren på maskinen der den skrives (svaret 2A i
 * #1450, #1508). Etter KT-U11 finnes ingen sak før påberopelsen er sendt, så utkastet er
 * ingen sak og sendes aldri til serveren.
 *
 * Skjermingen og formen på det lagrede står i `lagredeutkast.ts`. Sakslisten viser utkastet bare
 * for den som skrev det.
 *
 * Saks-ID-en og kommando-ID-en står med utkastet, så et nytt forsøk etter et usikkert utfall
 * sender de samme ID-ene også fra en ny fane, og det blir ikke to saker (#418, #1526).
 */

import { utkastlager } from './lagredeutkast';
import { FORHOLDENE, type Utfylling } from './nysak';

export interface LagretUtkast {
  sakId: string;
  kommandoId: string;
  utfylling: Utfylling;
}

const NY_SAK = 'ny';

// Et utkast med et forhold skjemaet ikke kjenner lenger, åpnes ikke.
const kjenner = ({ utfylling }: LagretUtkast) =>
  FORHOLDENE.some((g) => g.forhold.some((f) => f.kode === utfylling.forhold.kode));

/**
 * Utkastet til en ny sak, i lageret for utkastene i en sak (#3465), der saken er den som ikke finnes
 * ennå. Skjemaet bruker det samme mens det er åpent, så et utkast som er sendt i en annen fane, ikke
 * lagres igjen. Det er plass til ett, så to faner kan ha hver sin sak. Den ene fjerner ikke utkastet
 * til den andre.
 */
export function nySakUtkast(brukerId: string | undefined, prosjektId: string) {
  const lager = utkastlager<{ id: string; utkast: LagretUtkast }>(
    brukerId,
    prosjektId,
    NY_SAK,
    'TE'
  );
  let mitt: LagretUtkast | null = null;
  const lagre = (utkast: LagretUtkast) => {
    mitt = utkast;
    if (!lager?.lagre([{ id: NY_SAK, utkast }]).length) return;
    // Den andre fanen har lagret sitt. Det siste som er skrevet, får plassen.
    lager.les();
    lager.lagre([{ id: NY_SAK, utkast }]);
  };
  return {
    les(): LagretUtkast | null {
      const lest = lager?.les()[0];
      return lest?.forstaatt && kjenner(lest.utkast.utkast) ? lest.utkast.utkast : null;
    },
    lagre,
    /** Fjerner utkastet til saken `sakId`. */
    fjern(sakId: string) {
      const lest = lager?.les()[0];
      if (!lest?.forstaatt || lest.utkast.utkast.sakId === sakId) lager?.fjern(NY_SAK);
    },
    /** Kaller `naar` når utkastet til saken `sakId` er sendt eller forkastet i en annen fane. */
    naarDetErBorte: (sakId: string, naar: () => void) =>
      lager?.foelg((_id, utkast, foer) => {
        if (utkast) return false;
        if (!foer || foer.utkast.sakId === sakId) return naar();
        // Utkastet til den andre saken er borte, og det er plass til dette igjen.
        if (mitt) queueMicrotask(() => mitt && lagre(mitt));
        return false;
      }),
  };
}

type Idene = { sakId: string; kommandoId: string };

/**
 * ID-ene skjemaet sender med: den ventende opprettelsen i fanen først, så utkastet, og ellers
 * nye. Fra en ny fane etter et usikkert utfall er det utkastets, så det ikke blir to saker.
 */
export const handlingensIder = (
  ventende: Idene | null,
  lagret: Idene | null,
  nye: () => Idene
): Idene => {
  const { sakId, kommandoId } = ventende ?? lagret ?? nye();
  return { sakId, kommandoId };
};
