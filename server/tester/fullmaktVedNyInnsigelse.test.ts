import { expect, it } from 'vitest';
import { FRISTKRAV, sak, svar, vederlagskrav, vederlagssvar } from '../../kjerne/tester/brevsak.ts';
import { DELVIS, FAST, godta, svikt } from '../../kjerne/tester/omleggingsforloep.ts';
import { kravendringen } from '../../kjerne/utledning/kravendring.ts';
import { rapporten } from '../../kjerne/utledning/rapport.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { fullmaktsverdi } from '../fullmakt.ts';

it.each([false, true])(
  'VS-U146 nr. 12, GFK-U29 og GFK-U53. Samme fullmakt ved gjentakelse og frafall, men godtakelse stopper revisjonen i sitt spor (frafall = %s)',
  (frafall) => {
    const s = svikt(
      sak(undefined, undefined, undefined, undefined, [
        { fristId: 1, nummer: '2', navn: 'Overtakelse' },
      ])
    );
    s.send('TE', vederlagskrav([FAST]));
    s.send('TE', { ...FRISTKRAV, innhold: { frister: [{ frist_id: 1, dager: 14 }] } });
    const frister = new Map([
      [1, { dato: '2026-10-31', dagmulktbelagt: true, sats: 5000, tattMed: [], ikkeTattMed: [] }],
    ]);
    const frist = (iTide: boolean) => ({
      ...svar(
        'frist',
        s.krav('frist'),
        {
          frist_varsel_ok: iTide,
          spesifisert_krav_ok: true,
          vilkar_oppfylt: true,
          frister: [{ dager: 14 }],
        },
        { resultat: iTide ? 'godkjent' : 'avslaatt', godkjent_dager: iTide ? 14 : 0 }
      ),
      spor: 'frist' as const,
    });
    const vederlag = (iTide: boolean) => ({
      ...vederlagssvar(s, { P1: DELVIS }, { hovedkrav_varslet_i_tide: iTide }),
      spor: 'vederlag' as const,
    });
    s.send('BH', { type: 'brev', svar: [vederlag(false), frist(false)] });
    const foer = structuredClone(s.journal);
    const u = s.u();
    const revisjon = (nytt: ReturnType<typeof frist> | ReturnType<typeof vederlag>) => {
      const erstatter = u.spor[nytt.spor].gjeldendeSvar!.id;
      expect(s.avvisning('BH', { type: 'revisjon', erstatter, svar: nytt })).toBeNull();
      const verdi = fullmaktsverdi([nytt], u, frister, KJERNE.regler);
      const endring = () => kravendringen(s.u(), foer.at(-1)!.versjon, [{ ...nytt, erstatter }]);
      expect(endring()).toBeNull();
      return { verdi, endring };
    };
    const dager = revisjon(frist(frafall));
    const kroner = revisjon(vederlag(frafall));
    expect(kroner.verdi.beloep).toBe(100000);
    expect(dager.verdi.beloep).toBe(60000);
    expect(dager.verdi.frister[0]!.innsigelser ?? []).toEqual(frafall ? [] : ['33.4']);
    const rapport = rapporten([{ sakId: foer[0]!.sak_id, lest: u.journal, u }], '2026-10-31')
      .koene[0]!;
    expect(rapport.frist.svar).toMatchObject({ frister: [{ dagtall: [0, 14] }] });
    godta(s, 'frist');
    expect(dager.endring()).toEqual({ spor: 'frist', varsel: false, hva: 'godtatt_svar' });
    expect(kroner.endring()).toBeNull();
    godta(s, 'vederlag');
    expect(kroner.endring()).toEqual({ spor: 'vederlag', varsel: false, hva: 'godtatt_svar' });
    expect(s.journal.slice(0, foer.length)).toEqual(foer);
  }
);
