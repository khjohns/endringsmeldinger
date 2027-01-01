/** Saken i minnet med dokumenter partene har lagt til (OV-U150 punkt 2), skrevet av kjernen. */
import { render } from '@testing-library/svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import { MERKING, SAK, linje, skrevet } from '#lib/kjernesak/__tests__/provejournal.ts';
import type { Punktutkast } from '#kjerne/kommandoer/kommando.ts';
import type { Journalrad, Part, Spor } from '#kjerne/typer.ts';
import Vardensak from '#lib/components/varden/Vardensak.svelte';

export const FILEN = { vedlegg_id: 'v-1', filnavn: 'e-posten.pdf', innhold_sha256: '0'.repeat(64) };

/** En e-post av 5. oktober 2026 med `innhold`. `mer` er feltene som er annerledes. */
export const eposten = (innhold: Punktutkast[], mer: Record<string, unknown> = {}) => ({
  type: 'registrert_brev',
  innhold,
  sendt: '2026-10-05',
  korrespondansetype: 'e_post',
  beskrivelse: 'E-posten om pelingen',
  dokumentasjon: [FILEN.vedlegg_id],
  ...mer,
});

/** Journalen etter at `part` har lagt til e-posten. */
export const medEposten = (
  journal: Journalrad[],
  part: Part,
  innhold: Punktutkast[],
  mer: Record<string, unknown> = {}
): Journalrad[] =>
  skrevet(journal, part, eposten(innhold, mer), new Map([[FILEN.vedlegg_id, FILEN]]));

/** Saken `part` ser, og kommandoene som ble sendt til serveren. */
export async function saken(
  journal: Journalrad[],
  part: Part,
  send: () => Promise<void> = async () => {}
) {
  const tilServeren: Record<string, unknown>[] = [];
  /** ID-en i hvert kall, også når kallet feiler. */
  const kommandoIder: string[] = [];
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
    send: async (_sak, versjon, id, kommando) => {
      kommandoIder.push(id);
      await send();
      tilServeren.push(kommando as Record<string, unknown>);
      return { event_id: 'e-x', leveringsoppdrag: 'l-1', versjon: versjon + 1 };
    },
    lastOppVedlegg: async (_sak, fil) => ({ ...FILEN, filnavn: fil.name, stoerrelse: 8 }),
  });
  await kjernesak.last();
  return { kjernesak, tilServeren, kommandoIder };
}

/** Siden for sporet, slik `part` ser den. */
export async function visSaken(journal: Journalrad[], part: Part, spor: Spor) {
  const s = await saken(journal, part);
  render(Vardensak, { kjernesak: s.kjernesak, spor });
  return s;
}

/** Teksten med vanlige mellomrom, så forventningen ikke avhenger av de harde. */
export const tekst = (e: Element | null | undefined) =>
  (e?.textContent ?? '').replace(/\s+/g, ' ').trim();
