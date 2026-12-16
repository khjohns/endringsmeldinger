/**
 * Registeret for sakstypene (#2997): sakstypen i `sak_opprettet` velger reglene, og en sakstype
 * registeret ikke har, gir en sak kjernen ikke forstår (MM-U2).
 */

import { describe, expect, it } from 'vitest';
import { PAABEROPELSE, sak } from './brevsak.ts';

describe('sakstypen i journalen velger reglene (#2997)', () => {
  it('en KOE-sak er forstått, og påberopelsen godtas', () => {
    const s = sak();
    expect(s.u().forstaatt).toBe(true);
    expect(s.avvist('TE', PAABEROPELSE)).toBeNull();
  });

  it.each(['endringsordre', 'forsering'])(
    'en sak med sakstypen %s, som registeret ikke har, er ikke forstått, og påberopelsen avvises med SAK_IKKE_FORSTAATT (MM-U2)',
    (sakstype) => {
      const s = sak();
      s.journal[0]!.data = { ...s.journal[0]!.data, sakstype };
      const u = s.u();
      expect(u.forstaatt).toBe(false);
      expect(u.begrensninger).toEqual([
        { hendelse: s.journal[0]!.event_id, grunn: expect.stringContaining(sakstype) },
      ]);
      expect(s.avvist('TE', PAABEROPELSE)).toBe('SAK_IKKE_FORSTAATT');
    }
  );
});
