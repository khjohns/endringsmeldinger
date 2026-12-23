/**
 * Visningen av en sak der totalentreprenøren har trukket påberopelsen eller godtatt avslaget på
 * forholdet (OV-U144): brevene står, og det visningen leser av dem, er det samme som før.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/svelte';
import {
  PAABEROPELSE,
  sak,
  sakMedKrav,
  svar,
  tilbud,
  VEDERLAG_DELVIS,
} from '#kjerne/tester/brevsak.ts';
import { regnUtSvar } from '#kjerne/frosset/utregning.ts';
import { innsigelsenIForholdet } from '#kjerne/spor/forhold/format.ts';
import { innsigelsenIFristen } from '#kjerne/spor/frist/format.ts';
import { innsigelsenIVederlaget } from '#kjerne/spor/vederlag/format.ts';
import { brevtraaden } from '#kjerne/utledning/visning.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import { kravdagene } from '#lib/components/varden/fristoversikt.ts';
import {
  brevene,
  brevinnholdene,
  oppfoelgingene,
  standpunktene,
} from '#lib/components/varden/lesing.ts';
import Trekkmerknad from '#lib/components/varden/Trekkmerknad.svelte';
import { lageneISvaret } from '#lib/components/varden/svarlagene.ts';
import { kravbeloepene } from '#lib/components/varden/vederlagsoversikt.ts';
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

afterEach(cleanup);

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

  it('brevene fra før saken ble tatt opp igjen, har fortsatt innholdet, beløpene og dagene', () => {
    const { s } = besvart();
    const lest = () => ({
      innhold: [...brevinnholdene(s.u())].map(([id, x]) => [id, x.utdypning, x.oppgitt]),
      beloep: [...kravbeloepene(s.u())],
      dager: [...kravdagene(s.u())],
    });
    const foer = lest();
    expect([foer.innhold.length, foer.beloep.length, foer.dager.length]).toEqual([2, 1, 1]);
    s.send('TE', godta(s));
    s.send('TE', PAABEROPELSE);
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(300000) });
    const etter = lest();
    expect(etter.innhold).toEqual(expect.arrayContaining(foer.innhold));
    expect(etter.beloep).toEqual(expect.arrayContaining(foer.beloep));
    expect(etter.dager).toEqual(foer.dager);
  });

  it('et krav som er trukket, vises ikke som fulgt opp av det neste, også når det neste er trukket (OV-U144 punkt 3)', () => {
    const s = sakMedKrav();
    const foerste = s.u().spor.forhold.gjeldendeKrav!.dokument;
    const paaberop = (utdypning: string) => {
      s.send('TE', { ...PAABEROPELSE, utdypning });
      return s.u().spor.forhold.gjeldendeKrav!.dokument;
    };
    const trekk = () => s.send('TE', { type: 'trekk', spor: 'forhold' });
    trekk();
    const andre = paaberop('Pålegget om å flytte porten.');
    const tredje = paaberop('Pålegget om å flytte porten og gjerdet.');
    trekk();
    const fulgtOpp = oppfoelgingene(s.u(), brevene(s.u()));
    expect(fulgtOpp.get(foerste)).toBeUndefined();
    expect(fulgtOpp.get(andre)?.id, 'kontrollsak: en ny versjon').toBe(tredje);
    const oppdatertI = (id: string) =>
      brevtraaden(s.u())
        .get(id)!
        .find((d) => d.art === 'krav')!.oppdatertI;
    expect([oppdatertI(foerste), oppdatertI(andre)]).toEqual([null, tredje]);
  });

  it('merknaden sier ikke at kravet er trukket når totalentreprenøren bare hadde varslet (GR-U25)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
    s.send('TE', { type: 'trekk', spor: 'forhold' });
    render(Trekkmerknad, { u: s.u(), spor: 'frist', brev: brevene(s.u()) });
    expect(screen.queryByRole('note')).toBeNull();
    cleanup();
    render(Trekkmerknad, { u: s.u(), spor: 'forhold', brev: brevene(s.u()) });
    expect(screen.queryByRole('note'), 'kontrollsak').not.toBeNull();
  });

  it('merknaden viser til trekket av påberopelsen når det nye kravet falt bort med den, ikke til trekket av det tidligere kravet', () => {
    const s = sakMedKrav();
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    const foerste = render(Trekkmerknad, { u: s.u(), spor: 'vederlag', brev: brevene(s.u()) });
    const egenTekst = screen.getByRole('note').textContent;
    foerste.unmount();
    s.send('TE', { type: 'krav', spor: 'vederlag', innhold: tilbud(250000) });
    s.send('TE', { type: 'trekk', spor: 'forhold' });
    const alle = brevene(s.u());
    render(Trekkmerknad, { u: s.u(), spor: 'vederlag', brev: alle });
    expect(screen.getByRole('note').textContent).not.toBe(egenTekst);
    expect(screen.getByRole('note').textContent).toContain(`brev ${alle.at(-1)!.nummer}`);
  });

  it('merknaden viser til trekket av påberopelsen når kravet alt var falt bort med aksepten', () => {
    const { s } = besvart();
    const aksepten = s.send('TE', godta(s)).event_id;
    s.send('TE', { type: 'trekk', spor: 'forhold' });
    const alle = brevene(s.u());
    const nummer = (id: string) => alle.find((b) => b.id === id)!.nummer;
    render(Trekkmerknad, { u: s.u(), spor: 'vederlag', brev: alle });
    expect(nummer(aksepten), 'forutsetning').not.toBe(alle.at(-1)!.nummer);
    expect(screen.getByRole('note')).toHaveTextContent(
      new RegExp(`^Påberopelsen er trukket i brev ${alle.at(-1)!.nummer}\\.$`)
    );
  });
});
