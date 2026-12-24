/**
 * Utkastene lagret i nettleseren (#3465, punkt 7 i #3155). De når aldri serveren. `utkastet.ts`
 * bruker det samme lageret for utkastet til en ny sak (#1508).
 *
 * Et utkast er skjermet: nøkkelen har brukeren, prosjektet, saken og kontraktssiden, og uten alle
 * fire lagres og leses ingenting. Hvert utkast har sin egen nøkkel, så to faner ikke skriver over
 * utkastene til hverandre. De står til de er sendt eller forkastet, også når brukeren logger ut
 * (oppdragsgiver 24.12 i #3465).
 */

import type { Part } from '#kjerne/typer.ts';

/**
 * Formen på utkastene. Øk tallet når valgene i et skjema endres, så et eldre utkast ikke gir et
 * brev med feil valg eller beløp. `lagredeutkast.test.ts` feiler når formen er endret.
 */
export const UTKASTFORMAT = 1;

interface Lagret {
  format: number;
  /** Når utkastet sist ble endret, i millisekunder, for rekkefølgen. */
  endret: number;
  utkast: unknown;
}

type LestUtkast<T> =
  | { forstaatt: true; utkast: T }
  /** Fra en annen form. Bare tekstene kan vises. */
  | { forstaatt: false; id: string; utkast: unknown };

export interface Utkastlager<T extends { id: string }> {
  /** Utkastene som er lagret, det sist endrede først. */
  les(): LestUtkast<T>[];
  /**
   * Lagrer det som er endret, og fjerner det som ikke er med lenger. Et utkast en annen fane også
   * kan ha, lagres bare når `kan` sier at denne fanen har det.
   */
  lagre(utkastene: readonly T[], kan?: (id: string) => boolean): void;
  /**
   * Ber om utkastet, så bare én fane om gangen endrer det. `naar` får `false` når en annen fane har
   * det, og `true` når denne fanen får det. Gir funksjonen som gir det fra seg.
   */
  hold(id: string, naar: (min: boolean) => void): () => void;
  /** Fjerner et utkast fra en annen form. */
  fjern(id: string): void;
  /** Utkastet står lagret til `fjern` kalles, også når det ikke er med i `lagre`. */
  behold(id: string): void;
  /**
   * Kaller `naar` med et utkast som er endret i en annen fane, eller `null` når det er borte der.
   * `foer` er det som sto der. Svarer den `false`, er endringen ikke tatt inn, og `lagre` skriver
   * ikke over den før parten endrer utkastet her. Gir funksjonen som slutter å følge med.
   */
  foelg(naar: (id: string, utkast: T | null, foer: T | null) => false | void): () => void;
  /** Utkastet slik en annen fane har lagret det, når endringen ikke er tatt inn her. */
  nyere(id: string): T | null;
}

const UTKAST = 'sak:utkast:';
const INNLOGGET = 'sak:innlogget';

/**
 * Brukeren som sist logget inn i nettleseren. Logger en annen inn i en ny fane, lagrer og leser de
 * åpne fanene ikke lenger utkast for den forrige.
 */
export function merkInnlogget(brukerId: string) {
  try {
    localStorage.setItem(INNLOGGET, brukerId);
  } catch {
    // Uten tilgang til lagringen er ingenting lagret der.
  }
}

/** Brukeren har logget ut. Utkastene står, men ingen fane leser eller lagrer dem. */
export function merkUtlogget() {
  try {
    localStorage.removeItem(INNLOGGET);
  } catch {
    // Uten tilgang til lagringen er ingenting lagret der.
  }
}

/**
 * Kaller `naar` når `brukerId` logger ut, eller en annen logger inn, i en annen fane. Fanen har da
 * fortsatt utkastet til `brukerId` på skjermen. Gir funksjonen som slutter å følge med.
 */
export function foelgInnlogget(brukerId: string, naar: () => void): () => void {
  const endret = ({ key, newValue }: StorageEvent) => {
    if (key === INNLOGGET && newValue !== brukerId) naar();
  };
  addEventListener('storage', endret);
  return () => removeEventListener('storage', endret);
}

/** Lageret for brukeren i saken, eller `null` når det ikke er kjent hvem eller hvor det er. */
export function utkastlager<T extends { id: string }>(
  brukerId: string | null | undefined,
  prosjektId: string | null | undefined,
  sakId: string | null | undefined,
  part: Part | null | undefined
): Utkastlager<T> | null {
  if (!brukerId || !prosjektId || !sakId || !part) return null;
  const prefiks = `${UTKAST}${[brukerId, prosjektId, sakId, part].map(encodeURIComponent).join(':')}:`;
  /** Utkastene slik denne fanen sist leste eller skrev dem. */
  const sist = new Map<string, string>();

  const erInnlogget = () => localStorage.getItem(INNLOGGET) === brukerId;

  function les(): LestUtkast<T>[] {
    try {
      if (!erInnlogget()) return [];
      const noeklene = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i));
      return noeklene
        .filter((n): n is string => !!n?.startsWith(prefiks))
        .flatMap((n) => {
          const lagret = tolk(localStorage.getItem(n));
          return lagret ? [{ id: n.slice(prefiks.length), ...lagret }] : [];
        })
        .sort((a, b) => b.endret - a.endret)
        .map(({ id, format, utkast }) => {
          if (format !== UTKASTFORMAT) return { forstaatt: false, id, utkast };
          sist.set(id, JSON.stringify(utkast));
          return { forstaatt: true, utkast: utkast as T };
        });
    } catch {
      return [];
    }
  }

  function fjern(id: string) {
    sist.delete(id);
    try {
      localStorage.removeItem(prefiks + id);
    } catch {
      // Uten tilgang til lagringen er ingenting lagret der.
    }
  }

  function lagre(utkastene: readonly T[], kan: (id: string) => boolean = () => true) {
    const staar = new Set(utkastene.map((x) => x.id));
    for (const id of [...sist.keys()]) if (!staar.has(id)) fjern(id);
    for (const utkast of utkastene) {
      const tekst = JSON.stringify(utkast);
      const forrige = sist.get(utkast.id);
      if (forrige === tekst || (forrige !== undefined && !kan(utkast.id))) continue;
      try {
        if (!erInnlogget()) return;
        // Sendt eller forkastet i en annen fane.
        if (forrige !== undefined && localStorage.getItem(prefiks + utkast.id) === null) continue;
        const lagret: Lagret = { format: UTKASTFORMAT, endret: Date.now(), utkast };
        localStorage.setItem(prefiks + utkast.id, JSON.stringify(lagret));
        sist.set(utkast.id, tekst);
      } catch {
        // Uten lagringen står utkastet bare i den åpne siden.
      }
    }
  }

  function foelg(naar: Parameters<Utkastlager<T>['foelg']>[0]) {
    const endret = ({ key, newValue, oldValue }: StorageEvent) => {
      if (!key?.startsWith(prefiks)) return;
      const id = key.slice(prefiks.length);
      const foer = (tolk(oldValue)?.utkast ?? null) as T | null;
      if (newValue === null) {
        if (sist.has(id) && naar(id, null, foer) === false) sist.delete(id);
        return;
      }
      const lagret = tolk(newValue);
      if (lagret?.format !== UTKASTFORMAT || !erInnlogget()) return;
      const tekst = JSON.stringify(lagret.utkast);
      if (naar(id, lagret.utkast as T, foer) !== false) sist.set(id, tekst);
    };
    addEventListener('storage', endret);
    return () => removeEventListener('storage', endret);
  }

  function hold(id: string, naar: (min: boolean) => void) {
    // En nettleser uten låser, eller en side uten https, har utkastet i alle fanene.
    if (!navigator.locks) {
      naar(true);
      return () => {};
    }
    const avbryt = new AbortController();
    let slipp = () => {};
    const faatt = () => {
      if (avbryt.signal.aborted) return;
      naar(true);
      return new Promise<void>((ferdig) => (slipp = ferdig));
    };
    const { locks } = navigator;
    void locks
      .request(prefiks + id, { ifAvailable: true }, (laas) => {
        if (laas) return faatt();
        if (avbryt.signal.aborted) return;
        naar(false);
        void locks.request(prefiks + id, { signal: avbryt.signal }, faatt).catch(() => {});
      })
      .catch(() => {});
    return () => {
      avbryt.abort();
      slipp();
    };
  }

  function nyere(id: string): T | null {
    try {
      const lagret = tolk(localStorage.getItem(prefiks + id));
      if (!sist.has(id) || lagret?.format !== UTKASTFORMAT || !erInnlogget()) return null;
      return JSON.stringify(lagret.utkast) === sist.get(id) ? null : (lagret.utkast as T);
    } catch {
      return null;
    }
  }

  return { les, lagre, fjern, behold: (id) => void sist.delete(id), foelg, hold, nyere };
}

function tolk(tekst: string | null): Lagret | null {
  try {
    const lagret = JSON.parse(tekst ?? 'null') as Partial<Lagret> | null;
    return typeof lagret?.utkast === 'object' && lagret.utkast !== null
      ? { format: lagret.format ?? 0, endret: Number(lagret.endret) || 0, utkast: lagret.utkast }
      : null;
  } catch {
    return null;
  }
}
