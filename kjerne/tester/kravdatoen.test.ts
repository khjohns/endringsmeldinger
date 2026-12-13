/**
 * Et krav om fristforlengelse eller vederlagsjustering lagt til kan ikke være oppgitt sendt før
 * datoen totalentreprenøren har oppgitt i påberopelsen (VS-U122). Tilbudet av kategorien leser den
 * samme kontrollen som avvisningen (G-1 i BF-49, INV-MM-1).
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { tilbudteLagtTil } from '../kommandoer/handlinger.ts';
import { KJERNE } from '../versjon.ts';
import { SOM_BREV } from './brevet.ts';
import { fastSum, FRISTKRAV, PAABEROPELSE, sak, utenFelt, vederlagskrav } from './brevsak.ts';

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

  it('i underkategorien endringsordre er det ingen dato, og kravet kontrolleres ikke (VS-U86)', () => {
    const s = sak();
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: { hovedkategori: 'endring', underkategori: 'endringsordre', endringsordre: 'EO 12' },
    });
    expect(s.avvist('TE', KRAVET.vederlag('2020-01-01'))).toBeNull();
  });

  it('kravene i fristen og vederlaget tilbys ikke før datoen i påberopelsen, påberopelsen gjør det (G-1 i BF-49)', () => {
    const s = paaberopt();
    const noeklene = (sendt: string) =>
      tilbudteLagtTil(s.u(), 'TE', sendt, 'TE', KJERNE.regler).map((h) => h.noekkel);
    const foer = noeklene('2026-09-24');
    expect(foer).not.toContain('krav:frist');
    expect(foer).not.toContain('krav:vederlag');
    expect(foer).toContain('krav:forhold');
    expect(noeklene('2026-09-25')).toEqual(expect.arrayContaining(['krav:frist', 'krav:vederlag']));
  });
});
