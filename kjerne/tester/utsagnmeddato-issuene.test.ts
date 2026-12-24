/**
 * PRØVE (#3425): forløpene i #3448, #3449, #3450 og #3481 med dagens kjerne og sortert.
 *   npx vitest run kjerne/tester/utsagnmeddato-issuene.test.ts
 */
import { afterAll, describe, it } from 'vitest';
import { iModus, type Modus } from '../utledning/etterdagen.ts';
import { type Brev, kjoer } from './utsagnmeddato.test.ts';

const b = (art: string, dag: number, maal: string | null = null): Brev => ({
  art,
  dag,
  maal,
  navn: `${art} ${dag}`,
  herfra: false,
  part: /aksept|krav$|påberopelse|varsel/.test(art) && !art.startsWith('innsigelse') ? 'TE' : 'BH',
});
const avslag5 = b('avslag', 5, 'start');
const aksept = (dag: number) => b('aksept forhold', dag, 'avslag 5');
const FORLOEP: Record<string, { sendt: Brev[]; lagtTil: Brev[] }> = {};
const forloep = (navn: string, sendt: Brev[], sist: string[]) => {
  FORLOEP[navn] = {
    sendt,
    lagtTil: [
      ...sendt.filter((x) => !sist.includes(x.navn)),
      ...sist.map((n) => sendt.find((x) => x.navn === n)!),
    ],
  };
};
const krav3 = b('vederlagskrav', 3);
const svar4 = b('vederlagssvar delvis', 4, 'vederlagskrav 3');
forloep('#3448 tilfelle 1', [krav3, svar4, avslag5, aksept(6)], ['vederlagssvar delvis 4']);
forloep(
  '#3448 tilfelle 2',
  [avslag5, aksept(7), b('godkjenning', 9, 'start'), b('påberopelse', 10)],
  ['godkjenning 9']
);
forloep(
  '#3449',
  [avslag5, aksept(7), b('påberopelse', 10), b('avslag', 11, 'påberopelse 10')],
  ['avslag 5', 'aksept forhold 7']
);
forloep(
  '#3450',
  [
    avslag5,
    aksept(7),
    b('vederlagskrav', 8),
    b('vederlagssvar delvis', 9, 'vederlagskrav 8'),
    b('påberopelse', 10),
  ],
  []
);
forloep(
  '#3481 tilfelle 1',
  [krav3, svar4, b('vederlagssvar helt', 6, 'vederlagskrav 3'), b('vederlagskrav', 9)],
  ['vederlagssvar helt 6']
);
forloep(
  '#3481 tilfelle 2',
  [krav3, svar4, avslag5, b('aksept vederlag', 5, 'vederlagssvar delvis 4'), aksept(6)],
  ['aksept vederlag 5']
);

const linjer: string[] = [];
describe('forløpene i issuene', () => {
  for (const [navn, { sendt, lagtTil }] of Object.entries(FORLOEP))
    for (const m of ['av', 'dagen'] as Modus[])
      it(`${navn} ${m}`, () => {
        const kort = (r: ReturnType<typeof kjoer>) =>
          'avvist' in r
            ? `AVVIST ${r.avvist}`
            : JSON.stringify({
                forhold: r.sak.forhold,
                krav: r.sak.gjeldendeKrav,
                svar: r.sak.gjeldendeSvar,
                enighet: r.sak.enighet,
                sub: r.sak.subsidiaer,
              });
        const [i, u] = iModus(m, () => [kort(kjoer(sendt)), kort(kjoer(lagtTil))]);
        linjer.push(
          `${navn} [${m}] ${i === u ? 'LIK' : 'ULIK'}\n    i rekkefølgen: ${i}\n    lagt til sist: ${u}`
        );
      });
});
afterAll(() => console.log(linjer.join('\n')));
