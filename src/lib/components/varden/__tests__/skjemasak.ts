/** Saken og brevene testene av skjemaene i Varden deler. */

import type { Journalrad, Part } from '#kjerne/typer.ts';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { MERKING, SAK, linje, skrevet } from '#lib/kjernesak/__tests__/provejournal.ts';

/** Saken med journalen, slik visningen leser den fra serveren. */
export async function saken(journal: Journalrad[], part: Part) {
  const kjernesak = lagKjernesak({
    sakId: SAK,
    prosjektId: 'p-1',
    part,
    hent: async () => ({
      versjon: journal.at(-1)!.versjon,
      part,
      visning: null as never,
      journal: journal.map(linje),
      leveringsoppdrag: [],
      catenda_lenke: null,
      sakskode: null,
      kontraktsforkortelse: null,
      kan_foreslaa_sakskode: false,
      merking: MERKING,
    }),
    lastOppVedlegg: async (_, fil) => ({
      vedlegg_id: '0a1b2c3d-0000-4000-8000-000000000001',
      filnavn: fil.name,
      innhold_sha256: 'a'.repeat(64),
      stoerrelse: 1,
    }),
  });
  await kjernesak.last();
  return kjernesak;
}

/** Brevet med `kommando`, sendt fra løsningen dagen `dag`. */
export const sendtDen = (journal: Journalrad[], kommando: Record<string, unknown>, dag: string) =>
  skrevet(journal, 'TE', kommando, new Map(), [], dag);

export const varslet = (journal: Journalrad[], hjemmel: '33.4' | '34.1.2', dag = '2026-10-05') =>
  sendtDen(journal, { type: 'send_varsel', varsler: [{ hjemmel }] }, dag);

/** Datoradene ved spørsmålet om varselet, med teksten i hver rad. */
export const datorader = () =>
  [...document.querySelectorAll('.datorader .rad')].map((r) =>
    r.textContent!.replace(/\s+/g, ' ').trim()
  );
