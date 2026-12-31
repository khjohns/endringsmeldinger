/** Fristen verdien for fullmakten regnes fra, etter fristtabellen og dagene i de andre sakene. */
import { expect, it } from 'vitest';
import { fristgrunnlaget } from '../fullmakt.ts';

const FRISTTABELLEN: Parameters<typeof fristgrunnlaget>[0] = {
  kontraktssum: null,
  satser: { overtakelsesfrist: null, delfrist: null },
  frister: [
    {
      fristId: 1,
      nummer: '1',
      navn: 'Overtakelse',
      dato: '2026-12-18',
      dagmulktbelagt: true,
      sats: 5000,
      fristtype: 'overtakelsesfrist',
      delensVerdi: null,
    },
  ],
};

it.each([
  ['i en sak som er tatt ut for fullmakten, flytter ikke fristen', true, '2026-12-18', 0],
  ['i en annen sak flytter fristen', false, '2026-12-28', 1],
] as const)('enigheten om 10 dager %s (EO-U50)', (_, tattUt, dato, antall) => {
  const enigheten = {
    fristId: 1,
    dager: 10,
    grunnlag: 'avtalt' as const,
    sakId: 'KOE-1',
    sakskode: null,
    ...(tattUt && { ikkeForFullmakten: true as const }),
  };
  const { frister } = fristgrunnlaget(FRISTTABELLEN, { tattMed: [enigheten], ikkeTattMed: [] }, []);
  expect(frister.get(1)!.dato).toBe(dato);
  expect(frister.get(1)!.tattMed).toHaveLength(antall);
});
