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
 * ennå. Det er plass til ett. Skjemaet bruker det samme lageret mens det er åpent, så regelen om en
 * annen fane gjelder også her.
 */
export function nySakUtkast(brukerId: string | undefined, prosjektId: string) {
  const lager = utkastlager<{ id: string; utkast: LagretUtkast }>(
    brukerId,
    prosjektId,
    NY_SAK,
    'TE'
  );
  return {
    les(): LagretUtkast | null {
      const lest = lager?.les()[0];
      return lest?.forstaatt && kjenner(lest.utkast.utkast) ? lest.utkast.utkast : null;
    },
    lagre: (utkast: LagretUtkast) => lager?.lagre([{ id: NY_SAK, utkast }]),
    /** Fjerner utkastet til saken `sakId`, også når det er endret i en annen fane. */
    fjern(sakId: string) {
      const lest = lager?.les()[0];
      if (!lest?.forstaatt || lest.utkast.utkast.sakId === sakId) lager?.fjern(NY_SAK);
    },
    /** Kaller `naar` når utkastet er endret, sendt eller forkastet i en annen fane. */
    foelg: (naar: () => void) => lager?.foelg(naar),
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
