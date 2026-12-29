import { standpunkteneMedVilkaar } from '../spor/vederlag/format.ts';
import { expect, it, vi } from 'vitest';
import * as reglene from '../regler/vederlag.ts';
import { utledJournal } from '../sakstyper/register.ts';
import { KJERNE } from '../versjon.ts';
import { svar, type Data } from './brevsak.ts';
import { paaberopt, svikt } from './omleggingsforloep.ts';

function besvart(hjemmel: string, godtarJustering = false) {
  const s = hjemmel === '34.1.2' ? svikt() : paaberopt();
  const innhold =
    hjemmel === '34.1.3' ? { gjelder: 'Betong' } : hjemmel === '34.1.2' ? {} : { arbeid: 'Betong' };
  const rad = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel, ...innhold }] });
  const id = (rad.data.utsagn as Data[])[0]!.id as string;
  const vurder = (iTide: boolean) =>
    svar(
      'vederlag',
      id,
      {
        varslet_i_tide: iTide,
        ...(hjemmel === '34.3.3' && { godtar_justering: godtarJustering || iTide }),
      },
      {},
      null
    );
  const brev = s.send('BH', { type: 'brev', svar: [vurder(false)] });
  const lagret = (brev.data.svar as Data[])[0]!;
  return { s, id, lagret, vurder };
}

it.each(['34.1.2', '34.1.3', '34.3.3', '34.4'])(
  'svaret på varselet etter punkt %s beholder standpunkt og identitet også etter et nytt svar (VS-U146 punkt 16, MM-U79)',
  (hjemmel) => {
    const { s, id, lagret, vurder } = besvart(hjemmel);
    const foer = s.u().spor.vederlag.svarPaaVarsler[0]!;
    expect(foer.standpunkter).toContainEqual(
      expect.objectContaining({
        art: 'rettidighet',
        hjemmel,
        gjelder: id,
        iTide: false,
        mener: 'for_sent',
      })
    );
    s.send('BH', { type: 'revisjon', erstatter: foer.id, svar: vurder(true) });
    const lest = utledJournal(JSON.parse(JSON.stringify(s.journal)), KJERNE);
    expect(lest.forstaatt).toBe(true);
    const [opprinnelig, nytt] = lest.spor.vederlag.svarPaaVarsler;
    expect(opprinnelig).toEqual(foer);
    expect(nytt).toMatchObject({
      gjelder: id,
      erstatter: foer.id,
      standpunkter: expect.arrayContaining([
        expect.objectContaining({ art: 'rettidighet', gjelder: id, hjemmel, iTide: true }),
      ]),
    });
    expect(lagret).toEqual({
      id: foer.id,
      gjelder: id,
      spor: 'vederlag',
      paaberopelse: foer.paaberopelse,
      regelversjon: KJERNE.regler.versjon,
      standpunkter: foer.standpunkter.map((p) =>
        expect.objectContaining({ id: p.id, art: p.art, gjelder: id })
      ),
    });
  }
);

it.each([
  ['linje', 'Godkjent'],
  ['virkninger', []],
  ['upaavirket', []],
  ['uten_virkning', []],
  ['beslutningsgrunnlag', {}],
  ['utregning', {}],
  ['godkjenner_hele_kravet', true],
  ['svarplikt_3412', true],
] as const)('svaret på et eget varsel avviser %s på toppnivå (MM-U2, OV-U155)', (felt, verdi) => {
  const { s, lagret } = besvart('34.4');
  expect(s.u().begrensninger).toEqual([]);
  lagret[felt] = verdi;
  expect(
    s
      .u()
      .begrensninger.map((b) => b.grunn)
      .join(' ')
  ).toContain(`.${felt}: ukjent felt`);
});

it('et sendt svar på varselet om justering beholder rekkefølgen og virkningen når regelen endres (VS-U158, MM-U79)', () => {
  const { s } = besvart('34.3.3');
  const foer = s.u().spor.vederlag.svarPaaVarsler[0]!;
  expect(foer.standpunkter.map((p) => p.art)).toEqual(['justering', 'rettidighet']);
  const regel = reglene.formrekkefolgen;
  const endret = vi
    .spyOn(reglene, 'formrekkefolgen')
    .mockImplementation((...valg) => regel(...valg).reverse());
  try {
    const nytt = besvart('34.3.3').s.u().spor.vederlag.svarPaaVarsler[0]!;
    expect(nytt.standpunkter.map((p) => p.art)).toEqual(['rettidighet', 'justering']);
    expect(standpunkteneMedVilkaar(nytt).map((p) => p.foran.map((i) => i.vilkaar))).toEqual([
      [],
      ['34.3.3'],
    ]);
    expect(standpunkteneMedVilkaar(foer).map((p) => p.foran.map((i) => i.vilkaar))).toEqual([
      [],
      ['avslag'],
    ]);
    endret.mockClear();
    const lest = utledJournal(JSON.parse(JSON.stringify(s.journal)), KJERNE);
    expect(lest.forstaatt).toBe(true);
    expect(lest.spor.vederlag.svarPaaVarsler).toEqual([foer]);
    expect(endret).not.toHaveBeenCalled();
  } finally {
    endret.mockRestore();
  }
});

it('standpunktet kan ikke vise til et annet varsel etter samme bestemmelse (VS-U146 punkt 8 og 16)', () => {
  const s = paaberopt();
  const rad = s.send('TE', {
    type: 'send_varsel',
    varsler: ['Betong', 'Armering'].map((arbeid) => ({ hjemmel: '34.4', arbeid })),
  });
  const [a, b] = rad.data.utsagn as { id: string }[];
  const brev = s.send('BH', {
    type: 'brev',
    svar: [svar('vederlag', b!.id, { varslet_i_tide: false }, {}, null)],
  });
  const [lagret] = brev.data.svar as { standpunkter: Data[] }[];
  expect(s.u().begrensninger).toEqual([]);
  expect(lagret!.standpunkter[0]!.gjelder).toBe(b!.id);
  lagret!.standpunkter[0]!.gjelder = a!.id;
  expect(
    s
      .u()
      .begrensninger.map((b) => b.grunn)
      .join(' ')
  ).toContain('standpunktene i svaret på varselet gjelder ikke varselet');
});

it('en godtatt justering kan ikke stå foran innsigelsen (VS-U158)', () => {
  const { s, lagret } = besvart('34.3.3', true);
  const punkter = lagret.standpunkter as Data[];
  expect(s.u().begrensninger).toEqual([]);
  punkter.reverse();
  expect(
    s
      .u()
      .begrensninger.map((b) => b.grunn)
      .join(' ')
  ).toContain('godtatt justering');
});
