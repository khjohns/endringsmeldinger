// @vitest-environment jsdom
/**
 * #3629, resultat 6. VS-U161, VS-U163 punkt 5 og FM-27. Bare dokumentreferansen
 * for hovedbrevet gir leveringstid. Kvitteringen kan komme etter at saken er åpnet
 * (#2856). Dagen følger norsk tid (KA-U37).
 */
import { afterEach, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import type { LastetKjernesak, Leveringsoppdrag } from '#lib/api/kjerne.ts';
import { lagKjernesak, LEVERINGSPAUSENE_MS } from '#lib/kjernesak/kontekst.svelte.ts';
import { MERKING, SAK, linje, medFristvarsel, skrevet } from './provejournal';

afterEach(() => {
  vi.useRealTimers();
});

function saken(part: 'TE' | 'BH') {
  const journal = skrevet(
    medFristvarsel,
    'BH',
    { type: 'foresporsel', spor: 'frist', hjemmel: '33.6.2', gjelder: 'Pelingen ved akse C.' },
    new Map(),
    [],
    '2026-10-23'
  );
  const brev = journal.at(-1)!;
  const oppdrag = (nr: number, levert: string | null): Leveringsoppdrag => {
    const rad = journal.at(nr)!;
    return {
      event_id: rad.event_id,
      id: 'oppdrag-' + rad.versjon,
      dokumentnoekkel: 'noekkel-' + rad.versjon,
      innhold_sha256: 'a'.repeat(64),
      filnavn: 'brev-' + rad.versjon + '.pdf',
      opprettet: rad.tidsstempel,
      stanset: false,
      levert,
      vedlegg: [],
    };
  };
  const hentet = (levert: string | null): LastetKjernesak => ({
    part,
    versjon: brev.versjon,
    journal: journal.map(linje),
    merking: MERKING,
    sakskode: MERKING.sakskode,
    kontraktsforkortelse: MERKING.kontraktsforkortelse,
    kan_foreslaa_sakskode: false,
    catenda_lenke: null,
    visning: null as never,
    leveringsoppdrag: [
      oppdrag(-2, '2026-10-16T14:07:00.000Z'),
      {
        ...oppdrag(-1, levert),
        vedlegg: [{ vedlegg_id: 'v', levert: '2026-10-24T16:05:00.000Z' }],
      },
    ],
  });
  return { hentet, hendelse: brev.event_id };
}

it.each(['TE', 'BH'] as const)(
  '%s ser først bare sendingsdagen for forespørselen, så leveringsdagen uten ny journal',
  async (part) => {
    vi.useFakeTimers();
    const { hentet, hendelse } = saken(part);
    // Natt til 25. oktober er det fortsatt sommertid. Kl. 22.08 UTC er kl. 00.08 i Oslo.
    const kvittert = '2026-10-24T22:08:00.000Z';
    const hent = vi.fn().mockResolvedValueOnce(hentet(null)).mockResolvedValue(hentet(kvittert));
    const sak = lagKjernesak({ sakId: SAK, prosjektId: 'p-1', part, hent });
    expect(await sak.last()).toBe(true);
    const stopp = $effect.root(() => {
      $effect(() => {
        void sak.sak?.leveringsoppdrag;
      });
    });
    try {
      flushSync();
      const foer = JSON.stringify(sak.journal);
      const foresporsel = () => sak.visning!.spor.frist.foresporsler![0]!;
      // Varselet i et annet brev og et vedlegg har hver sin kvittering.
      expect(foresporsel()).toMatchObject({ hendelse, sendt: '2026-10-23' });
      expect(foresporsel()).not.toHaveProperty('levert');
      await vi.advanceTimersByTimeAsync(LEVERINGSPAUSENE_MS[0]);
      expect(sak.sak!.leveringsoppdrag[1].levert).toBe(kvittert);
      expect(foresporsel()).toMatchObject({ hendelse, sendt: '2026-10-23', levert: '2026-10-25' });
      expect(foresporsel()).not.toHaveProperty('mottatt');
      expect(foresporsel()).not.toHaveProperty('vedlegg');
      expect(foresporsel()).not.toHaveProperty('dokumentnoekkel');
      expect(JSON.stringify(sak.journal)).toBe(foer);
    } finally {
      stopp();
    }
  }
);

it('forhåndsvisningen beholder leveringsdagen etter overgangen til vintertid', async () => {
  vi.useFakeTimers({ now: new Date('2026-10-26T09:00:00.000Z') });
  const { hentet, hendelse } = saken('TE');
  // Samme UTC-klokkeslett dagen etter er kl. 23.08 i Oslo.
  const sak = lagKjernesak({
    sakId: SAK,
    prosjektId: 'p-1',
    part: 'TE',
    hent: async () => hentet('2026-10-25T22:08:00.000Z'),
  });
  expect(await sak.last()).toBe(true);
  const etter = sak.forhaandsvisning({
    type: 'krav',
    spor: 'frist',
    innhold: { frister: [{ navn: 'Overtakelse', dager: 14 }] },
    utdypning: 'Pelingen forsinker overtakelsen.',
  });
  expect(etter?.visning.spor.frist.foresporsler).toMatchObject([
    { hendelse, sendt: '2026-10-23', levert: '2026-10-25' },
  ]);
});
