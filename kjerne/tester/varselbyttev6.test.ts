import { akseptfristen, enighetene, sakslinjen } from '../utledning/visning.ts';
import { rapporten } from '../utledning/rapport.ts';
import { enighetensVirkning } from '../utledning/predikater.ts';
import { tidligereSvar } from '../utledning/innsigelser.ts';
import { vederlagsutkastet } from '../spor/vederlag/kommando.ts';
import { it, expect } from 'vitest';
import { handlinger } from '../kommandoer/handlinger.ts';
import { randomUUID } from 'node:crypto';
import { sak, PAABEROPELSE, vederlagskrav, vederlagssvar, laast, svar } from './brevsak.ts';
import { SOM_BREV } from './brevet.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { KJERNE } from '../versjon.ts';
import { utledJournal } from '../sakstyper/register.ts';
import { datoeneVedVarselet } from '../utledning/varselsdatoene.ts';
import type { Data } from './brevsak.ts';
import { minnebane } from './bane.ts';
import { sakskodeFra } from './brukerforloep.ts';
import { kjoer } from './kjoerer.ts';
import type { Handling } from './klient.ts';

it('bytter og retter varselet uten å endre det sendte svaret (VS-U146 punkt 11 og 17)', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const dokument = (dato: string) => {
    const d = s.send('TE', {
      type: 'registrert_brev',
      innhold: [
        { avsender: 'TE', art: 'varsel', spor: 'vederlag', hjemmel: '34.4', gjelder: 'Graving' },
      ],
      sendt: dato,
      ...SOM_BREV,
      dokumentasjon: [randomUUID()],
    });
    return {
      dokument: d.event_id,
      varsel: (d.data.innhold as { varsel_id: string }[])[0]!.varsel_id,
      dato,
    };
  };
  const a = dokument('2026-09-20');
  const b = dokument('2026-09-21');
  s.send(
    'TE',
    vederlagskrav([
      {
        beskrivelse: 'Graving',
        oppgjoersform: 'regningsarbeid',
        varsler: [{ hjemmel: '34.4', ...a }],
      },
    ])
  );
  const krav = s.u().spor.vederlag.gjeldendeKrav!;
  const fra = kravposterI(krav)[0]!.varsler![0]!.id;
  const svar = vederlagssvar(s, {
    P1: { aksepterer: false, oensket_oppgjoersform: 'enhetspriser', varslet_i_tide: false },
  });
  s.send('BH', { type: 'brev', svar: [svar] }, true);
  const svaret = s.u().spor.vederlag.gjeldendeSvar!;
  const les = () => {
    const u = s.u();
    return {
      linje: sakslinjen(u).vederlag,
      rapport: rapporten([{ sakId: s.journal[0]!.sak_id, lest: u.journal, u }], '2026-10-30'),
      frist: akseptfristen(u, 'vederlag'),
      virkning: enighetensVirkning(u, 'vederlag'),
    };
  };
  const foer = les();
  const bytt = (dato: string) => ({ type: 'bytte_av_varsel', fra, til: [{ ...b, dato }] });
  expect(s.avvist('TE', bytt('2026-12-01'))).toBe('VARSEL_ETTER_KRAVET');
  const datoVedByttet = s.journal
    .find((r) => r.event_id === krav.dokument)!
    .tidsstempel.slice(0, 10);
  const rad = s.send('TE', bytt(datoVedByttet));
  expect(laast(rad).join(' ')).toContain('34.4');
  expect(s.u().forstaatt).toBe(true);
  const naa = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.varsler![0]!;
  expect(naa.id).toBe(b.varsel);
  expect(s.u().spor.vederlag.gjeldendeSvar!.id).toBe(svaret.id);
  expect(s.u().varsleneVedSvaret[svaret.id]).toEqual(
    expect.arrayContaining([expect.objectContaining({ varsel: fra })])
  );
  expect(les().linje).toEqual(foer.linje);
  expect(les().rapport.gruppene.map((g) => g.summer)).toEqual(
    foer.rapport.gruppene.map((g) => g.summer)
  );
  expect(les().frist).toEqual(foer.frist);
  expect(les().virkning).toEqual(foer.virkning);
  expect(tidligereSvar(s.u())).toMatchObject([
    { dokument: svaret.dokument, standpunkt: { hjemmel: '34.4' }, varsler: [{ varsel: fra }] },
  ]);
  s.send('TE', {
    type: 'aksept',
    spor: 'vederlag',
    svar: svaret.id,
    regelversjon: KJERNE.regler.versjon,
  });
  const nyttUtkast = vederlagssvar(s, { P1: { aksepterer: true, varslet_i_tide: true } });
  expect(
    vederlagsutkastet(nyttUtkast as Parameters<typeof vederlagsutkastet>[0], s.u(), KJERNE.regler)
      .ugyldig
  ).toEqual([]);
  s.send('BH', { type: 'revisjon', erstatter: svaret.id, svar: nyttUtkast });
  const nySvar = s.u().spor.vederlag.gjeldendeSvar!;
  expect(s.u().varsleneVedSvaret[nySvar.id]).toEqual(
    expect.arrayContaining([expect.objectContaining({ varsel: naa.id })])
  );
  const rett = (til: string) => ({ type: 'retting_av_varseldato', varsel: naa.id, til });
  expect(s.avvist('TE', rett('2026-12-01'))).toBe('VARSEL_ETTER_KRAVET');
  const rettet = s.send('TE', rett('2026-09-19'));
  expect(laast(rettet).join(' ')).toContain('19. september 2026');
  expect(s.avvist('TE', rett('2026-09-19'))).toBe('DATOEN_ER_UENDRET');
  expect(s.u().forstaatt).toBe(true);
  const feilDato = structuredClone(s.journal);
  (feilDato.at(-1)!.data.utsagn as Data[])[0]!.til = '2026-12-01';
  expect(utledJournal(feilDato, KJERNE).forstaatt).toBe(false);
  expect(kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.varsler![0]!.henvisning.dato).toBe(
    '2026-09-19'
  );
  const nyVersjon = s.send(
    'TE',
    vederlagskrav([
      {
        betegnelse: 'P1',
        beskrivelse: 'Graving og opplasting',
        oppgjoersform: 'regningsarbeid',
        varsler: [{ hjemmel: '34.4', ...b, dato: '2026-09-19' }],
      },
    ])
  );
  const teksten = laast(nyVersjon).join(' ');
  expect(teksten).toContain('19. september 2026');
  expect(teksten).toContain('Totalentreprenøren har opplyst datoen for varselet i brev');
  expect(s.u().forstaatt).toBe(true);
  s.send('TE', { type: 'bytte_av_varsel', fra: naa.id, til: [a] });
  expect(tidligereSvar(s.u())).toMatchObject([
    {
      dokument: svaret.dokument,
      standpunkt: { hjemmel: '34.4', iTide: false },
      varsler: [{ varsel: fra, dokument: a.dokument, sendt: a.dato }],
    },
    {
      dokument: nySvar.dokument,
      standpunkt: { hjemmel: '34.4', iTide: true },
      varsler: [{ varsel: b.varsel, dokument: b.dokument, sendt: datoVedByttet }],
    },
  ]);
  expect(s.u().forstaatt).toBe(true);
});

it('svarer med varselets egen ID etter at kravet som varslet er trukket (VS-U146 punkt 16)', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', vederlagskrav([{ beskrivelse: 'Graving', oppgjoersform: 'regningsarbeid' }]));
  const id = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.varsler![0]!.id;
  const svar = {
    type: 'brev',
    svar: [
      {
        spor: 'vederlag',
        gjelder: id,
        regelversjon: KJERNE.regler.versjon,
        vurderinger: { varslet_i_tide: false },
        resultat: {},
      },
    ],
  };
  expect(s.avvist('BH', svar)).toBe('KRAVET_BYGGER_PAA_VARSELET');
  s.send('TE', { type: 'trekk', spor: 'vederlag' });
  s.send('BH', svar);
  expect(s.u().forstaatt).toBe(true);
  expect(s.u().spor.vederlag.svarPaaVarsler.at(-1)!.gjelder).toBe(id);
});

it('svarer på varselet etter punkt 34.1.2 i et trukket krav', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', vederlagskrav([{ beskrivelse: 'Graving', oppgjoersform: 'tilbud', beloep: 100 }]));
  const id = s.u().spor.vederlag.gjeldendeKrav!.id;
  s.send('TE', { type: 'trekk', spor: 'vederlag' });
  s.send('BH', {
    type: 'brev',
    svar: [
      {
        spor: 'vederlag',
        gjelder: id,
        regelversjon: KJERNE.regler.versjon,
        vurderinger: { varslet_i_tide: false },
        resultat: {},
      },
    ],
  });
  expect(s.u().forstaatt).toBe(true);
  expect(s.u().bortfalt.vederlag.svarPaaVarsler).toMatchObject([{ gjelder: id }]);
});

it('bevarer en uttrykkelig akseptfrist og beløpet ved bytte og datoretting', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const varsler = ['2026-09-20', '2026-09-21'].map((dato) => {
    const d = s.send('TE', {
      type: 'registrert_brev',
      innhold: [
        { avsender: 'TE', art: 'varsel', spor: 'vederlag', hjemmel: '34.1.3', gjelder: 'Graving' },
      ],
      sendt: dato,
      ...SOM_BREV,
      dokumentasjon: [randomUUID()],
    });
    return {
      dokument: d.event_id,
      dato,
      varsel: (d.data.innhold as { varsel_id: string }[])[0]!.varsel_id,
    };
  });
  s.send(
    'TE',
    vederlagskrav([
      {
        beskrivelse: 'Graving',
        saerskilt: 'produktivitet',
        oppgjoersform: 'tilbud',
        beloep: 100,
        varsler: [{ hjemmel: '34.1.3', ...varsler[0] }],
      },
    ])
  );
  const vurdering = vederlagssvar(s, {
    P1: {
      aksepterer: true,
      vurdering: 'delvis',
      godkjent_beloep: 60,
      saerskilt_varslet_i_tide: true,
    },
  });
  const brev = s.send('BH', { type: 'brev', svar: [{ ...vurdering, akseptfrist: '2026-10-26' }] });
  const svar = s.u().spor.vederlag.gjeldendeSvar!;
  const frist = akseptfristen(s.u(), 'vederlag');
  expect(frist?.dato).toBe('2026-10-26');
  expect(laast(brev).join(' ')).toContain('Akseptfrist 26. oktober 2026');
  const fra = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.varsler![0]!.id;
  const linje = sakslinjen(s.u()).vederlag;
  s.send('TE', { type: 'bytte_av_varsel', fra, til: [varsler[1]] });
  s.send('TE', { type: 'retting_av_varseldato', varsel: varsler[1]!.varsel, til: '2026-09-18' });
  expect(s.u().forstaatt).toBe(true);
  expect(sakslinjen(s.u()).vederlag).toEqual(linje);
  expect(akseptfristen(s.u(), 'vederlag')).toEqual(frist);
  expect(s.u().spor.vederlag.gjeldendeSvar!.id).toBe(svar.id);
  s.send('TE', {
    type: 'aksept',
    spor: 'vederlag',
    svar: svar.id,
    regelversjon: KJERNE.regler.versjon,
  });
  expect(s.u().forstaatt).toBe(true);
});

it('retter hvilket varsel etter punkt 34.1.2 nye svar gjelder (MM-U50, VS-U146 punkt 11)', () => {
  const s = sak();
  s.send('TE', {
    ...PAABEROPELSE,
    innhold: {
      hovedkategori: 'svikt',
      underkategori: 'medvirkning',
      klar_over_forholdet: '2026-09-01',
    },
  });
  const varsler = ['2026-09-20', '2026-09-21'].map((dato) => {
    const d = s.send('TE', {
      type: 'registrert_brev',
      innhold: [{ avsender: 'TE', art: 'varsel', spor: 'vederlag', hjemmel: '34.1.2' }],
      sendt: dato,
      ...SOM_BREV,
      dokumentasjon: [randomUUID()],
    });
    return {
      dokument: d.event_id,
      dato,
      varsel: (d.data.innhold as { varsel_id: string }[])[0]!.varsel_id,
    };
  });
  s.send(
    'TE',
    vederlagskrav([{ beskrivelse: 'Graving', oppgjoersform: 'tilbud', beloep: 100 }], {
      viser_til: varsler,
    })
  );
  const svaret = () =>
    vederlagssvar(
      s,
      { P1: { aksepterer: true, vurdering: 'godkjent' } },
      { hovedkrav_varslet_i_tide: false }
    );
  const ref = () => {
    const standpunkt = s
      .u()
      .spor.vederlag.gjeldendeSvar!.standpunkter.find(
        (p) => p.art === 'rettidighet' && p.hjemmel === '34.1.2'
      );
    return standpunkt?.art === 'rettidighet' ? standpunkt.gjelder : undefined;
  };
  s.send('BH', { type: 'brev', svar: [svaret()] });
  const foer = s.u().spor.vederlag.gjeldendeSvar!;
  expect(ref()).toBe(varsler[0]!.varsel);
  s.send('TE', { type: 'retting_av_varseldato', varsel: varsler[0]!.varsel, til: '2026-09-22' });
  expect(ref()).toBe(varsler[0]!.varsel);
  expect(s.u().varsleneVedSvaret[foer.id]).toContainEqual(
    expect.objectContaining({ varsel: varsler[0]!.varsel, sendt: '2026-09-20' })
  );
  const ny = s.send('BH', { type: 'revisjon', erstatter: foer.id, svar: svaret() });
  expect(ref()).toBe(varsler[1]!.varsel);
  expect(laast(ny).join(' ')).toContain('21. september 2026');
  expect(s.u().forstaatt).toBe(true);
});

it('bytte og retting bevarer virkningen for den delen av enigheten som står', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('BH', {
    type: 'brev',
    svar: [
      svar('forhold', s.krav('forhold'), { resultat: 'godkjent', grunnlag_varslet_i_tide: true }),
    ],
  });
  const varsler = ['2026-09-20', '2026-09-21'].map((dato) => {
    const d = s.send('TE', {
      type: 'registrert_brev',
      innhold: [
        { avsender: 'TE', art: 'varsel', spor: 'vederlag', hjemmel: '34.4', gjelder: 'Graving' },
      ],
      sendt: dato,
      ...SOM_BREV,
      dokumentasjon: [randomUUID()],
    });
    return { dokument: d.event_id, dato, varsel: (d.data.innhold as Data[])[0]!.varsel_id };
  });
  s.send(
    'TE',
    vederlagskrav([
      {
        beskrivelse: 'Graving',
        oppgjoersform: 'regningsarbeid',
        varsler: [{ hjemmel: '34.4', ...varsler[0] }],
      },
      { beskrivelse: 'Betong', oppgjoersform: 'tilbud', beloep: 100 },
    ])
  );
  s.send('BH', {
    type: 'brev',
    svar: [
      vederlagssvar(s, {
        P1: { aksepterer: false, krever_tilbud: true, varslet_i_tide: true },
        P2: { aksepterer: true, vurdering: 'godkjent' },
      }),
    ],
  });
  const u = s.u();
  const [a, b] = kravposterI(u.spor.vederlag.gjeldendeKrav!);
  s.send('TE', {
    type: 'aksept',
    spor: 'vederlag',
    svar: u.spor.vederlag.gjeldendeSvar!.id,
    regelversjon: KJERNE.regler.versjon,
  });
  const sjekk = () => {
    const u = s.u();
    expect(u.forstaatt).toBe(true);
    expect(enighetensVirkning(u, 'vederlag')).toBeNull();
    expect(enighetensVirkning(u, 'vederlag', [a!.id])).toBeNull();
    expect(enighetensVirkning(u, 'vederlag', [b!.id])).toBe('virksom');
    expect(enighetene(u, 'vederlag')).toMatchObject([{ virkning: 'virksom' }]);
    const ventet = { virkning: 'virksom', beloep: 100, venter_paa_tilbud: ['P1'] };
    expect(sakslinjen(u).vederlag.enighet).toMatchObject(ventet);
    expect(
      rapporten([{ sakId: s.journal[0]!.sak_id, lest: u.journal, u }], '2026-10-30').koene[0]!
        .vederlag.enigheter
    ).toMatchObject([ventet]);
  };
  sjekk();
  s.send('TE', { type: 'bytte_av_varsel', fra: a!.varsler![0]!.id, til: [varsler[1]] });
  sjekk();
  s.send('TE', { type: 'retting_av_varseldato', varsel: varsler[1]!.varsel, til: '2026-09-18' });
  sjekk();
  const forrige = s.u().spor.vederlag.gjeldendeSvar!;
  s.send('BH', {
    type: 'revisjon',
    erstatter: forrige.id,
    svar: vederlagssvar(s, {
      P1: { aksepterer: false, krever_tilbud: true, varslet_i_tide: true },
      P2: { aksepterer: true, vurdering: 'delvis', godkjent_beloep: 80 },
    }),
  });
  const etter = s.u();
  expect(etter.forstaatt).toBe(true);
  expect(sakslinjen(etter).vederlag.enighet).toBeNull();
  const rapport = rapporten(
    [{ sakId: s.journal[0]!.sak_id, lest: etter.journal, u: etter }],
    '2026-10-30'
  );
  expect(rapport.koene[0]!.vederlag.enigheter).toMatchObject([
    { virkning: null, beloep: 100, venter_paa_tilbud: ['P1'] },
  ]);
  s.send('TE', {
    type: 'aksept',
    spor: 'vederlag',
    svar: etter.spor.vederlag.gjeldendeSvar!.id,
    regelversjon: KJERNE.regler.versjon,
  });
  expect(sakslinjen(s.u()).vederlag.enighet).toMatchObject({
    virkning: 'virksom',
    beloep: 80,
    venter_paa_tilbud: ['P1'],
  });
  s.send('TE', { type: 'trekk', spor: 'vederlag' });
  expect(sakslinjen(s.u()).vederlag.enighet).toMatchObject({
    virkning: 'uten_virkning',
    beloep: 80,
  });
  expect(s.u().forstaatt).toBe(true);
});

it('rapport og sakslinje viser virkning når bare én gruppe i endringsordren er avgjort', async () => {
  const post = (navn: string, beloep: number, mer: Data = {}): Data => ({
    spor: 'vederlag',
    gjelder: [],
    oppgjoersform: 'tilbud',
    navn,
    omtale: `Arbeidet i ${navn}.`,
    beloep,
    ...mer,
  });
  const steg = [
    {
      handling: 'utstede_endringsordre',
      sak: 'EO-1',
      sakstittel: 'Endringsordren EO-1',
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
      produktivitet: 300,
    },
    {
      handling: 'brev',
      sak: 'KOE-2',
      navn: 'S2',
      svar: [
        { spor: 'forhold', navn: 'S2-g', resultat: 'godkjent' },
        {
          spor: 'vederlag',
          navn: 'S2-x',
          kravposter: [{ post: 'P1', metode_akseptert: false, krever_tilbud: true }],
          produktivitet: { varslet_i_tide: true, vurdering: 'delvis', godkjent_belop: 250 },
        },
      ],
    },
    { handling: 'aksept', sak: 'KOE-2', spor: 'vederlag', svar: 'S2-x' },
  ] as unknown as Handling[];
  const saker = ['EO-1', 'KOE-2'].map((kode) => {
    const sakskode = sakskodeFra(kode);
    return minnebane({ sakstittel: `Saken ${kode}`, sakskode, tom: sakskode.kode === 'eo' });
  });
  const k = await kjoer(
    { id: 'tilbudet', rader: [], start: null, steg, kontroller: [] },
    minnebane(),
    { saker }
  );
  expect(k.sist?.utfall, 'kontrollsak').toMatchObject({ godtatt: true });
  const sakene = await k.sakene();
  const koe = rapporten(sakene, '2026-10-20').koene.find((x) => x.bestrider)!;
  const u = sakene.find((x) => x.sakId === koe.sak_id)!.u;
  const forventet = { virkning: 'virksom', beloep: 250, venter_paa_tilbud: ['P1'] };
  expect(koe.vederlag.enigheter).toMatchObject([forventet]);
  expect(sakslinjen(u).vederlag.enighet).toMatchObject(forventet);
  expect(
    koe.bestrider!.differansene.map(({ differanse, enige }) => ({ differanse, enige }))
  ).toEqual([
    { differanse: null, enige: false },
    { differanse: 0, enige: true },
  ]);
});

it('daterettingen gjelder alle kravposter som bygger på dokumentvarselet', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const dokument = s.send('TE', {
    type: 'registrert_brev',
    innhold: [
      { avsender: 'TE', art: 'varsel', spor: 'vederlag', hjemmel: '34.4', gjelder: 'Graving' },
    ],
    sendt: '2026-09-20',
    ...SOM_BREV,
    dokumentasjon: [randomUUID()],
  });
  const id = (dokument.data.innhold as Data[])[0]!.varsel_id;
  s.send(
    'TE',
    vederlagskrav(
      ['Graving', 'Opplasting'].map((beskrivelse) => ({
        beskrivelse,
        oppgjoersform: 'regningsarbeid',
        varsler: [{ hjemmel: '34.4', dokument: dokument.event_id, varsel: id, dato: '2026-09-20' }],
      }))
    )
  );
  s.send('BH', {
    type: 'brev',
    svar: [
      vederlagssvar(s, {
        P1: { aksepterer: true, varslet_i_tide: false },
        P2: { aksepterer: true, varslet_i_tide: false },
      }),
    ],
  });
  const svar = s.u().spor.vederlag.gjeldendeSvar!;
  const foer = s.u().varsleneVedSvaret[svar.id];
  s.send('TE', { type: 'retting_av_varseldato', varsel: id, til: '2026-09-19' }, true);
  const u = s.u();
  expect(u.forstaatt).toBe(true);
  expect(
    kravposterI(u.spor.vederlag.gjeldendeKrav!).map((p) => p.varsler![0]!.henvisning.dato)
  ).toEqual(['2026-09-19', '2026-09-19']);
  expect(u.varsleneVedSvaret[svar.id]).toEqual(foer);
  expect(u.varsleneVedSvaret[svar.id]).toEqual(
    expect.arrayContaining([expect.objectContaining({ varsel: id, sendt: '2026-09-20' })])
  );
});

it('leser kunnskapsdatoen som gjaldt foran brevet og etter korrigeringen', () => {
  const s = sak();
  const paaberopelse = s.send('TE', {
    ...PAABEROPELSE,
    innhold: {
      hovedkategori: 'svikt',
      underkategori: 'medvirkning',
      klar_over_forholdet: '2026-09-25',
    },
  });
  const foer = s.journal.length;
  const korrigering = s.send('TE', {
    type: 'korrigering',
    gjelder: s.krav('forhold'),
    klar_over_forholdet: '2026-09-20',
  });
  expect(
    datoeneVedVarselet(utledJournal(s.journal.slice(0, foer), KJERNE), '34.1.2').klarOver
  ).toMatchObject({ dato: '2026-09-25', dokument: paaberopelse.event_id });
  expect(datoeneVedVarselet(s.u(), '34.1.2').klarOver).toMatchObject({
    dato: '2026-09-20',
    dokument: korrigering.event_id,
  });
});

/** Varslene i hvert sitt dokument, slik kommandoene viser til dem. */
const dokumentvarsler = (s: ReturnType<typeof sak>, hjemmel: string, ...datoer: string[]) =>
  datoer.map((dato) => {
    const d = s.send('TE', {
      type: 'registrert_brev',
      innhold: [{ avsender: 'TE', art: 'varsel', spor: 'vederlag', hjemmel, gjelder: 'Graving' }],
      sendt: dato,
      ...SOM_BREV,
      dokumentasjon: [randomUUID()],
    });
    return {
      dokument: d.event_id,
      dato,
      varsel: (d.data.innhold as { varsel_id: string }[])[0]!.varsel_id,
    };
  });

it('innsigelsen etter byttet kan gjelde ett av varslene kravposten bygger på (VS-U146 punkt 11 og 15)', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const [a, b, c] = dokumentvarsler(s, '34.4', '2026-09-20', '2026-09-21', '2026-09-22');
  s.send(
    'TE',
    vederlagskrav([
      {
        beskrivelse: 'Graving',
        oppgjoersform: 'regningsarbeid',
        varsler: [{ hjemmel: '34.4', ...a }],
      },
    ])
  );
  s.send('TE', { type: 'bytte_av_varsel', fra: a!.varsel, til: [b, c] });
  const rad = s.send('BH', {
    type: 'brev',
    svar: [
      vederlagssvar(s, {
        P1: { aksepterer: true, varslet_i_tide: false, mot_varslene: [c!.varsel] },
      }),
    ],
  });
  expect(s.u().forstaatt).toBe(true);
  expect(laast(rad).join(' ')).toContain('Innsigelsen gjelder bare varselet');
});

it('byttebrevet sier hvilken kravpost det gjelder, og hva varslene i samme brev gjelder', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const { data } = s.send('TE', {
    type: 'send_varsel',
    varsler: ['Graving', 'Boring'].map((arbeid) => ({ hjemmel: '34.4', arbeid })),
  });
  const [graving, boring] = (data.utsagn as { id: string }[]).map((v) => v.id);
  s.send(
    'TE',
    vederlagskrav(
      ['Grøfta', 'Brønnen'].map((beskrivelse) => ({
        beskrivelse,
        oppgjoersform: 'regningsarbeid',
        varsler: [{ hjemmel: '34.4', varsel: graving }],
      }))
    )
  );
  const poster = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
  const bytt = (mer: Data) =>
    s
      .vis('TE', { type: 'bytte_av_varsel', fra: graving, til: [{ varsel: boring }], ...mer })!
      .join(' ');
  const forEn = bytt({ poster: [poster[1]!.id] });
  expect(forEn).toContain('varselet om «Boring»');
  expect(forEn).toContain('for kravposten P2 i brev');
  expect(forEn).toContain('viste totalentreprenøren til varselet om «Graving»');
  expect(bytt({})).toContain('for kravpostene P1 og P2 i brev');
});

it('sakslisten er lik før og etter svaret for seg på varselet i det trukne kravet', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', vederlagskrav([{ beskrivelse: 'Graving', oppgjoersform: 'regningsarbeid' }]));
  const varsel = kravposterI(s.u().spor.vederlag.gjeldendeKrav!)[0]!.varsler![0]!.id;
  s.send('TE', { type: 'trekk', spor: 'vederlag' });
  const foer = sakslinjen(s.u()).vederlag;
  s.send('BH', {
    type: 'brev',
    svar: [svar('vederlag', varsel, { varslet_i_tide: false }, {}, null)],
  });
  expect(sakslinjen(s.u()).vederlag).toEqual(foer);
});

it('avviser et svar for seg på varselet i et dokument med en grunn (OV-U150 punkt 6)', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const [a] = dokumentvarsler(s, '34.4', '2026-09-20');
  const forSeg = {
    type: 'brev',
    svar: [svar('vederlag', a!.varsel, { varslet_i_tide: false }, {}, null)],
  };
  const iInnlegg = {
    regel: 'INGEN_VARSEL',
    melding: expect.stringContaining('kan svare på varselet i et innlegg'),
  };
  expect(s.avvisning('BH', forSeg)).toMatchObject(iInnlegg);
  s.send(
    'TE',
    vederlagskrav([
      {
        beskrivelse: 'Graving',
        oppgjoersform: 'regningsarbeid',
        varsler: [{ hjemmel: '34.4', ...a }],
      },
    ])
  );
  expect(s.avvist('BH', forSeg)).toBe('KRAVET_BYGGER_PAA_VARSELET');
  s.send('TE', { type: 'trekk', spor: 'vederlag' });
  expect(s.avvisning('BH', forSeg)).toMatchObject(iInnlegg);
});

it('svarer på nytt på varselet i det trukne kravet, og bare det første kravet er varselet (VS-U146 punkt 16)', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const krav = (beloep: number) =>
    vederlagskrav([{ betegnelse: 'P1', beskrivelse: 'Graving', oppgjoersform: 'tilbud', beloep }]);
  s.send('TE', krav(100));
  const foerste = s.krav('vederlag');
  s.send('TE', krav(200));
  const andre = s.krav('vederlag');
  s.send('TE', { type: 'trekk', spor: 'vederlag' });
  const forSeg = (gjelder: string, iTide: boolean) =>
    svar('vederlag', gjelder, { varslet_i_tide: iTide }, {}, null);
  expect(s.avvist('BH', { type: 'brev', svar: [forSeg(andre, false)] })).not.toBeNull();
  expect(handlinger(s.u(), 'BH')).toContain(`svare:${foerste}`);
  s.send('BH', { type: 'brev', svar: [forSeg(foerste, false)] });
  expect(s.avvist('BH', { type: 'brev', svar: [forSeg(foerste, false)] })).toBe('ALLEREDE_SVART');
  expect(handlinger(s.u(), 'BH')).toContain(`revidere:${foerste}`);
  s.send('BH', {
    type: 'revisjon',
    erstatter: s.u().bortfalt.vederlag.svarPaaVarsler.at(-1)!.id,
    svar: forSeg(foerste, true),
  });
  expect(s.u().forstaatt).toBe(true);
});

it('tilbyr byttet én gang når to kravposter bygger på det samme varselet', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const [a] = dokumentvarsler(s, '34.4', '2026-09-20');
  s.send(
    'TE',
    vederlagskrav(
      ['Graving', 'Boring'].map((beskrivelse) => ({
        beskrivelse,
        oppgjoersform: 'regningsarbeid',
        varsler: [{ hjemmel: '34.4', ...a }],
      }))
    )
  );
  const byttene = handlinger(s.u(), 'TE').filter((h) => h.startsWith('bytte_varsel'));
  expect(byttene.filter((h) => h.endsWith(a!.varsel))).toHaveLength(1);
});

it('et senere krav totalentreprenøren sa var et varsel, kan også besvares for seg etter trekket (VS-U163 punkt 2)', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const post = { betegnelse: 'P1', beskrivelse: 'Graving', oppgjoersform: 'tilbud' };
  s.send('TE', vederlagskrav([{ ...post, beloep: 100 }]));
  s.send('TE', vederlagskrav([{ ...post, beloep: 200 }], { viser_til: [{ kravet: true }] }));
  const andre = s.krav('vederlag');
  s.send('TE', { type: 'trekk', spor: 'vederlag' });
  s.send('BH', {
    type: 'brev',
    svar: [svar('vederlag', andre, { varslet_i_tide: false }, {}, null)],
  });
  expect(s.u().forstaatt).toBe(true);
});
