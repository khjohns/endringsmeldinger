import { describe, expect, it } from 'vitest';
import { type Data, PAABEROPELSE, sak, vederlagskrav, vederlagssvar } from './brevsak.ts';
import { KJERNE } from '../versjon.ts';
import { avvikFraFormatet } from './formatprove.ts';
import { utledJournal } from '../sakstyper/register.ts';
import {
  standpunkteneMedVilkaar,
  kravposterI,
  utregningIVederlaget,
  vederlagskravetErAvslaatt,
} from '../spor/vederlag/format.ts';
import { vederlagsutkastet } from '../spor/vederlag/kommando.ts';

const regning = { beskrivelse: 'Rigging', oppgjoersform: 'regningsarbeid' };
const justert = {
  beskrivelse: 'Graving',
  oppgjoersform: 'enhetspriser',
  justert: true,
  enhetspris: '100 kr per enhet',
};
const fast = { beskrivelse: 'Betong', oppgjoersform: 'tilbud', beloep: 100000 };

function medKrav(...poster: Data[]) {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', vederlagskrav(poster));
  return s;
}
type Sak = ReturnType<typeof medKrav>;
function brev(s: Sak, poster: Record<string, Data>, hele: Data = {}) {
  const foer = s.u().spor.vederlag.gjeldendeSvar;
  const svar = vederlagssvar(s, poster, hele);
  return foer ? { type: 'revisjon', erstatter: foer.id, svar } : { type: 'brev', svar: [svar] };
}
const gjeldende = (s: Sak) => s.u().spor.vederlag.gjeldendeSvar!;
const ledd = (s: Sak) => utregningIVederlaget(gjeldende(s).utregning).poster.map((p) => p.ledd);

describe('oppgjørsformene (VS-U146 punkt 15)', () => {
  it.each([
    [regning, { aksepterer: true, varslet_i_tide: true }],
    [regning, { aksepterer: true, varslet_i_tide: false }],
    [regning, { aksepterer: false, varslet_i_tide: true }],
    [justert, { aksepterer: true, varslet_i_tide: false, godtar_justering: true }],
    [justert, { aksepterer: true, varslet_i_tide: false, godtar_justering: false }],
    [
      justert,
      {
        aksepterer: false,
        varslet_i_tide: false,
        oensket_oppgjoersform: 'regningsarbeid',
        hvis_kravets_form: true,
        godtar_justering: false,
      },
    ],
  ])('et nytt svar kan sendes etter standpunkt til $beskrivelse', (post, vurdering) => {
    const s = medKrav(post);
    s.send('BH', brev(s, { P1: vurdering }));
    expect(s.u().forstaatt).toBe(true);
    s.send('BH', brev(s, { P1: vurdering }));
    expect(s.u().forstaatt).toBe(true);
  });

  it('RS-22 og RS-23 gir bare oppgjørsformene i leddene', () => {
    const s = medKrav(regning, justert);
    s.send(
      'BH',
      brev(s, {
        P1: { aksepterer: true, varslet_i_tide: true, saerskilt_varslet_i_tide: false },
        P2: { aksepterer: true, varslet_i_tide: false, godtar_justering: true },
      })
    );
    expect(ledd(s)).toEqual([
      [
        {
          foererFram: ['34.1.3'],
          foererIkkeFram: [],
          oppgjoer: { form: 'regningsarbeid', begrenset_av: ['34.1.3'] },
        },
        { foererFram: [], foererIkkeFram: ['34.1.3'], oppgjoer: { form: 'regningsarbeid' } },
      ],
      [
        {
          foererFram: ['34.3.3'],
          foererIkkeFram: [],
          oppgjoer: { form: 'enhetspriser', justert: true, begrenset_av: ['34.3.3'] },
        },
        {
          foererFram: [],
          foererIkkeFram: ['34.3.3'],
          oppgjoer: { form: 'enhetspriser', justert: true },
        },
      ],
    ]);
  });

  it('RS-46 har avslaget på justeringen foran V6 og V7', () => {
    const s = medKrav(justert);
    s.send(
      'BH',
      brev(
        s,
        {
          P1: {
            aksepterer: true,
            varslet_i_tide: false,
            godtar_justering: false,
            saerskilt_varslet_i_tide: false,
          },
        },
        { hovedkrav_varslet_i_tide: false }
      )
    );
    expect(ledd(s)[0]?.map((l) => l.oppgjoer)).toEqual([
      { form: 'tapt' },
      { form: 'enhetspriser', begrenset_av: ['34.1.3'] },
      { form: 'enhetspriser', justert: true, begrenset_av: ['34.1.3', '34.3.3'] },
      { form: 'enhetspriser', justert: true, begrenset_av: ['34.3.3'] },
      { form: 'ikke_sagt' },
    ]);
  });

  it('merknaden etter punkt 34.4 hindrer ikke sammenfall (C9)', () => {
    const s = medKrav(regning);
    const rad = s.send(
      'BH',
      brev(s, { P1: { aksepterer: true, varslet_i_tide: false, mener_om_varselet: 'mangler' } })
    );
    expect(gjeldende(s).beslutningsgrunnlag.sammenfall).toBe(true);
    expect(ledd(s)[0]).toEqual([
      { foererFram: [], foererIkkeFram: [], oppgjoer: { form: 'regningsarbeid' } },
    ]);
    const lagret = (rad.data.svar as Data[])[0]!;
    expect(lagret).not.toHaveProperty('utregning');
    expect(lagret).not.toHaveProperty('beslutningsgrunnlag');
    expect(lagret.standpunkter).toContainEqual(
      expect.objectContaining({ art: 'merknad', mener: 'mangler' })
    );
    expect(lagret.standpunkter).not.toContainEqual(
      expect.objectContaining({ art: 'rettidighet', hjemmel: '34.4' })
    );
    const journal = structuredClone(s.journal);
    const gammel = (journal.at(-1)!.data.svar as Data[])[0]!;
    const formen = (gammel.standpunkter as Data[]).find((p) => p.art === 'oppgjoersform')!;
    expect(formen).toHaveProperty('kravets_form', 'regningsarbeid');
    expect(formen).not.toHaveProperty('hjemmel');
    expect(formen).toHaveProperty('godkjenner', 'regningsarbeid');
    expect(formen).not.toHaveProperty('aksepterer');
    delete formen.kravets_form;
    formen.hjemmel = '34.4';
    expect(utledJournal(journal, KJERNE).forstaatt).toBe(false);
    expect(utledJournal(s.journal, KJERNE).forstaatt).toBe(true);
  });

  it('V7 avvises mot fast sum og regningsarbeid, og godtas mot justerte enhetspriser', () => {
    const f = medKrav(fast);
    expect(
      f.avvist(
        'BH',
        brev(f, { P1: { aksepterer: true, vurdering: 'godkjent', varslet_i_tide: false } })
      )
    ).toBe('UGYLDIG_VURDERING');
    expect(f.avvist('BH', brev(f, { P1: { aksepterer: true, vurdering: 'godkjent' } }))).toBeNull();
    const r = medKrav(regning);
    expect(
      r.avvist(
        'BH',
        brev(r, { P1: { aksepterer: true, varslet_i_tide: false, godtar_justering: true } })
      )
    ).toBe('UGYLDIG_VURDERING');
    expect(r.avvist('BH', brev(r, { P1: { aksepterer: true, varslet_i_tide: false } }))).toBeNull();
    const j = medKrav(justert);
    expect(
      j.avvist(
        'BH',
        brev(j, { P1: { aksepterer: true, varslet_i_tide: false, godtar_justering: true } })
      )
    ).toBeNull();
  });

  it('taushet om varselet avvises også etter et tidligere svar', () => {
    const s = medKrav(regning);
    const svar = (v: Data) => brev(s, { P1: { aksepterer: true, ...v } });
    expect(s.avvist('BH', svar({}))).toBe('UGYLDIG_VURDERING');
    expect(s.vis('BH', svar({ varslet_i_tide: true }))!.join(' ')).not.toContain(
      'gir opp innsigelsen'
    );
    s.send('BH', svar({ varslet_i_tide: false }));
    expect(s.avvist('BH', svar({}))).toBe('UGYLDIG_VURDERING');
    expect(s.avvist('BH', svar({ varslet_i_tide: true }))).toBeNull();
  });

  it('bare én kravpost rammes av innsigelsen i vilkårene, brevet og utkastet', () => {
    const s = medKrav(justert, fast);
    const kommando = brev(s, {
      P1: { aksepterer: true, varslet_i_tide: false, godtar_justering: true },
      P2: { aksepterer: true, vurdering: 'godkjent' },
    });
    const [p1, p2] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    const [utkast] = kommando.svar as Data[];
    const lag = vederlagsutkastet(utkast as never, s.u(), KJERNE.regler).standpunkter;
    expect(lag.find((l) => l.art === 'beloep' && l.gjelder === p2!.id)?.forutsetninger).toEqual([]);
    const teksten = s.vis('BH', kommando)!.join(' ');
    expect(teksten).toContain('juster');
    s.send('BH', kommando);
    const { standpunkter, beslutningsgrunnlag } = gjeldende(s);
    const innsigelse = standpunkter.find((x) => x.art === 'rettidighet' && x.hjemmel === '34.3.3')!;
    expect(innsigelse).toMatchObject({ gjelder: p1!.id });
    expect(ledd(s).map((l) => l.map((x) => x.foererFram))).toEqual([[['34.3.3'], []], [[]]]);
    expect(beslutningsgrunnlag).not.toHaveProperty('linje');
    expect(teksten).toContain('P1');
    expect(teksten).toContain('P2');
  });
});

it('C8 avviser samme varsel to ganger og godtar én henvisning', () => {
  const s = medKrav(justert);
  const varsel = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.varsler![0]!.id;
  const svar = (varsler: string[]) =>
    brev(s, {
      P1: {
        aksepterer: true,
        varslet_i_tide: false,
        godtar_justering: true,
        mot_varslene: varsler,
      },
    });
  expect(s.avvist('BH', svar([varsel, varsel]))).toBe('UGYLDIG_VURDERING');
  expect(s.avvist('BH', svar([varsel]))).toBeNull();
});

it('VS-U164 lar byggherren beskrive med ord hva som står igjen', () => {
  const s = medKrav(regning);
  const svar = (v: Data) =>
    brev(
      s,
      { P1: { aksepterer: true, varslet_i_tide: true, ...v } },
      { hovedkrav_varslet_i_tide: false }
    );
  expect(s.avvist('BH', svar({ hvis_for_sent: 100 }))).toBe('UGYLDIG_VURDERING');
  const kommando = svar({ staar_igjen: 'Arbeidet etter 1. oktober' });
  expect(s.vis('BH', kommando)!.join(' ')).toContain('Arbeidet etter 1. oktober');
  s.send('BH', kommando);
  expect(ledd(s)[0]?.[0]).toEqual({
    foererFram: ['34.1.2'],
    foererIkkeFram: [],
    oppgjoer: { form: 'regningsarbeid', staar_igjen: 'Arbeidet etter 1. oktober' },
  });
});

it('RS-31 og RS-45 har justeringen subsidiært til den andre formen og avslaget foran V7', () => {
  const s = medKrav(justert);
  const svar = (v: Data) =>
    brev(s, {
      P1: {
        aksepterer: false,
        varslet_i_tide: false,
        oensket_oppgjoersform: 'regningsarbeid',
        ...v,
      },
    });
  expect(s.avvist('BH', svar({}))).toBe('UGYLDIG_VURDERING');
  s.send('BH', svar({ hvis_kravets_form: true, godtar_justering: true }));
  expect(ledd(s)[0]?.map((l) => l.oppgjoer)).toEqual([
    { form: 'regningsarbeid' },
    { form: 'enhetspriser', justert: true, begrenset_av: ['34.3.3'] },
    { form: 'enhetspriser', justert: true },
  ]);
  s.send('BH', svar({ hvis_kravets_form: true, godtar_justering: false }));
  expect(ledd(s)[0]?.map((l) => l.oppgjoer)).toEqual([
    { form: 'regningsarbeid' },
    { form: 'enhetspriser' },
    { form: 'enhetspriser', justert: true, begrenset_av: ['34.3.3'] },
    { form: 'ikke_sagt' },
  ]);
});

const spunt = { beskrivelse: 'Spunt', oppgjoersform: 'enhetspriser' };
const REGNING = { aksepterer: false, oensket_oppgjoersform: 'regningsarbeid' };
const teksten = (s: Sak, kommando: Data) =>
  s.vis('BH', kommando)!.join(' ').replace(/\s+/g, ' ').replaceAll('\u00a0', ' ');
const vilkaar = (s: Sak) =>
  standpunkteneMedVilkaar(gjeldende(s)).map(({ x, foran }) => [
    'hjemmel' in x ? x.hjemmel : x.art,
    foran.map((i) => i.vilkaar),
  ]);
const UANSETT = 'Svaret nedenfor for P1 gjelder bare dersom varselet etter punkt 34.1.3 kom i tide';

describe('innsigelsen etter punkt 34.1.3 uten fast beløp (VS-U153, VS-U160)', () => {
  it('V33: gjelder også for regningsarbeidet i vilkårene, utkastet og brevet', () => {
    const s = medKrav(justert);
    const kommando = brev(s, {
      P1: {
        ...REGNING,
        varslet_i_tide: false,
        saerskilt_varslet_i_tide: false,
        hvis_kravets_form: true,
        godtar_justering: false,
      },
    });
    const utkast = vederlagsutkastet((kommando.svar as Data[])[0] as never, s.u(), KJERNE.regler);
    expect(
      utkast.standpunkter.find((l) => l.art === 'rettidighet' && l.hjemmel === '34.1.3')
    ).toMatchObject({ besvart: true, iBrevet: true, forutsetninger: [] });
    const t = teksten(s, kommando);
    expect(t).toContain(
      'at varselet kom for sent og at totalentreprenøren derfor har tapt retten til å påberope seg de påløpte utgiftene som grunnlag for kravet.'
    );
    expect(t).not.toContain('varselet etter punkt 34.1.3 kom i tide');
    s.send('BH', kommando);
    expect(ledd(s)[0]![0]!.oppgjoer).toEqual({ form: 'regningsarbeid', begrenset_av: ['34.1.3'] });
    expect(ledd(s)[0]!.map((l) => l.foererIkkeFram)).toEqual([
      [],
      ['annen'],
      ['annen', 'avslag'],
      ['annen', 'avslag', '34.1.3'],
      ['annen', 'avslag', '34.1.3', '34.3.3'],
    ]);
    expect(vilkaar(s)).toEqual([
      ['34.3', []],
      ['34.3.2', ['annen']],
      ['34.1.3', []],
      ['34.3.3', ['annen', 'avslag']],
      ['beloep', ['annen', 'avslag', '34.3.3']],
    ]);
  });

  it('V30: avslaget på justeringen står foran innsigelsen etter punkt 34.1.3 i brevet og standpunktene, og prisene justeres ikke når svaret godtas', () => {
    const s = medKrav(justert);
    const kommando = brev(s, {
      P1: {
        aksepterer: true,
        varslet_i_tide: true,
        saerskilt_varslet_i_tide: false,
        godtar_justering: false,
      },
    });
    const t = teksten(s, kommando);
    const avslaget = t.indexOf('Byggherren bestrider at enhetsprisene skal justeres');
    const innsigelsen = t.indexOf('Varsel om særskilt vederlagsjustering');
    expect(avslaget).toBeGreaterThan(-1);
    expect(innsigelsen).toBeGreaterThan(avslaget);
    s.send('BH', kommando);
    expect(gjeldende(s).standpunkter.map((p) => ('hjemmel' in p ? p.hjemmel : p.art))).toEqual([
      '34.3',
      '34.3.2',
      '34.1.3',
      '34.3.3',
      'beloep',
    ]);
    expect(ledd(s)[0]!.map((l) => l.foererFram)).toEqual([['avslag', '34.1.3'], ['34.1.3'], []]);
    expect(vilkaar(s)).toEqual([
      ['34.3', []],
      ['34.3.2', []],
      ['34.1.3', []],
      ['34.3.3', []],
      ['beloep', ['avslag']],
    ]);
    s.send('TE', {
      type: 'aksept',
      spor: 'vederlag',
      svar: gjeldende(s).id,
      regelversjon: KJERNE.regler.versjon,
    });
    expect(ledd(s)[0]![0]!.oppgjoer).toEqual({ form: 'enhetspriser', begrenset_av: ['34.1.3'] });
  });

  it('RS-06: begge begrensningene gjelder i det første leddet, og bare justeringen er subsidiær', () => {
    const s = medKrav(justert);
    const kommando = brev(s, {
      P1: {
        aksepterer: true,
        varslet_i_tide: false,
        saerskilt_varslet_i_tide: false,
        godtar_justering: true,
      },
    });
    expect(teksten(s, kommando)).not.toContain(UANSETT);
    s.send('BH', kommando);
    expect(ledd(s)[0]!.map((l) => l.foererFram)).toEqual([['34.1.3', '34.3.3'], ['34.3.3'], []]);
    expect(vilkaar(s)).toEqual([
      ['34.1.3', []],
      ['34.3', []],
      ['34.3.3', []],
      ['34.3.2', ['34.3.3']],
      ['beloep', ['34.3.3']],
    ]);
  });

  it('RS-22: godtar regningsarbeidet uten vilkår, og et fast beløp med vilkår', () => {
    const s = medKrav(regning, fast);
    const v6 = { aksepterer: true, saerskilt_varslet_i_tide: false };
    const t = teksten(
      s,
      brev(s, {
        P1: { ...v6, varslet_i_tide: true },
        P2: { ...v6, vurdering: 'godkjent', begrenset_beloep: 40000 },
      })
    );
    expect(t).not.toContain(UANSETT);
    expect(t).toContain(
      'P1 Rigging Etter regning Regningsarbeid* P2 Betong 100 000 kr 40 000 kr* * Se unntaket ved kravposten.'
    );
    expect(t).toContain(
      'Godkjent Regningsarbeid, uten utgiftene som alt var påløpt (punkt 34.1.3) * Regningsarbeid hvis varselet etter punkt 34.1.3 kom i tide.'
    );
    expect(t).toContain(
      'Godkjent beløp 40 000 kr * 100 000 kr hvis varselet etter punkt 34.1.3 kom i tide.'
    );
  });
});

it.each([false, true])(
  'ett avslag på justeringen når byggherren vil bruke kontraktens enhetspriser, varslet i tide: %s (G7 a, VS-U158)',
  (iTide) => {
    const s = medKrav(justert);
    const posten = {
      aksepterer: false,
      oensket_oppgjoersform: 'enhetspriser',
      hvis_kravets_form: true,
      godtar_justering: false,
      varslet_i_tide: iTide,
    };
    const svar = { ...vederlagssvar(s, { P1: posten }), spor: 'vederlag' as const };
    const kommando = { type: 'brev', svar: [svar] };
    const utkast = vederlagsutkastet(svar, s.u(), KJERNE.regler);
    const t = teksten(s, kommando);
    s.send('BH', kommando);
    expect(ledd(s)[0]!.map((l) => l.foererFram)).toEqual(
      iTide ? [[]] : [['avslag', '34.3.3'], ['34.3.3'], []]
    );
    expect(t).not.toContain('* Kontraktens enhetspriser hvis avslaget på oppgjørsformen');
    if (!iTide) {
      const id = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.id;
      expect(
        utkast.standpunkter.find((x) => x.art === 'rettidighet' && x.hjemmel === '34.3.3')
          ?.forutsetninger
      ).toEqual([{ oppgjoersform: id }]);
      expect(t).toContain(
        'Innsigelsen har bare betydning hvis avslaget på justeringen av enhetsprisene ikke fører frem.'
      );
    }
    const kontroll = medKrav(justert);
    kontroll.send(
      'BH',
      brev(kontroll, { P1: { aksepterer: true, godtar_justering: false, varslet_i_tide: iTide } })
    );
    expect(ledd(s)).toEqual(ledd(kontroll));
  }
);

it('leser også et sendt svar med samme avslag ført to ganger (MM-U79, G7 a)', () => {
  const s = medKrav(justert);
  const rad = s.send(
    'BH',
    brev(s, {
      P1: {
        aksepterer: false,
        oensket_oppgjoersform: 'enhetspriser',
        hvis_kravets_form: true,
        godtar_justering: false,
        varslet_i_tide: false,
      },
    })
  );
  const [svar] = rad.data.svar as { standpunkter: Data[] }[];
  const bel = svar!.standpunkter.find((p) => p.art === 'beloep')!;
  expect(bel.rekkefolge).toEqual(['avslag', '34.3.3']);
  bel.rekkefolge = ['annen', 'avslag', '34.3.3'];
  expect(s.u().forstaatt).toBe(true);
  expect(ledd(s)[0]![0]!.oppgjoer).toEqual({ form: 'enhetspriser' });
  expect(vilkaar(s)).toContainEqual(['34.3.3', ['avslag']]);
  bel.rekkefolge = ['annen', '34.3.3'];
  expect(s.u().forstaatt).toBe(false);
});

it('avviser enhetspriser uten justering når det ikke er sagt hva som gjelder hvis prisene justeres (G7 a)', () => {
  const s = medKrav(justert);
  const svar = (v: Data) =>
    brev(s, {
      P1: { aksepterer: false, oensket_oppgjoersform: 'enhetspriser', varslet_i_tide: true, ...v },
    });
  expect(s.avvist('BH', svar({}))).toBe('UGYLDIG_VURDERING');
  const kommando = svar({ hvis_kravets_form: true, godtar_justering: true });
  const t = teksten(s, kommando);
  expect(t).toContain(
    'Byggherren bestrider at enhetsprisene skal justeres og mener at P1 skal gjøres opp etter kontraktens enhetspriser.'
  );
  expect(t).toContain('gjelder bare hvis avslaget på justeringen av enhetsprisene ikke fører frem');
  expect(t).not.toContain('godtar ikke oppgjør etter kontraktens enhetspriser');
  s.send('BH', kommando);
  expect(ledd(s)[0]!.map((l) => l.oppgjoer)).toEqual([
    { form: 'enhetspriser' },
    { form: 'enhetspriser', justert: true },
  ]);
});

it.each([
  ['34.1.3', regning, { varslet_i_tide: true }, 'saerskilt_varslet_i_tide'],
  ['34.3.3', spunt, {}, 'varslet_i_tide'],
] as const)(
  'nytt svar etter innsigelse etter punkt %s krever uttrykkelig standpunkt (VS-U178)',
  (hjemmel, post, resten, felt) => {
    const s = medKrav(post);
    const svar = (v: Data) => brev(s, { P1: { aksepterer: true, ...resten, ...v } });
    const [p1] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    const spoersmaal = { spoersmaal: felt, gjelder: p1.id };
    const utkast = () =>
      vederlagsutkastet(
        vederlagssvar(s, { P1: { aksepterer: true, ...resten } }) as Parameters<
          typeof vederlagsutkastet
        >[0],
        s.u(),
        KJERNE.regler
      );
    expect(utkast().valgfri).toContainEqual(spoersmaal);
    expect(teksten(s, svar({}))).not.toContain('gir opp');
    s.send('BH', svar({ [felt]: false }));
    expect(teksten(s, svar({ [felt]: false }))).not.toContain('gir opp');
    expect.soft(s.avvist('BH', svar({}))).toBe('UGYLDIG_VURDERING');
    const etter = utkast();
    expect.soft(etter.valgfri).not.toContainEqual(spoersmaal);
    expect.soft(etter.ubesvart).toContainEqual(spoersmaal);
    expect(teksten(s, svar({ [felt]: true }))).toContain(
      'Byggherren har ingen innsigelse mot varselet.'
    );
    s.send('BH', svar({ [felt]: true }));
    expect(s.u().forstaatt).toBe(true);
    expect(gjeldende(s).standpunkter).toContainEqual(
      expect.objectContaining({ hjemmel, iTide: true })
    );
    expect(s.avvist('BH', svar({}))).toBe('UGYLDIG_VURDERING');
  }
);

it.each([
  ['34.1.3', regning, 'saerskilt_varslet_i_tide', 'saerskilt_mener_om_varselet'],
  ['34.3.3', justert, 'varslet_i_tide', 'mener_om_varselet'],
] as const)(
  'endret innsigelse etter punkt %s omtales uten tidligere grunn (VS-U178)',
  (_hjemmel, post, felt, mener) => {
    const s = medKrav(post);
    const svar = (v: Data) =>
      brev(s, {
        P1: {
          aksepterer: true,
          varslet_i_tide: true,
          ...(post === justert ? { godtar_justering: true } : {}),
          [felt]: false,
          ...v,
        },
      });
    s.send('BH', svar({}));
    expect(teksten(s, svar({ [mener]: 'mangler' }))).toMatch(
      /gjør gjeldende at varselet mangler og at/
    );
    expect(teksten(s, svar({})), 'kontrollsak: samme innsigelse').toMatch(/kom for sent og at/);
  }
);

it('endret innsigelse etter punkt 34.1.2 omtales uten tidligere grunn (VS-U178)', () => {
  const s = medKrav(regning);
  const svar = (hele: Data) =>
    brev(
      s,
      { P1: { aksepterer: true, varslet_i_tide: true } },
      { hovedkrav_varslet_i_tide: false, ...hele }
    );
  s.send('BH', svar({ mener_om_varselet: 'mangler' }));
  expect(teksten(s, svar({}))).toContain('kom for sent og at ');
  expect(teksten(s, svar({}))).not.toContain(' om at varselet mangler, og at ');
  expect(teksten(s, svar({ mener_om_varselet: 'mangler' }))).not.toContain(' om at varselet');
});

it('nytt svar etter innsigelse etter punkt 34.1.2 krever uttrykkelig standpunkt også ved en endring', () => {
  const s = medKrav(regning);
  const svar = (hele: Data) => brev(s, { P1: { aksepterer: true, varslet_i_tide: true } }, hele);
  expect(teksten(s, svar({}))).not.toContain('gir opp');
  s.send('BH', svar({ hovedkrav_varslet_i_tide: false }));
  expect(s.avvist('BH', svar({}))).toBe('UGYLDIG_VURDERING');
  const valgt = svar({ hovedkrav_varslet_i_tide: true });
  expect(teksten(s, valgt)).toContain('Byggherren har ingen innsigelse mot varselet.');
  s.send('BH', valgt);
  expect(ledd(s)).toEqual([
    [{ foererFram: [], foererIkkeFram: [], oppgjoer: { form: 'regningsarbeid' } }],
  ]);
  expect(s.avvist('BH', svar({}))).toBe('UGYLDIG_VURDERING');
});

it('RS-17: brevet og journalen sier hvilket av varslene innsigelsen gjelder', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const varsler = ['stein', 'vinter'].map((gjelder) => {
    const { data } = s.send('TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel: '34.3.3', arbeid: gjelder }],
    });
    return { hjemmel: '34.3.3', varsel: (data.utsagn as Data[])[0]!.id, gjelder };
  });
  s.send('TE', vederlagskrav([{ ...justert, varsler }]));
  const [stein, vinter] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.varsler!;
  const svar = (mot: string[]) =>
    brev(s, {
      P1: { aksepterer: true, varslet_i_tide: false, godtar_justering: true, mot_varslene: mot },
    });
  expect(s.avvist('BH', svar(['ukjent']))).toBe('UGYLDIG_VURDERING');
  expect(teksten(s, svar([stein!.id, vinter!.id]))).not.toContain('Innsigelsen gjelder bare');
  const t = teksten(s, svar([vinter!.id]));
  expect(t).toContain('Innsigelsen gjelder bare varselet om «vinter».');
  expect(t).toContain('varselet om «vinter» i brev 3 av');
  s.send('BH', svar([vinter!.id]));
  expect(gjeldende(s).standpunkter).toContainEqual(
    expect.objectContaining({ hjemmel: '34.3.3', iTide: false, motVarslene: [vinter!.id] })
  );
  const journal = structuredClone(s.journal);
  const lagret = (journal.at(-1)!.data.svar as Data[])[0]!.standpunkter as Data[];
  lagret.find((p) => p.hjemmel === '34.3.3')!.mot_varslene = ['ukjent'];
  expect(utledJournal(journal, KJERNE).forstaatt).toBe(false);
});

it('innsigelsen etter punkt 34.3.3 uten eget ledd gjelder bare hvis enhetspriser legges til grunn', () => {
  const s = medKrav(spunt);
  const vilkaaret =
    'Innsigelsen har bare betydning hvis avslaget på oppgjørsformen ikke fører frem.';
  const v7 = { varslet_i_tide: false };
  expect(teksten(s, brev(s, { P1: { ...REGNING, ...v7 } }))).toContain(vilkaaret);
  expect(teksten(s, brev(s, { P1: { aksepterer: true, ...v7 } }))).not.toContain(vilkaaret);
});

it('forutsetter ikke innsigelsen etter punkt 34.1.2 for en kravpost byggherren sier at den ikke gjelder (VS-U165)', () => {
  const s = medKrav(justert, justert);
  const innsigelsene = {
    aksepterer: true,
    varslet_i_tide: false,
    saerskilt_varslet_i_tide: false,
    godtar_justering: true,
  };
  const kommando = brev(
    s,
    { P1: innsigelsene, P2: { ...innsigelsene, hvis_for_sent: 'gjelder_ikke' } },
    { hovedkrav_varslet_i_tide: false }
  );
  const deler = s.vis('BH', kommando)!.map((del) => del.replaceAll('\u00a0', ' '));
  expect(deler.join('\n')).toContain(
    'Del 3 og 4 gjelder bare dersom innsigelsen etter punkt 34.1.2 (del 2) ikke fører frem, med unntakene som står ved kravpostene.'
  );
  const [p1, p2] = deler.find((a) => a.includes('De enkelte kravpostene'))!.split('P2\tGraving');
  const unntak = '* Innsigelsen etter punkt 34.1.2 gjelder ikke denne kravposten.';
  expect(p1).not.toContain('34.1.2');
  expect(p2).toContain(unntak);
  expect(p2!.replace(unntak, '')).not.toContain('34.1.2');
  for (const post of [p1, p2])
    expect(post).toContain(
      '* Justerte enhetspriser hvis ingen av innsigelsene etter punkt 34.1.3 og 34.3.3 fører frem.'
    );
});

it('kravet er ikke avslått når noe står igjen (VS-U164)', () => {
  const s = medKrav(regning);
  const svar = (v: Data) =>
    brev(
      s,
      { P1: { aksepterer: false, varslet_i_tide: true, ...v } },
      {
        hovedkrav_varslet_i_tide: false,
      }
    );
  const [post] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
  s.send('BH', svar({ staar_igjen: 'Graving' }));
  expect(vederlagskravetErAvslaatt(gjeldende(s), post!.id)).toBe(false);
  s.send('BH', svar({}));
  expect(vederlagskravetErAvslaatt(gjeldende(s), post!.id)).toBe(true);
});

it('svaret på varselet etter punkt 34.4 uten merknad lagres uten tomme felt', () => {
  const s = medKrav(regning);
  const svar = (iTide: boolean) => brev(s, { P1: { aksepterer: true, varslet_i_tide: iTide } });
  expect(avvikFraFormatet(s.send('BH', svar(true)))).toEqual([]);
  expect(avvikFraFormatet(s.send('BH', svar(false)))).toEqual([]);
  expect(gjeldende(s).standpunkter).toContainEqual(
    expect.objectContaining({ hjemmel: '34.4', iTide: false, mener: 'for_sent' })
  );
});

it.each([
  ['en annen form', { P1: REGNING, P2: { ...REGNING, oensket_oppgjoersform: 'enhetspriser' } }],
  ['bare avslag', { P1: { aksepterer: false }, P2: { aksepterer: false } }],
  [
    'innsigelser mot begge',
    {
      P1: {
        aksepterer: true,
        varslet_i_tide: false,
        saerskilt_varslet_i_tide: false,
        godtar_justering: false,
      },
      P2: { aksepterer: true, varslet_i_tide: false, saerskilt_varslet_i_tide: false },
    },
  ],
] as [string, Record<string, Data>][])(
  'to kravposter med %s: godtakelsen, et nytt svar og et nytt krav',
  (_navn, poster) => {
    const iTide = (p: Data) => ({ varslet_i_tide: true, ...p });
    const vurdering = { P1: iTide(poster.P1!), P2: iTide(poster.P2!) };
    const s = medKrav(justert, regning);
    s.send('BH', brev(s, vurdering));
    s.send('BH', brev(s, vurdering));
    const foerste = ledd(s).map((l) => l[0]!.oppgjoer);
    s.send('TE', {
      type: 'aksept',
      spor: 'vederlag',
      svar: gjeldende(s).id,
      regelversjon: KJERNE.regler.versjon,
    });
    expect(s.u().spor.vederlag.enighet?.grunnlag.svar).toBe(gjeldende(s).id);
    expect(ledd(s).map((l) => l[0]!.oppgjoer)).toEqual(foerste);
    const [p1, p2] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
    s.send(
      'TE',
      vederlagskrav([
        { ...justert, id: p1!.id, varsler: [{ hjemmel: '34.3.3', kravet: true }] },
        { ...regning, id: p2!.id, varsler: [{ hjemmel: '34.4', kravet: true }] },
      ])
    );
    expect(s.u().forstaatt).toBe(true);
    const ja = { aksepterer: true, varslet_i_tide: true, saerskilt_varslet_i_tide: true };
    const nytt = vederlagssvar(s, { P1: { ...ja, godtar_justering: true }, P2: ja });
    s.send('BH', { type: 'brev', svar: [nytt] });
    expect(s.u().forstaatt).toBe(true);
    expect(ledd(s).map((l) => l.map((x) => x.oppgjoer))).toEqual([
      [{ form: 'enhetspriser', justert: true }],
      [{ form: 'regningsarbeid' }],
    ]);
  }
);
