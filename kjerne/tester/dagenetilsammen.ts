import { expect } from 'vitest';
import { dagsvarene } from '../spor/frist/format.ts';
import { forlengelseneISakene } from '../utledning/forlengelsene.ts';
import { dageneEtterSvaret } from '../utledning/oppgjoeret.ts';
import type { Utledning } from '../utledning/typer.ts';

/**
 * Dagene per frist når postene i de sendte endringsordrene blir det svarene i `saker` sier (EO-U73 ledd
 * 2). Bare én av sakene kan ha et svar om en post.
 */
export function dageneTilSammen(saker: readonly { sakId: string; u: Utledning }[]) {
  const sum: Record<number, number> = {};
  const leggTil = (fristId: number | undefined, dager: number) => {
    if (fristId !== undefined && dager !== 0) sum[fristId] = (sum[fristId] ?? 0) + dager;
  };
  for (const f of forlengelseneISakene(saker).iEndringsordrene) leggTil(f.fristId, f.dager);
  const besvart = new Set<string>();
  for (const { u } of saker) {
    const { gjeldendeKrav: krav, gjeldendeSvar: svar } = u.spor.frist;
    if (!krav || !svar || u.inngaarIEndringsordre) continue;
    const { endringer } = dageneEtterSvaret(dagsvarene(krav, svar), u.bestridelsen?.utsagn ?? []);
    for (const { staar, frist, forskjellen } of endringer) {
      for (const { id } of staar) {
        const noekkel = `${id} ${frist.frist_id}`;
        expect(besvart.has(noekkel), noekkel).toBe(false);
        besvart.add(noekkel);
      }
      leggTil(frist.frist_id, forskjellen);
    }
  }
  return sum;
}
