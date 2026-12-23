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

  it('kravposten i det trukne kravet kan tas med igjen med samme betegnelse (VS-U132)', () => {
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

  it('innsigelsen som ikke gjelder noen kravpost, har navnet på kravposten slik den sto i kravet brevet svarte på', () => {
    const s = medPaaberopelsen('34.4');
    const varsel = s.u().spor.vederlag.kravpostvarsler[0].id;
    s.send('TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel: '34.4', arbeid: 'Bortkjøring' }],
    });
    const nytt = s.u().spor.vederlag.kravpostvarsler[1].id;
    const krav = (beskrivelse: string, valgt: string, id?: string) => ({
      type: 'krav',
      spor: 'vederlag',
      innhold: {
        kravposter: [
          {
            ...(id ? { id } : {}),
            beskrivelse,
            oppgjoersform: 'regningsarbeid',
            varsel: { art: 'gitt', varsel: valgt },
          },
        ],
      },
    });
    s.send('TE', krav('Graving', varsel));
    const gjeldende = s.u().spor.vederlag.gjeldendeKrav!;
    const [{ id }] = kravposterI(gjeldende);
    const v = { kravposter: [{ gjelder: id, aksepterer: true, varslet_i_tide: false }] };
    const paaberopelse = s.u().spor.forhold.gjeldendeKrav;
    const resultat = regnUtSvar('vederlag', v, { krav: gjeldende, paaberopelse }, KJERNE.regler);
    s.send('BH', { type: 'brev', svar: [svar('vederlag', gjeldende.id, v, resultat)] });
    s.send('TE', krav('Graving og bortkjøring', nytt, id));
    expect(innsigelserUtenKravpost(s.u())).toMatchObject([{ varsel, kravposter: ['P1 Graving'] }]);
  });
});
