/** Varslene kravskjemaet viser for kravet og for en kravpost, lest av kjernen som kommandoen gjør. */

import { describe, expect, it } from 'vitest';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { tidligereInnsigelser } from '../innsigelser.ts';
import { varseletFoerKravet, varselvalgetForKravposten } from '#lib/kjernesak/vederlagskrav.ts';
import { PAABEROPELSE, sak, vederlagskrav, vederlagssvar } from '#kjerne/tester/brevsak.ts';

const VARSEL = {
  '34.1.2': { hjemmel: '34.1.2' },
  '34.1.3': { hjemmel: '34.1.3', gjelder: 'Lavere produktivitet', utgifter: 'produktivitet' },
  '34.3.3': { hjemmel: '34.3.3', arbeid: 'Riving' },
  '34.4': { hjemmel: '34.4', arbeid: 'Riving' },
} as const;

it.each(['34.1.2', '34.1.3', '34.3.3', '34.4'] as const)(
  'et varsel etter punkt %s er varselet etter punkt 34.1.2 bare når det er gitt etter det (VS-U146 punkt 9, VS-U164)',
  (hjemmel) => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    expect(varseletFoerKravet(s.u(), '34.1.2')).toBeNull();
    const brevet = s.send('TE', { type: 'send_varsel', varsler: [VARSEL[hjemmel]] });
    expect(varseletFoerKravet(s.u(), '34.1.2')).toBe(hjemmel === '34.1.2' ? brevet.event_id : null);
  }
);

describe('varslene for en kravpost som hadde oppgjørsformen før (VS-U146 punkt 9)', () => {
  const FORMEN = {
    '34.3.3': { oppgjoersform: 'enhetspriser', justert: true, enhetspris: '100 kr per time' },
    '34.4': { oppgjoersform: 'regningsarbeid' },
  } as const;
  /** P1 bygger på et eget varsel etter punkt `hjemmel` i det første kravet. */
  function medEgetVarsel(hjemmel: keyof typeof FORMEN) {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const brevet = s.send('TE', { type: 'send_varsel', varsler: [VARSEL[hjemmel]] });
    const krev = (form: keyof typeof FORMEN, valg: Record<string, unknown>) => {
      const krav = s.u().spor.vederlag.gjeldendeKrav;
      const id = krav && { id: kravposterI(krav)[0]!.id };
      return s.send(
        'TE',
        vederlagskrav([
          {
            ...id,
            beskrivelse: 'Riving',
            ...FORMEN[form],
            varsler: [{ hjemmel: form, ...valg }],
          },
        ])
      );
    };
    const iSkjemaet = (form: keyof typeof FORMEN) => {
      const [valget] = varselvalgetForKravposten(s.u(), FORMEN[form]);
      const post = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.id;
      return {
        maaVelges: valget!.maaVelges,
        bruktAvPosten: valget!.varslene.flatMap((v) =>
          v.bruktAv.includes(post) && 'hendelse' in v.sted ? [v.sted.hendelse] : []
        ),
        alle: valget!.varslene.flatMap((v) => ('hendelse' in v.sted ? [v.sted.hendelse] : [])),
      };
    };
    const varselet = varselvalgetForKravposten(s.u(), FORMEN[hjemmel])[0]!.varslene.find(
      (v) => 'hendelse' in v.sted && v.sted.hendelse === brevet.event_id
    )!;
    krev(hjemmel, varselet.valg);
    return { brevet: brevet.event_id, krev, iSkjemaet };
  }

  it('viser kravet som varselet når totalentreprenøren har valgt det', () => {
    const { brevet, krev, iSkjemaet } = medEgetVarsel('34.4');
    expect(iSkjemaet('34.4')).toMatchObject({ maaVelges: true, bruktAvPosten: [brevet] });
    const nytt = krev('34.4', { kravet: true });
    expect(iSkjemaet('34.4')).toMatchObject({ bruktAvPosten: [nytt.event_id] });
    expect(iSkjemaet('34.4').alle).toContain(brevet);
  });

  it.each([
    ['34.3.3', '34.4'],
    ['34.4', '34.3.3'],
  ] as const)(
    'har fortsatt varselet etter punkt %s når kravposten er etter punkt %s nå',
    (hjemmel, andre) => {
      const { brevet, krev, iSkjemaet } = medEgetVarsel(hjemmel);
      expect(iSkjemaet(andre)).toMatchObject({ maaVelges: false, bruktAvPosten: [] });
      const nytt = krev(andre, { kravet: true });
      expect(iSkjemaet(andre)).toMatchObject({ maaVelges: true, bruktAvPosten: [nytt.event_id] });
      expect(iSkjemaet(hjemmel)).toMatchObject({ maaVelges: true, bruktAvPosten: [] });
      expect(iSkjemaet(hjemmel).alle).toContain(brevet);
    }
  );
});

it.each([false, true])(
  'skjemaet viser innsigelsen mot C for P1 og for den nye kravposten P2 (P1 beholder C: %s, VS-U146 punkt 11–13)',
  (beholderC) => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    for (const arbeid of ['Graving', 'Spunting'])
      s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.4', arbeid }] });
    const [a, c] = s.u().spor.vederlag.kravpostvarsler;
    const post = (beskrivelse: string, ...varsler: string[]) => ({
      beskrivelse,
      oppgjoersform: 'regningsarbeid',
      varsler: varsler.map((varsel) => ({ hjemmel: '34.4', varsel })),
    });
    const p1 = post('Graving', a.id, c.id);
    s.send('TE', vederlagskrav([p1]));
    const id = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0].id;
    const svar = vederlagssvar(s, {
      P1: { aksepterer: true, varslet_i_tide: false, mot_varslene: [c.id] },
    });
    const brev = s.send('BH', { type: 'brev', svar: [svar] });
    s.send(
      'TE',
      vederlagskrav([{ id, ...(beholderC ? p1 : post('Graving', a.id)) }, post('Spunting', c.id)])
    );
    const u = s.u();
    const [, p2] = kravposterI(u.spor.vederlag.gjeldendeKrav!);
    const vist = tidligereInnsigelser(u, 'vederlag').map((x) => [x.gjelder, x.varsel, x.utfall]);
    expect(vist).toEqual(
      beholderC
        ? [
            [id, c.id, 'staar'],
            [p2!.id, c.id, 'vises'],
          ]
        : [
            [id, a.id, 'vises'],
            [p2!.id, c.id, 'vises'],
          ]
    );
    for (const x of tidligereInnsigelser(u, 'vederlag'))
      expect([x.dokument, x.kravposter]).toEqual([brev.event_id, ['P1 Graving']]);
  }
);
