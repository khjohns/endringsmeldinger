/** Tekstene om varselet etter punkt 32.2 holder for alle svarene byggherren kan gi (VS-U146 punkt 11 og 14). */
import { describe, expect, it } from 'vitest';
import { FORHOLDET, KORRESPONDANSEN, VARSELBYTTE } from '../tekster';
import { standpunktlisten } from '../tekster/standpunktliste';
import type { Brevref } from '../lesing';

const brev = { nummer: 3, registrert: '2026-10-12T10:00:00Z' } as unknown as Brevref;

describe('innsigelsen mot varselet, også når byggherren mener at det mangler', () => {
  it('står i oversikten uten å si at varselet kom for sent', () => {
    const rader = standpunktlisten(
      { grunner: [{ grunn: 'prekludert', brev }], standpunkter: [] } as never,
      []
    );
    expect(rader[0]!.standpunkt).toBe('Innsigelse mot varselet');
    expect(JSON.stringify(rader)).not.toMatch(/for sent/);
  });

  it('er vilkåret for svaret på kravet', () => {
    expect(FORHOLDET.gjelderHvis(['prekludert'])).toMatch(
      /^Gjelder hvis innsigelsen mot varselet etter punkt\s32\.2 ikke fører frem\.$/
    );
    expect(FORHOLDET.gjelderHvis(['avslaatt'])).toBe(
      'Gjelder hvis forholdet gir grunnlag for kravet.'
    );
  });
});

describe('varselet i et dokument kan rettes og byttes (VS-U146 punkt 11)', () => {
  it('hjelpen ved datoen sier ikke at den settes én gang', () => {
    expect(KORRESPONDANSEN.datoHjelp('varsel')).not.toMatch(/én gang/);
  });

  it('kvitteringen sier hvor det nye varselet står, og ikke at påberopelsen bare bygger på det', () => {
    const teksten = VARSELBYTTE.kvittering([{ brev, dato: '2026-10-05' }]);
    expect(teksten).toMatch(/Det nye varselet står i /);
    expect(teksten).not.toMatch(/bygger nå på/);
  });
});
