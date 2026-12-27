import { expect, it } from 'vitest';
import { enighetensVirkning } from '../utledning/predikater.ts';
import { sakslinjen } from '../utledning/visning.ts';
import { rapporten } from '../utledning/rapport.ts';
import { PAABEROPELSE, sak, vederlagskrav, vederlagssvar } from './brevsak.ts';
import { beloepeneILagene, kravposterI } from '../spor/vederlag/format.ts';
import { KJERNE } from '../versjon.ts';

const rigg = {
  beskrivelse: 'Forlenget byggetid',
  saerskilt: 'rigg_og_drift',
  beloep: 200000,
  pns: '1.2',
};
const medSak = () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  return s;
};

it('rigg og drift alene har beløp og kan godtas med innsigelser', () => {
  const s = medSak();
  expect(s.avvist('TE', vederlagskrav([rigg, rigg]))).toBe('UGYLDIG_FORM');
  s.send('TE', vederlagskrav([rigg]));
  expect(kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]).toMatchObject(rigg);
  const svar = (post: Record<string, unknown>, hele = {}) => ({
    type: 'brev',
    svar: [vederlagssvar(s, { P1: post }, hele)],
  });
  expect(s.avvist('BH', svar({ saerskilt_varslet_i_tide: true }))).toBe('UGYLDIG_VURDERING');
  expect(
    s.avvist(
      'BH',
      svar({
        aksepterer: false,
        oensket_oppgjoersform: 'regningsarbeid',
        saerskilt_varslet_i_tide: true,
      })
    )
  ).toBe('UGYLDIG_VURDERING');
  expect(
    s.avvist('BH', svar({ vurdering: 'avslaatt', saerskilt_varslet_i_tide: true }))
  ).toBeNull();
  s.send(
    'BH',
    svar(
      {
        vurdering: 'godkjent',
        saerskilt_varslet_i_tide: false,
        begrenset_beloep: 120000,
        hvis_for_sent: 40000,
      },
      { hovedkrav_varslet_i_tide: false }
    )
  );
  const gjeldende = s.u().spor.vederlag.gjeldendeSvar!;
  expect([...beloepeneILagene(gjeldende.utregning).values()]).toEqual([[40000, 120000, 200000]]);
  s.send('TE', {
    type: 'aksept',
    spor: 'vederlag',
    svar: gjeldende.id,
    regelversjon: KJERNE.regler.versjon,
  });
  expect(s.u().spor.vederlag.enighet!.grunnlag.utfall.beloep).toBe(40000);
});

it.each([false, true])('enhetspris kreves ved justering %s', (justert) => {
  const s = medSak();
  const post = { beskrivelse: 'Graving', oppgjoersform: 'enhetspriser', justert };
  expect(s.avvist('TE', vederlagskrav([post]))).toBe(justert ? 'UGYLDIG_FORM' : null);
  s.send('TE', vederlagskrav([{ ...post, enhetspris: '100 kr per tonn' }]));
  expect(kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]).toMatchObject({
    enhetspris: '100 kr per tonn',
  });
});

it.each(['rigg_og_drift', 'produktivitet'])(
  'innsigelsen etter punkt 34.1.3 gjelder bare %s',
  (utgifter) => {
    const s = medSak();
    s.send(
      'TE',
      vederlagskrav([
        {
          ...rigg,
          varsler: [
            {
              hjemmel: '34.1.3',
              kravet: true,
              utgifter: 'rigg_og_drift',
              gjelder: 'Forlenget byggetid',
            },
          ],
        },
        {
          beskrivelse: 'Forstyrrelser',
          oppgjoersform: 'tilbud',
          saerskilt: 'produktivitet',
          beloep: 100000,
          varsler: [
            {
              hjemmel: '34.1.3',
              kravet: true,
              utgifter: 'produktivitet',
              gjelder: 'Forstyrrelser',
            },
          ],
        },
      ])
    );
    const [a, b] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    const sen = utgifter === 'rigg_og_drift' ? a! : b!;
    const vurdering = (p: typeof sen) => ({
      vurdering: 'godkjent',
      saerskilt_varslet_i_tide: p !== sen,
      ...(p === sen
        ? { begrenset_beloep: 40000, saerskilt_mot_varslene: [p.varsler![0]!.id] }
        : {}),
    });
    s.send('BH', {
      type: 'brev',
      svar: [
        vederlagssvar(s, {
          P1: vurdering(a!),
          P2: { aksepterer: true, ...vurdering(b!) },
        }),
      ],
    });
    const svaret = s.u().spor.vederlag.gjeldendeSvar!;
    expect(svaret.standpunkter).toContainEqual(
      expect.objectContaining({
        hjemmel: '34.1.3',
        gjelder: sen.id,
        motVarslene: [sen.varsler![0]!.id],
        iTide: false,
      })
    );
    s.send('TE', {
      type: 'aksept',
      spor: 'vederlag',
      svar: svaret.id,
      regelversjon: KJERNE.regler.versjon,
    });
    const u = s.u();
    expect(u.forstaatt).toBe(true);
    expect(u.spor.vederlag.enighet!.grunnlag.utfall.beloep).toBe(
      utgifter === 'rigg_og_drift' ? 140000 : 240000
    );
    expect(enighetensVirkning(u, 'vederlag', [sen.id])).toBe('betinget');
    expect(sakslinjen(u).vederlag.enighet).toMatchObject({ virkning: 'betinget' });
    expect(
      rapporten([{ sakId: s.journal[0]!.sak_id, lest: u.journal, u }], '2026-10-30').koene[0]!
        .vederlag.enigheter
    ).toMatchObject([{ virkning: 'betinget' }]);
    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    expect(s.u().forstaatt).toBe(true);
    expect(sakslinjen(s.u()).vederlag.enighet).toMatchObject({ virkning: 'uten_virkning' });
  }
);
