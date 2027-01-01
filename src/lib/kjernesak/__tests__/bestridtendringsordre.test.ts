/**
 * Forhåndsvisningen av et krav og en aksept i en sak som bestrider en post i en endringsordre (#3325):
 * visningen gir kjernen EO-saken og de andre sakene som har bestridt den, så brukeren ser avvisningen
 * før brevet sendes (EO-U92, AK-01 og AK-02).
 */

import { beforeAll, describe, expect, it, vi } from 'vitest';
import { minnebane, type Bane } from '#kjerne/tester/bane.ts';
import { kjoer, type Kjoering } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { ENDRINGSORDREN_IKKE_LEST, lagKjernesak, SAKEN_IKKE_LEST } from '../kontekst.svelte.ts';
import type { SakIProsjektet } from '../endringsordre';
import { ApiError } from '#lib/api/client.ts';
import { linje, MERKING } from './provejournal';

const frist = (dager: number) => ({ frister: [{ frist_id: 1, dager }] });
const vurdering = (dager: number) => ({
  spor: 'frist',
  varsel_i_tide: true,
  spesifisering_i_tide: true,
  hindring: true,
  frister: [{ dager }],
});
const bestridelsen = (sak: string, navn: string): Handling => ({
  handling: 'krav',
  sak,
  spor: 'forhold',
  navn,
  underkategori: 'endringsordre',
  bestrider: { sak: 'EO-1', utsagn: ['F1'] },
});
/** Avslaget i KOE-2 er godtatt, byggherren svarer så 14 dager, og KOE-3 bestrider posten. */
const STEG: Handling[] = [
  {
    handling: 'utstede_endringsordre',
    sak: 'EO-1',
    sakstittel: 'Peling',
    omfatter: [],
    beskrivelse: 'Peler i akse D.',
    poster: [{ spor: 'frist', gjelder: [], ...frist(10), omtale: 'Pelingen.', navn: 'F1' }],
  },
  bestridelsen('KOE-2', 'K2-g'),
  { handling: 'krav', sak: 'KOE-2', spor: 'frist', navn: 'K2-f', ...frist(20) },
  {
    handling: 'brev',
    sak: 'KOE-2',
    navn: 'S2',
    svar: [
      { spor: 'forhold', navn: 'S2-g', resultat: 'godkjent' },
      { navn: 'S2-f', ...vurdering(0) },
    ],
  },
  { handling: 'aksept', sak: 'KOE-2', spor: 'frist', svar: 'S2-f' },
  { handling: 'revisjon', sak: 'KOE-2', navn: 'S2b', erstatter: 'S2-f', ...vurdering(14) },
  bestridelsen('KOE-3', 'K3-g'),
  { handling: 'krav', sak: 'KOE-3', spor: 'frist', navn: 'K3-f', ...frist(18) },
];
const TREKKET: Handling = { handling: 'trekk', sak: 'KOE-3', spor: 'frist' };

/** KOE-3 bestrider bare F2, og KOE-2 bare F1. */
const HVER_SIN_POST: Handling[] = [
  {
    ...STEG[0]!,
    poster: [
      { spor: 'frist', gjelder: [], ...frist(10), omtale: 'Pelingen.', navn: 'F1' },
      {
        spor: 'frist',
        gjelder: [],
        frister: [{ frist_id: 2, dager: 3 }],
        omtale: 'Pelingen.',
        navn: 'F2',
      },
    ],
  },
  ...STEG.slice(1, 6),
  { ...bestridelsen('KOE-3', 'K3-g'), bestrider: { sak: 'EO-1', utsagn: ['F2'] } },
];

const AVSLAG_PAA_FORHOLDET: Handling = {
  handling: 'revisjon',
  sak: 'KOE-2',
  spor: 'forhold',
  navn: 'S2-g2',
  erstatter: 'S2-g',
  resultat: 'avslaatt',
};

async function kjoert(steg: Handling[]): Promise<Kjoering> {
  const bane = (kode: 'eo' | 'koe', loepenummer: number) =>
    minnebane({
      sakstittel: `Saken ${kode.toUpperCase()}-${loepenummer}`,
      sakskode: { kode, loepenummer },
      tom: kode === 'eo',
    });
  return kjoer({ id: 'AK', rader: [], start: null, kontroller: [], steg }, minnebane(), {
    saker: [bane('eo', 1), bane('koe', 2), bane('koe', 3)],
  });
}

interface Lasting {
  part?: 'TE' | 'BH';
  /** Sakene som ikke kan hentes. */
  feiler?: string[];
  send?: () => Promise<never>;
}

async function lastet(k: Kjoering, kode: string, { part = 'TE', feiler = [], send }: Lasting = {}) {
  const bane = k.sak(kode);
  const journal = await bane.journal();
  const lesSak = vi.fn(async (id: string): Promise<SakIProsjektet> => {
    const annen = [...k.saker.values()].find((b: Bane) => b.sakId === id);
    if (!annen || feiler.includes(k.kodeFor(id)!)) throw new Error('Fikk ikke svar fra serveren.');
    const rader = await annen.journal();
    return {
      sakId: id,
      tittel: null,
      sakskode: annen.sakskode!,
      versjon: rader.length,
      journal: rader,
    };
  });
  const sak = lagKjernesak({
    sakId: bane.sakId,
    prosjektId: 'p-1',
    part,
    lesSak,
    ...(send ? { send } : {}),
    hent: async () => ({
      versjon: journal.length,
      part,
      visning: null as never,
      journal: journal.map(linje),
      leveringsoppdrag: [],
      catenda_lenke: null,
      sakskode: null,
      kontraktsforkortelse: null,
      kan_foreslaa_sakskode: false,
      merking: { ...MERKING, sakskode: bane.sakskode! },
    }),
  });
  expect(await sak.last()).toBe(true);
  return { sak, lesSak };
}

describe('forhåndsvisningen i en sak som bestrider en post (EO-U92)', () => {
  let bestridt: Kjoering;
  let trukket: Kjoering;
  beforeAll(async () => {
    [bestridt, trukket] = await Promise.all([kjoert(STEG), kjoert([...STEG, TREKKET])]);
  });
  const aksepten = (sak: Awaited<ReturnType<typeof lastet>>['sak']) => ({
    type: 'aksept',
    spor: 'frist',
    svar: sak.utledning!.spor.frist.gjeldendeSvar!.id,
    regelversjon: sak.utledning!.regelversjon,
  });

  it('AK-01: brukeren ser at posten er bestridt i den andre saken, og ingen forhåndsvist sak', async () => {
    const { sak } = await lastet(bestridt, 'KOE-2');
    expect(sak.brev(aksepten(sak))).toMatchObject({
      avvisning: {
        regel: 'UTSAGNET_ER_BESTRIDT',
        melding: expect.stringContaining('er bestridt i sak KOE-3 («Saken KOE-3»)'),
      },
    });
    expect(sak.forhaandsvist(aksepten(sak))).toBeNull();
  });

  it('AK-02: brevet vises når kravet i den andre saken er trukket', async () => {
    const { sak } = await lastet(trukket, 'KOE-2');
    expect(sak.brev(aksepten(sak))).toHaveProperty('avsnitt');
    expect(sak.forhaandsvist(aksepten(sak))?.spor.frist.enighet).not.toBeNull();
  });

  it('kan EO-saken ikke leses, vises saken, og brevet til aksepten sier hvorfor det mangler', async () => {
    const feil = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { sak } = await lastet(trukket, 'KOE-2', { feiler: ['EO-1'] });
    expect(sak.utledning?.forstaatt).toBe(true);
    expect(sak.brev(aksepten(sak))).toEqual({ programfeil: ENDRINGSORDREN_IKKE_LEST });
    expect(sak.forhaandsvist(aksepten(sak))).toBeNull();
    expect(
      sak.brev({ type: 'innlegg', tittel: 'Møtet', tekst: 'Vi tar det i møtet.' })
    ).not.toEqual({ programfeil: ENDRINGSORDREN_IKKE_LEST });
    feil.mockRestore();
  });

  it('kan en sak som bestrider posten ikke hentes, stopper brevet til aksepten', async () => {
    const feil = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { sak } = await lastet(trukket, 'KOE-2', { feiler: ['KOE-3'] });
    expect(sak.brev(aksepten(sak))).toEqual({ programfeil: SAKEN_IKKE_LEST });
    expect(sak.forhaandsvist(aksepten(sak))).toBeNull();
    feil.mockRestore();
  });

  it('kan en sak som bestrider en annen post ikke hentes, vises brevet til aksepten', async () => {
    const feil = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { sak } = await lastet(await kjoert(HVER_SIN_POST), 'KOE-2', { feiler: ['KOE-3'] });
    expect(sak.brev(aksepten(sak))).toHaveProperty('avsnitt');
    feil.mockRestore();
  });

  it.each([['EO-1'], ['KOE-3']])(
    'svaret på forholdet kan godtas når %s ikke kan hentes',
    async (kode) => {
      const feil = vi.spyOn(console, 'error').mockImplementation(() => {});
      const { sak } = await lastet(await kjoert([...STEG, AVSLAG_PAA_FORHOLDET]), 'KOE-2', {
        feiler: [kode],
      });
      const svaret = sak.utledning!.spor.forhold.gjeldendeSvar!.id;
      expect(sak.brev({ ...aksepten(sak), spor: 'forhold', svar: svaret })).toHaveProperty(
        'avsnitt'
      );
      feil.mockRestore();
    }
  );

  it.each([['UTSAGNET_ER_BESTRIDT'], ['UTSAGNET_ER_GJORT_OPP'], ['SAK_IKKE_FORSTAATT']])(
    'avviser serveren brevet med %s, hentes EO-saken og de andre sakene på nytt',
    async (rule) => {
      const melding = 'Post F1 er bestridt i sak KOE-3.';
      const { sak, lesSak } = await lastet(trukket, 'KOE-2', {
        send: () =>
          Promise.reject(
            new ApiError(400, melding, {
              success: false,
              error: 'REGELBRUDD',
              rule,
              message: melding,
            })
          ),
      });
      const kommando = aksepten(sak);
      const brev = sak.brev(kommando);
      lesSak.mockClear();
      expect(await sak.send(kommando, brev as never)).toBe(false);
      expect(lesSak.mock.calls.map(([id]) => trukket.kodeFor(id))).toEqual(['EO-1', 'KOE-3']);
      expect(sak.feil).toContain(melding);
    }
  );

  it('bare totalentreprenørens side leser EO-saken og de andre sakene som har bestridt den', async () => {
    const te = await lastet(bestridt, 'KOE-2');
    expect(te.lesSak.mock.calls.map(([id]) => bestridt.kodeFor(id))).toEqual(['EO-1', 'KOE-3']);
    const bh = await lastet(bestridt, 'KOE-2', { part: 'BH' });
    expect(bh.lesSak).not.toHaveBeenCalled();
  });
});
