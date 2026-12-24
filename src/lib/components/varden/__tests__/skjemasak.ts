/** Saken og korrespondansen testene av skjemaene i Varden deler. */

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

/** Varselet eller kravet i `kommando`, sendt utenfor løsningen og lagt til som en e-post. */
export function lagtTil(journal: Journalrad[], kommando: Record<string, unknown>, sendt: string) {
  const vedlegg = `v-${journal.length}`;
  return skrevet(
    journal,
    'TE',
    {
      ...kommando,
      korrespondansetype: 'e_post',
      beskrivelse: 'Varsel',
      sendt,
      dokumentasjon: [vedlegg],
    },
    new Map([
      [
        vedlegg,
        {
          vedlegg_id: vedlegg,
          filnavn: 'varsel.eml',
          innhold_sha256: `${journal.length}`.padStart(64, '0'),
        },
      ],
    ])
  );
}

export const varslet = (journal: Journalrad[], hjemmel: '33.4' | '34.1.2', sendt = '2026-10-05') =>
  lagtTil(journal, { type: 'varsel', varsler: [{ hjemmel }] }, sendt);

/** Datoradene ved spørsmålet om varselet, med teksten i hver rad. */
export const datorader = () =>
  [...document.querySelectorAll('.datorader .rad')].map((r) =>
    r.textContent!.replace(/\s+/g, ' ').trim()
  );
