/**
 * TEs påbegynte påberopelse, lagret i nettleseren på maskinen der den skrives (svaret 2A i
 * #1450, #1508). Etter KT-U11 finnes ingen sak før påberopelsen er sendt, så utkastet er
 * ingen sak og sendes aldri til serveren.
 *
 * Skjermingen og formen på det lagrede står i `lagredeutkast.ts`. Sakslisten viser utkastet bare
 * for den som skrev det.
 *
 * Teksten, ID-ene og brevet som er sendt uten kjent utfall, står i den samme oppføringen (#3465). Et nytt
 * forsøk sender derfor det samme brevet med de samme ID-ene også fra en ny fane, og det blir ikke to
 * saker (#418, #1526).
 */

import { utkastlager } from './lagredeutkast';
import type { Utstedelsesforsoek } from './endringsordre';
import { FORHOLDENE, type NySak, type Utfylling } from './nysak';

export interface LagretUtkast {
  sakId: string;
  kommandoId: string;
  utfylling: Utfylling;
  /** Brevet som er sendt uten at utfallet er kjent. Skjemaet er låst til serveren har svart (#1530). */
  forsok?: NySak;
}

const NY_SAK = 'ny';

type LestNySak =
  | { forstaatt: true; utkast: LagretUtkast }
  /** Fra et eldre skjema, med et forhold skjemaet ikke kjenner lenger, eller ødelagt. Bare teksten kan vises. */
  | { forstaatt: false; utkast: Partial<Record<keyof LagretUtkast, unknown>> };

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
    les(): LestNySak | null {
      const lest = lager?.les()[0];
      if (!lest) return null;
      if (lest.forstaatt && kjenner(lest.utkast.utkast))
        return { forstaatt: true, utkast: lest.utkast.utkast };
      const { utkast } = lest.utkast as { utkast?: unknown };
      return { forstaatt: false, utkast: utkast && typeof utkast === 'object' ? utkast : {} };
    },
    lagre: (utkast: LagretUtkast) => lager?.lagre([{ id: NY_SAK, utkast }]),
    fjern: () => lager?.fjern(NY_SAK),
    /** Kaller `naar` når utkastet er endret, sendt eller forkastet i en annen fane. */
    foelg: (naar: () => void) => lager?.foelg(naar),
  };
}

export interface LagretEndringsordre {
  id: string;
  kommandoId: string;
  forsoek: Utstedelsesforsoek;
}

/**
 * Endringsordrene som er sendt uten at utfallet er kjent, så et nytt forsøk etter en ny lasting sender
 * den samme med de samme ID-ene (#3745). Flere faner kan sende hver sin.
 */
export function endringsordreforsoek(brukerId: string | undefined, prosjektId: string) {
  const lager = utkastlager<LagretEndringsordre>(brukerId, prosjektId, NY_SAK, 'BH');
  const lagrede = () =>
    (lager?.les() ?? []).map((x) => ({ id: x.forstaatt ? x.utkast.id : x.id, lest: x }));
  const innholdet = (id: string) => JSON.stringify(lagrede().find((x) => x.id === id));
  /** Forsøket slik denne siden sist leste eller skrev det. En annen fane kan ha sendt det på nytt. */
  let sett: string | undefined;
  return {
    les() {
      const foerste = lagrede()[0];
      sett = JSON.stringify(foerste);
      return foerste?.lest ?? null;
    },
    /** `false` når en annen fane har endret forsøket. Da lagres ingenting. */
    lagre(forsoek: Utstedelsesforsoek, kommandoId: string): boolean {
      if (innholdet(forsoek.sakId) !== sett) return false;
      for (const { id } of lagrede()) lager!.behold(id);
      lager?.lagre([{ id: forsoek.sakId, kommandoId, forsoek }]);
      sett = innholdet(forsoek.sakId);
      return true;
    },
    fjern(sakId: string) {
      if (innholdet(sakId) !== sett) return;
      lager?.fjern(sakId);
      sett = undefined;
    },
  };
}
