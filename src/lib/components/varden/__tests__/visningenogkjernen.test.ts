/**
 * Det visningen regner ut selv, mot det kjernen gir for samme journal (punkt 5, 7, 8 og 9 i andre
 * runde i #2763). Hver test sier hva visningen gir, hva kjernen eller det frosne brevet gir, og
 * kilden for hva som er riktig. Punkt 7 er rettet; de andre er like i dag.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { minnebane } from '#kjerne/tester/bane.ts';
import { SOM_BREV } from '#kjerne/tester/brevet.ts';
import { sakMedKrav, tilbud } from '#kjerne/tester/brevsak.ts';
import { kjoer, type Forloep } from '#kjerne/tester/kjoerer.ts';
import { justert } from '#kjerne/tester/brevsak.ts';
import { vederlagssak, vederlagssvaret } from '#kjerne/tester/taustsaerskilt.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { kroner } from '#kjerne/frosset/tekst.ts';
import { innsigelsenIVederlaget } from '#kjerne/spor/vederlag/format.ts';
import { brevtraaden } from '#kjerne/utledning/visning.ts';
import { brevene, oppfoelgingene } from '../lesing';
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
    expect(lagene[2]).toMatchObject({ vilkaar: [{ hjemmel: '34.1.3' }], heller: true });
  });

  it('kontrollsak: uten innsigelsen etter § 34.1.2 har svaret to lag, og det andre sier ikke «heller ikke»', async () => {
    const u = await utledning([...MED_SAERSKILT, svaret(false)]);
    const s = u.spor.vederlag.gjeldendeSvar!;
    const lagene = lageneISvaret(u, s, brevene(u), 2, null, innsigelsenIVederlaget);
    expect(lagene).toHaveLength(2);
    expect(lagene[1]).toMatchObject({ vilkaar: [{ hjemmel: '34.1.3' }], heller: false });
  });
});

describe('#2825: innsigelsen etter § 34.1.3 et svar lagt til leses med, i lagene i svaret (VS-U120)', () => {
  const SENDT = '2026-10-04';
  const lagene = (hele: boolean, sporlag: number) => {
    const s = vederlagssak(true, hele);
    s.send('BH', vederlagssvaret(s, {}, SENDT));
    const u = s.u();
    const g = u.spor.vederlag.gjeldendeSvar!;
    return lageneISvaret(u, g, brevene(u), sporlag, null, innsigelsenIVederlaget);
  };

  it('alene står innsigelsen i det første laget, og posten i det andre gjelder hvis den ikke fører frem', () => {
    const l = lagene(false, 2);
    expect(l.map((x) => x.innsigelsene.map((i) => i.innsigelse))).toEqual([
      [{ art: 'varsel', hjemmel: '34.1.3' }],
      [],
    ]);
    expect(l[1]).toMatchObject({ vilkaar: [{ hjemmel: '34.1.3' }], heller: false });
  });

  it('med innsigelsen etter § 34.1.2 i det første laget står den i det andre, og den særskilte posten i det tredje gjelder hvis den heller ikke fører frem (VS-U119)', () => {
    const l = lagene(true, 3);
    expect(l.map((x) => x.innsigelsene.map((i) => i.innsigelse))).toEqual([
      [{ art: 'varsel', hjemmel: '34.1.2' }],
      [{ art: 'varsel', hjemmel: '34.1.3' }],
      [],
    ]);
    expect(l[2]).toMatchObject({ vilkaar: [{ hjemmel: '34.1.3' }], heller: true });
  });

  it('i et lag med en kravpost er innsigelsen etter § 34.1.3 vilkår bare for den særskilte posten, ikke for hele laget (OV-U117, LV-U85 punkt 2)', () => {
    const s = vederlagssak(true, false, justert('Ny fundamentering'));
    s.send(
      'BH',
      vederlagssvaret(s, {}, SENDT, {
        aksepterer: true,
        varslet_i_tide: false,
        godtar_justering: true,
      })
    );
    const u = s.u();
    const l = lageneISvaret(
      u,
      u.spor.vederlag.gjeldendeSvar!,
      brevene(u),
      2,
      null,
      innsigelsenIVederlaget
    );
    const andre = l[1]!;
    expect(
      andre.standpunkter.map((x) => x.standpunkt.art),
      'forutsetning: justeringen for kravposten og den særskilte posten står i det andre laget'
    ).toEqual(expect.arrayContaining(['justering', 'beloep']));
    expect(andre.vilkaar).not.toContainEqual({ art: 'varsel', hjemmel: '34.1.3' });
    const saerskilt = andre.standpunkter.find(
      (x) => x.standpunkt.art === 'beloep' && 'saerskilt' in x.standpunkt && x.standpunkt.saerskilt
    );
    expect(saerskilt?.vilkaar?.vilkaar).toContainEqual({ art: 'varsel', hjemmel: '34.1.3' });
  });

  it('innsigelsen etter § 34.1.3 rammer den særskilte posten, ikke kravposten (OV-U22, OV-U117)', () => {
    const [foerste] = lagene(false, 2);
    const [i] = foerste!.innsigelsene;
    expect([i!.rammer(null), i!.rammer('P1')]).toEqual([true, false]);
  });
});

describe('#2763 8: summen per lag i kortet «Kravet og svaret» (OV-U73)', () => {
  it.each([true, false])(
    'summen i hvert lag med beløp er summen i tabellen i det frosne brevet (innsigelsen etter § 34.1.2: %s)',
    async (hele) => {
      const u = await utledning([...MED_SAERSKILT, svaret(hele)]);
      const ko = kravetOgSvaret(u, brevene(u))!;
      const sum = ko.tabell!.at(-1)!;
      expect(sum[0]).toBe('Sum med fast beløp');
      const [foerste, andre, ...resten] = ko.lagene.filter(
        (l) => l.beloep !== null && l.beloep > 0
      );
      expect(resten).toEqual([]);
      expect([kroner(foerste!.beloep!)]).toEqual(sum.slice(2));
      // Laget der også varselet etter § 34.1.3 kom i tide, skiller seg i den særskilte posten, og
      // brevet har beløpet i fotnoten til posten.
      const utenSaerskilt = (l: typeof foerste) => l!.beloep! - l!.postbeloep.get('produktivitet')!;
      expect(utenSaerskilt(andre)).toBe(utenSaerskilt(foerste));
      const laast = ko.svarbrev!.avsnitt!.map((a) => a.laast).join('\n');
      expect(
        /^\*+ (.+?\skr) hvis .*varselet etter punkt\s34\.1\.3 kom i tide/mu.exec(laast)?.[1]
      ).toBe(kroner(andre!.postbeloep.get('produktivitet')!));
    }
  );
});

describe('#2763 7: «Fulgt opp av senere krav» i tråden (U-5 i BF-44, OV-U132)', () => {
  /**
   * Kravet K2 lagt til, og registrert av begge sider som samme korrespondanse, så tråden viser
   * totalentreprenørens registrering. Så kravet K3 fra løsningen.
   */
  function medKravetRegistrertAvBegge() {
    const s = sakMedKrav();
    const lagtTil = { ...SOM_BREV, sendt: '2026-10-05', dokumentasjon: [randomUUID()] };
    const k2 = s.send('TE', {
      type: 'krav',
      spor: 'vederlag',
      innhold: tilbud(130000),
      ...lagtTil,
    });
    const kopi = (avsender: 'TE' | undefined, samme: string) => ({
      type: 'registrert_brev',
      ...lagtTil,
      ...(avsender ? { avsender } : {}),
      spor: ['vederlag'],
      beskrivelse: 'Kravet',
      samme_korrespondanse: samme,
    });
    const bh = s.send('BH', kopi('TE', k2.event_id));
    const vist = s.send('TE', kopi(undefined, bh.event_id)).event_id;
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(140000) });
    return { u: s.u(), k2: k2.event_id, vist };
  }

  it('#2763 7: kravet står som fulgt opp ved registreringen tråden viser, som `oppdatertI` i kjernen', () => {
    const { u, k2, vist } = medKravetRegistrertAvBegge();
    const k3 = u.spor.vederlag.gjeldendeKrav!.dokument;
    expect(
      brevtraaden(u)
        .get(vist)
        ?.find((d) => d.spor === 'vederlag')?.oppdatertI
    ).toBe(k3);
    const alle = brevene(u);
    expect(oppfoelgingene(u, alle).get(vist)?.id).toBe(k3);
    expect(oppfoelgingene(u, alle).has(k2)).toBe(false);
  });

  it('#2763 7, kontrollsak: kravet fra løsningen før K2 står ved sitt eget brev, fulgt opp av registreringen tråden viser', () => {
    const { u, vist } = medKravetRegistrertAvBegge();
    const k1 = u.spor.vederlag.krav[0]!.dokument;
    expect(
      brevtraaden(u)
        .get(k1)
        ?.find((d) => d.spor === 'vederlag')?.oppdatertI
    ).toBe(vist);
    expect(oppfoelgingene(u, brevene(u)).get(k1)?.id).toBe(vist);
  });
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
