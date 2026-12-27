/**
 * Hardt mellomrom etter «punkt», «pkt.» og «kl.» foran et tall i tekstene i visningen (språkfila,
 * «Hardt mellomrom», svaret 16.11 i #2049).
 */
import { describe, expect, it } from 'vitest';
import * as TEKSTER from '#lib/components/varden/tekster/index.ts';
import { haerdet, hjemmelsmerke, kl } from '#lib/components/varden/tekster/index.ts';

const VANLIG = /(?<!\p{L})([Pp]unkt|[Pp]kt\.|[Kk]l\.) (?=\d)/u;

/** Tekstene i et objekt eller en liste, med stien dit. */
function tekstene(v: unknown, sti: string): [string, string][] {
  if (typeof v === 'string') return [[sti, v]];
  if (Array.isArray(v)) return v.flatMap((x, i) => tekstene(x, `${sti}[${i}]`));
  if (v !== null && typeof v === 'object')
    return Object.entries(v).flatMap(([k, x]) => tekstene(x, `${sti}.${k}`));
  return [];
}

describe('hardt mellomrom i tekstene i visningen (#2049)', () => {
  it('ingen fast tekst har vanlig mellomrom etter «punkt», «pkt.» eller «kl.» foran et tall', () => {
    const alle = Object.entries(TEKSTER).flatMap(([navn, v]) => tekstene(v, navn));
    expect(alle.length).toBeGreaterThan(100);
    expect(alle.filter(([, t]) => VANLIG.test(t)).map(([sti]) => sti)).toEqual([]);
  });

  it('en tekst en funksjon lager, får hardt mellomrom, også i en liste', () => {
    expect(TEKSTER.FRISTKRAV.grunnBHjelp).toContain('punkt\u00a033.6.1');
    expect(hjemmelsmerke('33.4')).toBe('pkt.\u00a033.4');
    expect(kl('2026-11-17T09:15:00Z')).toBe('kl.\u00a010.15');
    expect(haerdet(() => ['etter punkt 33.4', 3])()).toEqual(['etter punkt\u00a033.4', 3]);
    expect(haerdet(() => ({ tekst: 'kl. 9.00' }))()).toEqual({ tekst: 'kl.\u00a09.00' });
  });

  it('kontrollsak: «punkter 3» og «pkt. a» er ikke henvisninger etter regelen og står uendret', () => {
    expect(haerdet('punkter 3 og pkt. a')).toBe('punkter 3 og pkt. a');
  });
});

describe('brevet i skjemaene for datoen har én dato (#3480)', () => {
  const sendt = { nummer: 1, omtale: 'brev K201-KOE-017-01 av 1. oktober 2026' };
  const lagtTil = {
    nummer: null,
    omtale: TEKSTER.omtalenAvKorrespondansen(['TE'], 'brev', '2026-08-20'),
  };
  const brev = (b: typeof sendt | typeof lagtTil, registrert: string) => ({
    ...b,
    id: 'b1',
    art: 'krav' as const,
    registrert,
  });

  it('korrigeringen: korrespondanse lagt til står med dagen den ble sendt, uten dagen den ble lagt til', () => {
    expect(TEKSTER.KORRIGERING.brevet(brev(lagtTil, '2026-12-24T10:00:00Z'))).toBe(
      'Totalentreprenørens brev av 20. august 2026'
    );
  });

  it('kunnskapsdatoen: korrespondanse lagt til står med dagen den ble sendt, uten dagen den ble lagt til', () => {
    expect(TEKSTER.KUNNSKAPSDATO.varselet(brev(lagtTil, '2026-12-24T10:00:00Z'), null)).toBe(
      'Varselet etter punkt\u00a034.1.3 i totalentreprenørens brev av 20. august 2026'
    );
  });

  it('kontrollsak: et brev sendt herfra står med nummeret og dagen det ble sendt', () => {
    expect(TEKSTER.KORRIGERING.brevet(brev(sendt, '2026-10-01T10:00:00Z'))).toBe(
      'Brev 1 av 1. oktober 2026'
    );
    expect(TEKSTER.KUNNSKAPSDATO.varselet(brev(sendt, '2026-10-01T10:00:00Z'), null)).toBe(
      'Varselet etter punkt\u00a034.1.3 i brev 1 av 1. oktober 2026'
    );
  });
});
