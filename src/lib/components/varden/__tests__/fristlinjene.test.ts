import { expect, it } from 'vitest';
import { FRISTKRAV } from '#kjerne/tester/brevsak.ts';
import { paaberopt } from '#kjerne/tester/omleggingsforloep.ts';
import { brevene } from '../lesing';
import { varsellinjeneIFristen } from '../varsellinjene';

it.each([false, true])(
  'tidslinjen viser det første varselet og senere varsler, også når TE varsler i kravet (%s)',
  (nytt) => {
    const s = paaberopt();
    const varsel = () => s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    const foer = varsel();
    const k = s.send('TE', {
      ...FRISTKRAV,
      innhold: { ...FRISTKRAV.innhold, ...(nytt ? { viser_til: [{ kravet: true }] } : {}) },
    });
    const etter = varsel();
    const u = s.u();
    const linjer = varsellinjeneIFristen(u, brevene(u));
    const ventet = [foer.event_id, ...(nytt ? [k.event_id] : []), etter.event_id];
    expect(linjer.map((l) => l.brev.id).sort()).toEqual(ventet.sort());
    expect(linjer.filter((l) => l.gitt === 'kravet').map((l) => l.id)).toEqual(
      nytt ? [s.krav('frist')] : []
    );
  }
);
