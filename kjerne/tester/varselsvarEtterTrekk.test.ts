import { expect, it } from 'vitest';
import { svar } from './brevsak.ts';
import { kravet, medVarsler, svaretPaaVarselet, TREKKET } from './innsigelsessak.ts';

it('trekket åpner for svar på varselet og et nytt krav sperrer for revisjon til det trekkes (VS-U146 punkt 16)', () => {
  const { s, varsler } = medVarsler('34.4');
  const varsel = varsler[0]!;
  const krav = kravet('34.4', [{ varsel }]);
  const brev = svaretPaaVarselet('34.4', varsel, 'for sent');
  s.send('TE', krav);
  expect(s.avvist('BH', brev)).toBe('KRAVET_BYGGER_PAA_VARSELET');
  s.send('TE', TREKKET);
  expect(s.avvisning('BH', brev)).toBeNull();
  s.send('BH', brev);
  const foerste = s.u().spor.vederlag.svarPaaVarsler.at(-1)!;
  expect(foerste.gjelder).toBe(varsel);

  const revisjon = {
    type: 'revisjon',
    erstatter: foerste.id,
    svar: svar('vederlag', varsel, { varslet_i_tide: false }, {}, null),
  };
  s.send('TE', krav);
  expect(s.avvist('BH', revisjon)).toBe('KRAVET_BYGGER_PAA_VARSELET');
  s.send('TE', TREKKET);
  expect(s.avvisning('BH', revisjon)).toBeNull();
  s.send('BH', revisjon);
  expect(s.u().spor.vederlag.svarPaaVarsler.at(-1)).toMatchObject({
    gjelder: varsel,
    erstatter: foerste.id,
  });
});
