/**
 * Vilkårene i vederlagssvaret følger leddene i svaret, uavhengig av predikatet for
 * fristen (#2242, kravet fra reviewet av #2249 22.11). Fristens predikat er byttet ut med et som
 * aldri gir en innsigelse, så prøven blir rød hvis vederlaget leser det igjen. Vilkåret etter en
 * innsigelse mot beregningsregelen står ved posten, ikke på laget (svar A 24.11 i #2242).
 */

import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { minnebane } from '#kjerne/tester/bane.ts';
import { kjoer, type Forloep } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { START } from '#kjerne/tester/brukerforloep.ts';
import { testklokke } from '#kjerne/tester/testmiljoe.ts';
import { kravetOgSvaret } from '#lib/components/varden/vederlagsoversikt.ts';
import KravetOgSvaret from '#lib/components/varden/KravetOgSvaret.svelte';
import { lagKjernesak } from '#lib/kjernesak/kontekst.svelte.ts';
import {
  MERKING,
  SAK,
  linje,
  medVederlag,
  skrevet,
} from '#lib/kjernesak/__tests__/provejournal.ts';
import { utledJournal } from '#kjerne/kommandoer/skriving.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { cleanup, render, screen, within } from '@testing-library/svelte';
import { brevene, standpunktene } from '#lib/components/varden/lesing.ts';
import { leselinjene } from '#lib/components/varden/tekster/index.ts';
import { VEDERLAGET } from '#lib/components/varden/tekster/vederlaget.ts';
import { innsigelsenIFristen } from '#kjerne/spor/frist/format.ts';

vi.mock('#kjerne/spor/frist/format.ts', { spy: true });

afterEach(() => {
  vi.restoreAllMocks();
  cleanup();
});

const BF44 = JSON.parse(readFileSync('docs/domenetabell/brukerforlop/BF-44.json', 'utf8')) as {
  steg: Handling[];
};

describe('Vilkårene i vederlagssvaret (#2242)', () => {
  it('vilkårene ved kravpostene følger vederlagssvaret også når fristens predikat ikke gir noen innsigelse (OV-U155, LV-U107)', async () => {
    const forloep: Forloep = {
      id: 'svarlagene',
      rader: [],
      start: null,
      steg: BF44.steg,
      kontroller: [],
    };
    const u = await (
      await kjoer(forloep, minnebane({ sakstittel: 'Pelingen' }), {
        valg: { klokke: testklokke(START) },
      })
    ).utledning();
    // Byttes etter kjøringen, så bare lesingen i visningen rammes, ikke kjernen.
    vi.mocked(innsigelsenIFristen).mockReturnValue(null);
    const { poster } = kravetOgSvaret(u, brevene(u))!;
    expect(poster.map((p) => p.besvart?.svar.ledd.map((l) => l.foererIkkeFram))).toEqual([
      [[], ['34.1.2']],
      [[], ['34.1.2'], ['34.1.2', '34.1.3']],
    ]);
    // Punktene ved svarskjemaet leser vilkårene gjennom `standpunktene`.
    const svar = Object.values(u.svar).find((b) => b.svar.spor === 'vederlag')!.svar;
    expect(
      standpunktene(svar, u).flatMap((l) => ('vilkaar' in l && l.vilkaar ? [l.vilkaar] : []))
    ).toContainEqual([{ art: 'varsel', hjemmel: '34.1.2', mener: 'for_sent' }]);
  });
});

/** Et krav med én post etter enhetspriser med justering, og byggherrens svar på posten. */
async function medBeregningsregel(vurdering: Record<string, unknown>) {
  const krav = skrevet(medVederlag.slice(0, -1), 'TE', {
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: [
        {
          beskrivelse: 'Spunt',
          oppgjoersform: 'enhetspriser',
          justert: true,
          enhetspris: '1 100 kr per tonn',
        },
      ],
    },
  });
  const v = utledJournal(krav, KJERNE).spor.vederlag.gjeldendeKrav!;
  const journal = skrevet(krav, 'BH', {
    type: 'brev',
    svar: [
      {
        spor: 'vederlag',
        gjelder: v.id,
        regelversjon: KJERNE.regler.versjon,
        vurderinger: { kravposter: [{ gjelder: kravposterI(v)[0]!.id, ...vurdering }] },
        resultat: { resultat: 'delvis_godkjent', godkjent_beloep: 0 },
        utdypning: 'Byggherren godtar ikke beregningsregelen.',
      },
    ],
  });
  const kjernesak = lagKjernesak({
    sakId: SAK,
    prosjektId: 'p-1',
    part: 'TE',
    hent: async () => ({
      versjon: journal.at(-1)!.versjon,
      part: 'TE',
      visning: null as never,
      journal: journal.map(linje),
      leveringsoppdrag: [],
      catenda_lenke: null,
      sakskode: null,
      kontraktsforkortelse: null,
      kan_foreslaa_sakskode: false,
      merking: MERKING,
    }),
  });
  await kjernesak.last();
  const u = kjernesak.utledning!;
  return { u, k: kravetOgSvaret(u, brevene(u))! };
}

describe('Vilkåret ved posten etter en innsigelse mot beregningsregelen (svar A 24.11 i #2242)', () => {
  it('vilkåret for justeringen står ved posten i «Per post» (OV-U117, LV-U107)', async () => {
    const { u, k } = await medBeregningsregel({
      aksepterer: false,
      oensket_oppgjoersform: 'regningsarbeid',
      varslet_i_tide: true,
      hvis_kravets_form: true,
      godtar_justering: false,
    });
    expect(k.poster.map((p) => p.innsigelser)).toEqual([['beregningsregel']]);
    expect(k.poster[0]!.besvart?.svar.ledd.map((l) => l.foererIkkeFram)).toEqual([[], ['annen']]);
    render(KravetOgSvaret, { k, u, alle: brevene(u) });
    const tabell = screen.getByRole('table', { name: 'Per post' });
    expect(
      within(tabell).getByText('Hvis innsigelsen mot beregningsregelen ikke fører frem')
    ).toBeTruthy();
  });

  it('uten et senere standpunkt til posten har posten ikke vilkåret (kontrollsak)', async () => {
    const { k } = await medBeregningsregel({
      aksepterer: false,
      oensket_oppgjoersform: 'regningsarbeid',
      varslet_i_tide: true,
    });
    expect(k.poster[0]!.besvart?.svar.ledd).toHaveLength(1);
    expect(k.poster.map((p) => p.innsigelser)).toEqual([[]]);
  });
});

/** Leselinjen for den lukkede kravposten i svarskjemaet, slik `Vederlagssvar.svelte` lager den. */
function leselinjenFor(u: Awaited<ReturnType<typeof medBeregningsregel>>['u']) {
  const b = Object.values(u.svar).find((x) => x.svar.spor === 'vederlag')!.svar;
  const post = kravposterI(u.spor.vederlag.gjeldendeKrav!)[0]!;
  return leselinjene(standpunktene(b, u), post, VEDERLAGET.lagetVilkaar);
}

describe('Leselinjen for en lukket kravpost med en innsigelse mot beregningsregelen (#2338)', () => {
  it('byggherren mener regningsarbeid og gjør subsidiært gjeldende at varselet etter punkt 34.3.3 kom for sent: varselinnsigelsen står under vilkåret om beregningsregelen (VS-U56, OV-U32)', async () => {
    const { u, k } = await medBeregningsregel({
      aksepterer: false,
      oensket_oppgjoersform: 'regningsarbeid',
      varslet_i_tide: false,
      mener_om_varselet: 'for_sent',
      hvis_kravets_form: true,
      godtar_justering: false,
    });
    const linjer = leselinjenFor(u);
    const vilkaar = linjer.indexOf('Hvis innsigelsen mot beregningsregelen ikke fører frem');
    expect(vilkaar).toBeGreaterThan(0);
    expect(linjer.slice(vilkaar + 1).some((l) => l.includes('34.3.3'))).toBe(true);
    expect(linjer).toContain(
      // Avslaget på justeringen går foran innsigelsen etter punkt 34.3.3 (VS-U158, VS-U160).
      'Hvis heller ikke avslaget på justeringen av enhetsprisene fører frem'
    );
    expect(k.poster[0]!.besvart?.svar.ledd.map((l) => l.foererIkkeFram)).toEqual([
      [],
      ['annen'],
      ['annen', 'avslag'],
      ['annen', 'avslag', '34.3.3'],
    ]);
  });

  it('byggherren godtar beregningsregelen: leselinjen har ikke vilkåret (kontrollsak)', async () => {
    const { u } = await medBeregningsregel({
      aksepterer: true,
      godtar_justering: true,
      varslet_i_tide: false,
      mener_om_varselet: 'for_sent',
    });
    expect(leselinjenFor(u)).not.toContain(
      'Hvis innsigelsen mot beregningsregelen ikke fører frem'
    );
  });
});

it.each([false, true])(
  'standpunktene følger det sendte svaret uten lag når justeringen godtas eller avslås (OV-U155, MM-U79, VS-U158), godtar %s',
  async (godtar) => {
    const { u } = await medBeregningsregel({
      aksepterer: true,
      varslet_i_tide: false,
      mener_om_varselet: 'for_sent',
      godtar_justering: godtar,
    });
    const svar = u.spor.vederlag.gjeldendeSvar!;
    const gjelder = kravposterI(u.spor.vederlag.gjeldendeKrav!)[0]!.id;
    expect(svar.standpunkter.map((s) => s.art)).toEqual([
      'oppgjoersform',
      ...(godtar ? ['rettidighet', 'justering'] : ['justering', 'rettidighet']),
      'beloep',
    ]);
    const linjer = standpunktene(svar, u);
    for (const linje of linjer) expect(linje).not.toHaveProperty('lag');
    expect(linjer.map((l) => ['standpunkt' in l && l.standpunkt.art, l.vilkaar])).toEqual([
      ['oppgjoersform', undefined],
      ...(godtar
        ? [
            ['rettidighet', undefined],
            ['justering', [{ art: 'varsel', hjemmel: '34.3.3', gjelder, mener: 'for_sent' }]],
          ]
        : [
            ['justering', undefined],
            ['rettidighet', [{ art: 'justering', gjelder }]],
          ]),
    ]);
    expect(svar.utregning.godkjent_beloep).toBe(0);
    const begrenset = { form: 'enhetspriser', justert: true, begrenset_av: ['34.3.3'] };
    expect(svar.utregning.poster).toEqual([
      {
        gjelder,
        ledd: godtar
          ? [
              { foererFram: ['34.3.3'], foererIkkeFram: [], oppgjoer: begrenset },
              {
                foererFram: [],
                foererIkkeFram: ['34.3.3'],
                oppgjoer: { form: 'enhetspriser', justert: true },
              },
            ]
          : [
              {
                foererFram: ['avslag', '34.3.3'],
                foererIkkeFram: [],
                oppgjoer: { form: 'enhetspriser' },
              },
              { foererFram: ['34.3.3'], foererIkkeFram: ['avslag'], oppgjoer: begrenset },
              {
                foererFram: [],
                foererIkkeFram: ['avslag', '34.3.3'],
                oppgjoer: { form: 'ikke_sagt' },
              },
            ],
      },
    ]);
  }
);
