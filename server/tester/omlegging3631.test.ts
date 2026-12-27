import { it, expect } from 'vitest';
import {
  svikt,
  SAERSKILT,
  FAST,
  REGNING,
  DELVIS,
  FULLT,
} from '../../kjerne/tester/omleggingsforloep.ts';
import { vederlagskrav, vederlagssvar } from '../../kjerne/tester/brevsak.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { fullmaktsverdi } from '../fullmakt.ts';

it.each([false, true])(
  'fullmakten for to kravposter når tilbud kreves for P1 er %s (GFK-U36, GFK-U43)',
  (tilbud) => {
    const s = svikt();
    s.send(
      'TE',
      vederlagskrav([
        tilbud ? REGNING : SAERSKILT,
        { ...FAST, beskrivelse: 'Spunt', beloep: 80000 },
      ])
    );
    const P1 = tilbud
      ? { aksepterer: false, krever_tilbud: true, varslet_i_tide: true }
      : { ...DELVIS, saerskilt_varslet_i_tide: false, begrenset_beloep: 40000, hvis_for_sent: 0 };
    const svar = {
      ...vederlagssvar(
        s,
        { P1, P2: { ...FULLT, hvis_for_sent: 'gjelder_ikke' } },
        { hovedkrav_varslet_i_tide: false }
      ),
      spor: 'vederlag' as const,
    };
    expect(s.avvist('BH', { type: 'brev', svar: [svar] })).toBeNull();
    expect(fullmaktsverdi([svar], s.u(), new Map(), KJERNE.regler).beloep).toBe(
      tilbud ? 80000 : 180000
    );
  }
);
