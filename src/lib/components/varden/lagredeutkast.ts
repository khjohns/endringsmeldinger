/**
 * Utkastene i en sak som finnes, lagret i nettleseren (#3465, punkt 7 i #3155). De når aldri
 * serveren. Utkastet til en ny sak lagres i `utkastet.ts`.
 *
 * Et utkast er skjermet: nøkkelen har brukeren, prosjektet, saken og kontraktssiden, og uten alle
 * fire lagres og leses ingenting. Hvert utkast har sin egen nøkkel, så to faner ikke skriver over
 * utkastene til hverandre.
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

export type LestUtkast<T> =
  | { forstaatt: true; utkast: T }
  /** Fra en annen form. Bare tekstene kan vises. */
  | { forstaatt: false; id: string; utkast: unknown };

export interface Utkastlager<T extends { id: string }> {
  /** Utkastene som er lagret, det sist endrede først. */
  les(): LestUtkast<T>[];
  /** Lagrer det som er endret, og fjerner det som ikke er med lenger. */
  lagre(utkastene: readonly T[]): void;
  /** Fjerner et utkast fra en annen form. */
  fjern(id: string): void;
}

const UTKAST = 'sak:utkast:';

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

  function les(): LestUtkast<T>[] {
    try {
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

  function lagre(utkastene: readonly T[]) {
    const staar = new Set(utkastene.map((x) => x.id));
    for (const id of [...sist.keys()]) if (!staar.has(id)) fjern(id);
    for (const utkast of utkastene) {
      const tekst = JSON.stringify(utkast);
      const forrige = sist.get(utkast.id);
      if (forrige === tekst) continue;
      try {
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

  return { les, lagre, fjern };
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
