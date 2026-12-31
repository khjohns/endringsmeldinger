/**
 * Et krav som er falt bort, kan sendes på nytt fra skjemaet (OV-U144 punkt 3, OV-U148, #3324):
 * kjernen tar imot kravet slik skjemaet lager det, og skjemaet spør om det kjernen krever svar på.
 */
import { describe, expect, it } from 'vitest';
import { KJERNE } from '#kjerne/versjon.ts';
import { regnUtSvar } from '#kjerne/frosset/utregning.ts';
import { PAABEROPELSE, sak, svar } from '#kjerne/tester/brevsak.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { svarISkjemaet } from '../innsigelser';
import { varselvalgetForKravposten } from '#lib/kjernesak/vederlagskrav.ts';
import {
  DETTE_KRAVET,
  fraKravpost,
  postene,
  postenForVarslene,
  startvalg,
  trukneKravposter,
  valgteVarsler,
  vederlagskravet,
  type Kravvalg,
} from '../vederlagskrav';

type Sak = ReturnType<typeof sak>;

const POSTEN = {
  tilbud: { form: 'tilbud', beloep: '60 000' },
  '34.3.3': { form: 'enhetspriser', justert: true, enhetspris: 'Graving, 1 000 kr per tonn' },
  '34.4': { form: 'regningsarbeid' },
} as const;
type Postart = keyof typeof POSTEN;
const TREKKET = { type: 'trekk', spor: 'vederlag' };

const varslene = (s: Sak, v: Kravvalg) =>
  postene(v).map((p) => varselvalgetForKravposten(s.u(), postenForVarslene(p)));

/** Skjemaet fylt ut med én post, der det første varselet eller kravet selv er valgt når skjemaet spør. */
function sendFraSkjemaet(s: Sak, art: Postart, varsel: 'gitt' | 'kravet' = 'gitt') {
  const v = startvalg(s.u());
  const [p] = postene(v);
  Object.assign(p, { beskrivelse: 'Graving', ...POSTEN[art] });
  const [valget] = varslene(s, v)[0];
  const spurt = valget?.maaVelges ?? false;
  if (spurt) {
    expect(valgteVarsler(p, valget), 'ingenting er forhåndsvalgt').toEqual([]);
    p.varsler = {
      [valget.hjemmel]: [
        varsel === 'gitt'
          ? valget.varslene.find((x) => x.spor === 'vederlag')!.valg.varsel
          : DETTE_KRAVET,
      ],
    };
  }
  s.send('TE', vederlagskravet(v, varslene(s, v)));
  return spurt;
}

function medPaaberopelsen(varsel?: Postart) {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  if (varsel)
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: varsel, arbeid: 'Graving' }] });
  return s;
}

const viserTil = (s: Sak) =>
  kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0].varsler?.map((v) => v.henvisning);

describe('vederlagskravet sendes på nytt fra skjemaet etter et trekk', () => {
  it.each(['34.3.3', '34.4'] as const)(
    '§ %s: skjemaet spør om posten gjelder varselet i saken, som første gang',
    (art) => {
      const s = medPaaberopelsen(art);
      const { dokument } = s.u().spor.vederlag.kravpostvarsler[0];
      for (const runde of ['første gang', 'etter trekket', 'etter to trekk']) {
        expect(sendFraSkjemaet(s, art), runde).toBe(true);
        expect(viserTil(s), runde).toMatchObject([{ hendelse: dokument }]);
        s.send('TE', TREKKET);
      }
      sendFraSkjemaet(s, art, 'kravet');
      const krav = s.u().spor.vederlag.gjeldendeKrav!;
      expect(kravposterI(krav)[0].varsler, 'kravet er varselet').toMatchObject([
        { hjemmel: art, henvisning: { hendelse: krav.dokument } },
      ]);
    }
  );

  it.each(['tilbud', '34.3.3', '34.4'] as const)(
    'uten et eget varsel: posten med %s sendes første gang uten spørsmål, og etter trekket kan det trukne kravet være varselet posten trenger (VS-U146 punkt 9 og 10)',
    (art) => {
      const s = medPaaberopelsen();
      expect(sendFraSkjemaet(s, art), 'første gang').toBe(false);
      const varselet =
        art === 'tilbud' ? undefined : [{ hendelse: s.u().spor.vederlag.gjeldendeKrav!.dokument }];
      s.send('TE', TREKKET);
      expect(sendFraSkjemaet(s, art), 'etter trekket').toBe(art !== 'tilbud');
      if (varselet) expect(viserTil(s)).toMatchObject(varselet);
      else expect(viserTil(s)).toBeUndefined();
    }
  );

  it('kravposten i det trukne kravet kan tas med igjen med samme betegnelse (VS-U137 punkt 22)', () => {
    const s = medPaaberopelsen('34.4');
    sendFraSkjemaet(s, '34.4');
    const [foer] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    s.send('TE', TREKKET);
    const [trukket, ...andre] = trukneKravposter(s.u());
    expect([trukket.id, andre]).toEqual([foer.id, []]);
    const v = { ...startvalg(s.u()), poster: [fraKravpost(trukket)] };
    // Det trukne kravet er ikke gjeldende, så totalentreprenøren velger varselet (VS-U146 punkt 9).
    const [valget] = varslene(s, v)[0];
    v.poster[0].varsler = {
      '34.4': [valget.varslene.find((x) => x.spor === 'vederlag')!.valg.varsel],
    };
    s.send('TE', vederlagskravet(v, varslene(s, v)));
    expect(kravposterI(s.u().spor.vederlag.gjeldendeKrav!)).toMatchObject([
      {
        id: foer.id,
        betegnelse: 'P1',
        varsler: foer.varsler!.map(({ hjemmel, henvisning }) => ({
          hjemmel,
          henvisning: { hendelse: 'hendelse' in henvisning && henvisning.hendelse },
        })),
      },
    ]);
    expect(trukneKravposter(s.u())).toEqual([]);
  });

  describe('innsigelsen som ikke gjelder noen kravpost', () => {
    type Post = { id?: string; navn: string; varsel?: string | 'kravet' };

    /** P1 Graving viser til det første varselet, og byggherren gjør gjeldende at det kom for sent. */
    function medInnsigelsen(antall = 1) {
      const s = medPaaberopelsen('34.4');
      s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.4', arbeid: 'Bortkjøring' }] });
      const [varsel, nytt] = s.u().spor.vederlag.kravpostvarsler;
      const send = (poster: Post[], trekker: string[] = []) => {
        s.send('TE', {
          type: 'krav',
          spor: 'vederlag',
          innhold: {
            ...(trekker.length ? { trekker } : {}),
            kravposter: poster.map(({ id, navn, varsel: v }) => ({
              ...(id ? { id } : {}),
              beskrivelse: navn,
              ...(v
                ? {
                    oppgjoersform: 'regningsarbeid',
                    varsler: [
                      { hjemmel: '34.4', ...(v === 'kravet' ? { kravet: true } : { varsel: v }) },
                    ],
                  }
                : { oppgjoersform: 'tilbud', beloep: 1000 }),
            })),
          },
        });
        return s.u().spor.vederlag.gjeldendeKrav!;
      };
      const krav = send(
        ['Graving', 'Spunting'].slice(0, antall).map((navn) => ({ navn, varsel: varsel.id }))
      );
      const ider = kravposterI(krav).map((p) => p.id);
      const v = {
        kravposter: ider.map((gjelder) => ({ gjelder, aksepterer: true, varslet_i_tide: false })),
      };
      const paaberopelse = s.u().spor.forhold.gjeldendeKrav;
      const resultat = regnUtSvar('vederlag', v, { krav, paaberopelse }, KJERNE.regler);
      s.send('BH', { type: 'brev', svar: [svar('vederlag', krav.id, v, resultat)] });
      return { s, send, ider, nytt };
    }
    it('har navnet kravposten hadde i kravet brevet svarte på (IV-26)', () => {
      const { s, send, ider, nytt } = medInnsigelsen();
      send([{ id: ider[0], navn: 'Graving og bortkjøring', varsel: nytt.id }]);
      send([{ id: ider[0], navn: 'Graving, rettet', varsel: nytt.id }]);
      expect(svarISkjemaet(s.u())).toMatchObject([
        { postnavn: 'P1 Graving', standpunkt: { gjelder: ider[0], iTide: false, hjemmel: '34.4' } },
      ]);
    });

    it('vises for en ny kravpost etter et trekk, med navnet på den den gjaldt', () => {
      const { s, send, nytt } = medInnsigelsen();
      s.send('TE', TREKKET);
      expect(svarISkjemaet(s.u()), 'historikken bevares uten krav').toMatchObject([
        { postnavn: 'P1 Graving' },
      ]);
      send([{ navn: 'Rør', varsel: nytt.id }]);
      expect(svarISkjemaet(s.u())).toMatchObject([
        { postnavn: 'P1 Graving', standpunkt: { hjemmel: '34.4', iTide: false } },
      ]);
    });

    it('vises for hver kravpost, også når oppgjørsformen er endret', () => {
      const { s, send, ider, nytt } = medInnsigelsen(2);
      send([
        { id: ider[0], navn: 'Graving' },
        { id: ider[1], navn: 'Spunting', varsel: nytt.id },
      ]);
      const vist = svarISkjemaet(s.u());
      expect(vist.map((x) => [x.postnavn, x.standpunkt.gjelder])).toEqual([
        ['P1 Graving', ider[0]],
        ['P2 Spunting', ider[1]],
      ]);
      expect(vist).toMatchObject(
        ider.map(() => ({ standpunkt: { hjemmel: '34.4', iTide: false } }))
      );
    });
  });
});
