/**
 * PRØVE (#3425). Alle forløpene i `brevsett-1.json` mot fasiten.
 *   KJERNEMODUS=av|a|b|c|ca|d SETT=A DEL=0/2 UT=fil.json npx vitest run kjerne/tester/rekkefoelgenproeve.test.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { Forloep } from '../../docs/vedlegg/rekkefoelgen-2026-12-24/brevsett.ts';
import { fasiten } from '../../docs/vedlegg/rekkefoelgen-2026-12-24/fasit.ts';
import { kjoer, type Lest, utgaven } from './rekkefoelgenproeve.ts';

const lik = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** Hvilke av de fire spørsmålene, og merkelappen «subsidiært», som avviker fra fasiten. */
function feilene(lest: Lest, f: ReturnType<typeof fasiten>, innsigelse: boolean): string[] {
  const ut: string[] = [];
  const spor = [[lest.vederlag, f.vederlag], [lest.frist, f.frist]] as const;
  if (spor.some(([a, b]) => a.krav !== b.krav || a.svart !== b.svart)) ut.push('beløp');
  if (spor.some(([a, b]) => a.enige !== b.enige)) ut.push('enighet');
  if (!lik(lest.bortfalt, f.bortfalt)) ut.push('bortfall');
  if (!lik(lest.forhold, f.forhold)) ut.push('forholdet');
  // Linjen sier også «subsidiært» når svaret er subsidiært til en innsigelse, så de forløpene sammenlignes ikke.
  if (!innsigelse && Object.entries(lest.subsidiaert).some(([n, x]) => f.subsidiaert[n] !== null && f.subsidiaert[n] !== x))
    ut.push('subsidiært');
  return ut;
}

it('forløpene mot fasiten', () => {
  const [del, av] = (process.env.DEL ?? '0/1').split('/').map(Number) as [number, number];
  const alle = (JSON.parse(readFileSync(process.env.BREVSETT ?? 'docs/vedlegg/rekkefoelgen-2026-12-24/brevsett-1.json', 'utf8')) as Forloep[])
    .filter((f) => f.sett === (process.env.SETT ?? 'A'))
    .filter((f, i) => i % av === del && (!process.env.KUN || process.env.KUN.split(',').includes(f.id)));
  const ut = alle.map((f) => {
    const fasit = fasiten(f.brev);
    return {
      id: f.id,
      aapent: fasit.aapent,
      rekker: f.rekker.map((r) => {
        const x = kjoer(f.brev, r);
        const innsigelse = f.brev.some((b) => b.varselet === 'for sent');
        // Avvises et brev, er `feil` det som er galt i saken når brevet bare står som dokumentasjon.
        return 'avvist' in x
          ? { avvist: x.avvist, utenfor: x.utenfor, brev: x.brev, feil: x.saken ? feilene(x.saken, fasit, innsigelse) : ['ikke forstått'], lest: x.saken }
          : { feil: feilene(x.lest, fasit, innsigelse), lest: x.lest };
      }),
    };
  });
  if (process.env.UT) writeFileSync(process.env.UT, JSON.stringify({ ut, talt: [...(utgaven?.talt ?? [])] }));
  expect(ut.length).toBeGreaterThan(0);
}, 300_000);
