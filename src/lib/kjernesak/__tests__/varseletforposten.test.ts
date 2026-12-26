/** Varselet kravskjemaet viser for kravet og for en kravpost, lest av kjernen som brevet gjør. */

import { describe, expect, it } from 'vitest';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { varseletFoerKravet, varslenePerKravpost } from '#lib/kjernesak/vederlagskrav.ts';
import { KLAR_OVER, PAABEROPELSE, sak, vederlagskrav } from '#kjerne/tester/brevsak.ts';

it.each(['34.1.3', '34.3.3', '34.4'] as const)(
  'et tidligere varsel etter punkt %s vises med brevet som varslet etter punkt 34.1.2 (VS-U98)',
  (hjemmel) => {
    const s = sak();
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
    });
    const brevet = s.send('TE', {
      type: 'send_varsel',
      varsler: [hjemmel === '34.1.3' ? { hjemmel } : { hjemmel, arbeid: 'Graving ved kum 4' }],
    });
    expect(varseletFoerKravet(s.u(), '34.1.2')).toBe(brevet.event_id);
  }
);

describe('varselet skjemaet viser for en kravpost som hadde oppgjørsformen før (VS-U96 punkt 22 og 23, #3411)', () => {
  const FORMEN = {
    '34.3.3': { oppgjoersform: 'enhetspriser', justert: true },
    '34.4': { oppgjoersform: 'regningsarbeid' },
  } as const;
  /** P1 viser til et eget varsel etter punkt `hjemmel` i det første kravet. */
  function medEgetVarsel(hjemmel: keyof typeof FORMEN) {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel, arbeid: 'Riving' }] });
    const varsel = s.u().spor.vederlag.kravpostvarsler.at(-1)!.id;
    const krev = (form: keyof typeof FORMEN, rest: Record<string, unknown> = {}) =>
      s.send(
        'TE',
        vederlagskrav([{ betegnelse: 'P1', beskrivelse: 'Riving', ...FORMEN[form], ...rest }])
      );
    krev(hjemmel, { varsel: { art: 'gitt', varsel } });
    const iSkjemaet = (form: keyof typeof FORMEN) => {
      const u = s.u();
      const { id } = kravposterI(u.spor.vederlag.gjeldendeKrav!)[0]!;
      return varslenePerKravpost(u, [{ id, ...FORMEN[form] }])[0];
    };
    return { s, varsel, krev, iSkjemaet };
  }

  it('er kravet som rettet valget av varsel', () => {
    const { s, krev, iSkjemaet } = medEgetVarsel('34.4');
    krev('34.4', { varsel: { art: 'kravet' } });
    const rettet = s.u().spor.vederlag.gjeldendeKrav!.dokument;
    expect(iSkjemaet('34.4')).toEqual({
      art: 'foer',
      hjemmel: '34.4',
      krav: rettet,
      varsel: null,
    });
  });

  it.each([
    ['34.3.3', '34.4'],
    ['34.4', '34.3.3'],
  ] as const)(
    'er varselet etter punkt %s når P1 har vært etter punkt %s imellom',
    (hjemmel, andre) => {
      const { s, varsel, krev, iSkjemaet } = medEgetVarsel(hjemmel);
      expect(iSkjemaet(andre)).toMatchObject({ art: 'kravet', hjemmel: andre });
      krev(andre);
      expect(iSkjemaet(hjemmel)).toMatchObject({ art: 'foer', hjemmel, varsel });
      expect(iSkjemaet(andre)).toEqual({
        art: 'foer',
        hjemmel: andre,
        krav: s.u().spor.vederlag.gjeldendeKrav!.dokument,
        varsel: null,
      });
    }
  );
});
