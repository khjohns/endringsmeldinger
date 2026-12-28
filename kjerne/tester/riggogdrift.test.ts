import { expect, it } from 'vitest';
import { kraveneISaken } from '../kommandoer/poster.ts';
import { minnebane } from './bane.ts';
import { sakskodeFra } from './brukerforloep.ts';
import { kjoer } from './kjoerer.ts';
import type { Handling } from './klient.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import type { Svarutkast } from '../kommandoer/kommando.ts';
import type { Data } from './brevsak.ts';
import { enighetensVirkning } from '../utledning/predikater.ts';
import { akseptfristen, sakslinjen } from '../utledning/visning.ts';
import { vederlagsutkastet } from '../spor/vederlag/kommando.ts';
import { rapporten } from '../utledning/rapport.ts';
import { SOM_BREV } from './brevet.ts';
import { PAABEROPELSE, laast, sak, svar, vederlagskrav, vederlagssvar } from './brevsak.ts';
import { beloepeneILeddene, kravposterI } from '../spor/vederlag/format.ts';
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
  expect(s.avvist('TE', vederlagskrav([rigg, rigg]))).toBe('KRAVPOSTENE');
  s.send('TE', vederlagskrav([rigg]));
  const kravpost = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!;
  expect(kravpost).toMatchObject(rigg);
  expect(kravpost).not.toHaveProperty('oppgjoersform');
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
    s.avvist(
      'BH',
      svar({ vurdering: 'avslaatt', godkjent_beloep: 0, saerskilt_varslet_i_tide: true })
    )
  ).toBeNull();
  const utkast = vederlagssvar(
    s,
    {
      P1: {
        vurdering: 'godkjent',
        saerskilt_varslet_i_tide: false,
        begrenset_beloep: 120000,
        hvis_for_sent: 40000,
      },
    },
    { hovedkrav_varslet_i_tide: false }
  );
  const lag = vederlagsutkastet(utkast as Svarutkast, s.u(), KJERNE.regler);
  expect(lag.ugyldig).toEqual([]);
  expect(lag.ubesvart).toEqual([]);
  expect(lag.standpunkter.some((p) => p.art === 'oppgjoersform')).toBe(false);
  const svarbrevet = s.send('BH', {
    type: 'brev',
    svar: [{ ...utkast, akseptfrist: '2026-10-26' }],
  });
  expect(akseptfristen(s.u(), 'vederlag')?.dato).toBe('2026-10-26');
  expect(laast(svarbrevet).join(' ')).toContain('Akseptfrist 26. oktober 2026');
  const gjeldende = s.u().spor.vederlag.gjeldendeSvar!;
  expect([...beloepeneILeddene(gjeldende.utregning).values()]).toEqual([[40000, 120000, 200000]]);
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
  const kravbrevet = s.send('TE', vederlagskrav([{ ...post, enhetspris: '100 kr per tonn' }]));
  expect(laast(kravbrevet).join(' ')).toContain('100 kr per tonn');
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
    const svarbrevet = s.send('BH', {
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
    const teksten = laast(svarbrevet).join(' ');
    const start = teksten.lastIndexOf(sen.betegnelse + '\t');
    const nestePost = teksten.indexOf('P2\t', start + 1);
    expect(teksten.slice(start, nestePost < 0 ? undefined : nestePost)).toContain(
      utgifter === 'rigg_og_drift'
        ? 'Varsel om rigg og drift'
        : 'Varsel om nedsatt produktivitet eller forstyrrelser'
    );
    const aksept = s.send('TE', {
      type: 'aksept',
      spor: 'vederlag',
      svar: svaret.id,
      regelversjon: KJERNE.regler.versjon,
    });
    expect((aksept.data.utsagn as Data[])[0]!.utfall).toMatchObject({
      poster: expect.arrayContaining([
        expect.objectContaining({
          gjelder: sen.id,
          innsigelser: [
            { hjemmel: '34.1.3', gjelder: sen.id, mot_varslene: [sen.varsler![0]!.id] },
          ],
        }),
      ]),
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

it('rigg og drift i bestridelsen har virksom enighet selv om den andre gruppen venter på tilbud', async () => {
  const post = (navn: string, beloep: number, mer: Data = {}) => ({
    spor: 'vederlag',
    gjelder: [],
    oppgjoersform: 'tilbud',
    navn,
    omtale: 'Arbeidet i ' + navn,
    beloep,
    ...mer,
  });
  const steg = [
    {
      handling: 'utstede_endringsordre',
      sak: 'EO-1',
      sakstittel: 'Endringsordren',
      omfatter: [],
      beskrivelse: 'Endringen byggherren pålegger.',
      poster: [post('V1', 100), post('V2', 200, { saerskilt: 'produktivitet' })],
    },
    {
      handling: 'krav',
      sak: 'KOE-2',
      spor: 'forhold',
      navn: 'K2-g',
      underkategori: 'endringsordre',
      bestrider: { sak: 'EO-1', utsagn: ['V1', 'V2'] },
    },
    {
      handling: 'krav',
      sak: 'KOE-2',
      spor: 'vederlag',
      navn: 'K2-v',
      kravposter: [{ oppgjoersform: 'regningsarbeid' }],
      produktivitet: { saerskilt: 'rigg_og_drift', beloep: 300 },
    },
  ] as unknown as Handling[];
  const saker = ['EO-1', 'KOE-2'].map((kode) => {
    const sakskode = sakskodeFra(kode);
    return minnebane({ sakstittel: kode, sakskode, tom: sakskode.kode === 'eo' });
  });
  const k = await kjoer({ id: 'rigg', rader: [], start: null, steg, kontroller: [] }, minnebane(), {
    saker,
  });
  expect(k.sist.utfall).toMatchObject({ godtatt: true });
  const koe = saker[1]!;
  const u = await k.iSak('KOE-2', () => k.utledning());
  const [vanlig, riggpost] = kravposterI(u.spor.vederlag.gjeldendeKrav!);
  const resultat = await k.prov(
    {
      handling: 'brev',
      sak: 'KOE-2',
      navn: 'S2',
      svar: [
        { spor: 'forhold', resultat: 'godkjent' },
        {
          spor: 'vederlag',
          kravposter: [{ post: 'P1', metode_akseptert: false, krever_tilbud: true }],
          produktivitet: { varslet_i_tide: true, vurdering: 'delvis', godkjent_belop: 250 },
        },
      ],
    } as unknown as Handling,
    (kommando) => {
      const svar = (kommando.svar as Svarutkast[])[1]!;
      const poster = svar.vurderinger.kravposter as Data[];
      delete poster[1]!.aksepterer;
      svar.resultat = regnUtSvar(
        'vederlag',
        svar.vurderinger,
        {
          krav: u.spor.vederlag.gjeldendeKrav!,
          paaberopelse: u.spor.forhold.gjeldendeKrav,
        },
        KJERNE.regler
      );
    }
  );
  expect(resultat).toMatchObject({ godtatt: true });
  if (!resultat.godtatt) throw new Error(resultat.avvisning.melding);
  await koe.skriv(resultat.hendelser, (await koe.journal()).at(-1)!.versjon);
  const etterSvar = await k.iSak('KOE-2', () => k.utledning());
  k.navn.sett('S2-v', etterSvar.spor.vederlag.gjeldendeSvar!.id);
  expect(
    await k.send({ handling: 'aksept', sak: 'KOE-2', spor: 'vederlag', svar: 'S2-v' } as Handling)
  ).toMatchObject({ godtatt: true });
  const etter = await k.iSak('KOE-2', () => k.utledning());
  expect(enighetensVirkning(etter, 'vederlag', [vanlig!.id])).toBeNull();
  expect(enighetensVirkning(etter, 'vederlag', [riggpost!.id])).toBe('virksom');
  const forventet = { virkning: 'virksom', beloep: 250, venter_paa_tilbud: ['P1'] };
  expect(sakslinjen(etter).vederlag.enighet).toMatchObject(forventet);
  const rad = (await k.rapporten('2026-10-20')).koene.find((x) => x.bestrider)!;
  expect(rad.vederlag.krav).toMatchObject({ beloep: 300, antall_uten_fast_beloep: 1 });
  expect(rad.vederlag.enigheter).toMatchObject([forventet]);
  expect(rad.bestrider!.differansene.map(({ enige }) => enige)).toEqual([false, true]);
});

it('eget varsel om rigg og drift, svar for seg, nytt krav og trekk', () => {
  const s = medSak();
  const { data } = s.send('TE', {
    type: 'send_varsel',
    varsler: [
      { hjemmel: '34.1.3', utgifter: 'rigg_og_drift', gjelder: 'Forlenget byggetid' },
      { hjemmel: '34.1.3', utgifter: 'produktivitet', gjelder: 'Forstyrrelser' },
    ],
  });
  const [a] = data.utsagn as { id: string }[];
  const krav = (varsel: string) =>
    vederlagskrav([{ ...rigg, varsler: [{ hjemmel: '34.1.3', varsel }] }]);
  const bareVarselet = {
    type: 'brev',
    svar: [svar('vederlag', a!.id, { varslet_i_tide: false }, {}, null)],
  };
  s.send('BH', bareVarselet);
  s.send('TE', krav(a!.id));
  expect(s.avvist('BH', bareVarselet)).toBe('KRAVET_BYGGER_PAA_VARSELET');
  const brev = (post: Data) => ({ type: 'brev', svar: [vederlagssvar(s, { P1: post })] });
  expect(s.avvist('BH', brev({ vurdering: 'godkjent' }))).toBe('UGYLDIG_VURDERING');
  s.send(
    'BH',
    brev({ vurdering: 'godkjent', saerskilt_varslet_i_tide: false, begrenset_beloep: 150000 })
  );
  const svarId = s.u().spor.vederlag.gjeldendeSvar!.id;
  s.send('TE', {
    type: 'aksept',
    spor: 'vederlag',
    svar: svarId,
    regelversjon: KJERNE.regler.versjon,
  });
  s.send(
    'TE',
    vederlagskrav([
      {
        ...rigg,
        betegnelse: 'P1',
        beloep: 250000,
        varsler: [{ hjemmel: '34.1.3', varsel: a!.id }],
      },
    ])
  );
  expect(s.u().forstaatt).toBe(true);
  expect(enighetensVirkning(s.u(), 'vederlag')).toBeNull();
  s.send('TE', { type: 'trekk', spor: 'vederlag' });
  expect(s.u().forstaatt).toBe(true);
  s.send('BH', {
    type: 'revisjon',
    erstatter: s.u().spor.vederlag.svarPaaVarsler.at(-1)!.id,
    svar: bareVarselet.svar[0]!,
  });
  expect(s.u().forstaatt).toBe(true);
});

it('en sak med en kravpost for rigg og drift avvises når byggherren velger den, og ikke når kravposten er trukket', () => {
  const s = medSak();
  s.send('TE', vederlagskrav([rigg]));
  expect(kraveneISaken(s.u(), 'sak KOE-17')).toEqual({
    regel: 'RIGG_OG_DRIFT_I_ENDRINGSORDREN',
    melding:
      'Vederlagskravet i sak KOE-17 har en kravpost for rigg og drift i forlenget byggetid. Endringsordren kan ennå ikke gjøre den opp.',
  });
  s.send('TE', { type: 'trekk', spor: 'vederlag' });
  expect(kraveneISaken(s.u(), 'sak KOE-17')).toEqual([]);
});

const produktivitet = {
  beskrivelse: 'Forstyrrelser',
  oppgjoersform: 'tilbud',
  saerskilt: 'produktivitet',
  beloep: 100000,
};
const varsleneI = (s: ReturnType<typeof sak>) =>
  kravposterI(s.u().spor.vederlag.gjeldendeKrav!).map((p) => p.varsler as unknown as Data[]);

it('svaret på rigg og drift alene kan gjelde ett av to varsler', () => {
  const s = medSak();
  const { data } = s.send('TE', {
    type: 'send_varsel',
    varsler: ['Januar', 'Februar'].map((gjelder) => ({
      hjemmel: '34.1.3',
      utgifter: 'rigg_og_drift',
      gjelder,
    })),
  });
  const [januar, februar] = data.utsagn as { id: string }[];
  s.send(
    'TE',
    vederlagskrav([
      {
        ...rigg,
        varsler: [januar!, februar!].map(({ id }) => ({ hjemmel: '34.1.3', varsel: id })),
      },
    ])
  );
  s.send('BH', {
    type: 'brev',
    svar: [
      vederlagssvar(s, {
        P1: {
          vurdering: 'godkjent',
          saerskilt_varslet_i_tide: false,
          saerskilt_mot_varslene: [januar!.id],
          begrenset_beloep: 120000,
        },
      }),
    ],
  });
  expect(s.u().spor.vederlag.gjeldendeSvar!.standpunkter).toContainEqual(
    expect.objectContaining({ hjemmel: '34.1.3', iTide: false, motVarslene: [januar!.id] })
  );
});

it('varselet om andre utgifter er et varsel for seg i kravet og i byttet (VS-U146 punkt 8 og 9)', () => {
  const s = medSak();
  const varselbrevet = s.send('TE', {
    type: 'send_varsel',
    varsler: [{ hjemmel: '34.1.3', utgifter: 'produktivitet', gjelder: 'Forstyrrelser' }],
  });
  const [{ id: varsel }] = varselbrevet.data.utsagn as [{ id: string }];
  const valg = { hjemmel: '34.1.3', varsel };
  expect(
    s.avvist('TE', vederlagskrav([{ ...rigg, varsler: [{ ...valg, utgifter: 'produktivitet' }] }]))
  ).toBe('VARSELET_GJELDER_ANDRE_UTGIFTER');
  s.send('TE', vederlagskrav([{ ...rigg, varsler: [{ hjemmel: '34.1.3', kravet: true }] }]));
  const [[kravetSelv]] = varsleneI(s) as [[Data]];
  s.send('TE', { type: 'bytte_av_varsel', fra: kravetSelv.id, til: [{ varsel }] });
  s.send(
    'TE',
    vederlagskrav([
      { ...rigg, betegnelse: 'P1', varsler: [valg] },
      { ...produktivitet, varsler: [valg] },
    ])
  );
  const [[forRigg], [forProduktivitet]] = varsleneI(s) as [[Data], [Data]];
  expect(forProduktivitet).toMatchObject({ id: varsel, utgifter: 'produktivitet' });
  expect(forRigg).toMatchObject({
    utgifter: 'rigg_og_drift',
    henvisning: { hendelse: varselbrevet.event_id, element: varsel },
  });
  expect(forRigg.id).not.toBe(varsel);
});

it('to kravposter viser til det samme dokumentet, og har hvert sitt varsel (VS-U146 punkt 8)', () => {
  const s = medSak();
  const sendt = '2026-10-01';
  const dokumentet = s.send('TE', {
    type: 'registrert_brev',
    innhold: [{ avsender: 'TE', art: 'varsel', spor: 'vederlag', hjemmel: '34.1.3' }],
    sendt,
    ...SOM_BREV,
    dokumentasjon: ['7f1c2d3e-0000-4000-8000-000000003594'],
  });
  const [{ varsel_id: varsel }] = dokumentet.data.innhold as [{ varsel_id: string }];
  const varsler = [{ hjemmel: '34.1.3', dokument: dokumentet.event_id, varsel, dato: sendt }];
  s.send(
    'TE',
    vederlagskrav([
      { ...rigg, varsler },
      { ...produktivitet, varsler },
    ])
  );
  const [[a], [b]] = varsleneI(s) as [[Data], [Data]];
  expect([a.utgifter, b.utgifter]).toEqual(['rigg_og_drift', 'produktivitet']);
  expect(a.id).not.toBe(b.id);
  s.send('BH', {
    type: 'brev',
    svar: [
      vederlagssvar(s, {
        P1: { vurdering: 'godkjent', saerskilt_varslet_i_tide: false, begrenset_beloep: 0 },
        P2: { vurdering: 'godkjent', aksepterer: true, saerskilt_varslet_i_tide: true },
      }),
    ],
  });
  const { utregning } = s.u().spor.vederlag.gjeldendeSvar!;
  expect([...beloepeneILeddene(utregning).values()]).toEqual([[0, 200000], [100000]]);
});
