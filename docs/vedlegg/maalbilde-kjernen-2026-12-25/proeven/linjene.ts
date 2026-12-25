/** Beløpene i svaret på en kravpost, med forutsetningene som gjenstår (punkt 5 og 20–22). */

import {
  FOELGE,
  type Innsigelse,
  type Linje,
  type LinjeUtfall,
  sammeTilfelle,
  type Varsel,
  varselet,
} from './typer.ts';

export type Stilling = 'aapen' | 'godtatt' | 'frafalt';

/** Følgen når innsigelsen fører fram. Var fremdriften ikke hindret, er dagene 0 (punkt 20). */
export function foelgen(i: Innsigelse, varsler: readonly Varsel[]): 'tapt' | 'begrenset' | 'merknad' {
  if (i === 'ikke hindret') return 'tapt';
  const v = varsler.find((x) => varselet(x) === i);
  return v ? FOELGE[v.hjemmel] : 'begrenset';
}

/**
 * Linjene som gjenstår av `linjer` med stillingen til hver innsigelse. En innsigelse som er godtatt og
 * gjør hele kravet tapt, gir 0 kr.
 */
export function linjene(
  linjer: readonly Linje[],
  stillinger: ReadonlyMap<Innsigelse, Stilling>,
  varsler: readonly Varsel[],
  godtatteTilfeller: readonly (readonly Innsigelse[])[]
): LinjeUtfall[] {
  const virker = [...stillinger].filter(([i]) => foelgen(i, varsler) !== 'merknad');
  const [aapne, godtatte] = (['aapen', 'godtatt'] as const).map((s) =>
    virker.flatMap(([i, x]) => (x === s ? [i] : []))
  );
  const tapt = (i: Innsigelse) => foelgen(i, varsler) === 'tapt';
  if (godtatte.some(tapt)) return [{ beloep: 0, hvis: [], hvisIkke: [], godtatt: true }];
  // Et tilfelle byggherren ikke har gitt et beløp for.
  const alle: Linje[] = [...linjer];
  for (const i of [...aapne, ...godtatte])
    if (!alle.some((l) => l.hvis.includes(i))) alle.push({ hvis: [i], beloep: null });
  return alle
    .filter((l) => l.hvis.every((i) => aapne.includes(i) || godtatte.includes(i)))
    .filter(
      (l) =>
        godtatte.every((i) => l.hvis.includes(i)) ||
        l.hvis.some((i) => aapne.includes(i) && tapt(i))
    )
    .map((l) => ({
      // Er hele kravet tapt, er beløpet 0 uten at byggherren oppgir det (punkt 20).
      beloep: l.beloep ?? (l.hvis.some(tapt) ? 0 : null),
      hvis: l.hvis.filter((i) => aapne.includes(i)),
      hvisIkke: aapne.filter((i) => !l.hvis.includes(i)),
      godtatt: godtatteTilfeller.some((t) => sammeTilfelle(t, l.hvis)),
    }));
}
