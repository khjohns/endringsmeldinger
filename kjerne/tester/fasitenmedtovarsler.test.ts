/** Fasiten når kravposten bygger på to varsler, og innsigelsen gjelder det ene (VS-U178 og MM-U60 punkt 7). */
import { describe, expect, it } from 'vitest';
import { tidligereSvar } from '../utledning/innsigelser.ts';
import { meddelt } from './innsigelsesfasit.ts';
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
    expect(tidligereSvar(s.u())).toMatchObject([
      {
        standpunkt: { hjemmel: H, iTide: false },
        dokument: brev.event_id,
        varsler: [{ varsel: varsler[mot] }],
      },
    ]);
  });
  it.each([
    ['A', 'B'],
    ['B', 'A'],
  ] as const)('fasiten gir det samme med uttalelsene i rekkefølgen %s, %s', (...rekkefoelge) => {
    const { post, varsler, brev } = saken(mot);
    const svar = meddelt([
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
    // En annen post i samme brev er ikke en tidligere innsigelse.
    expect(svar).toEqual([
      { hjemmel: H, dag: '2026-10-06', brev: brev.event_id, post, iTide: false },
    ]);
  });
});
