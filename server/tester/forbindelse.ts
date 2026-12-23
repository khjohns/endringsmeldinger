/**
 * Feil i forbindelsen fra `tedious`, injisert for ett lån og ett kall: COMMIT som
 * ikke når serveren, eller som lykkes mens klienten får feil (#419, #418).
 */

import { sql, type Forbindelse, type Pool } from '../datalag.ts';

/** Endrer forbindelsen poolen gir ut ved neste lån, før `transaksjon` får den. */
export function vedNesteLaan(pool: Pool, endre: (f: Forbindelse) => void): void {
  const utlaan = pool as unknown as { acquire: (...a: unknown[]) => Promise<Forbindelse> };
  const ekte = utlaan.acquire;
  utlaan.acquire = async (...a) => {
    utlaan.acquire = ekte;
    const f = await ekte.apply(pool, a);
    endre(f);
    return f;
  };
}

export type Kall = (callback: (feil?: Error) => void, ...rest: unknown[]) => void;

/** Erstatter metoden for ett kall; den opprinnelige brukes igjen etterpå. */
export function enGang(
  f: Forbindelse,
  metode: 'commitTransaction' | 'reset' | 'close',
  erstatning: (ekte: Kall) => Kall
) {
  const objekt = f as unknown as Record<string, Kall>;
  const ekte = objekt[metode].bind(f);
  objekt[metode] = (...a) => {
    objekt[metode] = ekte;
    return erstatning(ekte)(...a);
  };
}

/** En feil fra basen med nummeret, som `mssql` gir den. */
export const feilFraBasen = (nummer: number) =>
  Object.assign(new sql.RequestError('feil fra basen', 'EREQUEST'), { number: nummer });

export const tidsavbrudd = () =>
  Object.assign(new Error('Timeout: Request failed to complete in 60000ms'), { code: 'ETIMEOUT' });

/**
 * Svaret på den første COMMIT etter at `lagret` er sann, går tapt etter at serveren har
 * committet. Kalles funksjonen som returneres, får lånene etterpå forbindelsen urørt.
 */
export function tapSvaretNaarLagret(pool: Pool, lagret: () => Promise<boolean>): () => boolean {
  const utlaan = pool as unknown as { acquire: (...a: unknown[]) => Promise<Forbindelse> };
  const ekte = utlaan.acquire;
  let tapt = false;
  utlaan.acquire = (...a) => {
    // Et lån med tilbakekall er en forespørsel utenfor en transaksjon.
    if (typeof a.at(-1) === 'function') return ekte.apply(pool, a);
    return ekte.apply(pool, a).then((f) => {
      enGang(f, 'commitTransaction', (commit) => (cb, ...rest) => {
        commit(
          (feil) => {
            if (feil || tapt) return cb(feil);
            void lagret().then((ja) => {
              if (!ja || tapt) return cb();
              tapt = true;
              cb(tidsavbrudd());
            });
          },
          ...rest
        );
      });
      return f;
    });
  };
  return () => {
    utlaan.acquire = ekte;
    return tapt;
  };
}
