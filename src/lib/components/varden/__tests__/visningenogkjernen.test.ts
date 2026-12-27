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
import { innsigelsenIVederlaget, kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { brevene } from '../lesing';
import { lageneISvaret } from '../svarlagene';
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

describe('#2763 5: vilkåret og «heller ikke» i lagene i svaret (LV-U79, LV-U4 punkt 4)', () => {
  it('kjernen setter innsigelsen mot hele kravet foran innsigelsen som bare rammer en post, så det antatte tilfellet ikke kan nås (OV-U27, OV-U33)', async () => {
    const u = await utledning([...MED_SAERSKILT, svaret(true)]);
    const s = u.spor.vederlag.gjeldendeSvar!;
    const lagene = lageneISvaret(u, s, brevene(u), 3, null, innsigelsenIVederlaget);
    expect(lagene.map((l) => l.innsigelsene.map((x) => x.innsigelse))).toEqual([
      [{ art: 'varsel', hjemmel: '34.1.2' }],
      [{ art: 'varsel', hjemmel: '34.1.3' }],
      [],
    ]);
    // Brevet: lagslinjen nevner innsigelsene i det nærmeste laget foran som rammer standpunktet,
    // med «heller ikke» fra tredje lag (`lagslinje` i `kjerne/frosset/brevtekst.ts`).
    // Innsigelsen rammer bare den særskilte kravposten, så vilkåret står ved standpunktet (OV-U152).
    expect(lagene[2]!.vilkaar).toEqual([]);
    expect(lagene[2]!.standpunkter.map((x) => x.vilkaar)).toContainEqual({
      vilkaar: [{ art: 'varsel', hjemmel: '34.1.3' }],
      heller: true,
    });
  });

  it('kontrollsak: uten innsigelsen etter § 34.1.2 har svaret to lag, og det andre sier ikke «heller ikke»', async () => {
    const u = await utledning([...MED_SAERSKILT, svaret(false)]);
    const s = u.spor.vederlag.gjeldendeSvar!;
    const lagene = lageneISvaret(u, s, brevene(u), 2, null, innsigelsenIVederlaget);
    expect(lagene).toHaveLength(2);
    expect(lagene[1]!.vilkaar).toEqual([]);
    expect(lagene[1]!.standpunkter.map((x) => x.vilkaar)).toContainEqual({
      vilkaar: [{ art: 'varsel', hjemmel: '34.1.3' }],
      heller: false,
    });
  });
});

describe('innsigelsen etter § 34.1.3 gjelder bare den særskilte posten (OV-U22, OV-U117, LV-U85 punkt 8)', () => {
  it('innsigelsen rammer den særskilte posten, ikke kravposten', async () => {
    const u = await utledning([...MED_SAERSKILT, svaret(false)]);
    const s = u.spor.vederlag.gjeldendeSvar!;
    const [foerste] = lageneISvaret(u, s, brevene(u), 2, null, innsigelsenIVederlaget);
    const [i] = foerste!.innsigelsene;
    expect(i!.innsigelse).toEqual({ art: 'varsel', hjemmel: '34.1.3' });
    const [p1, p2] = kravposterI(u.spor.vederlag.gjeldendeKrav!);
    expect(p2!.saerskilt).toBe('produktivitet');
    expect([i!.rammer(p2!.id), i!.rammer(p1!.id)]).toEqual([true, false]);
  });

  it('i et lag med en kravpost er innsigelsen vilkår bare for den særskilte posten, ikke for hele laget (LV-U85 punkt 2)', async () => {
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
    const andre = lageneISvaret(u, s, brevene(u), 2, null, innsigelsenIVederlaget)[1]!;
    expect(
      andre.standpunkter.map((x) => x.standpunkt.art),
      'forutsetning: justeringen for kravposten og den særskilte posten står i det andre laget'
    ).toEqual(expect.arrayContaining(['justering', 'beloep']));
    expect(andre.vilkaar).not.toContainEqual({ art: 'varsel', hjemmel: '34.1.3' });
    const post = kravposterI(u.spor.vederlag.gjeldendeKrav!).find((p) => p.saerskilt)!;
    const saerskilt = andre.standpunkter.find(
      (x) => x.standpunkt.art === 'beloep' && x.standpunkt.gjelder === post.id
    );
    expect(saerskilt?.vilkaar?.vilkaar).toContainEqual({ art: 'varsel', hjemmel: '34.1.3' });
  });
});

describe('#2763 8: summen per lag i kortet «Kravet og svaret» (OV-U73)', () => {
  it.each([true, false])(
    'summen i det første laget er summen i tabellen i det frosne brevet, og beløpene for den særskilte kravposten står ved den (VS-U165, innsigelsen etter § 34.1.2: %s)',
    async (hele) => {
      const u = await utledning([...MED_SAERSKILT, svaret(hele)]);
      const ko = kravetOgSvaret(u, brevene(u))!;
      const sum = ko.tabell!.at(-1)!;
      expect(sum[0]).toBe('Sum med fast beløp hvis innsigelsene fører frem');
      expect(kroner(ko.lagene[0]!.beloep!)).toBe(sum.at(-1));
      const [foerste, andre, ...resten] = ko.lagene.filter(
        (l) => l.beloep !== null && l.beloep > 0
      );
      expect(resten).toEqual([]);
      // Laget der heller ikke innsigelsen etter § 34.1.3 fører frem, skiller seg i den særskilte posten.
      const post = ko.poster.find((p) => p.kravpost.saerskilt)!.kravpost.id;
      const utenSaerskilt = (l: typeof foerste) => l!.beloep! - l!.postbeloep.get(post)!;
      expect(utenSaerskilt(andre)).toBe(utenSaerskilt(foerste));
      const laast = ko.svarbrev!.avsnitt!.map((a) => a.laast).join('\n');
      expect(
        /^Godkjent beløp hvis (?:ingen av innsigelsene etter punkt\s34\.1\.2 og 34\.1\.3 fører|innsigelsen etter punkt\s34\.1\.3 ikke fører) frem (.+?\skr)$/mu.exec(
          laast
        )?.[1]
      ).toBe(kroner(andre!.postbeloep.get(post)!));
    }
  );
});

describe('#2763 9: brevene ved «Enige» i sporlista (KA-U1, KA-U52)', () => {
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

  it('kontrollsak: et nytt krav etter enigheten gjør at sporet ikke har noen enighet, så «Enige» ikke står (KA-U52)', async () => {
    const u = await utledning([
      forholdet,
      K1,
      svarPaaFristen,
      { ...K1, frister: [{ frist_id: 1, dager: 12 }], navn: 'K-f2' },
    ]);
    expect(u.spor.frist.enighet).toBeNull();
  });
});
