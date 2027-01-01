import { vederlagssvaret } from '../spor/vederlag/visning.ts';
import { forhold } from './omleggingsforloep.ts';
import { sakslinjen, senkningen } from '../utledning/visning.ts';
import { describe, expect, it } from 'vitest';
import { type Data, PAABEROPELSE, sak, vederlagskrav, vederlagssvar } from './brevsak.ts';
import { utledJournal } from '../sakstyper/register.ts';
import { KJERNE } from '../versjon.ts';
import { beloepeneILeddene, kravposterI, svarenePaaKravpostene } from '../spor/vederlag/format.ts';
import { tidligereSvar } from '../utledning/innsigelser.ts';
import { vederlagsutkastet } from '../spor/vederlag/kommando.ts';

const medKrav = (saerskilt: boolean, svikt = false) => {
  const s = sak();
  s.send(
    'TE',
    svikt
      ? {
          ...PAABEROPELSE,
          innhold: {
            hovedkategori: 'svikt',
            underkategori: 'medvirkning',
            klar_over_forholdet: '2026-09-01',
          },
        }
      : PAABEROPELSE
  );
  s.send(
    'TE',
    vederlagskrav([
      {
        beskrivelse: 'Arbeid',
        oppgjoersform: 'tilbud',
        beloep: 100000,
        ...(saerskilt ? { saerskilt: 'produktivitet' } : {}),
      },
    ])
  );
  return s;
};
const svar = (s: ReturnType<typeof medKrav>, post: Data, hele: Data = {}) => ({
  type: 'brev',
  svar: [vederlagssvar(s, { P1: { aksepterer: true, vurdering: 'godkjent', ...post } }, hele)],
});

describe('innsigelser mot vederlagskravet (VS-U146, VS-U167)', () => {
  it.each(['nei', 0])('avviser %s i ja/nei-feltet etter punkt 34.1.2', (verdi) => {
    const s = medKrav(false, true);
    expect(s.avvist('BH', svar(s, {}, { hovedkrav_varslet_i_tide: verdi }))).toBe(
      'UGYLDIG_VURDERING'
    );
    expect(s.avvist('BH', svar(s, {}, { hovedkrav_varslet_i_tide: true }))).toBeNull();
  });
  it.each(['nei', 0])('avviser %s i ja/nei-feltet etter punkt 34.1.3', (verdi) => {
    const s = medKrav(true);
    expect(s.avvist('BH', svar(s, { saerskilt_varslet_i_tide: verdi }))).toBe('UGYLDIG_VURDERING');
    expect(s.avvist('BH', svar(s, { saerskilt_varslet_i_tide: true }))).toBeNull();
  });
  it('tar imot innsigelsen etter punkt 34.1.3 på en vanlig kravpost', () => {
    const s = medKrav(false);
    const innsigelse = { saerskilt_varslet_i_tide: false };
    expect(s.avvist('BH', svar(s, { ...innsigelse, begrenset_beloep: 110000 }))).toBe(
      'UGYLDIG_VURDERING'
    );
    s.send('BH', svar(s, { ...innsigelse, begrenset_beloep: 40000 }));
    const gjeldende = s.u().spor.vederlag.gjeldendeSvar!;
    expect([...beloepeneILeddene(gjeldende.utregning).values()]).toEqual([[40000, 100000]]);
  });
});

describe('beløp i leddene (VS-U165)', () => {
  it('godkjenner beløpene i stigende rekkefølge og ved godtakelse', () => {
    const s = medKrav(true, true);
    const hele = { hovedkrav_varslet_i_tide: false };
    const post = { saerskilt_varslet_i_tide: false, begrenset_beloep: 60000 };
    expect(s.avvist('BH', svar(s, { ...post, hvis_for_sent: 70000 }, hele))).toBe(
      'UGYLDIG_VURDERING'
    );
    s.send('BH', svar(s, { ...post, hvis_for_sent: 40000 }, hele));
    const gjeldende = s.u().spor.vederlag.gjeldendeSvar!;
    expect([...beloepeneILeddene(gjeldende.utregning).values()]).toEqual([[40000, 60000, 100000]]);
    s.send('TE', {
      type: 'aksept',
      spor: 'vederlag',
      svar: gjeldende.id,
      regelversjon: KJERNE.regler.versjon,
    });
    expect(s.u().spor.vederlag.enighet!.grunnlag.utfall.beloep).toBe(40000);
  });
  it('tar imot innsigelsen etter punkt 34.1.2 også ved endring', () => {
    const s = medKrav(false);
    s.send('BH', svar(s, { hvis_for_sent: 40000 }, { hovedkrav_varslet_i_tide: false }));
    expect([...beloepeneILeddene(s.u().spor.vederlag.gjeldendeSvar!.utregning).values()]).toEqual([
      [40000, 100000],
    ]);
  });
});

it('en innsigelse etter punkt 34.1.2 gjelder minst én kravpost', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send(
    'TE',
    vederlagskrav([
      { beskrivelse: 'Betong', oppgjoersform: 'tilbud', beloep: 120000 },
      { beskrivelse: 'Armering', oppgjoersform: 'tilbud', beloep: 80000 },
    ])
  );
  const svar = (verdi: Data) => ({
    type: 'brev',
    svar: [
      vederlagssvar(
        s,
        {
          P1: { aksepterer: true, vurdering: 'godkjent', hvis_for_sent: 'gjelder_ikke' },
          P2: { aksepterer: true, vurdering: 'godkjent', ...verdi },
        },
        { hovedkrav_varslet_i_tide: false }
      ),
    ],
  });
  expect(s.avvist('BH', svar({ hvis_for_sent: 'gjelder_ikke' }))).toBe('UGYLDIG_VURDERING');
  s.send('BH', svar({}));
  expect([...beloepeneILeddene(s.u().spor.vederlag.gjeldendeSvar!.utregning).values()]).toEqual([
    [120000],
    [0, 80000],
  ]);
});

it.each(['mangler', 'for_sent', 'for_sent_og_mangler'])(
  'tar imot innsigelsen %s etter punkt 34.1.2',
  (mener) => {
    const s = medKrav(false);
    expect(
      s.avvist('BH', svar(s, {}, { hovedkrav_varslet_i_tide: false, mener_om_varselet: 'nei' }))
    ).toBe('UGYLDIG_VURDERING');
    s.send('BH', svar(s, {}, { hovedkrav_varslet_i_tide: false, mener_om_varselet: mener }));
    expect(s.u().spor.vederlag.gjeldendeSvar!.standpunkter[0]).toMatchObject({ mener });
  }
);

it.each([true, false])('LD-2, med unntak for betongen %s', (unntak) => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send(
    'TE',
    vederlagskrav([
      {
        beskrivelse: 'Betong',
        oppgjoersform: 'tilbud',
        beloep: 120000,
        saerskilt: 'produktivitet',
      },
      {
        beskrivelse: 'Armering',
        oppgjoersform: 'tilbud',
        beloep: 80000,
        saerskilt: 'produktivitet',
      },
    ])
  );
  s.send('BH', {
    type: 'brev',
    svar: [
      vederlagssvar(
        s,
        {
          P1: {
            aksepterer: true,
            vurdering: 'godkjent',
            saerskilt_varslet_i_tide: false,
            begrenset_beloep: 40000,
            ...(unntak ? { hvis_for_sent: 'gjelder_ikke' } : {}),
          },
          P2: { aksepterer: true, vurdering: 'godkjent', saerskilt_varslet_i_tide: true },
        },
        { hovedkrav_varslet_i_tide: false }
      ),
    ],
  });
  const gjeldende = s.u().spor.vederlag.gjeldendeSvar!;
  const [betong, armering] = [...beloepeneILeddene(gjeldende.utregning).values()];
  expect(betong).toEqual(unntak ? [40000, 120000] : [0, 40000, 120000]);
  expect(armering).toEqual([0, 80000]);
  expect([
    betong![0]! + armering![0]!,
    betong!.at(-2)! + armering![1]!,
    betong!.at(-1)! + armering![1]!,
  ]).toEqual([unntak ? 40000 : 0, 120000, 200000]);
  s.send('TE', {
    type: 'aksept',
    spor: 'vederlag',
    svar: gjeldende.id,
    regelversjon: KJERNE.regler.versjon,
  });
  expect(s.u().spor.vederlag.enighet!.grunnlag.utfall.beloep).toBe(unntak ? 40000 : 0);
});

it('RS-12 avviser 60 / 40 og godtar 40 / 60', () => {
  const s = medKrav(true);
  const vurdering = { vurdering: 'delvis', saerskilt_varslet_i_tide: false };
  expect(
    s.avvist('BH', svar(s, { ...vurdering, godkjent_beloep: 40000, begrenset_beloep: 60000 }))
  ).toBe('UGYLDIG_VURDERING');
  expect(
    s.avvist('BH', svar(s, { ...vurdering, godkjent_beloep: 60000, begrenset_beloep: 40000 }))
  ).toBeNull();
});

it('et nytt fullt svar leses uten innsigelsen i det forrige (VS-U146 punkt 12)', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', vederlagskrav([{ beskrivelse: 'Arbeid', oppgjoersform: 'regningsarbeid' }]));
  const svar = (verdi: Data) => vederlagssvar(s, { P1: { aksepterer: true, ...verdi } });
  expect(s.avvist('BH', { type: 'brev', svar: [svar({ varslet_i_tide: true })] })).toBeNull();
  s.send('BH', { type: 'brev', svar: [svar({ varslet_i_tide: false })] });
  const gjeldende = s.u().spor.vederlag.gjeldendeSvar!;
  s.send('BH', { type: 'revisjon', erstatter: gjeldende.id, svar: svar({ varslet_i_tide: true }) });
  expect(s.u().spor.vederlag.gjeldendeSvar!.beslutningsgrunnlag).not.toHaveProperty(
    'innsigelser_lest_med'
  );
});

it('lagrer standpunktene, og regner ut leddene når journalen leses', () => {
  const s = medKrav(false);
  const rad = s.send('BH', svar(s, { hvis_for_sent: 40000 }, { hovedkrav_varslet_i_tide: false }));
  const lagret = (rad.data.svar as Data[])[0]!;
  expect(lagret).toHaveProperty('regelversjon');
  expect(lagret).not.toHaveProperty('utregning');
  expect(lagret).not.toHaveProperty('beslutningsgrunnlag');
  const journal = structuredClone(s.journal);
  const ny = (journal.at(-1)!.data.svar as Data[])[0]!;
  const bel = (ny.standpunkter as Data[]).find((p) => p.art === 'beloep')!;
  bel.hvis_for_sent = 110000;
  expect(utledJournal(journal, KJERNE).forstaatt).toBe(false);
  expect(s.u().forstaatt).toBe(true);
});

const justert = {
  beskrivelse: 'Graving',
  oppgjoersform: 'enhetspriser',
  justert: true,
  enhetspris: '100 kr per enhet',
};
const regning = { beskrivelse: 'Rigging', oppgjoersform: 'regningsarbeid' };
const fast = (beskrivelse: string, beloep: number) => ({
  beskrivelse,
  oppgjoersform: 'tilbud',
  beloep,
});
const medKravposter = (...kravposter: Data[]) => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', vederlagskrav(kravposter));
  return s;
};
const godkjent = { aksepterer: true, vurdering: 'godkjent' };
const FOR_SENT = { hovedkrav_varslet_i_tide: false };
const brev = (s: ReturnType<typeof sak>, poster: Record<string, Data>, hele: Data = {}) => {
  const foer = s.u().spor.vederlag.gjeldendeSvar;
  const nytt = vederlagssvar(s, poster, hele);
  return foer
    ? { type: 'revisjon', erstatter: foer.id, svar: nytt }
    : { type: 'brev', svar: [nytt] };
};
const gjeldendeSvar = (s: ReturnType<typeof sak>) => s.u().spor.vederlag.gjeldendeSvar!;
const leddene = (s: ReturnType<typeof sak>) => [
  ...beloepeneILeddene(gjeldendeSvar(s).utregning).values(),
];
const vilkaarene = (s: ReturnType<typeof sak>) =>
  svarenePaaKravpostene(gjeldendeSvar(s)).map((p) => p.ledd.at(-1)!.foererIkkeFram);

describe('innsigelsen mot varselet for kravposten (VS-U146 punkt 12 og 14)', () => {
  it.each([
    ['34.4', regning, {}],
    ['34.3.3', justert, { godtar_justering: true }],
  ])('svaret må si om varselet etter punkt %s', (_, kravpost, resten) => {
    const s = medKravposter(kravpost);
    const svaret = (verdi: Data) => brev(s, { P1: { aksepterer: true, ...resten, ...verdi } });
    expect(s.avvist('BH', svaret({}))).toBe('UGYLDIG_VURDERING');
    expect(s.avvist('BH', svaret({ varslet_i_tide: true }))).toBeNull();
    expect(s.avvist('BH', svaret({ varslet_i_tide: false }))).toBeNull();
  });

  it('brevet sier at byggherren ikke har innsigelse etter punkt 34.4 bare når de har hatt den (VS-U179)', () => {
    const s = medKravposter(regning);
    const svaret = (iTide: boolean) => brev(s, { P1: { aksepterer: true, varslet_i_tide: iTide } });
    const utenInnsigelse = () =>
      s
        .vis('BH', svaret(true))!
        .filter((avsnitt) => avsnitt.includes('Byggherren har ingen innsigelse mot varselet.'));
    expect(utenInnsigelse()).toEqual([]);
    s.send('BH', svaret(false));
    expect(utenInnsigelse()).toHaveLength(1);
  });

  it.each(['mangler', 'for_sent', 'for_sent_og_mangler'])(
    'tar imot at varselet etter punkt 34.3.3, 34.4 og 34.1.3 er %s',
    (mener) => {
      const s = medKravposter({ ...justert, saerskilt: 'produktivitet' }, regning);
      const svaret = (verdi: string, iTide = false) => {
        const varselet = { varslet_i_tide: iTide, mener_om_varselet: verdi };
        return brev(s, {
          P1: {
            aksepterer: true,
            godtar_justering: true,
            saerskilt_varslet_i_tide: false,
            saerskilt_mener_om_varselet: mener,
            ...varselet,
          },
          P2: { aksepterer: true, ...varselet },
        });
      };
      expect(s.avvist('BH', svaret('nei'))).toBe('UGYLDIG_VURDERING');
      expect(s.avvist('BH', svaret(mener, true))).toBe('UGYLDIG_VURDERING');
      s.send('BH', svaret(mener));
      expect(
        gjeldendeSvar(s).standpunkter.flatMap((p) =>
          p.art === 'rettidighet' ? [[p.hjemmel, p.mener]] : []
        )
      ).toEqual([
        ['34.1.3', mener],
        ['34.3.3', mener],
        ['34.4', mener],
      ]);
    }
  );
});

it('én innsigelse gjelder alle varslene etter punkt 34.1.3 kravposten bygger på (VS-U166)', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const varsel = (gjelder: string) => {
    const { data } = s.send('TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel: '34.1.3', gjelder }],
    });
    return (data.utsagn as Data[])[0]!.id;
  };
  const varsler = ['Venting', 'Ekstra mannskap'].map((gjelder) => ({
    hjemmel: '34.1.3',
    varsel: varsel(gjelder),
    gjelder,
  }));
  s.send('TE', vederlagskrav([{ ...fast('Betong', 100000), saerskilt: 'produktivitet', varsler }]));
  expect(kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.varsler).toHaveLength(2);
  const svaret = (begrenset: number) =>
    brev(s, {
      P1: { ...godkjent, saerskilt_varslet_i_tide: false, begrenset_beloep: begrenset },
    });
  s.send('BH', svaret(40000));
  s.send('BH', svaret(50000));
  expect(leddene(s)).toEqual([[50000, 100000]]);
  s.send('BH', brev(s, { P1: { ...godkjent, saerskilt_varslet_i_tide: true } }));
  expect(leddene(s)).toEqual([[100000]]);
});

describe('kravposter med ulikt antall ledd (VS-U165)', () => {
  const poster = (hvisForSent: number): Record<string, Data> => ({
    P1: {
      ...godkjent,
      saerskilt_varslet_i_tide: false,
      begrenset_beloep: 60000,
      hvis_for_sent: hvisForSent,
    },
    P2: { ...godkjent, hvis_for_sent: 'gjelder_ikke' },
    P3: {
      aksepterer: true,
      saerskilt_varslet_i_tide: false,
      varslet_i_tide: false,
      godtar_justering: true,
    },
  });
  const saken = () =>
    medKravposter(fast('Betong', 100000), fast('Armering', 80000), {
      ...justert,
      saerskilt: 'produktivitet',
    });

  it('tre innsigelser mot én kravpost gir fire ledd, og en unntatt kravpost har ett', () => {
    const s = saken();
    s.send('BH', brev(s, poster(10000), FOR_SENT));
    expect(leddene(s)).toEqual([[10000, 60000, 100000], [80000], [0, null, null, null]]);
    expect(vilkaarene(s)).toEqual([['34.1.2', '34.1.3'], [], ['34.1.2', '34.1.3', '34.3.3']]);
    const foranBeloepene = () => {
      const u = s.u();
      return vederlagssvaret(u, u.spor.vederlag.gjeldendeSvar!)
        .standpunkter.filter(({ x }) => x.art === 'beloep')
        .map(({ foran }) => foran.map((p) => p.vilkaar));
    };
    // Også den unntatte posten på 80 000 kr forutsetter at forholdet gir rett (VS-U169).
    expect(sakslinjen(s.u()).vederlag.svar_betinget).toBe('ubesvart');
    const forventet = [['34.1.2', '34.1.3'], [], ['34.1.2', '34.3.3']];
    expect(foranBeloepene()).toEqual(forventet);
    forhold(s, { resultat: 'godkjent', grunnlag_varslet_i_tide: true });
    expect(sakslinjen(s.u()).vederlag.svar_betinget).toBeUndefined();
    expect(foranBeloepene()).toEqual(forventet);
  });

  it('en unntatt kravpost med en egen innsigelse begynner i det første leddet', () => {
    const s = saken();
    const alle = poster(10000);
    const unntatt = { ...alle, P3: { ...alle.P3, hvis_for_sent: 'gjelder_ikke' } };
    s.send('BH', brev(s, unntatt, FOR_SENT));
    expect(leddene(s)[2]).toEqual([null, null, null]);
    expect(vilkaarene(s)).toEqual([['34.1.2', '34.1.3'], [], ['34.1.3', '34.3.3']]);
  });

  it('utkastet viser det samme leddet som brevet for en unntatt kravpost', () => {
    const s = saken();
    const [svaret] = brev(s, poster(10000), FOR_SENT).svar as Data[];
    const lag = vederlagsutkastet(svaret as never, s.u(), KJERNE.regler).standpunkter;
    expect(lag.filter((l) => l.art === 'beloep').map((l) => l.forutsetninger)).toEqual([
      [{ innsigelse: '34.1.2' }, { innsigelse: '34.1.3' }],
      [],
      [{ innsigelse: '34.1.2' }, { innsigelse: '34.3.3' }],
    ]);
    expect(lag.find((l) => l.art === 'justering')?.forutsetninger).toEqual([
      { innsigelse: '34.1.2' },
      { innsigelse: '34.3.3' },
    ]);
  });

  it('et nytt svar som endrer ett tall, erstatter bare det tallet i leddene', () => {
    const s = saken();
    s.send('BH', brev(s, poster(10000), FOR_SENT));
    // VS-U178 vilkår 2: etter innsigelsen må også P2 ha et svar om varselet etter punkt 34.1.3.
    const alle = (hvisForSent: number) => {
      const p = poster(hvisForSent);
      return { ...p, P2: { ...p.P2, saerskilt_varslet_i_tide: true } };
    };
    s.send('BH', brev(s, alle(20000), FOR_SENT));
    expect(leddene(s)).toEqual([[20000, 60000, 100000], [80000], [0, null, null, null]]);
    expect(gjeldendeSvar(s).utregning.godkjent_beloep).toBe(100000);
    s.send('BH', brev(s, alle(10000), FOR_SENT));
    expect(senkningen(s.u(), 'vederlag')?.senket).toEqual([
      {
        gjelder: svarenePaaKravpostene(gjeldendeSvar(s))[0]!.gjelder,
        foererFram: ['34.1.2', '34.1.3'],
        foererIkkeFram: [],
        foer: 20000,
        naa: 10000,
      },
    ]);
  });
});

it('et nytt svar gjentar innsigelsen etter punkt 34.1.3 mot en vanlig kravpost (VS-U146 punkt 13)', () => {
  const s = medKravposter(fast('Betong', 100000), fast('Armering', 80000));
  const svaret = (begrenset: number, p2: Data = {}) =>
    brev(s, {
      P1: { ...godkjent, saerskilt_varslet_i_tide: false, begrenset_beloep: begrenset },
      P2: { ...godkjent, ...p2 },
    });
  s.send('BH', svaret(40000));
  const { gjeldendeKrav, gjeldendeSvar: foerste } = s.u().spor.vederlag;
  const [betong] = kravposterI(gjeldendeKrav!);
  expect(tidligereSvar(s.u())).toMatchObject([
    { standpunkt: { gjelder: betong!.id, hjemmel: '34.1.3' }, dokument: foerste!.dokument },
  ]);
  // VS-U178 vilkår 2: etter innsigelsen må også P2 ha et svar.
  expect(s.avvist('BH', svaret(50000))).toBe('UGYLDIG_VURDERING');
  s.send('BH', svaret(50000, { saerskilt_varslet_i_tide: true }));
  expect(leddene(s)).toEqual([[50000, 100000], [80000]]);
});

it('spør om beløpet når innsigelsen etter punkt 34.1.3 gjelder en vanlig kravpost', () => {
  const s = medKravposter(fast('Betong', 100000));
  const svaret = brev(s, { P1: { ...godkjent, saerskilt_varslet_i_tide: false } });
  const { ubesvart } = vederlagsutkastet((svaret.svar as Data[])[0] as never, s.u(), KJERNE.regler);
  expect(ubesvart.map((x) => x.spoersmaal)).toEqual(['begrenset_beloep']);
  expect(s.avvist('BH', svaret)).toBe('UGYLDIG_VURDERING');
});

it.each(['med', 'uten'])(
  'et svar i den tidligere lagrede formen, %s beløp i utregningen, gjør saken ikke forstått (MM-U2)',
  (beloep) => {
    const s = medKravposter(fast('Betong', 100000));
    s.send(
      'BH',
      brev(s, { P1: { aksepterer: true, vurdering: 'delvis', godkjent_beloep: 40000 } })
    );
    const { utregning, beslutningsgrunnlag } = gjeldendeSvar(s);
    const { regelversjon, sammenfall } = beslutningsgrunnlag;
    const journal = structuredClone(s.journal);
    expect(utledJournal(journal, KJERNE).forstaatt).toBe(true);
    const lagret = (journal.at(-1)!.data.svar as Data[])[0]!;
    delete lagret.regelversjon;
    lagret.utregning = beloep === 'med' ? utregning : {};
    lagret.beslutningsgrunnlag = {
      regelversjon,
      linje: 'Byggherrens standpunkt: godkjent med 40 000 kr.',
      sammenfall,
      virkninger: (lagret.standpunkter as Data[]).map((p) => ({ standpunkt: p.id, lag: 1 })),
    };
    expect(utledJournal(journal, KJERNE).forstaatt).toBe(false);
  }
);
