/**
 * Utkastene lagret i nettleseren (#3465, punkt 7 i #3155). De når aldri serveren. `utkastet.ts`
 * bruker det samme lageret for utkastet til en ny sak (#1508).
 *
 * Et utkast er skjermet: nøkkelen har brukeren, prosjektet, saken og kontraktssiden, og uten alle
 * fire lagres og leses ingenting. Er et utkast i saken endret i en annen fane, skriver ikke
 * denne fanen noe før utkastene er lest på nytt. Bare utkastet den alt sendte, fjernes. De står til de er sendt eller forkastet, også når brukeren logger ut
 * (oppdragsgiver 24.12 i #3465).
 */

import type { Part } from '#kjerne/typer.ts';

/**
 * Formen på utkastene. Øk tallet når valgene i et skjema endres, så et eldre utkast ikke gir et
 * brev med feil valg eller beløp. `lagredeutkast.test.ts` feiler når formen er endret.
 */
export const UTKASTFORMAT = 8;

interface Lagret {
  format: number;
  /** Når utkastet sist ble endret, i millisekunder, for rekkefølgen. */
  endret: number;
  /** Viser at løsningen skrev utkastet slik det står. Den hindrer feil, og er ikke et vern mot parten selv. */
  sum: number;
  utkast: unknown;
}

type LestUtkast<T> =
  | { forstaatt: true; utkast: T }
  /** Fra en annen form, eller ødelagt. Bare tekstene kan vises. */
  | { forstaatt: false; id: string; utkast: unknown };

export interface Utkastlager<T extends { id: string }> {
  /** Utkastene som er lagret, det sist endrede først. */
  les(): LestUtkast<T>[];
  /** Lagrer det som er endret, og fjerner det som ikke er med lenger. */
  lagre(utkastene: readonly T[]): void;
  /**
   * Fjerner utkastet når det står slik denne fanen sist leste eller skrev det, også når et annet
   * utkast er endret i en annen fane.
   */
  fjern(id: string): void;
  /** Utkastet står lagret til `fjern` kalles, også når det ikke er med i `lagre`. */
  behold(id: string): void;
  /** Et utkast i saken er endret, sendt eller forkastet i en annen fane, også før fanen får beskjed. */
  erForeldet(): boolean;
  /**
   * Kaller `naar` når et utkast i saken er endret, sendt eller forkastet i en annen fane. Etter det
   * gjør `lagre` ingenting. Gir funksjonen som slutter å følge med.
   */
  foelg(naar: () => void): () => void;
}

const UTKAST = 'sak:utkast:';
const INNLOGGET = 'sak:innlogget';
/** Brukeren siden i denne fanen vises for. */
let fanensBruker: string | null = null;

/**
 * Brukeren som sist logget inn i nettleseren. Logger en annen inn i en ny fane, lagrer og leser de
 * åpne fanene ikke lenger utkast for den forrige.
 */
export function merkInnlogget(brukerId: string) {
  fanensBruker = brukerId;
  try {
    localStorage.setItem(INNLOGGET, brukerId);
  } catch {
    // Uten tilgang til lagringen er ingenting lagret der.
  }
}

/** En annen har logget inn i en annen fane, så sesjonen er ikke lenger til brukeren denne fanen viser. */
export function annenErInnlogget(): boolean {
  try {
    const innlogget = localStorage.getItem(INNLOGGET);
    return !!fanensBruker && !!innlogget && innlogget !== fanensBruker;
  } catch {
    return false;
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
  /** Alt som er lagret i saken, slik denne fanen sist leste eller skrev det. */
  const sist = new Map<string, string>();
  const beholdes = new Set<string>();
  let foreldet = false;
  let varsle: (() => void) | undefined;

  const erInnlogget = () => localStorage.getItem(INNLOGGET) === brukerId;
  const lagrede = () =>
    Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))
      .filter((n): n is string => !!n?.startsWith(prefiks))
      .map((n) => [n.slice(prefiks.length), localStorage.getItem(n) ?? ''] as const);

  function erForeldet(): boolean {
    if (foreldet) return true;
    try {
      const naa = lagrede();
      foreldet = naa.length !== sist.size || naa.some(([id, tekst]) => sist.get(id) !== tekst);
    } catch {
      // Uten tilgang til lagringen er ingenting lagret der.
    }
    if (foreldet) varsle?.();
    return foreldet;
  }

  function les(): LestUtkast<T>[] {
    try {
      if (!erInnlogget()) return [];
      foreldet = false;
      sist.clear();
      beholdes.clear();
      return lagrede()
        .map(([id, tekst]) => {
          sist.set(id, tekst);
          const { endret, utkast, forstaatt } = tolk(id, tekst);
          if (!forstaatt) beholdes.add(id);
          return { id, endret, utkast, forstaatt };
        })
        .sort((a, b) => b.endret - a.endret)
        .map(({ id, utkast, forstaatt }) =>
          forstaatt ? { forstaatt, utkast: utkast as T } : { forstaatt, id, utkast }
        );
    } catch {
      return [];
    }
  }

  function fjern(id: string) {
    try {
      if ((localStorage.getItem(prefiks + id) ?? undefined) !== sist.get(id)) return;
      localStorage.removeItem(prefiks + id);
      sist.delete(id);
      beholdes.delete(id);
    } catch {
      // Uten tilgang til lagringen er ingenting lagret der.
    }
  }

  function lagre(utkastene: readonly T[]) {
    try {
      if (!erInnlogget() || erForeldet()) return;
      const staar = new Set(utkastene.map((x) => x.id));
      for (const id of [...sist.keys()]) if (!staar.has(id) && !beholdes.has(id)) fjern(id);
      for (const utkast of utkastene) {
        const forrige = sist.get(utkast.id);
        if (forrige && JSON.stringify(tolk(utkast.id, forrige).utkast) === JSON.stringify(utkast))
          continue;
        const tekst = lagretTekst(utkast);
        localStorage.setItem(prefiks + utkast.id, tekst);
        sist.set(utkast.id, tekst);
      }
    } catch {
      // Uten lagringen står utkastet bare i den åpne siden.
    }
  }

  function foelg(naar: () => void) {
    varsle = naar;
    const endret = ({ key }: StorageEvent) => {
      if (key?.startsWith(prefiks) && erInnlogget()) erForeldet();
    };
    addEventListener('storage', endret);
    return () => {
      varsle = undefined;
      removeEventListener('storage', endret);
    };
  }

  return { les, lagre, fjern, behold: (id) => void beholdes.add(id), erForeldet, foelg };
}

function summen(utkast: unknown): number {
  let sum = 0;
  for (const tegn of JSON.stringify(utkast)) sum = (Math.imul(sum, 31) + tegn.codePointAt(0)!) | 0;
  return sum;
}

/** Utkastet slik det står i lagringen. */
export function lagretTekst(utkast: { id: string }): string {
  const lagret: Lagret = {
    format: UTKASTFORMAT,
    endret: Date.now(),
    sum: summen(utkast),
    utkast,
  };
  return JSON.stringify(lagret);
}

/** Det som er lagret med nøkkelen `id`, og om løsningen skrev det i formen skjemaene har nå. */
function tolk(id: string, tekst: string) {
  let lagret: Partial<Lagret> | null = null;
  try {
    lagret = JSON.parse(tekst) as Partial<Lagret> | null;
  } catch {
    // Kortet for utkastet vises uten tekst.
  }
  const { format, endret, sum, utkast } = lagret ?? {};
  if (typeof utkast !== 'object' || utkast === null)
    return { endret: 0, utkast: {}, forstaatt: false as const };
  return {
    endret: Number(endret) || 0,
    utkast,
    forstaatt:
      // Format 8 utvider varselradene med punkt 33.4. Alle valg i format 7 har samme betydning.
      (format === UTKASTFORMAT || (UTKASTFORMAT === 8 && format === 7)) &&
      (utkast as { id?: unknown }).id === id &&
      sum === summen(utkast) &&
      !harPaabegyntHenvisning(utkast),
  };
}

/** GR-U47, #3153. Behold utkastet for kopiering dersom byggherren fylte ut henvisningen. */
function harPaabegyntHenvisning(utkast: object): boolean {
  if (!('valg' in utkast)) return false;
  const { valg } = utkast;
  if (!valg || typeof valg !== 'object' || !('svaretUtenfor' in valg)) return false;
  const svar = valg.svaretUtenfor;
  return (
    !!svar &&
    typeof svar === 'object' &&
    Object.entries(svar).some(
      ([felt, verdi]) => felt !== 'paaberopelse' && typeof verdi === 'string' && verdi.trim() !== ''
    )
  );
}
