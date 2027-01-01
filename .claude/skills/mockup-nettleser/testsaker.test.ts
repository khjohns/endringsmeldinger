/**
 * Testsakene for saksruta (#2349) kjøres i minnet, så en testsak kjernen avviser, feiler her og
 * ikke først i nettleseren. Saksruta sender de samme stegene gjennom serveren.
 */

import { describe, expect, it } from 'vitest';
import { minnebane } from '../../../kjerne/tester/bane.ts';
import { kjoer } from '../../../kjerne/tester/kjoerer.ts';
import { kravposterI } from '../../../kjerne/spor/vederlag/format.ts';
import {
  begrunnelsenKanAvvisesSomSvar,
  foresporselForFristsvar,
} from '../../../kjerne/spor/frist/utledning.ts';
import { TESTSAKER, testsakSomForloep } from './testsaker.ts';

describe('testsakene for saksruta (#2349)', () => {
  it.each(Object.entries(TESTSAKER))('kjernen godtar hvert steg i %s', async (navn, t) => {
    const bane = minnebane({ sakstittel: t.tittel });
    await kjoer(testsakSomForloep(navn), bane);
    expect((await bane.journal()).length).toBeGreaterThan(t.steg.length);
  });

  it('to-kravposter-med-innsigelser har to kravposter etter justerte enhetspriser og et avslått forhold (#2336)', async () => {
    const k = await kjoer(testsakSomForloep('to-kravposter-med-innsigelser'), minnebane());
    const u = await k.utledning();
    expect(u.spor.forhold.gjeldendeSvar?.standpunkter).toEqual([
      expect.objectContaining({ art: 'forhold', resultat: 'avslaatt' }),
    ]);
    expect(
      kravposterI(u.spor.vederlag.gjeldendeKrav!).map((p) => [p.oppgjoersform, p.justert])
    ).toEqual([
      ['enhetspriser', true],
      ['enhetspriser', true],
    ]);
  });

  it('krav-etter-begrunnelsen har et første fristkrav etter begrunnelsen etter punkt 33.6.2 annet ledd b (VS-U95, #2468)', async () => {
    const k = await kjoer(testsakSomForloep('krav-etter-begrunnelsen'), minnebane());
    const u = await k.utledning();
    expect(foresporselForFristsvar(u)?.art).toBe('begrunnelse');
    expect(begrunnelsenKanAvvisesSomSvar(u)).toBe(true);
  });
});
