import { expect, it, vi } from 'vitest';
import { vederlagssvaret } from '../spor/vederlag/visning.ts';
import { FRYSING_I_VEDERLAGET } from '../spor/vederlag/frysing.ts';
import * as reglene from '../regler/vederlag.ts';
import { KJERNE } from '../versjon.ts';
import { utledJournal } from '../sakstyper/register.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { UgyldigVurdering } from '../regler/feil.ts';
import { utregningIVederlaget } from '../spor/vederlag/format.ts';
import { vederlagskrav, vederlagssvar, type Data } from './brevsak.ts';
import {
  DELVIS,
  FAST,
  FULLT,
  REGNING,
  SAERSKILT,
  paaberopt,
  svikt,
  svarVederlag,
  TILBUDSTILFELLER,
  tilbudsforloep,
  toEnhetsprisvarsler,
  uavklartOppgjoer,
  type Sak,
} from './omleggingsforloep.ts';

function medToPoster() {
  const s = svikt();
  s.send('TE', vederlagskrav([SAERSKILT, { ...FAST, beskrivelse: 'Spunt', beloep: 80000 }]));
  return s;
}

const poster = (tall?: number) => ({
  P1: {
    ...DELVIS,
    saerskilt_varslet_i_tide: false,
    begrenset_beloep: 40000,
    ...(tall === undefined ? {} : { hvis_for_sent: tall }),
  },
  P2: { ...FULLT, hvis_for_sent: 'gjelder_ikke' },
});
const hoved = { hovedkrav_varslet_i_tide: false };
const lest = (s: Sak) => utregningIVederlaget(s.u().spor.vederlag.gjeldendeSvar!.utregning).poster;

it.each([undefined, 0, 30000])(
  'P1 på 125 000 kr med to innsigelser og %s etter punkt 34.1.2, P2 uberørt (#3631, OV-U155)',
  (tall) => {
    const s = medToPoster();
    const rad = svarVederlag(s, poster(tall), hoved);
    const [svar] = rad.data.svar as { standpunkter: Data[] }[];
    const p1 = svar!.standpunkter.find((p) => p.art === 'beloep')!;
    expect(Object.hasOwn(p1, 'hvis_for_sent')).toBe(tall !== undefined);
    expect(p1.hvis_for_sent).toBe(tall);
    const [a, b] = lest(s);
    expect(a).not.toHaveProperty('lag');
    expect(b).not.toHaveProperty('lag');
    expect(a!.ledd).toEqual([
      {
        foererFram: ['34.1.2', '34.1.3'],
        foererIkkeFram: [],
        ...(tall === undefined ? { oppgjoer: { form: 'tapt' } } : { beloep: tall }),
      },
      { foererFram: ['34.1.3'], foererIkkeFram: ['34.1.2'], beloep: 40000 },
      { foererFram: [], foererIkkeFram: ['34.1.2', '34.1.3'], beloep: 100000 },
    ]);
    expect(b!.ledd).toEqual([{ foererFram: [], foererIkkeFram: [], beloep: 80000 }]);
    p1.hvis_for_sent = 40001;
    expect(s.u().forstaatt).toBe(false);
  }
);

it('beløpet etter punkt 34.1.2 kan ikke overstige det etter punkt 34.1.3 (VS-U165)', () => {
  const s = medToPoster();
  const proev = (tall: number) =>
    s.avvist('BH', { type: 'brev', svar: [vederlagssvar(s, poster(tall), hoved)] });
  expect(proev(40000)).toBeNull();
  expect(proev(40001)).toBe('UGYLDIG_VURDERING');
});

it('når innsigelsen fører fram, står bare arbeidet med taket igjen (OV-U154)', () => {
  const { s } = tilbudsforloep(TILBUDSTILFELLER[1]!);
  const [a, b] = lest(s);
  expect(a!.ledd).toMatchObject([
    { foererFram: ['34.1.2'], oppgjoer: { staar_igjen: 'Arbeidet med taket' } },
    { foererIkkeFram: ['34.1.2'] },
  ]);
  expect(b!.ledd).toEqual([{ foererFram: [], foererIkkeFram: [], beloep: 100000 }]);
});

it('avslag på justering kommer før innsigelsen mot varselet (VS-U158, MM-U79)', () => {
  const { s, svarbrev } = uavklartOppgjoer();
  const [a] = lest(s);
  expect(a!.ledd).toMatchObject([
    { foererFram: ['avslag', '34.3.3'], oppgjoer: { form: 'enhetspriser' } },
    {
      foererIkkeFram: ['avslag'],
      foererFram: ['34.3.3'],
      oppgjoer: { justert: true, begrenset_av: ['34.3.3'] },
    },
    { foererIkkeFram: ['avslag', '34.3.3'], oppgjoer: { form: 'ikke_sagt' } },
  ]);
  const [svar] = svarbrev.data.svar as { standpunkter: Data[]; godkjenner_hele_kravet: boolean }[];
  const bel = svar!.standpunkter.find((p) => p.art === 'beloep')!;
  expect(bel.rekkefolge).toEqual(['avslag', '34.3.3']);
  expect(svar!.godkjenner_hele_kravet).toBe(false);
  svar!.godkjenner_hele_kravet = true;
  expect(s.u().forstaatt).toBe(false);
  svar!.godkjenner_hele_kravet = false;
  expect(s.u().forstaatt).toBe(true);
  for (const feil of [[], ['avslag', 'avslag'], ['avslag', '34.1.3']]) {
    bel.rekkefolge = feil;
    expect(s.u().forstaatt).toBe(false);
  }
  delete bel.rekkefolge;
  expect(s.u().forstaatt).toBe(false);
});

it('hel godkjenning står når et nytt svar krever standpunkt etter punkt 34.1.2 (MM-U79)', () => {
  const s = paaberopt();
  s.send('TE', vederlagskrav([FAST]));
  const nytt = vederlagssvar(s, { P1: FULLT });
  const u = s.u();
  const grunnlag = {
    krav: u.spor.vederlag.gjeldendeKrav!,
    paaberopelse: u.spor.forhold.gjeldendeKrav!,
  };
  const regler = {
    ...KJERNE.regler,
    versjon: KJERNE.regler.versjon + 1,
    gjelderVarslingspliktenForVederlag: () => true,
  };
  expect(regnUtSvar('vederlag', nytt.vurderinger, grunnlag, KJERNE.regler).resultat).toBe(
    'godkjent'
  );
  expect(() => regnUtSvar('vederlag', nytt.vurderinger, grunnlag, regler)).toThrow(
    UgyldigVurdering
  );
  const rad = s.send('BH', { type: 'brev', svar: [nytt] });
  const foer = s.u().spor.vederlag.gjeldendeSvar!;
  expect(foer.beslutningsgrunnlag.godkjenner_hele_kravet).toBe(true);
  const etter = utledJournal(structuredClone(s.journal), { ...KJERNE, regler });
  expect(etter.forstaatt).toBe(true);
  expect(etter.spor.vederlag.gjeldendeSvar).toEqual(foer);
  const [lagret] = rad.data.svar as Data[];
  lagret!.godkjenner_hele_kravet = false;
  expect(s.u().forstaatt).toBe(false);
});

it('et sendt svar uten vilkår får ingen ved gjenlesing (MM-U79)', () => {
  const s = paaberopt();
  s.send('TE', vederlagskrav([REGNING]));
  const svarbrev = svarVederlag(s, { P1: { aksepterer: true, varslet_i_tide: true } });
  const foer = s.u().spor.vederlag.gjeldendeSvar!;
  expect(lest(s)[0]!.ledd).toEqual([
    { foererFram: [], foererIkkeFram: [], oppgjoer: { form: 'regningsarbeid' } },
  ]);
  const [svar] = svarbrev.data.svar as { standpunkter: Data[] }[];
  expect(svar!.standpunkter.find((p) => p.art === 'beloep')).not.toHaveProperty('rekkefolge');
  const ordne = vi.spyOn(reglene, 'formrekkefolgen');
  try {
    expect(utledJournal(structuredClone(s.journal), KJERNE).spor.vederlag.gjeldendeSvar).toEqual(
      foer
    );
    expect(ordne).not.toHaveBeenCalled();
  } finally {
    ordne.mockRestore();
  }
});

it('en senere plikt etter 34.1.2 endrer ikke hel godkjenning uten standpunkt (MM-U79)', () => {
  const s = svikt();
  s.send('TE', vederlagskrav([FAST]));
  const plikt = vi
    .spyOn(KJERNE.regler, 'gjelderVarslingspliktenForVederlag')
    .mockReturnValue(false);
  try {
    const brev = { type: 'brev', svar: [vederlagssvar(s, { P1: FULLT })] };
    expect(s.avvist('BH', brev)).toBeNull();
    s.send('BH', brev);
  } finally {
    plikt.mockRestore();
  }
  const ny = svikt();
  ny.send('TE', vederlagskrav([FAST]));
  expect(ny.avvist('BH', { type: 'brev', svar: [vederlagssvar(ny, { P1: FULLT })] })).toBe(
    'UGYLDIG_VURDERING'
  );
  const lest = utledJournal(JSON.parse(JSON.stringify(s.journal)), KJERNE);
  expect(lest.begrensninger).toEqual([]);
  expect(lest.spor.vederlag.gjeldendeSvar!.beslutningsgrunnlag.godkjenner_hele_kravet).toBe(true);
});

it('et påkrevd standpunkt etter 34.1.2 kan ikke fjernes når plikten senere faller bort (MM-U79)', () => {
  const s = paaberopt();
  s.send('TE', vederlagskrav([FAST]));
  const plikt = vi.spyOn(KJERNE.regler, 'gjelderVarslingspliktenForVederlag').mockReturnValue(true);
  let rad;
  try {
    rad = svarVederlag(s, { P1: FULLT }, { hovedkrav_varslet_i_tide: true });
  } finally {
    plikt.mockRestore();
  }
  const [svar] = rad.data.svar as { standpunkter: Data[] }[];
  expect(s.u().forstaatt).toBe(true);
  const antall = svar!.standpunkter.length;
  svar!.standpunkter = svar!.standpunkter.filter((p) => p.hjemmel !== '34.1.2');
  expect(svar!.standpunkter).toHaveLength(antall - 1);
  expect(s.u().forstaatt).toBe(false);
});

it('en endret regel for hel godkjenning endrer ikke avgjørelsen i brevet (MM-U79)', () => {
  const s = paaberopt();
  s.send('TE', vederlagskrav([FAST]));
  svarVederlag(s, { P1: FULLT });
  const foer = s.u().spor.vederlag.gjeldendeSvar!;
  const journal = JSON.parse(JSON.stringify(s.journal));
  expect(foer.beslutningsgrunnlag.sammenfall).toBe(true);
  const endret = vi.spyOn(FRYSING_I_VEDERLAGET, 'godkjennerHeleKravet').mockReturnValue(false);
  try {
    const etter = utledJournal(journal, KJERNE);
    expect(etter.begrensninger).toEqual([]);
    expect(etter.spor.vederlag.gjeldendeSvar).toEqual(foer);
    expect(endret).not.toHaveBeenCalled();
  } finally {
    endret.mockRestore();
  }
});

it('visningen beholder avslaget foran 34.3.3 når reglene bytter rekkefølge (VS-U158, MM-U79)', () => {
  const { s } = uavklartOppgjoer();
  const opprinnelig = reglene.formrekkefolgen;
  const endret = vi
    .spyOn(reglene, 'formrekkefolgen')
    .mockImplementation((...valg) => opprinnelig(...valg).reverse());
  try {
    const u = utledJournal(structuredClone(s.journal), KJERNE);
    const vist = vederlagssvaret(u, u.spor.vederlag.gjeldendeSvar!);
    expect(vist.poster[0]!.ledd.map((l) => l.foererIkkeFram)).toEqual([
      [],
      ['avslag'],
      ['avslag', '34.3.3'],
    ]);
    expect(
      vist.standpunkter
        .find(({ x }) => x.art === 'rettidighet' && x.hjemmel === '34.3.3')
        ?.foran.map((i) => i.vilkaar)
    ).toEqual(['avslag']);
    expect(endret).not.toHaveBeenCalled();
  } finally {
    endret.mockRestore();
  }
});

it('avslag uten innsigelse mot varselet beholder rekkefølgen i brevet (MM-U79)', () => {
  const { s } = toEnhetsprisvarsler(false);
  svarVederlag(s, { P1: { aksepterer: true, godtar_justering: false, varslet_i_tide: true } });
  const foer = s.u().spor.vederlag.gjeldendeSvar!;
  const opprinnelig = reglene.formrekkefolgen;
  const endret = vi
    .spyOn(reglene, 'formrekkefolgen')
    .mockImplementation((...valg) => opprinnelig(...valg).reverse());
  try {
    const etter = utledJournal(JSON.parse(JSON.stringify(s.journal)), KJERNE);
    expect(etter.spor.vederlag.gjeldendeSvar).toEqual(foer);
    expect(endret).not.toHaveBeenCalled();
  } finally {
    endret.mockRestore();
  }
});

it('svarplikten må stå i brevet og krever standpunkt når den gjelder (MM-U79)', () => {
  const s = paaberopt();
  s.send('TE', vederlagskrav([FAST]));
  const rad = svarVederlag(s, { P1: FULLT });
  const [lagret] = rad.data.svar as Data[];
  expect(lagret!.svarplikt_3412).toBe(false);
  expect(s.u().forstaatt).toBe(true);
  for (const feil of [true, 'nei', 0]) {
    lagret!.svarplikt_3412 = feil;
    expect(s.u().forstaatt).toBe(false);
  }
  delete lagret!.svarplikt_3412;
  expect(s.u().forstaatt).toBe(false);
});

it('en lagret utregning med postlag avvises (MM-U79, OV-U155)', () => {
  const s = medToPoster();
  const rad = svarVederlag(s, poster(30000), hoved);
  const [svar] = rad.data.svar as Data[];
  expect(s.u().forstaatt).toBe(true);
  expect(svar).not.toHaveProperty('utregning');
  svar!.utregning = {
    poster: [{ gjelder: lest(s)[0]!.gjelder, lag: [{ lag: 1, beloep: 30000 }] }],
  };
  expect(s.u().forstaatt).toBe(false);
});

it.each([
  'virkninger',
  'linje',
  'lag',
  'upaavirket',
  'uten_virkning',
  'innsigelser_lest_med',
  'beslutningsgrunnlag',
])('et sendt vederlagssvar avviser feltet %s (OV-U155, MM-U79)', (felt) => {
  const s = medToPoster();
  const rad = svarVederlag(s, poster(30000), hoved);
  const [svar] = rad.data.svar as Data[];
  expect(s.u().forstaatt).toBe(true);
  const standpunkter = svar!.standpunkter as Data[];
  const id = standpunkter[0]!.id;
  const virkninger = standpunkter.map((p) => ({ standpunkt: p.id, lag: 1 }));
  const linje = 'Byggherrens standpunkt: avslått.';
  const gamleFelt: Data = {
    virkninger,
    linje,
    lag: 1,
    upaavirket: [id],
    uten_virkning: [id],
    innsigelser_lest_med: [{ gjelder: svar!.gjelder, hjemmel: '34.1.2' }],
    beslutningsgrunnlag: { regelversjon: svar!.regelversjon, virkninger, linje, sammenfall: false },
  };
  expect(svar).not.toHaveProperty(felt);
  svar![felt] = gamleFelt[felt];
  expect(s.u().forstaatt).toBe(false);
  delete svar![felt];
  expect(s.u().forstaatt).toBe(true);
});

it.each(['virkninger', 'linje', 'upaavirket', 'uten_virkning', 'innsigelser_lest_med'])(
  'gjenlesing av to innsigelser lager ikke %s (MM-U79, OV-U155)',
  (felt) => {
    const s = medToPoster();
    svarVederlag(s, poster(30000), hoved);
    const u = utledJournal(structuredClone(s.journal), KJERNE);
    expect(u.forstaatt).toBe(true);
    const svar = u.spor.vederlag.gjeldendeSvar!;
    expect(utregningIVederlaget(svar.utregning).poster[0]!.ledd.map((l) => l.beloep)).toEqual([
      30000, 40000, 100000,
    ]);
    expect(svar.beslutningsgrunnlag).not.toHaveProperty(felt);
    expect(u.svar[svar.id]).not.toHaveProperty(felt);
  }
);
