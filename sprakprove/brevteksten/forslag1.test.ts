/** Forløpene der forslag 1 i #3462 gir et dårligere brev enn i dag. Skriver brevene til fila i `UT`. */
import { it } from 'vitest';
import {
  FRIST_FULLT,
  KLAR_OVER,
  PAABEROPELSE,
  sakMedKrav,
  sak,
} from '../../kjerne/tester/brevsak.ts';
import { aksept, brev, paaForholdet, paaKravet, proev, skrivUt as p } from './oppsett.ts';
it('godkjent forhold uten innsigelse, så svar og aksept', () => {
  const s = sakMedKrav();
  s.send('BH', brev(paaForholdet(s, 'godkjent', true)));
  p('svar', proev(s, 'BH', brev(paaKravet(s, 'frist', { ...FRIST_FULLT[0], dager: 10 }))));
  p('aksept', proev(s, 'TE', aksept(s, 'frist')));
});
it('forholdet avslått med innsigelse i et tidligere brev', () => {
  const s = sakMedKrav();
  s.send('BH', brev(paaForholdet(s, 'avslaatt', false)));
  p('svar', proev(s, 'BH', brev(paaKravet(s, 'frist', { ...FRIST_FULLT[0], dager: 10 }))));
  p('aksept', proev(s, 'TE', aksept(s, 'frist')));
});
it('varselet om enhetspriser er også varselet etter 34.1.2', () => {
  const s = sak();
  s.send('TE', {
    ...PAABEROPELSE,
    innhold: { hovedkategori: 'svikt', underkategori: 'grunnforhold', ...KLAR_OVER },
  });
  p(
    'varsel',
    proev(s, 'TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.3.3', arbeid: 'Peling' }] })
  );
});
