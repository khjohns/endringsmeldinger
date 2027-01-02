/**
 * Det visningen regner ut selv, mot det kjernen gir for samme journal (punkt 5, 7, 8 og 9 i andre
 * runde i #2763). Hver test sier hva visningen gir, hva kjernen eller det frosne brevet gir, og
 * kilden for hva som er riktig. Punkt 7 er rettet; de andre er like i dag.
 */

import { describe, expect, it } from 'vitest';
import { minnebane } from '#kjerne/tester/bane.ts';
import { kjoer, type Forloep } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { kroner } from '#kjerne/frosset/tekst.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { brevene, standpunktene } from '../lesing';
import { kravetOgSvaret } from '../vederlagsoversikt';

async function utledning(steg: Handling[]) {
  const forloep: Forloep = {
    id: 'visningenogkjernen',
    rader: [],
    start: null,
    steg,
    kontroller: [],
  };
  const k = await kjoer(forloep, minnebane({ sakstittel: 'Fasaden' }));
  return k.utledning();
}

/** Svikt, forholdet godkjent, og vederlagskravet med P1 og den særskilte posten etter § 34.1.3. */
const MED_SAERSKILT: Handling[] = [
  {
    handling: 'krav',
    spor: 'forhold',
    hovedkategori: 'svikt',
    underkategori: 'grunnforhold',
    navn: 'K-g1',
  },
  {
    handling: 'brev',
    navn: 'D2',
    svar: [{ spor: 'forhold', navn: 'S-g1', resultat: 'godkjent' }],
  },
  { handling: 'krav', spor: 'vederlag', belop: 5000, produktivitet: 4000, navn: 'K-v1' },
];
/** Svaret med innsigelsen etter § 34.1.3 og, når `hele`, etter § 34.1.2. */
const svaret = (hele: boolean): Handling => ({
  handling: 'brev',
  navn: 'D4',
  svar: [
    {
      spor: 'vederlag',
      navn: 'S-v1',
      varslet_i_tide: !hele,
      produktivitet: {
        varslet_i_tide: false,
        begrenset_belop: 100,
        vurdering: 'delvis',
        godkjent_belop: 500,
        metode_akseptert: true,
      },
      kravposter: [{ post: 'P1', vurdering: 'delvis', godkjent_belop: 1000 }],
    },
  ],
});

describe('vilkårene ved hver kravpost (OV-U155, LV-U107, VS-U165)', () => {
  it.each([true, false])(
    'bare den særskilte posten har vilkåret etter punkt 34.1.3, med hovedinnsigelse %s',
    async (hele) => {
      const u = await utledning([...MED_SAERSKILT, svaret(hele)]);
      const s = u.spor.vederlag.gjeldendeSvar!;
      const [p1, p2] = kravposterI(u.spor.vederlag.gjeldendeKrav!);
      expect(p2!.saerskilt).toBe('produktivitet');
      const hoved = { art: 'varsel', hjemmel: '34.1.2', mener: 'for_sent' };
      const saerskilt = { art: 'varsel', hjemmel: '34.1.3', mener: 'for_sent' };
      const linjer = standpunktene(s, u);
      for (const linje of linjer) expect(linje).not.toHaveProperty('lag');
      expect(
        linjer.flatMap((l) => {
          if (!('standpunkt' in l)) return [];
          const x = l.standpunkt;
          if (x.art === 'rettidighet' && x.hjemmel === '34.1.3')
            return [[x.art, x.gjelder, x.begrenset, l.vilkaar]];
          return x.art === 'beloep' ? [[x.art, x.gjelder, x.godkjent, l.vilkaar, l.heller]] : [];
        })
      ).toEqual([
        ['beloep', p1!.id, 1000, hele ? [hoved] : undefined, hele ? false : undefined],
        ['rettidighet', p2!.id, 100, hele ? [hoved] : undefined],
        ['beloep', p2!.id, 500, [saerskilt], hele],
      ]);
      const foran = hele ? ['34.1.2'] : [];
      expect(s.utregning.poster).toEqual([
        {
          gjelder: p1!.id,
          ledd: [
            ...(hele
              ? [{ foererFram: ['34.1.2'], foererIkkeFram: [], oppgjoer: { form: 'tapt' } }]
              : []),
            { foererFram: [], foererIkkeFram: foran, beloep: 1000 },
          ],
        },
        {
          gjelder: p2!.id,
          ledd: [
            ...(hele
              ? [
                  {
                    foererFram: ['34.1.2', '34.1.3'],
                    foererIkkeFram: [],
                    oppgjoer: { form: 'tapt' },
                  },
                ]
              : []),
            { foererFram: ['34.1.3'], foererIkkeFram: foran, beloep: 100 },
            { foererFram: [], foererIkkeFram: [...foran, '34.1.3'], beloep: 500 },
          ],
        },
      ]);
    }
  );

  it('innsigelsen rammer den særskilte posten, ikke den andre kravposten (OV-U152, VS-U165)', async () => {
    const u = await utledning([...MED_SAERSKILT, svaret(false)]);
    const [p1, p2] = kravposterI(u.spor.vederlag.gjeldendeKrav!);
    const svar = u.spor.vederlag.gjeldendeSvar!;
    expect(
      standpunktene(svar, u).flatMap((l) => {
        if (!('standpunkt' in l) || l.standpunkt.art !== 'oppgjoersform') return [];
        return [[l.standpunkt.gjelder, l.vilkaar]];
      })
    ).toEqual([
      [p1!.id, undefined],
      [p2!.id, [{ art: 'varsel', hjemmel: '34.1.3', mener: 'for_sent' }]],
    ]);
    expect(svar.utregning.poster).toEqual([
      { gjelder: p1!.id, ledd: [{ foererFram: [], foererIkkeFram: [], beloep: 1000 }] },
      {
        gjelder: p2!.id,
        ledd: [
          { foererFram: ['34.1.3'], foererIkkeFram: [], beloep: 100 },
          { foererFram: [], foererIkkeFram: ['34.1.3'], beloep: 500 },
        ],
      },
    ]);
  });

  it('justeringen og beløpet har hvert sitt varsel som vilkår (LV-U107)', async () => {
    const u = await utledning([
      ...MED_SAERSKILT.slice(0, 2),
      {
        handling: 'krav',
        spor: 'vederlag',
        kravposter: [{ oppgjoersform: 'enhetspriser', justert: true }],
        produktivitet: 4000,
        navn: 'K-v1',
      },
      {
        handling: 'brev',
        navn: 'D4',
        svar: [
          {
            spor: 'vederlag',
            navn: 'S-v1',
            varslet_i_tide: true,
            produktivitet: {
              varslet_i_tide: false,
              begrenset_belop: 100,
              vurdering: 'delvis',
              godkjent_belop: 500,
              metode_akseptert: true,
            },
            kravposter: [
              { post: 'P1', aksepterer: true, varslet_i_tide: false, godtar_justering: true },
            ],
          },
        ],
      },
    ]);
    const s = u.spor.vederlag.gjeldendeSvar!;
    const [p1, p2] = kravposterI(u.spor.vederlag.gjeldendeKrav!);
    expect(
      standpunktene(s, u).flatMap((l) => {
        if (!('standpunkt' in l)) return [];
        const x = l.standpunkt;
        return x.art === 'justering' || x.art === 'beloep' ? [[x.gjelder, x.art, l.vilkaar]] : [];
      })
    ).toEqual([
      [
        p1!.id,
        'justering',
        [{ art: 'varsel', hjemmel: '34.3.3', gjelder: p1!.id, mener: 'for_sent' }],
      ],
      [p2!.id, 'beloep', [{ art: 'varsel', hjemmel: '34.1.3', mener: 'for_sent' }]],
    ]);
  });
});

describe('#2763 8: summen i kortet «Kravet og svaret» (OV-U73)', () => {
  it.each([true, false])(
    'summen er summen i tabellen i det frosne brevet, og beløpene for den særskilte kravposten står ved den (VS-U165, innsigelsen etter § 34.1.2: %s)',
    async (hele) => {
      const u = await utledning([...MED_SAERSKILT, svaret(hele)]);
      const ko = kravetOgSvaret(u, brevene(u))!;
      const sum = ko.tabell!.at(-1)!;
      expect(sum[0]).toBe('Sum med fast beløp');
      expect(ko.godkjent).toBe(1100);
      expect(sum.at(-1)).toBe(kroner(1100));
      expect(ko.poster.map((p) => p.godkjent)).toEqual([1000, 100]);
      expect(ko.poster.map((p) => p.besvart?.svar.tapt)).toEqual([hele, hele]);
      expect(ko.poster.map((p) => p.unntak.map((t) => t.replace(/\s/g, ' ')))).toEqual([
        [],
        ['* 500 kr hvis varselet etter punkt 34.1.3 kom i tide.'],
      ]);
      expect(ko.svarbrev!.avsnitt!.map((a) => a.laast).join(' ')).toContain(kroner(500));
    }
  );
});

describe('#2763 9: brevene ved «Sammenfall» i sporlista (KA-U1, KA-U52)', () => {
  const K1: Handling = {
    handling: 'krav',
    spor: 'frist',
    frister: [{ frist_id: 1, dager: 10 }],
    navn: 'K-f1',
  };
  const svarPaaFristen: Handling = {
    handling: 'brev',
    navn: 'D3',
    svar: [
      { spor: 'forhold', navn: 'S-g1', resultat: 'godkjent', varslet_i_tide: true },
      {
        spor: 'frist',
        navn: 'S-f1',
        varsel_i_tide: true,
        spesifisering_i_tide: true,
        hindring: true,
      },
    ],
  };
  const forholdet: Handling = {
    handling: 'krav',
    spor: 'forhold',
    underkategori: 'irregulaer_endring',
    navn: 'K-g1',
  };

  it('ved enighet etter sammenfall er det gjeldende kravet kravet svaret gjelder', async () => {
    const u = await utledning([forholdet, K1, svarPaaFristen]);
    const s = u.spor.frist;
    expect(s.enighet?.grunnlag.kilde).toBe('sammenfall');
    expect(u.svar[s.enighet!.grunnlag.svar]!.svar.gjelder).toBe(s.gjeldendeKrav!.id);
  });

  it('kontrollsak: et nytt krav etter enigheten gjør at sporet ikke har noen enighet, så «Sammenfall» ikke står (KA-U52)', async () => {
    const u = await utledning([
      forholdet,
      K1,
      svarPaaFristen,
      { ...K1, frister: [{ frist_id: 1, dager: 12 }], navn: 'K-f2' },
    ]);
    expect(u.spor.frist.enighet).toBeNull();
  });
});
