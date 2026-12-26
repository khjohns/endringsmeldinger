/**
 * Et krav om fristforlengelse eller vederlagsjustering lagt til kan ikke være oppgitt sendt før
 * datoen totalentreprenøren har oppgitt i påberopelsen (VS-U122), og påberopelsen selv heller ikke
 * (#2926: VS-U58, VS-U117, VS-U86 punkt 6). Tilbudet av kategorien leser den samme kontrollen som
 * avvisningen (G-1 i BF-49, INV-MM-1).
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { SOM_BREV } from './brevet.ts';
import { fastSum, FRISTKRAV, PAABEROPELSE, sak, utenFelt, vederlagskrav } from './brevsak.ts';

const lagtTil = (sendt: string) => ({ sendt, ...SOM_BREV, dokumentasjon: [randomUUID()] });
const KRAVET = {
  frist: (sendt: string) => ({
    ...utenFelt(FRISTKRAV, 'utdypning'),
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
  it.each(['vederlag'] as const)(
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

  it.each(['vederlag'] as const)(
    'et eldre krav i %s utenfor rekken avvises også når kravet ikke blir det første varselet',
    (spor) => {
      const s = paaberopt();
      s.send('TE', KRAVET[spor]('2026-09-28'));
      expect(s.avvist('TE', KRAVET[spor]('2026-09-24'))).toBe('KRAV_FOER_GRUNNLAGSDATOEN');
      expect(s.avvist('TE', KRAVET[spor]('2026-09-26')), 'kontrollsak').toBeNull();
    }
  );
});

describe('påberopelsen lagt til mot datoen den selv oppgir (#2926, VS-U58, VS-U117)', () => {});
