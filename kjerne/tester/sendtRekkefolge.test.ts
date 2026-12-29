import { expect, it, vi } from 'vitest';
import * as regler from '../regler/vederlag.ts';
import { standpunkteneMedVilkaar, utregningIVederlaget } from '../spor/vederlag/format.ts';
import { vederlagskrav, vederlagssvar, type Data } from './brevsak.ts';
import { DELVIS, SAERSKILT, paaberopt, svarVederlag, svikt } from './omleggingsforloep.ts';

function sendForm() {
  const s = paaberopt();
  s.send(
    'TE',
    vederlagskrav([
      {
        beskrivelse: 'Graving',
        oppgjoersform: 'enhetspriser',
        justert: true,
        enhetspris: '100 kr per enhet',
      },
    ])
  );
  const rad = svarVederlag(s, {
    P1: {
      aksepterer: false,
      oensket_oppgjoersform: 'regningsarbeid',
      hvis_kravets_form: true,
      godtar_justering: true,
      varslet_i_tide: true,
      saerskilt_varslet_i_tide: false,
    },
  });
  const [svar] = rad.data.svar as { standpunkter: Data[] }[];
  const bel = svar!.standpunkter.find((p) => p.art === 'beloep')!;
  return { s, bel };
}

it('uten justeringsavslag følger standpunktene sendt rekkefølge også når regelen skifter (MM-U79, VS-U160)', () => {
  const les = (s: ReturnType<typeof paaberopt>) => {
    const svar = s.u().spor.vederlag.gjeldendeSvar!;
    return standpunkteneMedVilkaar(svar).flatMap(({ x }) =>
      x.art === 'oppgjoersform'
        ? ['annen']
        : x.art === 'rettidighet' && x.hjemmel === '34.1.3'
          ? ['34.1.3']
          : []
    );
  };
  const vanlig = sendForm();
  expect(vanlig.bel.rekkefolge).toEqual(['34.1.3', 'annen']);
  expect(les(vanlig.s)).toEqual(['34.1.3', 'annen']);
  const regel = regler.formrekkefolgen;
  const endret = vi
    .spyOn(regler, 'formrekkefolgen')
    .mockImplementation((...valg) => regel(...valg).reverse());
  let nytt: ReturnType<typeof sendForm>;
  try {
    nytt = sendForm();
  } finally {
    endret.mockRestore();
  }
  expect(nytt.bel.rekkefolge).toEqual(['annen', '34.1.3']);
  expect(nytt.s.u().forstaatt).toBe(true);
  expect(
    utregningIVederlaget(nytt.s.u().spor.vederlag.gjeldendeSvar!.utregning).poster[0]!.ledd[1]
  ).toEqual({
    foererFram: ['34.1.3'],
    foererIkkeFram: ['annen'],
    oppgjoer: { form: 'enhetspriser', justert: true, begrenset_av: ['34.1.3'] },
  });
  expect(les(nytt.s)).toEqual(['annen', '34.1.3']);
});

it('fast sum beholder beløpet for hver innsigelse ved regelendring (MM-U79, VS-U165, VS-U169)', () => {
  const s = svikt();
  s.send('TE', vederlagskrav([SAERSKILT]));
  const poster = {
    P1: {
      ...DELVIS,
      saerskilt_varslet_i_tide: false,
      begrenset_beloep: 40000,
      hvis_for_sent: 30000,
    },
  };
  const hoved = { hovedkrav_varslet_i_tide: false };
  const rad = svarVederlag(s, poster, hoved);
  const [svar] = rad.data.svar as { standpunkter: Data[] }[];
  const bel = svar!.standpunkter.find((p) => p.art === 'beloep')!;
  expect(bel.rekkefolge).toEqual(['34.1.2', '34.1.3']);
  expect(s.u().forstaatt).toBe(true);
  const endret = vi.spyOn(regler, 'foerstVedFastSum').mockReturnValue('34.1.3');
  try {
    const nytt = vederlagssvar(s, poster, hoved);
    expect(utregningIVederlaget(nytt.resultat).poster[0]!.ledd[0]).toEqual({
      foererFram: ['34.1.3', '34.1.2'],
      foererIkkeFram: [],
      beloep: 40000,
    });
    const u = s.u();
    expect(u.forstaatt).toBe(true);
    expect(utregningIVederlaget(u.spor.vederlag.gjeldendeSvar!.utregning).poster[0]!.ledd).toEqual([
      { foererFram: ['34.1.2', '34.1.3'], foererIkkeFram: [], beloep: 30000 },
      { foererFram: ['34.1.3'], foererIkkeFram: ['34.1.2'], beloep: 40000 },
      { foererFram: [], foererIkkeFram: ['34.1.2', '34.1.3'], beloep: 100000 },
    ]);
  } finally {
    endret.mockRestore();
  }
  for (const feil of [
    ['34.1.3', '34.1.2'],
    ['34.1.2', '34.1.2'],
    ['34.1.2'],
    ['34.1.2', 'annen'],
  ]) {
    bel.rekkefolge = feil;
    const u = s.u();
    expect(u.forstaatt).toBe(false);
    expect(u.begrensninger.map((b) => b.grunn).join(' ')).toContain(
      'stemmer ikke med vilkårene for kravposten'
    );
  }
});
