import { it } from 'vitest';
import {
  justert,
  PAABEROPELSE,
  sak,
  vederlagskrav,
  fastSum,
  type Data,
} from '../../kjerne/tester/brevsak.ts';
import { aksept, brev, dager, lagtTil, paaForholdet, proev, skrivUt as p } from './oppsett.ts';
const vis = (navn: string, f: () => void) =>
  it(navn, () => {
    try {
      f();
    } catch (e) {
      p(navn + ' KASTET', String(e).slice(0, 600));
    }
  });
const V = (dag: number, h: Data) => lagtTil({ type: 'varsel', varsler: [h] }, dag);
vis('E1 to varsler om enhetspriser, kravposten uten valg', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  dager(s, 5);
  p('E1 v1', proev(s, 'TE', V(3, { hjemmel: '34.3.3', arbeid: 'Peling' })));
  p('E1 v2', proev(s, 'TE', V(5, { hjemmel: '34.3.3', arbeid: 'Sprengning' })));
  p('E1 krav', proev(s, 'TE', vederlagskrav([justert('Sprengning av grøft')])));
});
vis('E2 34.1.2 naar det foerste legges til sist', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  dager(s, 5);
  p('E2 v2', proev(s, 'TE', V(5, { hjemmel: '34.1.2' })));
  p('E2 v1', proev(s, 'TE', V(3, { hjemmel: '34.1.2' })));
  p('E2 v3', proev(s, 'TE', V(3, { hjemmel: '34.3.3', arbeid: 'Peling' })));
  p('E2 varsler', s.u().spor.vederlag.varsler);
  p('E2 krav', proev(s, 'TE', vederlagskrav([fastSum('Peling', 10000)])));
});
vis('E3 dette er ogsaa et varsel', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  p(
    'E3 v1',
    proev(s, 'TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.3.3', arbeid: 'Peling' }] })
  );
  p(
    'E3 v2',
    proev(s, 'TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.3.3', arbeid: 'Sprengning' }] })
  );
  s.send('BH', brev(paaForholdet(s, 'avslaatt')));
  s.send('TE', aksept(s, 'forhold'));
  s.send('TE', PAABEROPELSE);
  p(
    'E3 v3 etter ny paaberopelse',
    proev(s, 'TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.3.3', arbeid: 'Graving' }] })
  );
  p('E3 krav', proev(s, 'TE', vederlagskrav([justert('Graving')])));
});
