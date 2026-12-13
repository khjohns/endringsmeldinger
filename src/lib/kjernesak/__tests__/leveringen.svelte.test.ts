// @vitest-environment jsdom
/**
 * Leveringen til Catenda etter sending (#2856): mens et brev i saken venter på leveringsjobben
 * i serveren, henter sakskonteksten leveringen på nytt med et tak, og slutter når brevet er
 * levert eller stanset, eller når ingen lenger leser saken. Forventningene er fra issuet.
 */

import { MERKING, SAK, linje, opprettet } from './provejournal';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushSync } from 'svelte';
import type { LastetKjernesak, Leveringsoppdrag } from '#lib/api/kjerne.ts';
import type { ForhaandsvistBrev } from '#kjerne/kommandoer/kommando.ts';
import type { Visning } from '#kjerne/utledning/visning.ts';
import { LEVERINGSPAUSENE_MS, lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';

const oppdrag = (o: Partial<Leveringsoppdrag> = {}): Leveringsoppdrag =>
  ({
    id: 'l-1',
    filnavn: 'K201-KOE-017-01.pdf',
    event_id: 'e-1',
    opprettet: '2026-10-16T08:00:00.000Z',
    levert: null,
    vedlegg: [],
    stanset: false,
    ...o,
  }) as Leveringsoppdrag;

const svar = (leveringsoppdrag: Leveringsoppdrag[]): LastetKjernesak => ({
  versjon: 1,
  part: 'TE',
  sakskode: MERKING.sakskode,
  kontraktsforkortelse: MERKING.kontraktsforkortelse,
  kan_foreslaa_sakskode: false,
  visning: {} as Visning,
  journal: [linje(opprettet)],
  leveringsoppdrag,
  catenda_lenke: null,
  merking: MERKING,
});

const LEVERT = '2026-10-16T08:00:05.000Z';

/** Konteksten, lest av en effekt slik visningen leser den. `stopp` lukker visningen. */
async function lesSaken(
  hent: () => Promise<LastetKjernesak>,
  send?: Parameters<typeof lagKjernesak>[0]['send']
) {
  const kjernesak = lagKjernesak({ sakId: SAK, prosjektId: 'p-1', part: 'TE', hent, send });
  await kjernesak.last();
  const stopp = $effect.root(() => {
    $effect(() => {
      void kjernesak.sak?.leveringsoppdrag.map((o) => o.levert);
    });
  });
  flushSync();
  return { kjernesak, stopp };
}

const vent = (ms: number) => vi.advanceTimersByTimeAsync(ms);

describe('leveringen til Catenda etter sending (#2856)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('henter leveringen på nytt til brevet er levert, og slutter da', async () => {
    const hent = vi
      .fn()
      .mockResolvedValueOnce(svar([oppdrag()]))
      .mockResolvedValueOnce(svar([oppdrag()]))
      .mockResolvedValue(svar([oppdrag({ levert: LEVERT })]));
    const { kjernesak, stopp } = await lesSaken(hent);

    await vent(LEVERINGSPAUSENE_MS[0]);
    expect(kjernesak.sak?.leveringsoppdrag[0].levert).toBeNull();
    await vent(LEVERINGSPAUSENE_MS[1]);
    expect(kjernesak.sak?.leveringsoppdrag[0].levert).toBe(LEVERT);

    await vent(10 * 60_000);
    expect(hent).toHaveBeenCalledTimes(3);
    stopp();
  });

  // Kilde: arbeidsvalget 16.11 i #2026: et registrert brev har ikke noe dokument (LV-U87 punkt 9),
  // men vedleggene leveres, og leveringen vises per vedlegg (#2028).
  it('henter leveringen på nytt til vedlegget i et registrert brev er levert, og slutter da (#2026)', async () => {
    const registrert = (levert: string | null) =>
      oppdrag({ filnavn: null, vedlegg: [{ vedlegg_id: 'v-1', levert }] });
    const hent = vi
      .fn()
      .mockResolvedValueOnce(svar([registrert(null)]))
      .mockResolvedValue(svar([registrert(LEVERT)]));
    const { kjernesak, stopp } = await lesSaken(hent);

    await vent(LEVERINGSPAUSENE_MS[0]);
    expect(kjernesak.sak?.leveringsoppdrag[0].vedlegg[0].levert).toBe(LEVERT);
    await vent(10 * 60_000);
    expect(hent).toHaveBeenCalledTimes(2);
    stopp();
  });

  it('henter ikke leveringen på nytt for et registrert brev uten vedlegg', async () => {
    const hent = vi.fn().mockResolvedValue(svar([oppdrag({ filnavn: null })]));
    const { stopp } = await lesSaken(hent);

    await vent(10 * 60_000);
    expect(hent).toHaveBeenCalledTimes(1);
    stopp();
  });

  it('viser at leveringen er stanset, og henter ikke mer', async () => {
    const hent = vi
      .fn()
      .mockResolvedValueOnce(svar([oppdrag()]))
      .mockResolvedValue(svar([oppdrag({ stanset: true })]));
    const { kjernesak, stopp } = await lesSaken(hent);

    await vent(LEVERINGSPAUSENE_MS[0]);
    expect(kjernesak.sak?.leveringsoppdrag[0].stanset).toBe(true);
    await vent(10 * 60_000);
    expect(hent).toHaveBeenCalledTimes(2);
    stopp();
  });

  it('henter høyst én gang per pause når brevet aldri blir levert, også når hentingen feiler', async () => {
    const hent = vi
      .fn()
      .mockResolvedValueOnce(svar([oppdrag()]))
      .mockRejectedValueOnce(new Error('nettfeil'))
      .mockResolvedValue(svar([oppdrag()]));
    const { kjernesak, stopp } = await lesSaken(hent);

    await vent(60 * 60_000);
    expect(hent).toHaveBeenCalledTimes(1 + LEVERINGSPAUSENE_MS.length);
    expect(kjernesak.feil).toBeNull();
    stopp();
  });

  it('henter ikke når ingen lenger leser saken', async () => {
    const hent = vi.fn().mockResolvedValue(svar([oppdrag()]));
    const { stopp } = await lesSaken(hent);
    stopp();
    await vent(10 * 60_000);
    expect(hent).toHaveBeenCalledTimes(1);
  });

  it('henter ikke når ingen brev venter på leveringen', async () => {
    const hent = vi.fn().mockResolvedValue(svar([oppdrag({ levert: LEVERT })]));
    const { stopp } = await lesSaken(hent);
    await vent(10 * 60_000);
    expect(hent).toHaveBeenCalledTimes(1);
    stopp();
  });

  it('henter ikke for et registrert brev, som aldri får levert (#2026)', async () => {
    const hent = vi.fn().mockResolvedValue(svar([oppdrag({ filnavn: null })]));
    const { stopp } = await lesSaken(hent);
    await vent(10 * 60_000);
    expect(hent).toHaveBeenCalledTimes(1);
    stopp();
  });

  it('bytter bare leveringen, så journalen i saken er den samme', async () => {
    const hent = vi
      .fn()
      .mockResolvedValueOnce(svar([oppdrag()]))
      .mockResolvedValue(svar([oppdrag({ levert: LEVERT })]));
    const { kjernesak, stopp } = await lesSaken(hent);
    const journal = kjernesak.journal;
    await vent(LEVERINGSPAUSENE_MS[0]);
    expect(kjernesak.sak?.leveringsoppdrag[0].levert).toBe(LEVERT);
    expect(kjernesak.journal).toBe(journal);
    stopp();
  });

  it('henter leveringen på nytt når saken lastes etter at taket er nådd', async () => {
    const hent = vi.fn().mockResolvedValue(svar([oppdrag()]));
    const { kjernesak, stopp } = await lesSaken(hent);
    await vent(60 * 60_000);
    const foer = hent.mock.calls.length;

    await kjernesak.last();
    await vent(LEVERINGSPAUSENE_MS[0]);
    expect(hent.mock.calls.length).toBe(foer + 2);
    stopp();
  });

  it('lar ikke et sent svar fra hentingen overskrive en lasting som ble lagret mens den ventet (review av #2868)', async () => {
    const ventende: ((s: LastetKjernesak) => void)[] = [];
    const hent = vi
      .fn()
      .mockResolvedValueOnce(svar([oppdrag()]))
      .mockImplementation(() => new Promise((ok) => ventende.push(ok)));
    const { kjernesak, stopp } = await lesSaken(hent);

    const lastingen = kjernesak.last();
    await vent(LEVERINGSPAUSENE_MS[0]);
    expect(ventende).toHaveLength(2);
    const [svarPaaLastingen, svarPaaHentingen] = ventende;
    svarPaaLastingen(svar([oppdrag({ levert: LEVERT })]));
    await lastingen;
    svarPaaHentingen(svar([oppdrag()]));
    await vent(0);
    expect(kjernesak.sak?.leveringsoppdrag[0].levert).toBe(LEVERT);
    stopp();
  });

  it('begynner med den første pausen når saken lastes mens en lang pause går (review av #2868)', async () => {
    const hent = vi.fn().mockResolvedValue(svar([oppdrag()]));
    const { kjernesak, stopp } = await lesSaken(hent);
    const foerSiste = LEVERINGSPAUSENE_MS.slice(0, -1);
    await vent(foerSiste.reduce((a, b) => a + b, 0));
    expect(hent).toHaveBeenCalledTimes(1 + foerSiste.length);

    await kjernesak.last();
    await vent(LEVERINGSPAUSENE_MS[0]);
    expect(hent).toHaveBeenCalledTimes(1 + foerSiste.length + 2);
    stopp();
  });

  it('henter leveringen etter et nytt brev, også når taket er nådd for det forrige', async () => {
    const hent = vi.fn().mockResolvedValue(svar([oppdrag()]));
    const send = vi
      .fn()
      .mockResolvedValue({ event_id: 'e-2', leveringsoppdrag: 'l-2', versjon: 2 });
    const { kjernesak, stopp } = await lesSaken(hent, send);
    await vent(60 * 60_000);
    const foer = hent.mock.calls.length;

    await kjernesak.send({ type: 'krav' }, {} as ForhaandsvistBrev);
    await vent(LEVERINGSPAUSENE_MS[0]);
    // Lastingen etter sendingen og én henting av leveringen.
    expect(hent.mock.calls.length).toBe(foer + 2);
    stopp();
  });
});
