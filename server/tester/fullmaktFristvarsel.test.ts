import { expect, it } from 'vitest';
import {
  FRISTKRAV,
  laast,
  medFristrad,
  PAABEROPELSE,
  sak,
  svar,
} from '../../kjerne/tester/brevsak.ts';
import { rapporten } from '../../kjerne/utledning/rapport.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { fullmaktsverdi } from '../fullmakt.ts';

// GFK-U29 punkt 7. Søndag 1. og 8. november teller ikke.
const frister = new Map([
  [1, { dato: '2026-10-31', dagmulktbelagt: true, sats: 5000, tattMed: [], ikkeTattMed: [] }],
]);

function medFristkrav() {
  const s = sak(undefined, undefined, undefined, undefined, [
    { fristId: 1, nummer: '2', navn: 'Overtakelse' },
  ]);
  s.send('TE', PAABEROPELSE);
  s.send('TE', { ...FRISTKRAV, innhold: { frister: [{ frist_id: 1, dager: 14 }] } });
  return s;
}

function fristenIRapporten(s: ReturnType<typeof sak>) {
  const u = s.u();
  expect(u.forstaatt).toBe(true);
  return rapporten([{ sakId: s.journal[0]!.sak_id, lest: u.journal, u }], '2026-10-31').koene[0]!
    .frist;
}

it.each([true, false])(
  'svaret på et senere varsel lar fristkravet stå ubesvart, godkjenner forholdet %s (VS-U163 punkt 2, GFK-U40 og GFK-U41)',
  (godkjenner) => {
    const s = medFristkrav();
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    const u = s.u();
    const varsel = u.spor.frist.varsler['33.4']!.id;
    const svarene = [
      {
        ...svar('forhold', s.krav('forhold'), {
          resultat: godkjenner ? 'godkjent' : 'avslaatt',
          grunnlag_varslet_i_tide: true,
        }),
        spor: 'forhold' as const,
      },
      { ...svar('frist', varsel, { varslet_i_tide: false }, {}, null), spor: 'frist' as const },
    ];
    s.send('BH', { type: 'brev', svar: svarene });
    expect(fristenIRapporten(s)).toMatchObject({ krav: { frister: [{ dager: 14 }] }, svar: null });
    expect(s.u().spor.frist.svarPaaVarsler).toMatchObject([{ gjelder: varsel }]);
    const verdi = fullmaktsverdi(svarene, u, frister, KJERNE.regler);
    expect(verdi.beloep).toBeNull();
    expect(verdi.deler).toContainEqual({
      spor: 'frist',
      kilde: 'svaret',
      beloep: null,
      ukjent: 'bare_varselet',
    });
    expect(verdi.gulv).toBe(godkjenner ? 60000 : 0);
    expect(verdi.frister).toMatchObject(
      godkjenner ? [{ fristId: 1, dager: 14, hverdager: 12, verdi: 60000 }] : []
    );
    expect(verdi.deler.filter((d) => d.spor === 'frist' && d.kilde === 'kravet')).toEqual(
      godkjenner ? [{ spor: 'frist', kilde: 'kravet', beloep: 60000, ukjent: null }] : []
    );
  }
);

it.each([10, 9])(
  'fullmakt for 10 dager når byggherren måtte forstå %i ved sen spesifisering (VS-U163 punkt 6, VS-U169, LV-U108)',
  (maatteForstaa) => {
    const s = medFristkrav();
    const u = s.u();
    const utkast = {
      ...svar(
        'frist',
        s.krav('frist'),
        {
          frist_varsel_ok: false,
          spesifisert_krav_ok: false,
          vilkar_oppfylt: true,
          frister: [{ dager: 10, dager_maatte_forstaa: maatteForstaa }],
        },
        medFristrad({ resultat: 'avslaatt', godkjent_dager: 0 }, u.spor.frist.gjeldendeKrav)
      ),
      spor: 'frist' as const,
    };
    const brev = laast(s.send('BH', { type: 'brev', svar: [utkast] })).join(' ');
    const vilkaar =
      'Godkjent fristforlengelse hvis innsigelsen etter punkt\u00a033.4 ikke fører frem';
    expect(brev).toContain(`${vilkaar} ${maatteForstaa} dager`);
    expect(brev).toContain(
      `${vilkaar} og innsigelsen etter punkt\u00a033.6.1 ikke fører frem 10 dager`
    );
    expect(fristenIRapporten(s).svar).toMatchObject({
      frister: [{ dagtall: [0, maatteForstaa, 10] }],
    });
    const verdi = fullmaktsverdi([utkast], u, frister, KJERNE.regler);
    expect(verdi.beloep).toBe(40000);
    expect(verdi.frister).toMatchObject([
      {
        dager: 10,
        hverdager: 8,
        // Linjen gjelder det siste alternativet i brevet, også når tallene er like.
        innsigelser: ['33.4', '33.6.1'],
      },
    ]);
  }
);

it.each([true, false])(
  'en valgt henvisning i et nytt svar bare om varselet endrer ikke fullmakten, godkjent forhold %s',
  (godkjent) => {
    const s = medFristkrav();
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    const varsel = s.u().spor.frist.varsler['33.4']!.id;
    const utkast = {
      ...svar('frist', varsel, { varslet_i_tide: false }, {}, null),
      spor: 'frist' as const,
    };
    s.send('BH', { type: 'brev', svar: [utkast] });
    const u = s.u();
    const forrige = u.spor.frist.svarPaaVarsler[0]!;
    const valg = {
      ...utkast,
      henvisninger: [
        {
          hjemmel: '33.4' as const,
          hendelse: forrige.dokument,
          element: forrige.standpunkter[0]!.id,
        },
      ],
    };
    const forhold = {
      ...svar('forhold', s.krav('forhold'), {
        resultat: godkjent ? 'godkjent' : 'avslaatt',
        grunnlag_varslet_i_tide: true,
      }),
      spor: 'forhold' as const,
    };
    const med = fullmaktsverdi([forhold, valg], u, frister, KJERNE.regler);
    expect(med).toEqual(fullmaktsverdi([forhold, utkast], u, frister, KJERNE.regler));
    expect(med.gulv).toBe(godkjent ? 60000 : 0);
    expect(med.deler).toContainEqual({
      spor: 'frist',
      kilde: 'svaret',
      beloep: null,
      ukjent: 'bare_varselet',
    });
    s.send('BH', { type: 'revisjon', erstatter: forrige.id, svar: valg });
    expect(fristenIRapporten(s)).toMatchObject({ krav: { frister: [{ dager: 14 }] }, svar: null });
  }
);
