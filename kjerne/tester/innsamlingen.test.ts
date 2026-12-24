/** Byggherrens innsigelse mot varselet for hele kravet når byggherren svarer flere ganger på varselet. */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { utledJournal } from '../kommandoer/skriving.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { innsigelseneFoer } from '../utledning/innsigelser.ts';
import { sakenPaaDagen } from '../utledning/rettingen.ts';
import { KJERNE } from '../versjon.ts';
import {
  type Data,
  FRISTKRAV,
  inngaarIEndringsordre,
  KLAR_OVER,
  medFristen,
  PAABEROPELSE,
  sak,
  svar,
} from './brevsak.ts';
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

/** Svaret på gjeldende fristkrav med standpunktet `iTide` etter § 33.4, med kjernens utregning. */
function svarPaaFristkravet(s: Sak, iTide: boolean, rest: Data = {}) {
  const u = s.u();
  const k = u.spor.frist.gjeldendeKrav!;
  const v = medFristen({
    frist_varsel_ok: iTide,
    spesifisert_krav_ok: true,
    vilkar_oppfylt: true,
    dager: 20,
  });
  const r = regnUtSvar(
    'frist',
    v,
    { krav: k, paaberopelse: u.spor.forhold.gjeldendeKrav },
    KJERNE.regler
  );
  const forrige = u.spor.frist.gjeldendeSvar;
  return {
    ...(forrige ? { type: 'revisjon', erstatter: forrige.id } : { type: 'brev' }),
    svar: forrige
      ? svar('frist', k.id, v, r as unknown as Data, null)
      : [svar('frist', k.id, v, r as unknown as Data, null)],
    ...rest,
  };
}

/** Innsigelsene før det siste brevet i saken, slik skrivingen leste dem. */
const foerSisteBrev = (s: Sak, spor: 'frist' | 'vederlag', sendt: string | null = null) =>
  innsigelseneFoer(sakenPaaDagen(utledJournal(s.journal.slice(0, -1), KJERNE), sendt), spor);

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

  it('et svar på varselet lagt til med en dag før svaret på kravet leses først, og et nytt svar på varselet hindres av svaret på kravet', () => {
    const { s, varsel } = medVarselet('33.4');
    s.send('TE', {
      type: 'krav',
      spor: 'frist',
      innhold: FRISTKRAV.innhold,
      utdypning: 'Fire uker.',
    });
    s.send('BH', svarPaaFristkravet(s, false));
    const dagen = utledJournal(s.journal, KJERNE).spor.frist.gjeldendeSvar!;
    expect(dagen, 'forutsetning: byggherren har svart på kravet').toBeTruthy();
    // Brev 4 er sendt 4. oktober og svaret på kravet 5. oktober.
    s.send('BH', {
      type: 'brev',
      svar: [svaretPaaVarselet('frist', varsel, false)],
      ...lagtTil('2026-10-04'),
    });
    const paaVarselet = s.journal.at(-1)!.event_id;
    expect(
      s.avvist('BH', nyttSvar(s, 'frist', varsel, true)),
      'kjeden kan ikke få et svar fra løsningen etter svaret på kravet'
    ).toBe('KRAVET_ER_BESVART');
    s.send('BH', svarPaaFristkravet(s, false));
    expect(foerSisteBrev(s, 'frist')).toEqual([
      { gjelder: varsel, hjemmel: '33.4', dokument: paaVarselet },
    ]);
  });

  it('et svar i kjeden uten virkning gir ikke opp innsigelsen; kommandoene avviser svarene etter at saken inngår i en endringsordre (MM-U43 punkt 9, OV-U144 punkt 1)', () => {
    const { s, varsel } = medVarselet('33.4');
    s.send('BH', { type: 'brev', svar: [svaretPaaVarselet('frist', varsel, false)] });
    const foerste = s.journal.at(-1)!.event_id;
    const paaberopelse = s.u().spor.forhold.gjeldendeKrav!;
    inngaarIEndringsordre(s);
    expect(
      s.avvist('BH', nyttSvar(s, 'frist', varsel, true, lagtTil('2026-10-07'))),
      'kommandoen avviser oppgivelsen lagt til'
    ).toBe('INNGAAR_I_ENDRINGSORDRE');
    // Registrert korrespondanse skrives utenfor kommandoene (`frysBrev`).
    const registrert = (erstatter: string, iTide: boolean, dato: string) => {
      const id = randomUUID();
      s.rad('BH', {
        svar: [
          {
            id,
            spor: 'frist',
            gjelder: varsel,
            erstatter,
            paaberopelse: paaberopelse.id,
            standpunkter: [
              {
                id: randomUUID(),
                art: 'rettidighet',
                gjelder: varsel,
                hjemmel: '33.4',
                i_tide: iTide,
              },
            ],
            utregning: {},
          },
        ],
        opplysninger: [{ id: randomUUID(), hva: 'sendt', dato }],
        ...SOM_BREV,
      });
      return id;
    };
    const oppgivelsen = registrert(sisteSvarPaaVarselet(s, 'frist'), true, '2026-10-07');
    expect(
      s.u().utenVirkning.map((x) => x.element),
      'forutsetning: oppgivelsen er uten virkning'
    ).toContain(oppgivelsen);
    expect(
      s.avvist('BH', {
        type: 'revisjon',
        erstatter: oppgivelsen,
        svar: svaretPaaVarselet('frist', varsel, false),
      }),
      'kommandoen avviser et svar fra løsningen som erstatter svaret uten virkning'
    ).toBe('INNGAAR_I_ENDRINGSORDRE');
    registrert(oppgivelsen, true, '2026-10-08');
    expect(
      foerSisteBrev(s, 'frist', '2026-10-08'),
      'påberopelsen står, fordi oppgivelsen er uten virkning'
    ).toEqual([{ gjelder: varsel, hjemmel: '33.4', dokument: foerste }]);
  });
});

describe('innsigelsen når svarene legges til i en annen rekkefølge enn de ble sendt (VS-U111, VS-U112)', () => {
  it.each(['33.4', '34.1.2'] as const)(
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
