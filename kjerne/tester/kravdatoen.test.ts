/**
 * Et krav om fristforlengelse eller vederlagsjustering lagt til kan ikke være oppgitt sendt før
 * datoen totalentreprenøren har oppgitt i påberopelsen (VS-U122), og påberopelsen selv heller ikke
 * (#2926: VS-U58, VS-U117, VS-U86 punkt 6). Tilbudet av kategorien leser den samme kontrollen som
 * avvisningen (G-1 i BF-49, INV-MM-1).
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { tilbudteLagtTil } from '../kommandoer/handlinger.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import {
  fastSum,
  FRISTKRAV,
  KLAR_OVER,
  PAABEROPELSE,
  sak,
  utenFelt,
  vederlagskrav,
} from './brevsak.ts';

const lagtTil = (sendt: string) => ({ sendt, ...SOM_BREV, dokumentasjon: [randomUUID()] });
const KRAVET = {
  frist: (sendt: string) => ({
    ...utenFelt(utenFelt(FRISTKRAV, 'varsel'), 'utdypning'),
    ...lagtTil(sendt),
  }),
  vederlag: (sendt: string) => ({
    ...utenFelt(vederlagskrav([fastSum('Riving', 100000)]), 'utdypning'),
    ...lagtTil(sendt),
  }),
};

/** Påberopelsen oppgir at pålegget ble mottatt 25. september 2026. */
function paaberopt() {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  return s;
}

describe('kravet lagt til mot datoen i påberopelsen (VS-U122)', () => {
  it.each(['frist', 'vederlag'] as const)(
    'kravet i %s oppgitt sendt dagen før pålegget ble mottatt, avvises med begge datoene, samme dag godtas',
    (spor) => {
      const s = paaberopt();
      expect(s.avvisning('TE', KRAVET[spor]('2026-09-24'))).toMatchObject({
        regel: 'KRAV_FOER_GRUNNLAGSDATOEN',
        melding: expect.stringMatching(
          /24\. september 2026.*pålegget ble mottatt, 25\. september 2026.*korrigerer du den/
        ),
      });
      expect(s.avvist('TE', KRAVET[spor]('2026-09-25'))).toBeNull();
    }
  );

  it.each(['frist', 'vederlag'] as const)(
    'et eldre krav i %s utenfor rekken avvises også når kravet ikke blir det første varselet',
    (spor) => {
      const s = paaberopt();
      s.send('TE', KRAVET[spor]('2026-09-28'));
      expect(s.avvist('TE', KRAVET[spor]('2026-09-24'))).toBe('KRAV_FOER_GRUNNLAGSDATOEN');
      expect(s.avvist('TE', KRAVET[spor]('2026-09-26')), 'kontrollsak').toBeNull();
    }
  );

  it('kravet kontrolleres mot datoen etter korrigeringen av påberopelsen (MM-U59 punkt 10)', () => {
    const s = paaberopt();
    s.send('TE', {
      type: 'korrigering',
      gjelder: s.u().datoopplysninger.at(-1)!.id,
      paalegg_mottatt: '2026-09-20',
    });
    expect(s.avvist('TE', KRAVET.frist('2026-09-24'))).toBeNull();
  });

  it('en korrigering til en dato etter et krav som ikke er et varsel, avvises, samme dag godtas (svaret 13.12 i #2764)', () => {
    const s = sak();
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: { ...PAABEROPELSE.innhold, paalegg_mottatt: '2026-09-20' },
    });
    s.send('TE', KRAVET.vederlag('2026-09-22'));
    const korrigering = (dato: string) => ({
      type: 'korrigering',
      gjelder: s.u().datoopplysninger.at(-1)!.id,
      paalegg_mottatt: dato,
    });
    expect(s.avvisning('TE', korrigering('2026-09-29'))).toMatchObject({
      regel: 'KRAV_FOER_GRUNNLAGSDATOEN',
      melding: expect.stringMatching(
        /29\. september 2026.*kravet om vederlagsjustering ble sendt 22\. september 2026/
      ),
    });
    expect(s.avvist('TE', korrigering('2026-09-22'))).toBeNull();
  });

  it('i underkategorien endringsordre er det ingen dato, og kravet kontrolleres ikke (VS-U86)', () => {
    const s = sak();
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: { hovedkategori: 'endring', underkategori: 'endringsordre', endringsordre: 'EO 12' },
    });
    expect(s.avvist('TE', KRAVET.vederlag('2020-01-01'))).toBeNull();
  });

  it('kravene i alle sporene tilbys ikke før datoen i påberopelsen (G-1 i BF-49, VS-U122, #2926)', () => {
    const s = paaberopt();
    const noeklene = (sendt: string) =>
      tilbudteLagtTil(s.u(), 'TE', sendt, 'TE', KJERNE.regler).map((h) => h.noekkel);
    const foer = noeklene('2026-09-24');
    expect(foer).not.toContain('krav:frist');
    expect(foer).not.toContain('krav:vederlag');
    expect(foer, '#2926').not.toContain('krav:forhold');
    expect(noeklene('2026-09-25')).toEqual(
      expect.arrayContaining(['krav:forhold', 'krav:frist', 'krav:vederlag'])
    );
  });
});

describe('påberopelsen lagt til mot datoen den selv oppgir (#2926, VS-U58, VS-U117)', () => {
  const paaberopelsen = (sendt: string) => ({
    ...utenFelt(PAABEROPELSE, 'utdypning'),
    ...lagtTil(sendt),
  });

  it('den første påberopelsen oppgitt sendt dagen før pålegget ble mottatt, avvises med begge datoene, samme dag godtas', () => {
    const s = sak();
    expect(s.avvisning('TE', paaberopelsen('2026-09-24'))).toMatchObject({
      regel: 'OPPLYSNINGEN_ETTER_BREVET',
      melding: expect.stringMatching(
        /24\. september 2026.*pålegget ble mottatt, 25\. september 2026/
      ),
    });
    expect(s.avvist('TE', paaberopelsen('2026-09-25'))).toBeNull();
  });

  it('en nyere versjon av påberopelsen lagt til avvises før datoen etter korrigeringen, og påberopelsen tilbys ikke den dagen', () => {
    const svikt = {
      ...paaberopelsen('2026-09-25'),
      innhold: { hovedkategori: 'svikt', underkategori: 'grunnforhold', ...KLAR_OVER },
    };
    const s = sak();
    s.send('TE', svikt);
    s.send('TE', {
      type: 'korrigering',
      gjelder: s.u().datoopplysninger.at(-1)!.id,
      klar_over_forholdet: '2026-09-28',
    });
    const nyere = (sendt: string) => ({
      ...svikt,
      ...lagtTil(sendt),
      innhold: { ...svikt.innhold, klar_over_forholdet: '2026-09-28' },
    });
    expect(s.avvist('TE', nyere('2026-09-27'))).toBe('OPPLYSNINGEN_ETTER_BREVET');
    expect(s.avvist('TE', nyere('2026-09-28')), 'kontrollsak').toBeNull();
    const noeklene = (sendt: string) =>
      tilbudteLagtTil(s.u(), 'TE', sendt, 'TE', KJERNE.regler).map((h) => h.noekkel);
    expect(noeklene('2026-09-27')).not.toContain('krav:forhold');
    expect(noeklene('2026-09-28')).toContain('krav:forhold');
  });
});
