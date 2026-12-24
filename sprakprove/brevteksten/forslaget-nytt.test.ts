/** Oppdatert påberopelse etter en endringsordre: dagens svar på fristkravet ved siden av forslaget (#3486). */
import { expect, it } from 'vitest';
import { FRIST_FULLT, PAABEROPELSE, sakMedKrav } from '../../kjerne/tester/brevsak.ts';
import { brev, paaForholdet, paaKravet, proev, skrivUt } from './oppsett.ts';
import { brevet, vilkaaret, type Rad } from './forslaget.ts';

it('forslaget tar forbehold om en oppdatert påberopelse byggherren ikke har svart på', () => {
  const s = sakMedKrav();
  s.send('BH', brev(paaForholdet(s, 'godkjent', true)));
  s.send('TE', PAABEROPELSE);
  const journal = s.journal as unknown as Rad[];
  expect(vilkaaret(journal)).toBe('forholdet');
  skrivUt('forslaget', brevet(journal, 10).join('\n'));
  skrivUt('i dag', proev(s, 'BH', brev(paaKravet(s, 'frist', { ...FRIST_FULLT[0], dager: 10 }))));
});
