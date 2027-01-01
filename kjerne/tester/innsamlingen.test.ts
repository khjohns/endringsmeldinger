/** Byggherrens innsigelse mot varselet for hele kravet når byggherren svarer flere ganger på varselet. */

import { describe, expect, it } from 'vitest';
import { utledJournal } from '../kommandoer/skriving.ts';
import { tidligereSvar } from '../utledning/innsigelser.ts';
import { KJERNE } from '../versjon.ts';
import { type Data, KLAR_OVER, PAABEROPELSE, sak, svar } from './brevsak.ts';

type Sak = ReturnType<typeof sak>;

/** Forholdet i brev 1, svikt når varselet etter § 34.1.2 skal kreves, og varselet i brev 2. */
function medVarselet(hjemmel: '33.4' | '34.1.2') {
  const s = sak();
  s.send(
    'TE',
    hjemmel === '34.1.2'
      ? {
          ...PAABEROPELSE,
          innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
        }
      : PAABEROPELSE
  );
  s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel }] });
  const spor = hjemmel === '33.4' ? 'frist' : 'vederlag';
  return { s, spor, varsel: s.u().spor[spor].varsler[hjemmel]!.id } as const;
}

const svaretPaaVarselet = (spor: 'frist' | 'vederlag', varsel: string, iTide: boolean) =>
  svar(spor, varsel, { varslet_i_tide: iTide }, {}, null);

const sisteSvarPaaVarselet = (s: Sak, spor: 'frist' | 'vederlag') =>
  s.u().spor[spor].svarPaaVarsler.at(-1)!.id;

/** Et nytt svar på varselet, som erstatter det forrige. `rest` gjør det til et brev lagt til. */
const nyttSvar = (
  s: Sak,
  spor: 'frist' | 'vederlag',
  varsel: string,
  iTide: boolean,
  rest: Data = {}
) => ({
  type: 'revisjon',
  erstatter: sisteSvarPaaVarselet(s, spor),
  svar: svaretPaaVarselet(spor, varsel, iTide),
  ...rest,
});

/** Innsigelsene før det siste brevet i saken, slik skrivingen leste dem. */
const foerSisteBrev = (s: Sak, spor: 'frist' | 'vederlag') =>
  tidligereSvar(utledJournal(s.journal.slice(0, -1), KJERNE)).filter((x) => x.svar.spor === spor);

describe('innsigelsen i flere svar på det samme varselet (#2750)', () => {
  it.each(['33.4', '34.1.2'] as const)(
    'punkt %s: tre ulike svar på samme varsel er meddelt før det fjerde svaret',
    (hjemmel) => {
      const { s, spor, varsel } = medVarselet(hjemmel);
      s.send('BH', { type: 'brev', svar: [svaretPaaVarselet(spor, varsel, false)] });
      s.send('BH', nyttSvar(s, spor, varsel, true));
      s.send('BH', nyttSvar(s, spor, varsel, false));
      const tredje = s.journal.at(-1)!.event_id;
      s.send('BH', nyttSvar(s, spor, varsel, true));
      expect(foerSisteBrev(s, spor)).toMatchObject([
        { standpunkt: { hjemmel, iTide: false } },
        { standpunkt: { hjemmel, iTide: true } },
        { svar: { gjelder: varsel }, standpunkt: { hjemmel, iTide: false }, dokument: tredje },
      ]);
    }
  );
});
