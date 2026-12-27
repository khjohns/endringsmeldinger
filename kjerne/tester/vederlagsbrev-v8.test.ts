import { randomUUID } from 'node:crypto';
import { SOM_BREV } from './brevet.ts';
import { expect, it } from 'vitest';
import { KJERNE } from '../versjon.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import {
  laast,
  PAABEROPELSE,
  sak,
  svar,
  vederlagskrav,
  vederlagssvar,
  type Data,
} from './brevsak.ts';

const fast = { beskrivelse: 'Betong', oppgjoersform: 'tilbud', beloep: 120000 };
const justert = {
  beskrivelse: 'Graving',
  oppgjoersform: 'enhetspriser',
  justert: true,
  enhetspris: '100 kr per tonn',
};
const regning = { beskrivelse: 'Rigging', oppgjoersform: 'regningsarbeid' };
const enhetspriser = { beskrivelse: 'Graving', oppgjoersform: 'enhetspriser' };
const v6 = { saerskilt_varslet_i_tide: false };
const v7 = { varslet_i_tide: false, godtar_justering: true };
const v5 = { hovedkrav_varslet_i_tide: false };
const avslag = { varslet_i_tide: false, godtar_justering: false };
const medSak = () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  return s;
};
type Sak = ReturnType<typeof medSak>;
const svarbrev = (s: Sak, poster: Record<string, Data>, hele: Data = {}) => {
  const nytt = vederlagssvar(s, poster, hele);
  const forrige = s.u().spor.vederlag.gjeldendeSvar;
  return s.send(
    'BH',
    forrige
      ? { type: 'revisjon', erstatter: forrige.id, svar: nytt }
      : { type: 'brev', svar: [nytt] }
  );
};
const godta = (s: Sak) =>
  s.send('TE', {
    type: 'aksept',
    spor: 'vederlag',
    svar: s.u().spor.vederlag.gjeldendeSvar!.id,
    regelversjon: KJERNE.regler.versjon,
  });

it.each([
  ['RS-06', { ...justert, saerskilt: 'produktivitet' }, { aksepterer: true, ...v6, ...v7 }, {}],
  ['RS-08', { ...justert, saerskilt: 'produktivitet' }, { aksepterer: true, ...v6, ...v7 }, v5],
  ['RS-22', regning, { aksepterer: true, varslet_i_tide: true, ...v6 }, {}],
  ['RS-23', justert, { aksepterer: true, ...v7 }, {}],
  ['RS-28', enhetspriser, { aksepterer: true, ...v6 }, {}],
  [
    'RS-31',
    justert,
    { aksepterer: false, oensket_oppgjoersform: 'regningsarbeid', hvis_kravets_form: true, ...v7 },
    {},
  ],
  ['RS-45', justert, { aksepterer: true, ...avslag }, {}],
  ['RS-46', { ...justert, saerskilt: 'produktivitet' }, { aksepterer: true, ...v6, ...avslag }, v5],
  [
    'RS-60',
    justert,
    {
      aksepterer: false,
      oensket_oppgjoersform: 'enhetspriser',
      krever_tilbud: true,
      varslet_i_tide: false,
    },
    {},
  ],
] as const)('%s – hele kravbrevet og svarbrevet', (_id, post, vurdering, hele) => {
  const s = medSak();
  const krav = s.send('TE', vederlagskrav([post]));
  const svar = svarbrev(s, { P1: vurdering }, hele);
  expect([laast(krav), laast(svar), laast(godta(s))]).toMatchSnapshot();
});

it.each(['LD-2', 'LD-2-ikke-skrevet'])('%s – hele kravbrevet, svarbrevet og godtakelsen', (id) => {
  const s = medSak();
  const krav = s.send(
    'TE',
    vederlagskrav([
      { ...fast, saerskilt: 'produktivitet' },
      { ...fast, beskrivelse: 'Armering', beloep: 80000, saerskilt: 'produktivitet' },
    ])
  );
  const svar = svarbrev(
    s,
    {
      P1: {
        aksepterer: true,
        vurdering: 'godkjent',
        ...v6,
        begrenset_beloep: 40000,
        ...(id === 'LD-2' ? { hvis_for_sent: 'gjelder_ikke' } : {}),
      },
      P2: { aksepterer: true, vurdering: 'godkjent', saerskilt_varslet_i_tide: true },
    },
    v5
  );
  expect([laast(krav), laast(svar), laast(godta(s))]).toMatchSnapshot();
});

it('RS-17 – varslene og hele kravbrevet, svarbrevet og godtakelsen', () => {
  const s = medSak();
  const varsler = ['Sommerarbeid', 'Vinterarbeid'].map((gjelder) => {
    const rad = s.send('TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel: '34.3.3', arbeid: gjelder }],
    });
    return { hjemmel: '34.3.3', varsel: (rad.data.utsagn as Data[])[0]!.id, gjelder };
  });
  const krav = s.send('TE', vederlagskrav([{ ...justert, varsler }]));
  const [foerste] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.varsler!;
  const svar = svarbrev(s, { P1: { aksepterer: true, ...v7, mot_varslene: [foerste!.id] } });
  expect([laast(krav), laast(svar), laast(godta(s))]).toMatchSnapshot();
});

it('SU-10 – delvis godtakelse og nytt fullt svar', () => {
  const s = medSak();
  s.send('BH', {
    type: 'brev',
    svar: [
      svar('forhold', s.u().spor.forhold.gjeldendeKrav!.id, {
        resultat: 'godkjent',
        grunnlag_varslet_i_tide: true,
      }),
    ],
  });
  const krav = s.send('TE', vederlagskrav([fast]));
  const delvis = svarbrev(s, {
    P1: { aksepterer: true, vurdering: 'delvis', godkjent_beloep: 60000 },
  });
  const godtatt = godta(s);
  const fullt = svarbrev(s, { P1: { aksepterer: true, vurdering: 'godkjent' } });
  expect([
    laast(krav),
    laast(delvis),
    laast(godtatt),
    laast(fullt),
    laast(godta(s)),
  ]).toMatchSnapshot();
});

it('SU-18 – det korte brevet etter svaret', () => {
  const s = medSak();
  const krav = s.send('TE', vederlagskrav([fast]));
  const svar = svarbrev(s, { P1: { aksepterer: true, vurdering: 'godkjent' } }, v5);
  const varsel = s.send('TE', {
    type: 'registrert_brev',
    innhold: [{ avsender: 'TE', art: 'varsel', spor: 'vederlag', hjemmel: '34.1.2' }],
    sendt: '2026-10-01',
    ...SOM_BREV,
    dokumentasjon: [randomUUID()],
  });
  const kort = s.send('TE', {
    type: 'viser_til_varsel',
    til: [
      {
        varsel: (varsel.data.innhold as Data[])[0]!.varsel_id,
        dokument: varsel.event_id,
        dato: '2026-10-01',
      },
    ],
  });
  expect([laast(krav), laast(svar), laast(kort), laast(godta(s))]).toMatchSnapshot();
});

it('første innsigelse følger det valgte varselet når kravposten bygger på to varsler', () => {
  const s = medSak();
  const varsler = ['Sommerarbeid', 'Vinterarbeid'].map((gjelder) => {
    const rad = s.send('TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel: '34.3.3', arbeid: gjelder }],
    });
    return { hjemmel: '34.3.3', varsel: (rad.data.utsagn as Data[])[0]!.id, gjelder };
  });
  s.send('TE', vederlagskrav([{ ...justert, varsler }]));
  const [sommer, vinter] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.varsler!;
  const svar = (id: string) => svarbrev(s, { P1: { aksepterer: true, ...v7, mot_varslene: [id] } });
  svar(sommer!.id);
  const nytt = laast(svar(vinter!.id)).join(' ');
  expect(nytt).not.toContain('jf. innsigelsen i brev 5');
  expect(laast(svar(vinter!.id)).join(' ')).toContain('jf. innsigelsen i brev 6 av');
});

it('brevene skiller rigg og drift fra produktivitet, også når varselet gjelder andre utgifter', () => {
  const s = medSak();
  const varsel = s.send('TE', {
    type: 'send_varsel',
    varsler: [{ hjemmel: '34.1.3', utgifter: 'produktivitet', gjelder: 'Forstyrrelser' }],
  });
  const id = (varsel.data.utsagn as Data[])[0]!.id;
  const krav = s.send(
    'TE',
    vederlagskrav([
      {
        beskrivelse: 'Forlenget byggetid',
        saerskilt: 'rigg_og_drift',
        beloep: 200000,
        varsler: [{ hjemmel: '34.1.3', varsel: id }],
      },
      {
        ...fast,
        saerskilt: 'produktivitet',
        varsler: [{ hjemmel: '34.1.3', kravet: true, gjelder: 'Redusert fremdrift' }],
      },
    ])
  );
  const kravtekst = laast(krav).join(' ');
  expect(kravtekst).toContain(
    'Kravpost P1 gjelder rigg og drift i forlenget byggetid. Totalentreprenøren viser til varselet om økte utgifter på grunn av nedsatt produktivitet'
  );
  expect(kravtekst).toContain('Varselet gjelder utgiftene «Redusert fremdrift».');
  expect(kravtekst).toContain('Rigg og drift i forlenget byggetid');
  expect(kravtekst).toContain('Beløp');
  const svar = svarbrev(s, {
    P1: { vurdering: 'godkjent', ...v6, begrenset_beloep: 40000 },
    P2: { aksepterer: true, vurdering: 'godkjent', ...v6, begrenset_beloep: 60000 },
  });
  const svartekst = laast(svar).join(' ');
  expect(svartekst).toContain('Varsel om rigg og drift');
  expect(svartekst).toContain(
    'varselet i brev 2 av 3. oktober 2026 (om økte utgifter på grunn av nedsatt produktivitet eller forstyrrelser på annet arbeid) kom for sent'
  );
  expect(svartekst).toContain('Varsel om nedsatt produktivitet eller forstyrrelser');
  expect([laast(krav), laast(svar), laast(godta(s))]).toMatchSnapshot();
});

it('det korte brevet og svaret navngir andre utgifter i et dokument', () => {
  const s = medSak();
  const krav = s.send('TE', vederlagskrav([{ ...fast, saerskilt: 'produktivitet' }]));
  const fra = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.varsler![0]!.id;
  const dokument = s.send('TE', {
    type: 'registrert_brev',
    innhold: [
      {
        avsender: 'TE',
        art: 'varsel',
        spor: 'vederlag',
        hjemmel: '34.1.3',
        utgifter: 'rigg_og_drift',
      },
    ],
    sendt: '2026-10-01',
    ...SOM_BREV,
    dokumentasjon: [randomUUID()],
  });
  const varsel = (dokument.data.innhold as Data[])[0]!.varsel_id;
  const kort = s.send('TE', {
    type: 'bytte_av_varsel',
    fra,
    til: [{ dokument: dokument.event_id, varsel, dato: '2026-10-01' }],
  });
  expect(laast(kort).join(' ')).toContain(
    '(om rigg og drift i forlenget byggetid) som varsel etter'
  );
  expect(laast(kort).join(' ')).toContain(
    'Kravposten gjelder økte utgifter på grunn av nedsatt produktivitet'
  );
  const svar = svarbrev(s, {
    P1: {
      aksepterer: true,
      vurdering: 'delvis',
      godkjent_beloep: 60000,
      saerskilt_varslet_i_tide: true,
    },
  });
  expect(laast(svar).join(' ')).toContain(
    'Totalentreprenøren viser til varselet om rigg og drift i forlenget byggetid'
  );
  expect([laast(krav), laast(kort), laast(svar)]).toMatchSnapshot();
});

it.each([
  ['34.1.2', {}, fast, { aksepterer: true, vurdering: 'godkjent' }, 'mot varselet i brev 2 av '],
  [
    '34.1.3',
    { utgifter: 'produktivitet', gjelder: 'Stans' },
    { ...fast, saerskilt: 'produktivitet' },
    { aksepterer: true, vurdering: 'godkjent', saerskilt_varslet_i_tide: true },
    'mot varselet om «Stans» i brev 2 av ',
  ],
  [
    '34.3.3',
    { arbeid: 'Graving' },
    justert,
    { aksepterer: true, varslet_i_tide: true, godtar_justering: true },
    'for P1 mot varselet om «Graving» i brev 2 av ',
  ],
  [
    '34.4',
    { arbeid: 'Rigging' },
    regning,
    { aksepterer: true, varslet_i_tide: true },
    'mot varselet før oppstart av regningsarbeidet for P1.',
  ],
] as const)(
  'frafaller byggherren innsigelsen etter punkt %s fra et svar for seg, sier svaret på kravet det (VS-U146 punkt 12)',
  (hjemmel, varselet, post, vurdering, mot) => {
    const s = medSak();
    const rad = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel, ...varselet }] });
    const varsel = (rad.data.utsagn as Data[])[0]!.id as string;
    s.send('BH', {
      type: 'brev',
      svar: [
        svar(
          'vederlag',
          varsel,
          { varslet_i_tide: false, ...(hjemmel === '34.3.3' ? { godtar_justering: true } : {}) },
          {},
          null
        ),
      ],
    });
    s.send(
      'TE',
      vederlagskrav([hjemmel === '34.1.2' ? post : { ...post, varsler: [{ hjemmel, varsel }] }])
    );
    const tekst = laast(svarbrev(s, { P1: vurdering }, { hovedkrav_varslet_i_tide: true })).join(
      ' '
    );
    expect(tekst).toMatch(/Byggherren gir opp innsigelsen i brev 3 av 4\. oktober 2026 /);
    expect(tekst).toContain(mot);
    expect(tekst).not.toContain('gjelder ikke P1');
  }
);

it('gjaldt innsigelsen bare en annen kravpost, er den ikke frafalt (kontrollsak til VS-U146 punkt 12)', () => {
  const s = medSak();
  const rad = s.send('TE', {
    type: 'send_varsel',
    varsler: [{ hjemmel: '34.4', arbeid: 'Rigging' }],
  });
  const varsler = [{ hjemmel: '34.4', varsel: (rad.data.utsagn as Data[])[0]!.id }];
  const post = { ...regning, varsler };
  s.send('TE', vederlagskrav([post]));
  svarbrev(s, { P1: { aksepterer: true, varslet_i_tide: false } });
  const p1 = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.id;
  s.send(
    'TE',
    vederlagskrav([
      { ...post, id: p1 },
      { ...post, beskrivelse: 'Pumping' },
    ])
  );
  const tekst = laast(
    svarbrev(s, {
      P1: { aksepterer: true, varslet_i_tide: false },
      P2: { aksepterer: true, varslet_i_tide: true },
    })
  ).join(' ');
  expect(tekst).not.toContain('gir opp innsigelsen');
});
