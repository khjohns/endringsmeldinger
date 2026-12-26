/** Byggherrens innsigelse mot varselet for hele kravet når byggherren svarer flere ganger på varselet. */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { utledJournal } from '../kommandoer/skriving.ts';
import { innsigelseneFoer } from '../utledning/innsigelser.ts';
import { KJERNE } from '../versjon.ts';
import { type Data, KLAR_OVER, PAABEROPELSE, sak, svar } from './brevsak.ts';
import { SOM_BREV } from './brevet.ts';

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

const lagtTil = (sendt: string) => ({ sendt, ...SOM_BREV, dokumentasjon: [randomUUID()] });

/** Innsigelsene før det siste brevet i saken, slik skrivingen leste dem. */
const foerSisteBrev = (s: Sak, spor: 'frist' | 'vederlag', sendt: string | null = null) =>
  innsigelseneFoer(utledJournal(s.journal.slice(0, -1), KJERNE), spor);

describe('innsigelsen i flere svar på det samme varselet (#2750)', () => {
  it.each(['33.4', '34.1.2'] as const)(
    'påberopelse, oppgivelse og ny påberopelse mot varselet etter punkt %s: det fjerde svaret leser den nye påberopelsen',
    (hjemmel) => {
      const { s, spor, varsel } = medVarselet(hjemmel);
      s.send('BH', { type: 'brev', svar: [svaretPaaVarselet(spor, varsel, false)] });
      s.send('BH', nyttSvar(s, spor, varsel, true));
      s.send('BH', nyttSvar(s, spor, varsel, false));
      const tredje = s.journal.at(-1)!.event_id;
      s.send('BH', nyttSvar(s, spor, varsel, true));
      expect(foerSisteBrev(s, spor)).toEqual([{ gjelder: varsel, hjemmel, dokument: tredje }]);
    }
  );
});

describe('innsigelsen når svarene legges til i en annen rekkefølge enn de ble sendt (VS-U111, VS-U112)', () => {
  it.each(['34.1.2'] as const)(
    'VS-U111: et nytt svar lagt til med en dag før svaret det erstatter, etter punkt %s: brevet viser til innsigelsen i brevet sendt først',
    (hjemmel) => {
      const { s, spor, varsel } = medVarselet(hjemmel);
      // Varselet er sendt 3. oktober, og det første svaret 4. oktober.
      s.send('BH', { type: 'brev', svar: [svaretPaaVarselet(spor, varsel, false)] });
      s.send('BH', nyttSvar(s, spor, varsel, false, lagtTil('2026-10-03')));
      const lagtTilFoer = s.journal.at(-1)!.event_id;
      s.send('BH', nyttSvar(s, spor, varsel, true));
      expect(foerSisteBrev(s, spor).map((x) => x.dokument)).toEqual([lagtTilFoer]);
    }
  );

  it('VS-U112: et nytt svar lagt til samme dag med «i tide» etter punkt 34.1.2 gir ikke opp innsigelsen, og det nye brevet gir den opp uttrykkelig', () => {
    const { s, spor, varsel } = medVarselet('34.1.2');
    s.send('BH', { type: 'brev', svar: [svaretPaaVarselet(spor, varsel, false)] });
    const foerste = s.journal.at(-1)!.event_id;
    s.send('BH', nyttSvar(s, spor, varsel, true, lagtTil('2026-10-04')));
    s.send('BH', nyttSvar(s, spor, varsel, true));
    expect(foerSisteBrev(s, spor).map((x) => x.dokument)).toEqual([foerste]);
  });
  it('VS-U112: etter et svar lagt til og en oppgivelse fra løsningen samme dag etter punkt 34.1.2, viser en ny påberopelse dagen etter til innsigelsen i brevet lagt til (Codex-reviewet)', () => {
    const { s, spor, varsel } = medVarselet('34.1.2');
    // Svaret lagt til og oppgivelsen fra løsningen er begge sendt 4. oktober.
    s.send(
      'BH',
      { type: 'brev', svar: [svaretPaaVarselet(spor, varsel, false)], ...lagtTil('2026-10-04') },
      true
    );
    const lagtTilSammeDag = s.journal.at(-1)!.event_id;
    s.send('BH', nyttSvar(s, spor, varsel, true));
    s.send('BH', nyttSvar(s, spor, varsel, false));
    expect(foerSisteBrev(s, spor).map((x) => x.dokument)).toEqual([lagtTilSammeDag]);
  });
});
