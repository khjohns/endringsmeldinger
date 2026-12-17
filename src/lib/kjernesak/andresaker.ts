/**
 * Andre saker i prosjektet, lest gjennom saksinngangen (#3000): kortet under «Knyttet til» og
 * KOE-saken skjemaet for endringsordren legger til. Serveren håndhever prosjektgrensen, så en sak
 * i et annet prosjekt gir ingen rad.
 */

import { sakensKode } from '#kjerne/format/brevet.ts';
import { lesJournal, sakstittelen } from '#kjerne/format/leser.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { hentKjernesak } from '#lib/api/kjerne.ts';
import type { KoeISkjemaet } from '#lib/components/varden/endringsordre.ts';
import type { Sakskortet } from '#lib/components/varden/Vardensak.svelte';
import { somJournal } from './journal';

/** Saken med journalen, den tildelte koden og versjonen skjemaet leste (EO-U25, LV-U47). */
export async function lesSakIProsjektet(sakId: string, prosjektId: string): Promise<KoeISkjemaet> {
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
