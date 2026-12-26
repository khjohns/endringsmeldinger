/** Kjernen slik den er nå, mot sammenligningsgrunnlaget (#3498, steg 0). */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DAGENS_VERSJON,
  feilIFoeringene,
  foeringene,
  foerForskjellene,
  forskjellene,
  grunnlaget,
  ikkeFoert,
  MAPPE,
  resultatet,
  vedtakene,
  vis,
  type Foeringene,
  type Resultat,
} from './sammenligning.ts';

describe('sammenligningen med grunnlaget (#3498)', () => {
  it('grunnlaget er det som ble laget av dagens versjon', () => {
    expect(grunnlaget().laget_av).toBe(DAGENS_VERSJON);
    expect(
      createHash('sha256')
        .update(readFileSync(join(MAPPE, 'grunnlag.json')))
        .digest('hex')
    ).toBe('cf1e237a4f5a3b487fe29998ffe8df7b66786fcb4739f65bdaedae9cfce06581');
  });

  it('hver forskjell er ført med et vedtak (ellers: node kjerne/tester/sammenligning.ts)', async () => {
    const { resultat, feil } = await resultatet();
    expect(feil).toEqual([]);
    const alle = forskjellene(grunnlaget().forloep, resultat);
    expect(vis(ikkeFoert(alle, foeringene()))).toBe('');
    expect(feilIFoeringene(alle, foeringene(), vedtakene())).toEqual([]);
  }, 60_000);
});

describe('føringen av en forskjell', () => {
  const foer: Resultat = {
    A: { 'KOE-1 brev 1': { tekst: ['Kravet er 100 kr.'] }, 'KOE-1 vederlaget': { sum: 100 } },
    B: { 'KOE-1 brev 1': { tekst: ['Kravet er 100 kr.'] } },
  };
  const med = (sum: number): Resultat => ({
    ...foer,
    A: { ...foer.A, 'KOE-1 vederlaget': { sum } },
  });
  const steder = (naa: Resultat, foert: Foeringene) =>
    ikkeFoert(forskjellene(foer, naa), foert).map((f) => `${f.forloep}, ${f.sted}`);
  const feil = (naa: Resultat, foert: Foeringene) =>
    feilIFoeringene(forskjellene(foer, naa), foert, {
      kjente: new Set(['MM-U1', 'MM-U2', 'opphevet']),
      gjelder: new Set(['MM-U1', 'MM-U2']),
    });
  const foer1 = (naa: Resultat, foert: Foeringene, ...vedtak: string[]) =>
    foerForskjellene(forskjellene(foer, naa), foert, vedtak, ['A', 'B']);
  const foert = foer1(med(90), {}, 'MM-U1');

  it('et beløp som er ulikt, må føres', () => {
    expect(steder(foer, {})).toEqual([]);
    expect(steder(med(90), {})).toEqual(['A, KOE-1 vederlaget']);
    expect(steder(med(90), foert)).toEqual([]);
    expect(feil(med(90), foert)).toEqual([]);
  });

  it('en ny endring samme sted må føres på nytt, og begge vedtakene står', () => {
    expect(steder(med(80), foert)).toEqual(['A, KOE-1 vederlaget']);
    const igjen = foer1(med(80), foert, 'MM-U2');
    expect(steder(med(80), igjen)).toEqual([]);
    expect(igjen.A!.steder!['KOE-1 vederlaget']!.vedtak).toEqual(['MM-U1', 'MM-U2']);
    expect(foer1(med(90), foert, 'MM-U2')).toEqual(foert);
  });

  it('en føring uten et vedtak som gjelder, eller uten en forskjell, er en feil', () => {
    const mangler = 'A, KOE-1 vederlaget: mangler et vedtak som gjelder';
    expect(feil(med(90), foer1(med(90), {}))).toEqual([mangler]);
    expect(feil(med(90), foer1(med(90), {}, 'opphevet'))).toEqual([mangler]);
    expect(feil(med(90), foer1(med(90), {}, 'MM-U1', 'ukjent'))).toEqual([
      'A, KOE-1 vederlaget: ukjent finnes ikke',
    ]);
    expect(feil(foer, foert)).toEqual([
      'A, KOE-1 vederlaget: er lik grunnlaget, så føringen skal bort',
    ]);
    expect(foer1(foer, foert, 'MM-U1')).toEqual({});
  });

  it('et brev eller et forløp som mangler, er en forskjell, og et nytt forløp er det ikke', () => {
    expect(steder({ A: foer.A! }, {})).toEqual(['B, KOE-1 brev 1']);
    expect(steder({ ...foer, C: { 'KOE-1 brev 1': {} } }, {})).toEqual([]);
  });

  it('et forløp kan bare vente når et brev mangler', () => {
    const venter = { A: { venter: 'steg 3' } };
    const brevet = { 'KOE-1 brev 1': foer.A!['KOE-1 brev 1'] };
    expect(steder({ B: foer.B! }, venter)).toEqual([]);
    expect(feil({ B: foer.B! }, venter)).toEqual([]);
    expect(feil(med(90), venter)).toHaveLength(1);
    expect(feil({ ...foer, A: brevet }, venter)).toHaveLength(1);
  });

  it('et forløp som har ventet, beholder vedtakene og kan føres når brevene blir skrevet', () => {
    const venter = { A: { ...foert.A, venter: 'steg 3' } };
    expect(feil({ B: foer.B! }, venter)).toEqual([]);
    expect(foer1({ B: foer.B! }, venter, 'MM-U2')).toEqual(venter);
    expect(foer1(med(80), venter, 'MM-U2')).toEqual(foer1(med(80), foert, 'MM-U2'));
  });

  it('to beløp som har byttet plass, vises med feltet de står i', () => {
    const lag = (a: number, b: number) => ({ A: { X: { prinsipalt: a, subsidiaert: b } } });
    expect(vis(forskjellene(lag(0, 7), lag(7, 0)))).toBe(
      'A, X\n  - prinsipalt: 0\n  - subsidiaert: 7\n  + prinsipalt: 7\n  + subsidiaert: 0'
    );
  });

  it('den samme forskjellen to steder vises én gang', () => {
    const nytt = { 'KOE-1 brev 1': { tekst: ['Kravet er 90 kr.'] } };
    const tekst = vis(forskjellene(foer, { A: { ...foer.A, ...nytt }, B: nytt }));
    expect(tekst).toBe(
      'A, KOE-1 brev 1\nB, KOE-1 brev 1\n  - tekst: "Kravet er 100 kr."\n  + tekst: "Kravet er 90 kr."'
    );
  });
});
