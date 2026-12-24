/**
 * Et krav som er falt bort, kan sendes på nytt fra skjemaet (OV-U144 punkt 3, OV-U148, #3324):
 * kjernen tar imot kravet slik skjemaet lager det, og skjemaet spør om det kjernen krever svar på.
 */
import { describe, expect, it } from 'vitest';
import { KJERNE } from '#kjerne/versjon.ts';
import { regnUtSvar } from '#kjerne/frosset/utregning.ts';
import { PAABEROPELSE, sak, svar } from '#kjerne/tester/brevsak.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import {
  innsigelserUtenKravpost,
  varslenePerKravpost,
  varslerUtenKravpost,
} from '#lib/kjernesak/vederlagskrav.ts';
import {
  fraKravpost,
  gjeldendeVarselvalg,
  postene,
  startvalg,
  trukneKravposter,
  vederlagskravet,
  type Kravvalg,
} from '../vederlagskrav';

import { brevene } from '../lesing';
import { VARSLENE } from '../tekster';
import { innsigelseslinjene } from '../varsellinjene';

type Sak = ReturnType<typeof sak>;

const POSTEN = {
  tilbud: { form: 'tilbud', beloep: '60 000' },
  '34.3.3': { form: 'enhetspriser', justert: true },
  '34.4': { form: 'regningsarbeid' },
} as const;
type Postart = keyof typeof POSTEN;
const TREKKET = { type: 'trekk', spor: 'vederlag' };

const varslene = (s: Sak, v: Kravvalg) => {
  const u = s.u();
  const poster = vederlagskravet(v, []).innhold.kravposter as unknown;
  type Poster = Parameters<typeof varslenePerKravpost>[2];
  return varslenePerKravpost(u, u.spor.vederlag.krav, poster as Poster, null, '2026-10-30');
};

/** Skjemaet fylt ut med én post, der varselet er valgt når skjemaet spør om det. */
function sendFraSkjemaet(s: Sak, art: Postart, varsel: 'gitt' | 'ingen' = 'gitt') {
  const v = startvalg(s.u());
  Object.assign(postene(v)[0], { beskrivelse: 'Graving', ...POSTEN[art] });
  const [vs] = varslene(s, v);
  const spurt = vs?.art === 'kravet' && vs.velges !== undefined;
  if (spurt && varsel === 'ingen') postene(v)[0].varsel = { ...postene(v)[0].varsel, art: 'ingen' };
  const valgt = gjeldendeVarselvalg(v, postene(v)[0], vs);
  s.send('TE', vederlagskravet(v, varslene(s, v)) as Parameters<Sak['send']>[1]);
  return { spurt, valgt: valgt.art };
}

function medPaaberopelsen(varsel?: Postart) {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  if (varsel)
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: varsel, arbeid: 'Graving' }] });
  return s;
}

const viserTil = (s: Sak) => kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0].varsel;

describe('vederlagskravet sendes på nytt fra skjemaet etter et trekk', () => {
  it.each(['34.3.3', '34.4'] as const)(
    '§ %s: skjemaet spør om posten gjelder varselet i saken, som første gang',
    (art) => {
      const s = medPaaberopelsen(art);
      const varsel = s.u().spor.vederlag.kravpostvarsler[0].id;
      for (const runde of ['første gang', 'etter trekket', 'etter to trekk']) {
        expect(sendFraSkjemaet(s, art), runde).toEqual({ spurt: true, valgt: 'saken' });
        expect(viserTil(s), runde).toEqual({ art: 'gitt', varsel });
        expect(varslerUtenKravpost(s.u()), runde).toEqual([]);
        s.send('TE', TREKKET);
      }
      sendFraSkjemaet(s, art, 'ingen');
      expect(viserTil(s), 'kravet er varselet').toEqual({ art: 'kravet' });
    }
  );

  it.each(['tilbud', '34.3.3', '34.4'] as const)(
    'uten et eget varsel: posten med %s sendes på nytt uten spørsmål',
    (art) => {
      const s = medPaaberopelsen();
      for (const runde of ['første gang', 'etter trekket']) {
        expect(sendFraSkjemaet(s, art).spurt, runde).toBe(false);
        s.send('TE', TREKKET);
      }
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
    s.send('TE', vederlagskravet(v, varslene(s, v)) as Parameters<Sak['send']>[1]);
    expect(kravposterI(s.u().spor.vederlag.gjeldendeKrav!)).toMatchObject([
      { id: foer.id, betegnelse: 'P1', varsel: foer.varsel },
    ]);
    expect(trukneKravposter(s.u())).toEqual([]);
  });

  it.each(['34.3.3', '34.4'] as const)(
    '§ %s: etter et godtatt avslag og en ny påberopelse kan kravet sendes fra skjemaet',
    (art) => {
      const s = medPaaberopelsen(art);
      sendFraSkjemaet(s, art);
      const krav = s.u().spor.forhold.gjeldendeKrav!;
      const v = { resultat: 'avslaatt', grunnlag_varslet_i_tide: true };
      const resultat = regnUtSvar('forhold', v, { krav, paaberopelse: krav }, KJERNE.regler);
      s.send('BH', { type: 'brev', svar: [svar('forhold', krav.id, v, resultat)] });
      s.send('TE', {
        type: 'aksept',
        spor: 'forhold',
        svar: s.u().spor.forhold.sisteSvar!.id,
        regelversjon: KJERNE.regler.versjon,
      });
      s.send('TE', PAABEROPELSE);
      sendFraSkjemaet(s, art);
      expect(s.u().spor.vederlag.krav).toHaveLength(1);
    }
  );

  it.each(['34.3.3', '34.4'] as const)(
    '§ %s: varselet som falt bort med påberopelsen, tilbys ikke i kravet (OV-U148)',
    (art) => {
      const s = medPaaberopelsen(art);
      expect(varslerUtenKravpost(s.u()), 'forutsetning').toHaveLength(1);
      s.send('TE', { type: 'trekk', spor: 'forhold' });
      s.send('TE', PAABEROPELSE);
      sendFraSkjemaet(s, 'tilbud');
      s.send('TE', TREKKET);
      expect(varslerUtenKravpost(s.u())).toEqual([]);
    }
  );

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
                    varsel: v === 'kravet' ? { art: 'kravet' } : { art: 'gitt', varsel: v },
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
    const aarsakene = (s: Sak) =>
      innsigelserUtenKravpost(s.u()).flatMap((i) => i.kravposter.map((p) => [p.navn, p.aarsak]));

    it('har navnet kravposten hadde i kravet brevet svarte på, og sier hvilket varsel den viser til nå (IV-26)', () => {
      const { s, send, ider, nytt } = medInnsigelsen();
      send([{ id: ider[0], navn: 'Graving og bortkjøring', varsel: nytt.id }]);
      send([{ id: ider[0], navn: 'Graving, rettet', varsel: nytt.id }]);
      expect(aarsakene(s)).toEqual([
        ['P1 Graving', { art: 'annet_varsel', dokument: nytt.dokument }],
      ]);
    });

    it('sier hvilken versjon av kravet kravposten er fjernet i', () => {
      const { s, send, ider, nytt } = medInnsigelsen();
      const andre = send([
        { id: ider[0], navn: 'Graving' },
        { navn: 'Rør', varsel: nytt.id },
      ]);
      const roer = kravposterI(andre)[1].id;
      const uten = send([{ id: roer, navn: 'Rør', varsel: nytt.id }], [ider[0]]);
      send([{ id: roer, navn: 'Rør og kummer', varsel: nytt.id }]);
      expect(aarsakene(s)).toEqual([['P1 Graving', { art: 'fjernet', dokument: uten.dokument }]]);
    });

    it('sier at kravposten ikke er med i det nye kravet etter et trekk', () => {
      const { s, send, nytt } = medInnsigelsen();
      s.send('TE', TREKKET);
      expect(aarsakene(s), 'uten et krav').toEqual([]);
      const krav = send([{ navn: 'Rør', varsel: nytt.id }]);
      expect(aarsakene(s)).toEqual([['P1 Graving', { art: 'ikke_med', dokument: krav.dokument }]]);
    });

    it('viser til kravet når det selv er varselet for kravposten nå (IV-32)', () => {
      const { s, send, ider } = medInnsigelsen();
      s.send('TE', TREKKET);
      const krav = send([{ id: ider[0], navn: 'Graving', varsel: 'kravet' }]);
      expect(aarsakene(s)).toEqual([
        ['P1 Graving', { art: 'annet_varsel', dokument: krav.dokument }],
      ]);
    });

    it('har en årsak for hver kravpost, også når oppgjørsformen er endret', () => {
      const { s, send, ider, nytt } = medInnsigelsen(2);
      const krav = send([
        { id: ider[0], navn: 'Graving' },
        { id: ider[1], navn: 'Spunting', varsel: nytt.id },
      ]);
      expect(aarsakene(s)).toEqual([
        ['P1 Graving', { art: 'annen_oppgjoersform', dokument: krav.dokument }],
        ['P2 Spunting', { art: 'annet_varsel', dokument: nytt.dokument }],
      ]);
    });

    it.each([
      ['gitt_opp', ', og ingen andre kravposter viser til varselet'],
      ['gitt_opp_i_flere_brev', ''],
    ] as const)(
      'teksten for %s sier hvilken kravpost innsigelsen er gitt opp for',
      (art, etter) => {
        expect(VARSLENE.aarsaken(art, 'P1')).toEqual({
          foer: 'Byggherren har gitt opp innsigelsen for P1 i',
          etter,
        });
      }
    );

    describe('når den sto i svaret bare på varselet', () => {
      /** Kravpostene viser til varselet, og `svarPaaKravet` svarer om varselet for hver av dem. */
      function medKravposter(art: '34.3.3' | '34.4', navn: string[]) {
        const s = medPaaberopelsen(art);
        const varsel = s.u().spor.vederlag.kravpostvarsler[0].id;
        const justering = art === '34.3.3' ? { godtar_justering: true } : {};
        const paaVarselet = () =>
          s.send('BH', {
            type: 'brev',
            svar: [svar('vederlag', varsel, { varslet_i_tide: false, ...justering }, {}, null)],
          }).event_id;
        const send = (poster: { id?: string; navn: string }[], trekker: string[] = []) => {
          s.send('TE', {
            type: 'krav',
            spor: 'vederlag',
            innhold: {
              ...(trekker.length ? { trekker } : {}),
              kravposter: poster.map(({ id, navn: beskrivelse }) => ({
                ...(id ? { id } : { varsel: { art: 'gitt', varsel } }),
                beskrivelse,
                ...(art === '34.3.3'
                  ? { oppgjoersform: 'enhetspriser', justert: true }
                  : { oppgjoersform: 'regningsarbeid' }),
              })),
            },
          });
          return kravposterI(s.u().spor.vederlag.gjeldendeKrav!).map((p) => p.id);
        };
        const svarPaaKravet = (...iTide: (boolean | null)[]) => {
          const krav = s.u().spor.vederlag.gjeldendeKrav!;
          const v = {
            kravposter: kravposterI(krav).map(({ id }, i) => ({
              gjelder: id,
              aksepterer: true,
              ...justering,
              ...(iTide[i] === null ? {} : { varslet_i_tide: iTide[i] }),
            })),
          };
          const paaberopelse = s.u().spor.forhold.gjeldendeKrav;
          const resultat = regnUtSvar('vederlag', v, { krav, paaberopelse }, KJERNE.regler);
          return s.send('BH', {
            type: 'brev',
            svar: [svar('vederlag', krav.id, v, resultat)],
          }).event_id;
        };
        const linjene = () => innsigelseslinjene(s.u(), brevene(s.u()));
        const aarsakene = () =>
          linjene().map((l) => l.aarsaker.map((a) => [a.art, a.post, a.brev.id]));
        return {
          s,
          paaVarselet,
          send,
          svarPaaKravet,
          linjene,
          aarsakene,
          krav: () => send(navn.map((n) => ({ navn: n }))),
        };
      }

      it('sier hvilken kravpost innsigelsen er gitt opp for, og i hvilket brev, når den andre er fjernet', () => {
        const { paaVarselet, krav, send, svarPaaKravet, aarsakene } = medKravposter('34.3.3', [
          'Graving',
          'Spunting',
        ]);
        paaVarselet();
        const [p1, p2] = krav();
        const gittOpp = svarPaaKravet(true, false);
        send([{ id: p1, navn: 'Graving' }], [p2]);
        expect(aarsakene()).toEqual([[['gitt_opp', 'P1', gittOpp]]]);
        svarPaaKravet(true);
        expect(aarsakene(), 'byggherren gjentar at varselet kom i tide').toEqual([
          [['gitt_opp', 'P1', gittOpp]],
        ]);
      });

      it('har én linje for hvert brev innsigelsen er gitt opp i, og den siste sier at ingen andre viser til varselet', () => {
        const { paaVarselet, krav, send, svarPaaKravet, aarsakene } = medKravposter('34.4', [
          'Graving',
          'Spunting',
          'Rør',
        ]);
        paaVarselet();
        const [p1, p2, p3] = krav();
        const foerst = svarPaaKravet(true, false, false);
        const igjen = [
          { id: p1, navn: 'Graving' },
          { id: p2, navn: 'Spunting' },
        ];
        send([...igjen, { id: p3, navn: 'Rør, rettet' }]);
        const saa = svarPaaKravet(null, true, false);
        send(igjen, [p3]);
        expect(aarsakene()).toEqual([
          [
            ['gitt_opp_i_flere_brev', 'P1', foerst],
            ['gitt_opp', 'P2', saa],
          ],
        ]);
      });

      it('står for innsigelsen i svaret på kravet når bare en ny kravpost er med, også når byggherren etterpå svarte bare på varselet (IV-83, VS-U137 punkt 5)', () => {
        const { s, paaVarselet, krav, send, svarPaaKravet, linjene, aarsakene } = medKravposter(
          '34.4',
          ['Graving']
        );
        krav();
        const foerste = svarPaaKravet(false);
        s.send('TE', TREKKET);
        paaVarselet();
        send([{ navn: 'Spunting' }]);
        const nyttKrav = s.u().spor.vederlag.gjeldendeKrav!.dokument;
        expect(linjene().map((l) => [l.brev.id, l.kravposter])).toEqual([
          [foerste, ['P1 Graving']],
        ]);
        expect(aarsakene()).toEqual([[['ikke_med', null, nyttKrav]]]);
      });
    });
  });
});
