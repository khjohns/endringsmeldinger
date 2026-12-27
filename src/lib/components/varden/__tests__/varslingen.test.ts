/**
 * Kommandoen og det som mangler i «Bare varsle» for vederlaget (BF-37). Forventningene viser til
 * U-punktene i bestillingen `docs/domenetabell/brukerforlop/BF-37.md`, VS-U87 og U-1 og U-6 i
 * BF-48. Kjernen avviser det samme; her prøves at skjemaet sender det TE fyller ut.
 */

import { describe, expect, it } from 'vitest';
import { kunnskapsdatoEtterBrevet as etterBrevetIKjernen } from '#kjerne/kommandoer/nyttelast.ts';
import {
  handlingsnoekkel,
  hjemlerForRaden,
  manglerIVarslingen,
  nyVarselrad,
  startvarsling,
  tilbudteHjemler,
  varslingen,
  type Varslingsvalg,
} from '../vederlagsvarsel';
import { kunnskapsdatoEtterBrevetIRaden } from '../varselrader';

const navnet = () => 'Varselet';
const ALLE = ['34.4', '34.3.3', '34.1.2', '34.1.3'] as const;
/** Kjernens predikat i lesepunktet, som `Vederlagsvarsel.svelte` sender den inn som. */
const etterBrevet = ((k: unknown, d: string) =>
  etterBrevetIKjernen(k as never, d) !== null) as never;
/** Et varsel etter punkt 34.1.3 sier hvilke utgifter det gjelder (VS-U146 punkt 8). */
const UTGIFTENE = { utgifter: 'produktivitet', gjelder: 'Betongarbeid i akse 4–6' } as const;
const brev = (): Varslingsvalg => {
  const v = startvarsling('34.4');
  v.rader[0]!.arbeid = 'Ekstra graving i grøften ved kum 4';
  const r = nyVarselrad(v, '34.4');
  r.arbeid = '  Omlegging av fjernvarmerør  ';
  v.rader.push(r, { ...nyVarselrad(v, '34.1.3'), ...UTGIFTENE });
  return v;
};

describe('kommandoen for varslene (BF-37)', () => {
  it('sender ett varsel per rad, med arbeidet etter punkt 34.4 og uten tom dato (U-2, VS-U87 punkt 27)', () => {
    expect(varslingen(brev())).toEqual({
      type: 'send_varsel',
      varsler: [
        { hjemmel: '34.4', arbeid: 'Ekstra graving i grøften ved kum 4' },
        { hjemmel: '34.4', arbeid: 'Omlegging av fjernvarmerør' },
        { hjemmel: '34.1.3', ...UTGIFTENE },
      ],
    });
  });

  it('datoen etter punkt 34.1.3 følger bare det varselet (U-1 i BF-48, VS-U146 punkt 17)', () => {
    const v = startvarsling('34.1.3');
    Object.assign(v.rader[0]!, UTGIFTENE, { klarOver: '2026-10-10' });
    v.rader.push({ ...nyVarselrad(v, '34.1.2'), klarOver: '2026-10-11' });
    expect(varslingen(v).varsler).toEqual([
      { hjemmel: '34.1.3', klar_over_utgiftene: '2026-10-10', ...UTGIFTENE },
      { hjemmel: '34.1.2' },
    ]);
  });
});

describe('det som mangler (BF-37)', () => {
  it('et varsel etter punkt 34.3.3 eller 34.4 må ha beskrivelsen (U-3, VS-U96 punkt 27, VS-U105)', () => {
    const v = startvarsling('34.3.3');
    expect(manglerIVarslingen(v, 'x', navnet, '2026-11-26', ALLE, etterBrevet)).toEqual([
      {
        felt: 'x-arbeid-varsel-1',
        post: 'varsel-1',
        tekst: 'Varselet: Mangler hva justeringen gjelder',
        ved: 'Mangler hva justeringen gjelder',
      },
    ]);
    v.rader[0]!.arbeid = 'Bratt skråning';
    expect(manglerIVarslingen(v, 'x', navnet, '2026-11-26', ALLE, etterBrevet)).toEqual([]);
  });

  it('et varsel etter punkt 34.1.3 må si hvilke utgifter det gjelder (VS-U146 punkt 8)', () => {
    const v = startvarsling('34.1.3');
    const feltene = () =>
      manglerIVarslingen(v, 'x', navnet, '2026-11-26', ALLE, etterBrevet).map((m) => m.felt);
    expect(feltene()).toEqual(['x-utgifter-varsel-1', 'x-gjelder-varsel-1']);
    Object.assign(v.rader[0]!, UTGIFTENE);
    expect(feltene()).toEqual([]);
  });

  it('et brev uten varsler sendes ikke («Ugyldig valg og avbrudd» i BF-37)', () => {
    const v = startvarsling('34.4');
    v.rader = [];
    expect(
      manglerIVarslingen(v, 'x', navnet, '2026-11-26', ALLE, etterBrevet).map((m) => m.felt)
    ).toEqual(['x-legg-til']);
  });

  it('en dato etter punkt 34.1.3 etter datoen brevet sendes, stoppes ved feltet, og samme dag går (U-6 i BF-48, VS-U83)', () => {
    const v = startvarsling('34.1.3');
    Object.assign(v.rader[0]!, UTGIFTENE, { klarOver: '2026-11-27' });
    expect(
      manglerIVarslingen(v, 'x', navnet, '2026-11-26', ALLE, etterBrevet).map((m) => m.felt)
    ).toEqual(['x-klar-over-varsel-1']);
    v.rader[0]!.klarOver = '2026-11-26';
    expect(manglerIVarslingen(v, 'x', navnet, '2026-11-26', ALLE, etterBrevet)).toEqual([]);
  });

  it('kunnskapsdatoen etter punkt 34.1.3 leses av kjernens predikat, med samme dag og dagen etter som ved sendingen (VS-U83, #2821)', () => {
    const v = startvarsling('34.1.3');
    const rad = v.rader[0]!;
    rad.klarOver = '2026-11-26';
    expect(kunnskapsdatoEtterBrevetIRaden(rad, '2026-11-26', etterBrevet)).toBe(false);
    rad.klarOver = '2026-11-27';
    expect(kunnskapsdatoEtterBrevetIRaden(rad, '2026-11-26', etterBrevet)).toBe(true);
  });
});

describe('bestemmelsene skjemaet tilbyr (D-2 i BF-37)', () => {
  const handlinger = ['sende_varsel:vederlag', 'sende_varsel:34.4'];

  it('følger handlingene kjernen tilbyr', () => {
    expect(handlingsnoekkel('34.1.2')).toBe('sende_varsel:vederlag');
    expect(tilbudteHjemler(handlinger)).toEqual(['34.4', '34.1.2']);
  });

  it('varselet etter punkt 34.1.3 kan stå i flere rader, for hver type utgifter (VS-U146 punkt 8)', () => {
    const v = startvarsling('34.1.3');
    expect(hjemlerForRaden(v, null, ['34.1.3', '34.1.2'])).toEqual(['34.1.3', '34.1.2']);
  });

  it('varselet etter punkt 34.1.2 står i én rad, og varselet etter punkt 34.4 i flere (SK-12, VS-U87 punkt 27)', () => {
    const v = startvarsling('34.1.2');
    const andre = nyVarselrad(v, '34.4');
    v.rader.push(andre);
    expect(hjemlerForRaden(v, andre, ['34.4', '34.1.2'])).toEqual(['34.4']);
    expect(hjemlerForRaden(v, v.rader[0]!, ['34.4', '34.1.2'])).toEqual(['34.4', '34.1.2']);
    expect(hjemlerForRaden(v, null, ['34.4', '34.1.2'])).toEqual(['34.4']);
  });
});

describe('et varsel kjernen ikke tilbyr nå (D-2 i BF-37)', () => {
  it('står i raden med bestemmelsen og stoppes ved feltet', () => {
    const v = startvarsling('34.1.2');
    expect(hjemlerForRaden(v, v.rader[0]!, ['34.4'])).toEqual(['34.4', '34.1.2']);
    expect(manglerIVarslingen(v, 'x', navnet, '2026-11-26', ['34.4'], etterBrevet)).toEqual([
      expect.objectContaining({ felt: 'x-hjemmel-varsel-1', post: 'varsel-1' }),
    ]);
  });
});
