import { describe, expect, it } from 'vitest';
import {
  type Data,
  PAABEROPELSE,
  FRISTKRAV,
  sak,
  svar,
  vederlagskrav,
  vederlagssvar,
  laast,
  medFristen,
} from './brevsak.ts';
import { utledJournal } from '../sakstyper/register.ts';
import { KJERNE } from '../versjon.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { enighetensVirkning, svarIkkeGodtatt } from '../utledning/predikater.ts';
import { tilbudte } from '../kommandoer/handlinger.ts';
import { sakslinjen, visning } from '../utledning/visning.ts';
import { rapporten } from '../utledning/rapport.ts';
import { vederlagsutkastet } from '../spor/vederlag/kommando.ts';
import { standpunkteneMedVilkaar, kravposterI } from '../spor/vederlag/format.ts';
import type { Kravspor } from '../typer.ts';

const fast = { beskrivelse: 'Arbeid', oppgjoersform: 'tilbud', beloep: 100 };
type Sak = ReturnType<typeof sak>;
const godta = (s: Sak, spor: Kravspor, id = s.u().spor[spor].gjeldendeSvar!.id) => ({
  type: 'aksept',
  spor,
  svar: id,
  regelversjon: KJERNE.regler.versjon,
});
function svarbrev(s: Sak, spor: Kravspor, fullt: boolean) {
  const u = s.u();
  const { gjeldendeKrav: krav, gjeldendeSvar: forrige } = u.spor[spor];
  const v = {
    frist_varsel_ok: true,
    spesifisert_krav_ok: true,
    vilkar_oppfylt: true,
    dager: fullt ? 20 : 10,
  };
  const nytt =
    spor === 'vederlag'
      ? vederlagssvar(
          s,
          Object.fromEntries(
            kravposterI(krav!).map((p) => [
              p.betegnelse,
              fullt
                ? { aksepterer: true, vurdering: 'godkjent' }
                : { aksepterer: true, vurdering: 'delvis', godkjent_beloep: 60 },
            ])
          )
        )
      : svar(
          spor,
          krav!.id,
          v,
          regnUtSvar(
            spor,
            medFristen(v),
            { krav: krav!, paaberopelse: u.spor.forhold.gjeldendeKrav },
            KJERNE.regler
          )
        );
  return forrige
    ? { type: 'revisjon', erstatter: forrige.id, svar: nytt }
    : { type: 'brev', svar: [nytt] };
}
function les(s: Sak, spor: Kravspor) {
  const u = s.u();
  expect(u.begrensninger).toEqual([]);
  expect(u.forstaatt).toBe(true);
  return {
    virkning: enighetensVirkning(u, spor),
    enighet: u.spor[spor].enighet,
    status: visning(u, KJERNE.regler).status,
    rapport: rapporten([{ sakId: s.journal[0]!.sak_id, lest: u.journal, u }], '2026-10-30'),
    kanGodtas: svarIkkeGodtatt(u, spor),
    handlinger: tilbudte(u, 'TE')
      .filter((h) => h.spor === spor)
      .map((h) => h.type),
    linje: sakslinjen(u)[spor],
  };
}

describe.each(['vederlag', 'frist'] as const)('godtakelser i %s (VS-U146 punkt 12)', (spor) => {
  it('SU-10: delvis svar godtas, fullt svar må godtas på nytt, trekk og nytt krav', () => {
    const s = sak(undefined, undefined, undefined, undefined, [
      { fristId: 1, nummer: null, navn: 'Sluttfristen' },
    ]);
    s.send('TE', PAABEROPELSE);
    s.send('BH', {
      type: 'brev',
      svar: [
        svar('forhold', s.u().spor.forhold.gjeldendeKrav!.id, {
          resultat: 'godkjent',
          grunnlag_varslet_i_tide: true,
        }),
      ],
    });
    const krav =
      spor === 'vederlag'
        ? vederlagskrav([fast])
        : { ...FRISTKRAV, innhold: { frister: [{ frist_id: 1, dager: 20 }] } };
    s.send('TE', krav);
    s.send('BH', svarbrev(s, spor, false));
    expect(les(s, spor).kanGodtas).toBe(true);
    const eldre = s.u().spor[spor].gjeldendeSvar!.id;
    const godtatt = s.send('TE', godta(s, spor));
    expect(les(s, spor)).toMatchObject({
      virkning: 'virksom',
      status: { kode: 'alle_krav_avgjort' },
      kanGodtas: false,
    });
    const utsagn = (godtatt.data.utsagn as Data[])[0]!;
    expect(utsagn.utfall).toMatchObject({
      poster: [
        {
          ...(spor === 'vederlag'
            ? { krevd: { beloep: 100 }, godtatt: { beloep: 60 } }
            : { krevd: { dager: 20 }, godtatt: { dager: 10 } }),
        },
      ],
    });
    const utfallet = structuredClone(utsagn.utfall);
    const foer = les(s, spor);
    for (const utfall of [undefined, { kravet: 'trukket' }]) {
      if (utfall) utsagn.utfall = utfall;
      else delete utsagn.utfall;
      expect(les(s, spor)).toEqual(foer);
    }
    utsagn.utfall = utfallet;
    const fullt = svarbrev(s, spor, true);
    const medAkseptfrist = {
      ...fullt,
      svar: { ...(fullt.svar as Data), akseptfrist: '2026-10-29' },
    };
    expect(s.avvist('BH', medAkseptfrist)).toBe('AKSEPTFRIST_IKKE_TILLATT');
    const andre = s.send('BH', fullt);
    const lagret = (andre.data.svar as Data[])[0]!;
    expect(lagret).toMatchObject({ godkjenner_hele_kravet: true, maa_godtas_paa_nytt: true });
    expect(lagret).not.toHaveProperty('sammenfall');
    expect(lagret.beslutningsgrunnlag ?? {}).not.toHaveProperty('sammenfall');
    const gammel = structuredClone(s.journal);
    delete (gammel.at(-1)!.data.svar as Data[])[0]!.godkjenner_hele_kravet;
    expect(utledJournal(gammel, KJERNE).forstaatt).toBe(false);
    expect(les(s, spor)).toMatchObject({
      enighet: null,
      kanGodtas: true,
      virkning: null,
      status: null,
      handlinger: expect.arrayContaining(['godta']),
    });
    expect(s.u().spor[spor].gjeldendeSvar!.beslutningsgrunnlag).toMatchObject({
      godkjenner_hele_kravet: true,
      maa_godtas_paa_nytt: true,
      sammenfall: false,
    });
    expect(laast(andre).join(' ')).toContain('Totalentreprenøren må godta dette svaret.');
    expect(s.avvist('TE', godta(s, spor, eldre))).toBe('IKKE_GJELDENDE_SVAR');
    s.send('TE', godta(s, spor));
    expect(les(s, spor)).toMatchObject({
      virkning: 'virksom',
      status: { kode: 'alle_krav_avgjort' },
      kanGodtas: false,
    });
    const trekk = s.send('TE', { type: 'trekk', spor });
    expect((trekk.data.utsagn as Data[])[0]!.utfall).toEqual({ kravet: 'trukket' });
    expect(les(s, spor)).toMatchObject({
      virkning: null,
      kanGodtas: false,
      handlinger: expect.arrayContaining(['krav']),
    });
    expect(les(s, spor).rapport.koene[0]![spor].stilling).toBe('trukket');
    const trekkutsagn = (trekk.data.utsagn as Data[])[0]!;
    const trukket = les(s, spor);
    for (const utfall of [undefined, utfallet]) {
      if (utfall) trekkutsagn.utfall = utfall;
      else delete trekkutsagn.utfall;
      expect(les(s, spor)).toEqual(trukket);
    }
    trekkutsagn.utfall = { kravet: 'trukket' };
    s.send('TE', krav);
    expect(s.avvist('TE', godta(s, spor, eldre))).toBe('IKKE_GJELDENDE_SVAR');
    s.send('BH', svarbrev(s, spor, true));
    expect(les(s, spor).enighet?.grunnlag.kilde).toBe('sammenfall');
  });
});

it('RS-22, RS-23, RS-28 og RS-31: godtakelsen uttrykker formen og begrensningen', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const regning = { beskrivelse: 'Regning', oppgjoersform: 'regningsarbeid' };
  const justert = {
    beskrivelse: 'Justert',
    oppgjoersform: 'enhetspriser',
    justert: true,
    enhetspris: '100 kr per enhet',
  };
  s.send(
    'TE',
    vederlagskrav([
      regning,
      justert,
      { beskrivelse: 'Kontraktens', oppgjoersform: 'enhetspriser' },
      justert,
    ])
  );
  const vurderinger = {
    P1: { aksepterer: true, varslet_i_tide: true, saerskilt_varslet_i_tide: false },
    P2: { aksepterer: true, varslet_i_tide: false, godtar_justering: true },
    P3: { aksepterer: true, saerskilt_varslet_i_tide: false },
    P4: {
      aksepterer: false,
      oensket_oppgjoersform: 'regningsarbeid',
      hvis_kravets_form: true,
      varslet_i_tide: false,
      godtar_justering: true,
    },
  };
  const utkast = vederlagssvar(s, vurderinger);
  expect(
    vederlagsutkastet(utkast as Parameters<typeof vederlagsutkastet>[0], s.u(), KJERNE.regler)
      .ugyldig
  ).toEqual([]);
  s.send('BH', { type: 'brev', svar: [utkast] });
  const rad = s.send('TE', godta(s, 'vederlag'));
  expect((rad.data.utsagn as Data[])[0]!.utfall).toMatchObject({
    poster: [
      { godtatt: { form: 'regningsarbeid', begrenset_av: ['34.1.3'] } },
      { godtatt: { form: 'enhetspriser', justert: true, begrenset_av: ['34.3.3'] } },
      { godtatt: { form: 'enhetspriser', begrenset_av: ['34.1.3'] } },
      { godtatt: { form: 'regningsarbeid' } },
    ],
  });
  const resultat = les(s, 'vederlag');
  expect(resultat.virkning).toBe('betinget');
  expect(resultat.rapport.koene[0]!.vederlag.enigheter[0]).toMatchObject({
    beloep: null,
    oppgjoersformer: [
      { post: 'P1', oppgjoer: { form: 'regningsarbeid', begrenset_av: ['34.1.3'] } },
      { post: 'P2', oppgjoer: { form: 'enhetspriser', justert: true, begrenset_av: ['34.3.3'] } },
      { oppgjoer: { form: 'enhetspriser', begrenset_av: ['34.1.3'] } },
      { oppgjoer: { form: 'regningsarbeid' } },
    ],
  });
  const sRest = sak();
  sRest.send('TE', PAABEROPELSE);
  sRest.send('TE', vederlagskrav([regning]));
  const post = kravposterI(sRest.u().spor.vederlag.gjeldendeKrav!)[0]!;
  const rest = vederlagssvar(
    sRest,
    {
      [post.betegnelse]: {
        aksepterer: true,
        varslet_i_tide: true,
        staar_igjen: 'Arbeidet etter 1. oktober',
      },
    },
    { hovedkrav_varslet_i_tide: false }
  );
  sRest.send('BH', { type: 'brev', svar: [rest] });
  const godtattRest = sRest.send('TE', godta(sRest, 'vederlag'));
  expect((godtattRest.data.utsagn as Data[])[0]!.utfall).toMatchObject({
    poster: [
      {
        godtatt: { form: 'regningsarbeid', staar_igjen: 'Arbeidet etter 1. oktober' },
        innsigelser: [{ hjemmel: '34.1.2' }],
      },
    ],
  });
  expect(les(sRest, 'vederlag').virkning).toBe('betinget');
});

it('innsigelsen gjelder bare én av to poster, og et nytt svar gir fullt beløp (VS-U165, VS-U178)', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  s.send('TE', vederlagskrav([fast, { ...fast, beskrivelse: 'Armering', beloep: 80 }]));
  const vurderinger = {
    P1: { aksepterer: true, vurdering: 'godkjent', hvis_for_sent: 'gjelder_ikke' },
    P2: { aksepterer: true, vurdering: 'godkjent', hvis_for_sent: 40 },
  };
  const utkast = vederlagssvar(s, vurderinger, { hovedkrav_varslet_i_tide: false });
  const lag = vederlagsutkastet(
    utkast as Parameters<typeof vederlagsutkastet>[0],
    s.u(),
    KJERNE.regler
  ).standpunkter;
  expect(lag.filter((p) => p.art === 'beloep').map((p) => p.forutsetninger)).toEqual([
    [],
    [{ innsigelse: '34.1.2' }],
  ]);
  for (const punkt of lag) {
    expect(punkt).not.toHaveProperty('virkning');
    expect(punkt).not.toHaveProperty('etikett');
  }
  const rad = s.send('BH', { type: 'brev', svar: [utkast] });
  expect(laast(rad).join(' ')).toContain('Armering');
  const g = s.u().spor.vederlag.gjeldendeSvar!;
  expect(
    standpunkteneMedVilkaar(g)
      .filter((p) => p.x.art === 'beloep')
      .map((p) => p.foran.map((i) => i.vilkaar))
  ).toEqual([[], ['34.1.2']]);
  const aksept = s.send('TE', godta(s, 'vederlag'));
  expect((aksept.data.utsagn as Data[])[0]!.utfall).toMatchObject({
    poster: [
      { godtatt: { beloep: 100 } },
      { godtatt: { beloep: 40 }, innsigelser: [{ hjemmel: '34.1.2' }] },
    ],
  });
  expect(les(s, 'vederlag').linje.enighet).toMatchObject({ beloep: 140 });
  expect(s.avvist('BH', svarbrev(s, 'vederlag', true))).toBe('UGYLDIG_VURDERING');
  s.send('BH', {
    type: 'revisjon',
    erstatter: s.u().spor.vederlag.gjeldendeSvar!.id,
    svar: vederlagssvar(
      s,
      {
        P1: { aksepterer: true, vurdering: 'godkjent' },
        P2: { aksepterer: true, vurdering: 'godkjent' },
      },
      { hovedkrav_varslet_i_tide: true }
    ),
  });
  expect(les(s, 'vederlag').kanGodtas).toBe(true);
  s.send('TE', godta(s, 'vederlag'));
  expect(les(s, 'vederlag').linje.enighet).toMatchObject({ beloep: 180 });
});

it('godtakelsen fører opp innsigelsene mot varslene, og ikke uenighet om oppgjørsformen (FM-77)', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const justert = {
    beskrivelse: 'Justert',
    oppgjoersform: 'enhetspriser',
    justert: true,
    enhetspris: '100 kr per enhet',
  };
  s.send('TE', vederlagskrav([justert, justert]));
  const svaret = vederlagssvar(s, {
    P1: { aksepterer: true, varslet_i_tide: true, godtar_justering: false },
    P2: {
      aksepterer: false,
      oensket_oppgjoersform: 'regningsarbeid',
      hvis_kravets_form: true,
      varslet_i_tide: false,
      godtar_justering: true,
    },
  });
  s.send('BH', { type: 'brev', svar: [svaret] });
  const rad = s.send('TE', godta(s, 'vederlag'));
  const { poster } = (rad.data.utsagn as Data[])[0]!.utfall as { poster: Data[] };
  expect(poster[0]).toMatchObject({ godtatt: { form: 'enhetspriser' } });
  expect(poster[0]).not.toHaveProperty('innsigelser');
  expect(poster[1]).toMatchObject({ godtatt: { form: 'regningsarbeid' } });
  expect(poster[1]!.innsigelser).toEqual([{ hjemmel: '34.3.3', gjelder: poster[1]!.gjelder }]);
});

it('godtakelsen sier hvilket av varslene innsigelsen gjelder (FM-77, VS-U146 punkt 15)', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const varsler = ['stein', 'vinter'].map((gjelder) => {
    const { data } = s.send('TE', {
      type: 'send_varsel',
      varsler: [{ hjemmel: '34.3.3', arbeid: gjelder }],
    });
    return { hjemmel: '34.3.3', varsel: (data.utsagn as Data[])[0]!.id, gjelder };
  });
  const justert = {
    beskrivelse: 'Justert',
    oppgjoersform: 'enhetspriser',
    justert: true,
    enhetspris: '100 kr per enhet',
  };
  s.send('TE', vederlagskrav([{ ...justert, varsler }]));
  const [post] = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
  const vinter = post!.varsler![1]!.id;
  const vurdering = { aksepterer: true, varslet_i_tide: false, godtar_justering: true };
  const svaret = vederlagssvar(s, { P1: { ...vurdering, mot_varslene: [vinter] } });
  s.send('BH', { type: 'brev', svar: [svaret] });
  const rad = s.send('TE', godta(s, 'vederlag'));
  expect((rad.data.utsagn as Data[])[0]!.utfall).toMatchObject({
    poster: [{ innsigelser: [{ hjemmel: '34.3.3', gjelder: post!.id, mot_varslene: [vinter] }] }],
  });
  expect(les(s, 'vederlag').enighet?.aksept).toBeTruthy();
});
