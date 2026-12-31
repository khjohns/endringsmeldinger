/** VS-U167 og VS-U170. En påberopelse uten valgt varsel har ingen varseldato. */
import { expect, it } from 'vitest';
import { utled } from '../sakstyper/register.ts';
import { KJERNE } from '../versjon.ts';
import { tidligereInnsigelser } from '../utledning/innsigelser.ts';
import { datoeneVedVarselet } from '../utledning/varselsdatoene.ts';
import { varseletFoerBrevet } from '../utledning/varslene.ts';
import { PAABEROPELSE } from './brevsak.ts';
import { forhold, svikt, tekst } from './omleggingsforloep.ts';

it('uten varsel kan byggherren gi opp innsigelsen ved neste sviktversjon og senere fremsette den på nytt', () => {
  const s = svikt();
  const avslag = {
    resultat: 'avslaatt',
    grunnlag_varslet_i_tide: false,
    mener_om_varselet: 'mangler',
  };
  const foerste = forhold(s, avslag);
  s.send('TE', {
    ...PAABEROPELSE,
    innhold: {
      hovedkategori: 'svikt',
      underkategori: 'medvirkning',
      klar_over_forholdet: '2026-10-01',
    },
    utdypning: 'Tegningene er fortsatt ikke levert.',
  });
  const u = s.u();
  expect(varseletFoerBrevet(u, '32.2')).toBeUndefined();
  expect(datoeneVedVarselet(u, '32.2').varselet).toBeNull();
  expect(tidligereInnsigelser(u, 'forhold')).toMatchObject([
    { dokument: foerste.event_id, motBrevet: null, annetVarsel: null },
  ]);
  const oppgitt = forhold(s, { resultat: 'avslaatt' });
  expect(tekst(oppgitt)).toContain('gir opp innsigelsen');
  const etter = s.u();
  expect(tidligereInnsigelser(etter, 'forhold')).toEqual([]);
  expect(utled(etter.journal, KJERNE.regler).journal).toEqual(etter.journal);
  const nytt = forhold(s, avslag);
  const lest = s.u();
  expect(lest.begrensninger).toEqual([]);
  const g = lest.spor.forhold.gjeldendeSvar!;
  expect(lest.varsleneVedSvaret[g.id]).toEqual([]);
  expect(g).toMatchObject({
    godkjenner: { resultat: 'avslaatt' },
    innsigelser: [{ mot_varslene: 'uten_varsel', foerst_gitt: [{ hendelse: nytt.event_id }] }],
  });
});
