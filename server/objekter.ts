/**
 * Prosedyrene, funksjonene, triggerne og visningene i basen, med én fil hver i
 * `database/objekter/` (DL-U22). `migrer` i `migrering.ts` gir basen teksten i filene.
 *
 * Fila heter `<skjema>.<navn>.sql`. Den første satsen er objektet med `CREATE OR ALTER`,
 * og hver sats etter den er `GRANT EXECUTE ON <skjema>.<navn> TO <rolle>;`.
 *
 * En funksjon som radsikkerheten, en `CHECK` eller en annen funksjon er bundet til, kan
 * ikke endres på stedet og har ingen fil. Den endres i en migrasjon
 * (`.claude/rules/database.md`).
 */

import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { lesSqlfil, MigreringAvvist } from './migrering.ts';
import { deler } from './sqlleser.ts';

export const OBJEKTMAPPE = fileURLToPath(new URL('../database/objekter/', import.meta.url));

export interface Objekt {
  /** Navnet med skjemaet, som `koe_api.opprett_sak`. */
  navn: string;
  filnavn: string;
  /** Satsen som lager objektet. */
  modul: string;
  /** Rollene med `EXECUTE`. */
  mottakere: string[];
}

const FILNAVN = /^(koe[a-z_]*\.[a-z0-9_]+)\.sql$/;
const NAVN = /\bkoe[a-z_]*\.[a-z0-9_]+/g;
const DEFINISJON = /^\s*CREATE\s+OR\s+ALTER\s+(?:PROCEDURE|FUNCTION|TRIGGER|VIEW)\s+([\w.]+)/;
const RETTIGHET = /^\s*GRANT EXECUTE ON ([\w.]+) TO ([a-z0-9_]+);\s*$/;

/** Teksten uten kommentarene. */
const kode = (tekst: string): string =>
  deler(tekst)
    .filter((d) => d.art !== 'kommentar')
    .map((d) => d.tekst)
    .join('');

/**
 * Objektene slik at et objekt kommer etter dem det nevner. En funksjon som leser en annen
 * funksjon eller en visning, avvises av SQL Server når den andre ikke finnes ennå. To
 * prosedyrer som kaller hverandre, kan stå i begge rekkefølger.
 */
export function ordneObjekter(objekter: Objekt[]): Objekt[] {
  const perNavn = new Map(objekter.map((o) => [o.navn, o]));
  const ordnet = new Set<Objekt>();
  const sett = new Set<Objekt>();
  const besoek = (o: Objekt): void => {
    if (sett.has(o)) return;
    sett.add(o);
    for (const [navn] of kode(o.modul).matchAll(NAVN)) {
      const nevnt = perNavn.get(navn);
      if (nevnt) besoek(nevnt);
    }
    ordnet.add(o);
  };
  objekter.forEach(besoek);
  return [...ordnet];
}

/** Objektene i `mappe` i rekkefølgen de anvendes i. En fil med en annen form avvises. */
export function lesObjekter(mappe = OBJEKTMAPPE): Objekt[] {
  return ordneObjekter(
    readdirSync(mappe)
      .sort()
      .map((filnavn) => {
        const navn = FILNAVN.exec(filnavn)?.[1];
        if (!navn) throw new MigreringAvvist(`${filnavn} har ikke formen <skjema>.<navn>.sql.`);
        const [modul = '', ...rettigheter] = lesSqlfil(mappe, filnavn).satser;
        const avvis = (grunn: string) =>
          new MigreringAvvist(`${filnavn}: ${grunn}`, { fil: filnavn });
        if (DEFINISJON.exec(kode(modul))?.[1] !== navn)
          throw avvis(`Den første satsen skal være CREATE OR ALTER for ${navn}.`);
        // Uten GO er rettigheten en del av prosedyren og blir ikke gitt.
        if (/\bGRANT\b/i.test(kode(modul))) throw avvis('Det mangler GO foran GRANT.');
        const mottakere = rettigheter.map((sats) => {
          const treff = RETTIGHET.exec(sats);
          if (treff?.[1] !== navn)
            throw avvis(`Etter den første satsen kan det bare stå GRANT EXECUTE ON ${navn} TO.`);
          return treff[2];
        });
        return { navn, filnavn, modul, mottakere };
      })
  );
}
