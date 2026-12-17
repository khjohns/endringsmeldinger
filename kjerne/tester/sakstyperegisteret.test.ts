/**
 * Registeret for sakstypene (#2997): sakstypen i `sak_opprettet` velger reglene, og en sakstype
 * registeret ikke har, gir en sak kjernen ikke forstår (MM-U2).
 */

import { describe, expect, it } from 'vitest';
import { lesJournal } from '../format/leser.ts';
import { utled } from '../sakstyper/register.ts';
import { utledKravOmEndringsordre } from '../utledning/utled.ts';
import { KJERNE } from '../versjon.ts';
import { FRISTKRAV, PAABEROPELSE, sak } from './brevsak.ts';

describe('sakstypen i journalen velger reglene (#2997)', () => {
  it('en KOE-sak er forstått, og påberopelsen godtas', () => {
    const s = sak();
    expect(s.u().forstaatt).toBe(true);
    expect(s.avvist('TE', PAABEROPELSE)).toBeNull();
  });

  it('en sak med sakstypen endringsordre utledes med reglene for EO-saken, og påberopelsen avvises med FEIL_SAKSTYPE (EO-U39 punkt 1, #2999)', () => {
    const s = sak();
    s.journal[0]!.data = { ...s.journal[0]!.data, sakstype: 'endringsordre' };
    expect(s.u().forstaatt).toBe(true);
    expect(s.avvist('TE', PAABEROPELSE)).toBe('FEIL_SAKSTYPE');
  });

  it.each(['forsering'])(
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

  it('en sak_opprettet i et format kjernen ikke leser, gir samme utledning som før registeret, ikke forstått (MM-U2, B-10)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', FRISTKRAV);
    s.journal[0]!.format = KJERNE.leserformat + 1;
    const lest = lesJournal(s.journal, KJERNE.leserformat);
    const u = utled(lest, KJERNE.regler);
    expect(u.forstaatt).toBe(false);
    // Karakteriserer atferden før #2997: utledningen av KOE-saken gjorde det samme.
    expect(u).toEqual(utledKravOmEndringsordre(lest, KJERNE.regler));
  });

  it('en journal uten sak_opprettet er ikke forstått, med grunnen (MM-U2)', () => {
    const u = utled([], KJERNE.regler);
    expect(u.forstaatt).toBe(false);
    expect(u.begrensninger).toEqual([{ hendelse: '', grunn: 'journalen har ingen sak_opprettet' }]);
  });
});
