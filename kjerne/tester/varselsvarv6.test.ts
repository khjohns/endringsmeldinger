import { describe, expect, it } from 'vitest';
import {
  sak,
  PAABEROPELSE,
  FRISTKRAV,
  svar,
  vederlagskrav,
  vederlagssvar,
  medFristen,
  laast,
  type Data,
} from './brevsak.ts';
import { regnUtSvar } from '../frosset/utregning.ts';
import { KJERNE } from '../versjon.ts';
import { enighetensVirkning } from '../utledning/predikater.ts';
import { tidligereSvar } from '../utledning/innsigelser.ts';
import { akseptfristen, sakslinjen } from '../utledning/visning.ts';
import { rapporten } from '../utledning/rapport.ts';
import { vederlagsutkastet } from '../spor/vederlag/kommando.ts';
import { skjemaForUtkastet, spoersmaalIVarselsvaret } from '../kommandoer/svarskjema.ts';
import type { Svarutkast } from '../kommandoer/kommando.ts';
import { svaretSomKanGodtas } from '../utledning/gjeldende.ts';

const FAST = { beskrivelse: 'Graving', oppgjoersform: 'tilbud', beloep: 100 };
const SVIKT = {
  ...PAABEROPELSE,
  innhold: {
    hovedkategori: 'svikt',
    underkategori: 'medvirkning',
    klar_over_forholdet: '2026-09-01',
  },
};

describe.each(['frist', 'vederlag'] as const)('svar for seg i %s (VS-U146 punkt 16)', (spor) => {
  const hjemmel = spor === 'frist' ? '33.4' : '34.1.2';
  const opprett = () => {
    const s = sak();
    s.send('TE', SVIKT);
    return s;
  };
  const varsel = (s: ReturnType<typeof sak>) => {
    const { data } = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel }] });
    return (data.utsagn as { id: string }[])[0]!.id;
  };
  const krav = spor === 'frist' ? FRISTKRAV : vederlagskrav([FAST]);
  const svaret = (id: string, iTide: unknown = false): Data => ({
    type: 'brev',
    svar: [svar(spor, id, { varslet_i_tide: iTide }, {}, null)],
  });

  it('avviser bare_varselet i brev, revisjon og journal, også etter trekk (FM-43, MM-U2)', () => {
    const s = opprett();
    s.send('TE', krav);
    const id = s.krav(spor);
    const utkast = svar(spor, id, { varslet_i_tide: false }, {}, null);
    const gammelt = { ...utkast, bare_varselet: true };
    const brev = { type: 'brev', svar: [gammelt] };
    const feil = { regel: 'UGYLDIG_FORM', melding: '$.svar[0].bare_varselet: ukjent felt' };
    expect(s.avvisning('BH', brev)).toEqual(feil);
    s.send('TE', { type: 'trekk', spor });
    expect(s.avvisning('BH', brev)).toEqual(feil);
    const rad = s.send('BH', svaret(id));
    const [lest] = rad.data.svar as Data[];
    expect(lest).not.toHaveProperty('bare_varselet');
    const revisjon = { type: 'revisjon', erstatter: lest.id };
    expect(s.avvisning('BH', { ...revisjon, svar: gammelt })).toEqual({
      regel: 'UGYLDIG_FORM',
      melding: '$.svar.bare_varselet: ukjent felt',
    });
    expect(s.avvisning('BH', { ...revisjon, svar: utkast })).toBeNull();
    expect(s.u().forstaatt).toBe(true);
    lest.bare_varselet = true;
    expect(s.u().forstaatt).toBe(false);
    expect(s.u().begrensninger).toContainEqual({ hendelse: rad.event_id, grunn: feil.melding });
  });

  it('tar imot svar før kravet og avviser etter kravet', () => {
    const s = opprett();
    const id = varsel(s);
    expect(s.avvist('BH', svaret(id))).toBeNull();
    s.send('TE', krav);
    expect(s.avvisning('BH', svaret(id))).toMatchObject({
      regel: 'KRAVET_BYGGER_PAA_VARSELET',
      melding: expect.stringContaining('varselet er med i kravet'),
    });
    expect(s.u().forstaatt).toBe(true);
  });

  it('tar imot to påfølgende svar uten innsigelse etter en tidligere innsigelse', () => {
    const s = opprett();
    const id = varsel(s);
    expect(s.avvist('BH', svaret(id, true))).toBe('INGEN_INNSIGELSE');
    s.send('BH', svaret(id));
    for (let i = 0; i < 2; i++) {
      const forrige = s.u().spor[spor].svarPaaVarsler.at(-1)!;
      const rad = s.send('BH', {
        type: 'revisjon',
        erstatter: forrige.id,
        svar: svar(spor, id, { varslet_i_tide: true }, {}, null),
      });
      expect(laast(rad).join(' ')).toContain('Byggherren har ingen innsigelse mot varselet');
      expect(s.u().forstaatt).toBe(true);
      expect(s.u().spor[spor].svarPaaVarsler.at(-1)!.erstatter).toBe(forrige.id);
    }
  });

  it('kan svare på varselet igjen etter trukket krav', () => {
    const s = opprett();
    const id = varsel(s);
    const sjekk = (harKrav: boolean, harSvar: boolean, akseptdato: string | null) => {
      const u = s.u();
      expect(u.forstaatt).toBe(true);
      const linje = sakslinjen(u)[spor];
      expect(linje.kravet_staar).toBe(harKrav);
      expect(linje.svar_ikke_godtatt).toBe(harSvar);
      expect(akseptfristen(u, spor)?.dato ?? null).toBe(akseptdato);
      const rapport = rapporten(
        [{ sakId: s.journal[0]!.sak_id, lest: u.journal, u }],
        '2026-10-30'
      );
      expect(rapport.ikke_forstaatt).toEqual([]);
      const rad = rapport.koene[0]![spor];
      expect(rad.stilling === 'krevd').toBe(harKrav);
      if (rad.stilling === 'trukket') expect(rad.krav).not.toBeNull();
    };
    sjekk(false, false, null);
    const utkast = (svaret(id).svar as Data[])[0] as unknown as Svarutkast;
    expect(spoersmaalIVarselsvaret(utkast, { id, hjemmel }, s.u()).ugyldig).toEqual([]);
    const varselbrev = s.send('BH', svaret(id));
    expect(laast(varselbrev).join(' ')).toContain(hjemmel);
    sjekk(false, false, null);
    const forrige = s.u().spor[spor].svarPaaVarsler[0]!;
    s.send('TE', krav);
    sjekk(true, false, null);
    const u = s.u();
    const gjeldendeKrav = u.spor[spor].gjeldendeKrav!;
    const vurdering = medFristen({
      frist_varsel_ok: true,
      spesifisert_krav_ok: true,
      vilkar_oppfylt: true,
      dager: 10,
    });
    const fullt =
      spor === 'frist'
        ? svar(
            spor,
            gjeldendeKrav.id,
            vurdering,
            regnUtSvar(
              spor,
              vurdering,
              { krav: gjeldendeKrav, paaberopelse: u.spor.forhold.gjeldendeKrav },
              KJERNE.regler
            )
          )
        : vederlagssvar(
            s,
            { P1: { aksepterer: true, vurdering: 'delvis', godkjent_beloep: 60 } },
            { hovedkrav_varslet_i_tide: true }
          );
    expect(
      (spor === 'frist' ? skjemaForUtkastet : vederlagsutkastet)(
        fullt as unknown as Svarutkast,
        s.u(),
        KJERNE.regler
      ).ugyldig
    ).toEqual([]);
    const kravsvar = s.send('BH', {
      type: 'brev',
      svar: [{ ...fullt, akseptfrist: '2026-10-26' }],
    });
    expect(laast(kravsvar).join(' ')).toContain('Akseptfrist 26. oktober 2026');
    sjekk(true, true, '2026-10-26');
    const kanGodtas = svaretSomKanGodtas(s.u(), spor)!;
    s.send('TE', { type: 'aksept', spor, svar: kanGodtas.id, regelversjon: KJERNE.regler.versjon });
    expect(enighetensVirkning(s.u(), spor)).toBe('betinget');
    sjekk(true, false, null);
    s.send('TE', { type: 'trekk', spor });
    sjekk(false, false, null);
    expect(s.u().forstaatt).toBe(true);
    expect(s.u().spor[spor].gjeldendeKrav).toBeNull();
    s.send('BH', {
      type: 'revisjon',
      erstatter: forrige.id,
      svar: svar(spor, id, { varslet_i_tide: false }, {}, null),
    });
    expect(s.u().forstaatt).toBe(true);
    expect(s.u().spor[spor].gjeldendeSvar).toBeNull();
    sjekk(false, false, null);
  });

  it('avviser andre verdier enn ja og nei med en grunn', () => {
    const s = opprett();
    const id = varsel(s);
    for (const verdi of ['nei', 0])
      expect(s.avvisning('BH', svaret(id, verdi))).toMatchObject({
        regel: 'UGYLDIG_VURDERING',
        melding: expect.stringContaining('true eller false'),
      });
    s.send('BH', svaret(id));
    expect(s.u().forstaatt).toBe(true);
  });
});

it('tar imot svar for seg på et senere varsel etter punkt 34.1.2 (VS-U164)', () => {
  const s = sak();
  s.send('TE', SVIKT);
  s.send('TE', vederlagskrav([FAST]));
  const krav = s.u().spor.vederlag.gjeldendeKrav!.id;
  const { data } = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '34.1.2' }] });
  const id = (data.utsagn as { id: string }[])[0]!.id;
  s.send('BH', { type: 'brev', svar: [svar('vederlag', id, { varslet_i_tide: false }, {}, null)] });
  expect(s.u().forstaatt).toBe(true);
  expect(s.u().spor.vederlag.gjeldendeKrav!.id).toBe(krav);
  expect(s.u().spor.vederlag.gjeldendeSvar).toBeNull();
  expect(s.u().spor.vederlag.svarPaaVarsler[0]!.gjelder).toBe(id);
});

it('avviser svar på begge varslene kravposten bygger på og tar imot svar på et tredje (VS-U146 punkt 16)', () => {
  const s = sak();
  s.send('TE', SVIKT);
  const { data } = s.send('TE', {
    type: 'send_varsel',
    varsler: ['Graving', 'Sprenging', 'Boring'].map((arbeid) => ({ hjemmel: '34.4', arbeid })),
  });
  const [a, b, c] = (data.utsagn as { id: string }[]).map((v) => v.id);
  const svaret = (id: string) => ({
    type: 'brev',
    svar: [svar('vederlag', id, { varslet_i_tide: false }, {}, null)],
  });
  s.send('BH', svaret(a!));
  s.send(
    'TE',
    vederlagskrav([
      {
        beskrivelse: 'Graving og sprenging',
        oppgjoersform: 'regningsarbeid',
        varsler: [a, b].map((varsel) => ({ hjemmel: '34.4', varsel })),
      },
    ])
  );
  for (const id of [a, b]) expect(s.avvist('BH', svaret(id!))).toBe('KRAVET_BYGGER_PAA_VARSELET');
  s.send('BH', svaret(c!));
  expect(s.u().forstaatt).toBe(true);
  expect(s.u().spor.vederlag.svarPaaVarsler.at(-1)!.gjelder).toBe(c);
  const full = vederlagssvar(
    s,
    { P1: { aksepterer: true, varslet_i_tide: false, mot_varslene: [b] } },
    { hovedkrav_varslet_i_tide: true }
  );
  const rad = s.send('BH', { type: 'brev', svar: [full] });
  expect(s.u().forstaatt).toBe(true);
  expect(laast(rad).join(' ')).toContain('Innsigelsen gjelder bare varselet om «Sprenging».');
  expect(tidligereSvar(s.u())).toMatchObject([
    { svar: { gjelder: a } },
    { svar: { gjelder: c } },
    { varsler: [{ varsel: b }] },
  ]);
});

it('tar imot svar for seg på et senere fristvarsel mens kravet står', () => {
  const s = sak();
  s.send('TE', SVIKT);
  s.send('TE', FRISTKRAV);
  const krav = s.u().spor.frist.gjeldendeKrav!.id;
  const { data } = s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel: '33.4' }] });
  const id = (data.utsagn as { id: string }[])[0]!.id;
  s.send('BH', { type: 'brev', svar: [svar('frist', id, { varslet_i_tide: false }, {}, null)] });
  expect(s.u().forstaatt).toBe(true);
  expect(s.u().spor.frist.gjeldendeKrav!.id).toBe(krav);
  expect(s.u().spor.frist.svarPaaVarsler.at(-1)!.gjelder).toBe(id);
  expect(
    s.avvist('BH', {
      type: 'brev',
      svar: [svar('frist', krav, { varslet_i_tide: false }, {}, null)],
    })
  ).toBe('KRAVET_BYGGER_PAA_VARSELET');
  const u = s.u();
  const vurdering = medFristen({
    frist_varsel_ok: false,
    spesifisert_krav_ok: true,
    vilkar_oppfylt: true,
    dager: 10,
  });
  const rad = s.send('BH', {
    type: 'brev',
    svar: [
      svar(
        'frist',
        krav,
        vurdering,
        regnUtSvar(
          'frist',
          vurdering,
          { krav: u.spor.frist.gjeldendeKrav!, paaberopelse: u.spor.forhold.gjeldendeKrav },
          KJERNE.regler
        )
      ),
    ],
  });
  expect(s.u().forstaatt).toBe(true);
  expect(s.u().spor.frist.gjeldendeSvar!.standpunkter).toContainEqual(
    expect.objectContaining({ art: 'rettidighet', hjemmel: '33.4', gjelder: krav })
  );
  expect(s.u().spor.frist.svarPaaVarsler.at(-1)!.gjelder).toBe(id);
  expect(laast(rad).join(' ')).toContain('33.4');
});

it('lagrer bare standpunktene som er gitt om enhetsprisene (VS-U167, VE-17)', () => {
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const { data } = s.send('TE', {
    type: 'send_varsel',
    varsler: [{ hjemmel: '34.3.3', arbeid: 'Graving' }],
  });
  const id = (data.utsagn as Data[])[0]!.id as string;
  const svaret = (v: Data) => svar('vederlag', id, v, {}, null);
  for (const verdi of ['nei', 0]) {
    expect(
      s.avvisning('BH', { type: 'brev', svar: [svaret({ godtar_justering: verdi })] })
    ).toMatchObject({
      regel: 'UGYLDIG_VURDERING',
      melding: expect.stringContaining('godtar_justering'),
    });
  }
  const foerste = s.send('BH', { type: 'brev', svar: [svaret({ godtar_justering: false })] });
  const standpunktene = (foerste.data.svar as Data[])[0]!.standpunkter;
  expect(standpunktene).toEqual([
    expect.objectContaining({ art: 'justering', gjelder: id, godtar: false }),
  ]);
  expect(laast(foerste).join(' ')).toContain('justering');
  const revider = (v: Data) =>
    s.send('BH', {
      type: 'revisjon',
      erstatter: s.u().spor.vederlag.svarPaaVarsler.at(-1)!.id,
      svar: svaret(v),
    });
  const bareJustering = revider({ godtar_justering: true });
  expect((bareJustering.data.svar as Data[])[0]!.standpunkter).toEqual([
    expect.objectContaining({ art: 'justering', gjelder: id, godtar: true }),
  ]);

  revider({ varslet_i_tide: false, godtar_justering: false });
  expect(laast(revider({ varslet_i_tide: true, godtar_justering: true })).join(' ')).toContain(
    'Byggherren har ingen innsigelse mot varselet'
  );
  // Etter en protest er det fortsatt påkrevd å velge, selv om siste svar var uten protest.
  expect(
    s.avvist('BH', {
      type: 'revisjon',
      erstatter: s.u().spor.vederlag.svarPaaVarsler.at(-1)!.id,
      svar: svaret({ godtar_justering: true }),
    })
  ).toBe('UGYLDIG_VURDERING');
  expect(s.u().forstaatt).toBe(true);
});
