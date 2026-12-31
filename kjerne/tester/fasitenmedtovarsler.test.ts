/** Fasiten når kravposten bygger på to varsler, og innsigelsen gjelder det ene (VS-U146 punkt 12, 15 og 16). */
import { describe, expect, it } from 'vitest';
import { innsigelseneFoer, tidligereInnsigelser } from '../utledning/innsigelser.ts';
import { innsigelseneEtterVedtakene } from './innsigelsesfasit.ts';
import {
  DELVIS,
  FAST,
  paaberopt,
  postene,
  svarVederlag,
  tekst,
  varsle,
} from './omleggingsforloep.ts';
import { vederlagskrav } from './brevsak.ts';

const H = '34.1.3' as const;
function saken(mot: 'A' | 'B') {
  const s = paaberopt();
  const [a] = varsle(s, H, 'Betong');
  const [b] = varsle(s, H, 'Armering');
  s.send(
    'TE',
    vederlagskrav([
      {
        ...FAST,
        beskrivelse: 'Vegg',
        saerskilt: 'produktivitet',
        varsler: [
          { hjemmel: H, ...a },
          { hjemmel: H, ...b },
        ],
      },
    ])
  );
  const post = postene(s)[0]!.id;
  const varsler = { A: a!.varsel as string, B: b!.varsel as string };
  const brev = svarVederlag(s, {
    P1: {
      ...DELVIS,
      saerskilt_varslet_i_tide: false,
      begrenset_beloep: 40000,
      saerskilt_mot_varslene: [varsler[mot]],
    },
  });
  return { s, post, varsler, brev };
}

describe.each(['A', 'B'] as const)('innsigelsen gjelder bare varsel %s', (mot) => {
  it('kjernen viser innsigelsen mot det ene varselet', () => {
    const { s, varsler, brev } = saken(mot);
    expect(tekst(brev)).toMatch(
      new RegExp(`Innsigelsen gjelder[^.]*«${mot === 'A' ? 'Betong' : 'Armering'}»`)
    );
    expect(innsigelseneFoer(s.u(), 'vederlag')).toMatchObject([
      { hjemmel: H, dokument: brev.event_id },
    ]);
    expect(
      tidligereInnsigelser(s.u(), 'vederlag')
        .filter((x) => x.utfall === 'staar')
        .map((x) => x.varsel)
    ).toEqual([varsler[mot]]);
  });
  it.each([
    ['A', 'B'],
    ['B', 'A'],
  ] as const)('fasiten gir det samme med uttalelsene i rekkefølgen %s, %s', (...rekkefoelge) => {
    const { post, varsler, brev } = saken(mot);
    const felles = (['A', 'B'] as const).map((v) => ({
      hjemmel: H,
      varsel: varsler[v],
      gjelder: post,
    }));
    const svar = innsigelseneEtterVedtakene([
      {
        art: 'krav',
        spor: 'vederlag',
        dag: '2026-10-05',
        id: 'krav',
        poster: [{ id: post, hjemmel: null, valg: undefined }],
        felles,
      },
      {
        art: 'svar',
        dag: '2026-10-06',
        brev: brev.event_id,
        krav: 'krav',
        uttalelser: rekkefoelge.map((v) => ({
          hjemmel: H,
          varsel: varsler[v],
          gjelder: post,
          iTide: v !== mot,
        })),
      },
    ]);
    expect(svar.map((x) => (x.gjelder === varsler.A ? 'A' : 'B'))).toEqual([mot]);
  });
});
