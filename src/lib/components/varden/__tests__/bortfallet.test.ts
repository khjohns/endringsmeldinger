/**
 * Visningen av en sak der totalentreprenøren har trukket påberopelsen eller godtatt avslaget på
 * forholdet (OV-U144): brevene står, og det visningen leser av dem, er det samme som før.
 */

import { describe, expect, it } from 'vitest';
import { PAABEROPELSE, sakMedKrav, svar, VEDERLAG_DELVIS } from '#kjerne/tester/brevsak.ts';
import { regnUtSvar } from '#kjerne/frosset/utregning.ts';
import { innsigelsenIForholdet } from '#kjerne/spor/forhold/format.ts';
import { innsigelsenIFristen } from '#kjerne/spor/frist/format.ts';
import { innsigelsenIVederlaget } from '#kjerne/spor/vederlag/format.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { brevene, standpunktene } from '#lib/components/varden/lesing.ts';
import { lageneISvaret } from '#lib/components/varden/svarlagene.ts';
import { varsellinjeneISaken } from '#lib/components/varden/varsellinjene.ts';

const INNSIGELSEN = {
  forhold: innsigelsenIForholdet,
  vederlag: innsigelsenIVederlaget,
  frist: innsigelsenIFristen,
};

/** Byggherren avslår forholdet og svarer på vederlagskravet. */
function besvart() {
  const s = sakMedKrav();
  const paaberopelse = s.u().spor.forhold.gjeldendeKrav!;
  const v = { resultat: 'avslaatt', grunnlag_varslet_i_tide: false };
  s.send('BH', {
    type: 'brev',
    svar: [
      svar(
        'forhold',
        paaberopelse.id,
        v,
        regnUtSvar('forhold', v, { krav: paaberopelse, paaberopelse }, KJERNE.regler)
      ),
      svar('vederlag', s.krav('vederlag'), VEDERLAG_DELVIS[0], VEDERLAG_DELVIS[1]),
    ],
  });
  const svarene = s.u().svar;
  return { s, svarene: Object.values(svarene).map((b) => b.svar) };
}

const godta = (s: ReturnType<typeof sakMedKrav>) => ({
  type: 'aksept',
  spor: 'forhold',
  svar: s.u().spor.forhold.sisteSvar!.id,
  regelversjon: KJERNE.regler.versjon,
});

describe('det som er falt bort, i visningen (OV-U144)', () => {
  it.each([
    ['trekket av påberopelsen', () => ({ type: 'trekk', spor: 'forhold' })],
    ['aksepten av avslaget', godta],
  ])('etter %s står de samme varslene i tidslinja', (_navn, brevet) => {
    const { s } = besvart();
    const linjene = () => varsellinjeneISaken(s.u(), brevene(s.u()));
    const foer = linjene();
    expect(foer, 'forutsetning: varselet i forholdet og fristen').toHaveLength(2);
    s.send('TE', brevet(s));
    expect(linjene()).toEqual(foer);
  });

  it('svaret på et krav som er falt bort, viser de samme standpunktene, også når saken er tatt opp igjen', () => {
    const { s, svarene } = besvart();
    const lest = () =>
      svarene.flatMap((x) => [
        ...standpunktene(x, s.u()).map((y) => ('standpunkt' in y ? y.standpunkt.id : y.grunn)),
        ...lageneISvaret(s.u(), x, brevene(s.u()), 0, null, INNSIGELSEN[x.spor]).flatMap((l) => [
          l.etikett,
          ...l.standpunkter.map((y) => y.brev?.nummer ?? null),
          ...l.innsigelsene.map((y) => y.innsigelse.art),
        ]),
      ]);
    const foer = lest();
    s.send('TE', godta(s));
    expect(lest()).toEqual(foer);
    s.send('TE', PAABEROPELSE);
    expect(lest()).toEqual(foer);
  });
});
