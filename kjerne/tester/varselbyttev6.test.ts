import { akseptfristen, sakslinjen } from '../utledning/visning.ts';
import { rapporten } from '../utledning/rapport.ts';
import { enighetensVirkning } from '../utledning/predikater.ts';
import { tidligereInnsigelser } from '../utledning/innsigelser.ts';
import { lagIVederlaget } from '../spor/vederlag/kommando.ts';
import { it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { sak, PAABEROPELSE, vederlagskrav, vederlagssvar, laast } from './brevsak.ts';
import { SOM_BREV } from './brevet.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { KJERNE } from '../versjon.ts';
import { utledJournal } from '../sakstyper/register.ts';
import type { Data } from './brevsak.ts';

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
  s.send('BH', { type: 'brev', svar: [svar] });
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
  const rad = s.send(
    'TE',
    bytt(s.journal.find((r) => r.event_id === krav.dokument)!.tidsstempel.slice(0, 10))
  );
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
  expect(tidligereInnsigelser(s.u(), 'vederlag')).toContainEqual(
    expect.objectContaining({ hjemmel: '34.4', utfall: 'ta_stilling', dokument: svaret.dokument })
  );
  s.send('TE', {
    type: 'aksept',
    spor: 'vederlag',
    svar: svaret.id,
    regelversjon: KJERNE.regler.versjon,
  });
  const nyttUtkast = vederlagssvar(s, { P1: { aksepterer: true, varslet_i_tide: true } });
  expect(
    lagIVederlaget(nyttUtkast as Parameters<typeof lagIVederlaget>[0], s.u(), KJERNE.regler).ugyldig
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
  expect(tidligereInnsigelser(s.u(), 'vederlag')).toContainEqual(
    expect.objectContaining({ hjemmel: '34.4', utfall: 'staar', dokument: svaret.dokument })
  );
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
  expect(s.u().bortfalt.vederlag.svarPaaVarsler.at(-1)!.gjelder).toBe(id);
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
