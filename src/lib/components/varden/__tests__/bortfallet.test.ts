/**
 * Visningen av en sak der totalentreprenøren har trukket påberopelsen eller godtatt avslaget på
 * forholdet (OV-U144): brevene står, og det visningen leser av dem, er det samme som før.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/svelte';
import {
  FRISTKRAV,
  PAABEROPELSE,
  sak,
  sakMedKrav,
  svar,
  tilbud,
  utenFelt,
  VEDERLAG_DELVIS,
} from '#kjerne/tester/brevsak.ts';
import { dagenTil } from '#kjerne/tester/innsigelsesforloep.ts';
import { lagtTil } from '#kjerne/tester/innsigelsessak.ts';
import { regnUtSvar } from '#kjerne/frosset/utregning.ts';
import { innsigelsenIForholdet } from '#kjerne/spor/forhold/format.ts';
import { innsigelsenIFristen } from '#kjerne/spor/frist/format.ts';
import { innsigelsenIVederlaget, kravposterI } from '#kjerne/spor/vederlag/format.ts';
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

const I_EN_NY_SAK = 'Skal forholdet tas opp igjen, må totalentreprenøren gjøre det i en ny sak.';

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

/** Kravet faller bort med aksepten av avslaget, eller det trekkes og sendes på nytt i saken. */
const BORTFALLENE = [
  {
    navn: 'etter aksepten av avslaget',
    sendes: (s: ReturnType<typeof sakMedKrav>): Record<string, unknown>[] => [godta(s)],
  },
  {
    navn: 'etter trekket av kravet og et nytt krav',
    sendes: (): Record<string, unknown>[] => [
      { type: 'trekk', spor: 'vederlag' },
      { type: 'krav', spor: 'vederlag', innhold: tilbud(300000) },
    ],
  },
];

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

  it.each(BORTFALLENE)(
    'svaret på et krav som er falt bort, viser de samme standpunktene, $navn',
    ({ sendes }) => {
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
      for (const kommando of sendes(s)) {
        s.send('TE', kommando);
        expect(lest()).toEqual(foer);
      }
    }
  );

  it.each(BORTFALLENE)(
    'brevene fra før kravet falt bort, har fortsatt innholdet, beløpene og dagene, $navn',
    ({ sendes }) => {
      const { s } = besvart();
      const lest = () => ({
        innhold: [...brevinnholdene(s.u())].map(([id, x]) => [id, x.utdypning, x.oppgitt]),
        beloep: [...kravbeloepene(s.u())],
        dager: [...kravdagene(s.u())],
      });
      const foer = lest();
      expect([foer.innhold.length, foer.beloep.length, foer.dager.length]).toEqual([2, 1, 1]);
      for (const kommando of sendes(s)) s.send('TE', kommando);
      const etter = lest();
      expect(etter.innhold).toEqual(expect.arrayContaining(foer.innhold));
      expect(etter.beloep).toEqual(expect.arrayContaining(foer.beloep));
      expect(etter.dager).toEqual(foer.dager);
    }
  );

  it('et krav som er trukket, vises ikke som fulgt opp av det neste, også når det neste er trukket (OV-U144 punkt 3)', () => {
    const s = sakMedKrav();
    const foerste = s.u().spor.vederlag.gjeldendeKrav!.dokument;
    const krev = (beloep: number, post: { id?: string } = {}) => {
      const kravposter = [
        { ...post, beskrivelse: 'Ny fundamentering', oppgjoersform: 'tilbud', beloep },
      ];
      s.send('TE', { type: 'krav', spor: 'vederlag', innhold: { kravposter } });
      return s.u().spor.vederlag.gjeldendeKrav!.dokument;
    };
    const trekk = () => s.send('TE', { type: 'trekk', spor: 'vederlag' });
    trekk();
    const andre = krev(300000);
    const tredje = krev(350000, { id: kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.id });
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

  it('merknaden viser til trekket av påberopelsen når kravet falt bort med en aksept lagt til', () => {
    const { s } = besvart();
    const dagen = dagenTil(s);
    // Fristkravet er sendt etter aksepten, så saken er åpen til påberopelsen trekkes.
    s.send('TE', utenFelt(FRISTKRAV, 'varsel'));
    const aksepten = s.send('TE', lagtTil(godta(s), dagen)).event_id;
    s.send('TE', { type: 'trekk', spor: 'forhold' });
    const alle = brevene(s.u());
    const nummer = (id: string) => alle.find((b) => b.id === id)!.nummer;
    render(Trekkmerknad, { u: s.u(), spor: 'vederlag', brev: alle });
    expect(nummer(aksepten), 'forutsetning').not.toBe(alle.at(-1)!.nummer);
    expect(screen.getByRole('note')).toHaveTextContent(
      new RegExp(
        `^Påberopelsen er trukket i brev ${alle.at(-1)!.nummer}, og saken er avsluttet\\. ${I_EN_NY_SAK}$`
      )
    );
  });

  it('etter et godtatt avslag sier merknaden at saken er avsluttet, og at kravet er falt bort (VS-U146 punkt 20)', () => {
    const { s } = besvart();
    const merknaden = (spor: 'forhold' | 'vederlag') => {
      cleanup();
      render(Trekkmerknad, { u: s.u(), spor, brev: brevene(s.u()) });
      return screen.queryByRole('note')?.textContent ?? null;
    };
    expect([merknaden('forhold'), merknaden('vederlag')], 'før aksepten').toEqual([null, null]);
    s.send('TE', godta(s));
    const godtatt = `Avslaget på forholdet er godtatt i brev ${brevene(s.u()).at(-1)!.nummer}`;
    expect(merknaden('forhold')).toBe(`${godtatt}, og saken er avsluttet. ${I_EN_NY_SAK}`);
    expect(merknaden('vederlag')).toBe(`${godtatt}, så kravet er falt bort.`);
  });

  it('etter trekket av påberopelsen sier merknaden at saken er avsluttet, og at kravet er trukket med den (VS-U146 punkt 20)', () => {
    const s = sakMedKrav();
    s.send('TE', { type: 'trekk', spor: 'forhold' });
    const alle = brevene(s.u());
    const trukket = `Påberopelsen er trukket i brev ${alle.at(-1)!.nummer}`;
    const { unmount } = render(Trekkmerknad, { u: s.u(), spor: 'forhold', brev: alle });
    expect(screen.getByRole('note').textContent).toBe(
      `${trukket}, og saken er avsluttet. ${I_EN_NY_SAK}`
    );
    unmount();
    render(Trekkmerknad, { u: s.u(), spor: 'vederlag', brev: alle });
    expect(screen.getByRole('note').textContent).toBe(`${trukket}, og dermed også kravet.`);
  });
});
