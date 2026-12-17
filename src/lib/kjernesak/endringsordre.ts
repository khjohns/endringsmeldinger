/**
 * Porten til kjernen for endringsordren i visningen (#3000, #2822): forhåndsvisningen av brevet
 * med kjernens `utstedelse`, hodet og kodene, og andre saker i prosjektet lest gjennom
 * saksinngangen, til «Knyttet til» og til KOE-sakene skjemaet legger til. Serveren håndhever
 * prosjektgrensen, så en sak i et annet prosjekt gir ingen rad. Komponentene når kjernen for
 * endringsordren bare gjennom denne fila.
 */

import { brevmerking, sakensKode } from '#kjerne/format/brevet.ts';
import { lesJournal, sakstittelen } from '#kjerne/format/leser.ts';
import { utstedelse, type LestKoeSak } from '#kjerne/kommandoer/endringsordre.ts';
import { endringsordretittel } from '#kjerne/frosset/brevtekst.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { hentKjernesak } from '#lib/api/kjerne.ts';
import { brevFraRad, stemplet, type Brev, type Saksmerking } from './brevtekst';
import type { Journalrad, Sakskode } from '#kjerne/typer.ts';
import { somJournal } from './journal';

/** Saken med journalen, den tildelte koden og versjonen som ble lest (EO-U25, LV-U47). */
export interface SakIProsjektet {
  sakId: string;
  tittel: string | null;
  /** Koden saken har fått, eller `null` før sakens første brev fra løsningen (LV-U47). */
  sakskode: Sakskode | null;
  versjon: number;
  journal: Journalrad[];
}

/** En annen sak i prosjektet, slik saksvisningen viser den under «Knyttet til». */
export type Sakskortet = { sakId: string; kode: string | null; tittel: string | null };

/** Saken slik saksinngangen gir den. */
export async function lesSakIProsjektet(
  sakId: string,
  prosjektId: string
): Promise<SakIProsjektet> {
  const s = await hentKjernesak(sakId, prosjektId);
  const journal = somJournal(sakId, s.journal);
  return {
    sakId,
    tittel: sakstittelen(lesJournal(journal, KJERNE.leserformat)),
    sakskode: s.sakskode,
    versjon: s.versjon,
    journal,
  };
}

/** Kortet for saken, eller `null` når den ikke kan leses. */
export const sakskortet =
  (prosjektId: string) =>
  async (sakId: string): Promise<Sakskortet | null> => {
    try {
      const s = await lesSakIProsjektet(sakId, prosjektId);
      return { sakId, kode: s.sakskode ? sakensKode(s.sakskode) : null, tittel: s.tittel };
    } catch {
      return null;
    }
  };

/**
 * Brevet med endringsordren i en ny EO-sak (EO-U39 punkt 1 og 20, #3000), laget av kjernen med
 * `utstedelse` slik serveren lager det, mot KOE-sakene slik skjemaet har lest dem. Avvisningen
 * står ved skjemaet før brevkontrollen. Serveren prøver sakene igjen med versjonene skjemaet
 * leste, og brevet må stemme med det byggherren så (MM-U58).
 */
export function endringsordreMotNySak(
  kommando: object,
  sakId: string,
  merking: Saksmerking,
  omfattet: ReadonlyMap<string, LestKoeSak>
): Brev {
  const utfall = utstedelse(kommando, stemplet(sakId, 'BH', merking), omfattet, KJERNE, {
    sendes: false,
  });
  if (!utfall.godtatt) return { avvisning: utfall.avvisning };
  return brevFraRad(utfall.brev);
}

/** Sakens kode, som «KOE-17» (LV-U44). */
export { sakensKode };

/** Tittelen og merkingen på brev 1 i EO-saken før sendingen (LV-U46). */
export const endringsordrensHode = (merking: Saksmerking) => ({
  tittel: endringsordretittel(merking.sakskode),
  nummer: 1,
  merking: merking.kontraktsforkortelse
    ? brevmerking(merking.kontraktsforkortelse, merking.sakskode, 1)
    : null,
});
