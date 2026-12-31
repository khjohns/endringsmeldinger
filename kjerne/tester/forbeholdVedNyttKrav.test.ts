/** GR-U34 nr. 12 og 14, VS-U168. Brevet beholder kilden selv når vilkåret endres. */
import { expect, it } from 'vitest';
import { brevtekstI } from '../format/leser.ts';
import { gjengi } from '../frosset/brevtekst.ts';
import { utledJournal } from '../kommandoer/skriving.ts';
import { betingelsenFraForholdet } from '../utledning/gjeldende.ts';
import { KJERNE } from '../versjon.ts';
import {
  FRIST_FULLT,
  FRISTKRAV,
  PAABEROPELSE,
  svar,
  vederlagskrav,
  vederlagssvar,
} from './brevsak.ts';
import { DELVIS, FAST, forhold, godta, paaberopt, tekst } from './omleggingsforloep.ts';

it.each([true, false])(
  'begge kravsvar følger svaret på neste påberopelse, godtatt 32.2 = %s',
  (godtatt) => {
    const s = paaberopt();
    forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: false });
    const foerste = s.u().spor.forhold.gjeldendeSvar!.id;
    if (godtatt) godta(s, 'forhold');
    s.send('TE', vederlagskrav([FAST]));
    s.send('TE', FRISTKRAV);
    const brev = s.send('BH', {
      type: 'brev',
      svar: [vederlagssvar(s, { P1: DELVIS }), svar('frist', s.krav('frist'), ...FRIST_FULLT)],
    });
    expect(tekst(brev)).toMatch(
      godtatt
        ? /Byggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravene\./
        : /innsigelsen.*32\.2.*ikke fører frem/
    );
    const sendt = structuredClone(s.journal);
    function kontroller(grunner: string[], betingelse?: string) {
      const u = utledJournal(structuredClone(s.journal), KJERNE);
      expect(u.begrensninger).toEqual([]);
      for (const spor of ['vederlag', 'frist'] as const) {
        const kravsvar = u.spor[spor].gjeldendeSvar!;
        expect(kravsvar.dokument).toBe(brev.event_id);
        expect(u.svar[kravsvar.id].forholdssvaret).toBe(godtatt ? null : foerste);
        expect(u.spor[spor].subsidiaer).toEqual(grunner);
        expect(betingelsenFraForholdet(u, spor)).toBe(betingelse);
      }
      expect(s.journal.slice(0, sendt.length)).toEqual(sendt);
    }
    kontroller(godtatt ? [] : ['prekludert'], godtatt ? 'ubesvart' : 'avvist');
    s.send('TE', { ...PAABEROPELSE, utdypning: 'Pålegget står også i byggemøtereferatet.' });
    kontroller(godtatt ? [] : ['prekludert'], godtatt ? 'ubesvart' : 'avvist');
    forhold(s, { resultat: 'avslaatt', grunnlag_varslet_i_tide: true });
    kontroller(['avslaatt'], 'avvist');
    forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
    kontroller([]);
  }
);

it.each([false, true])(
  'fritekst om et tidligere svar etter 32.2, godtatt = %s (VS-U168, GR-U47)',
  (godtatt) => {
    const s = paaberopt();
    forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: false });
    if (godtatt) godta(s, 'forhold');
    s.send('TE', FRISTKRAV);
    const fritekst = 'Vi viser til e-posten 4. oktober.';
    const rad = s.send('BH', {
      type: 'brev',
      svar: [svar('frist', s.krav('frist'), ...FRIST_FULLT, fritekst)],
    });
    expect(gjengi(brevtekstI(rad)!)).toContain(fritekst);
    expect(tekst(rad)).toMatch(
      godtatt
        ? /Byggherrens svar nedenfor gjelder bare dersom forholdet gir grunnlag for kravet\./
        : /innsigelsen.*32\.2.*ikke fører frem/
    );
    expect(s.u().begrensninger).toEqual([]);
    expect(betingelsenFraForholdet(s.u(), 'frist')).toBe(godtatt ? 'ubesvart' : 'avvist');
  }
);
