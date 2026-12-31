/**
 * Byttet tilbake til et av varslene svaret gjaldt (VS-U146 punkt 11, #3672): skjemaet sier at svaret
 * gjelder andre varsler så lenge kravposten bygger på flere eller andre enn da byggherren svarte, som
 * kjernen etter at brevet er sendt.
 */

import { expect, it } from 'vitest';
import { vederlagskrav } from '#kjerne/tester/brevsak.ts';
import {
  dokument,
  forhold,
  paaberopt,
  postene,
  REGNING,
  svarVederlag,
} from '#kjerne/tester/omleggingsforloep.ts';
import { endredeVarselstandpunkter } from '#kjerne/utledning/visning.ts';
import { svaretOmDetGamleIKravet, varsleneIKravbyttet } from '../varselbrevet';

it.each([
  ['flere enn', ['b', 'c'], true],
  ['de samme som', ['b'], false],
] as const)(
  'byttes varselet tilbake og kravposten bygger på %s da byggherren svarte, sier skjemaet det samme som kjernen',
  (_, foerst, ventet) => {
    const s = paaberopt();
    forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
    const varslene = {
      a: dokument(s, '34.4', '2026-09-20', 'Graving'),
      b: dokument(s, '34.4', '2026-09-21', 'Graving'),
      c: dokument(s, '34.4', '2026-09-22', 'Graving'),
    };
    const { a, b } = varslene;
    s.send('TE', vederlagskrav([{ ...REGNING, varsler: [{ hjemmel: '34.4', ...a }] }]));
    const svarbrev = svarVederlag(s, { P1: { aksepterer: true, varslet_i_tide: true } }).event_id;
    s.send('TE', { type: 'bytte_av_varsel', fra: a.varsel, til: foerst.map((n) => varslene[n]) });

    const u = s.u();
    const poster = postene(s).map((p) => p.id);
    const til = varsleneIKravbyttet(u, b.varsel, poster).filter((v) => v.valg.varsel === a.varsel);
    expect(til, 'forutsetning: varselet kan velges').toHaveLength(1);
    const iSkjemaet = svaretOmDetGamleIKravet(u, b.varsel, til, poster);

    s.send('TE', { type: 'bytte_av_varsel', fra: b.varsel, til: [a] });
    const iKjernen = endredeVarselstandpunkter(s.u(), 'vederlag', svarbrev);
    expect([iSkjemaet !== null, iKjernen.length > 0]).toEqual([ventet, ventet]);
  }
);
