/**
 * Varselet skjemaet viser for en kravpost når et eldre krav er lagt til (OV-U118, OV-U120), lest
 * av kjernen som kommandoen gjør. Saken bygges med prefikset `krav_irreg`, der vederlagskravet
 * 22.09 har P1 med fast sum, og P1 skifter til regningsarbeid i kravet fra løsningen 24.09.
 */

import { describe, expect, it } from 'vitest';
import { minnebane } from '#kjerne/tester/bane.ts';
import { kjoer } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { dagklokke } from '#kjerne/tester/testmiljoe.ts';
import { utledJournal } from '#kjerne/sakstyper/register.ts';
import { kravversjoneneKravetProevesMot } from '#kjerne/utledning/gjeldende.ts';
import { sakenNaa } from '#kjerne/utledning/rettingen.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import {
  varseletFoerKravet,
  varseletForKravposten,
  varslenePerKravpost,
  varsleneKravetKanViseTil,
} from '#lib/kjernesak/vederlagskrav.ts';
import { SOM_BREV } from '#kjerne/tester/brevet.ts';
import { brevene } from '#lib/components/varden/lesing.ts';
import { varsleneIBrevene } from '#lib/components/varden/vederlagsoversikt.ts';
import { KLAR_OVER, PAABEROPELSE, sak, vederlagskrav } from '#kjerne/tester/brevsak.ts';

it.each(['34.1.3', '34.3.3', '34.4'] as const)(
  'et tidligere varsel etter punkt %s vises med brevet som varslet etter punkt 34.1.2 (VS-U98)',
  (hjemmel) => {
    const s = sak();
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
    });
    const brevet = s.send('TE', {
      type: 'send_varsel',
      varsler: [hjemmel === '34.1.3' ? { hjemmel } : { hjemmel, arbeid: 'Graving ved kum 4' }],
    });
    expect(varseletFoerKravet(s.u(), '34.1.2')).toBe(brevet.event_id);
  }
);

const medP1 = (oppgjoersform: string): Handling => ({
  handling: 'krav',
  spor: 'vederlag',
  kravposter: [{ post: 'P1', oppgjoersform }],
});

/** Saken etter stegene, med P1 lagt til som regningsarbeid i et brev sendt 21.09 når `eldre` er satt. */
async function saken(steg: Handling[], eldre: boolean): Promise<Utledning> {
  const bane = minnebane();
  const k = await kjoer(
    { id: 'eldre-krav-skjema', rader: [], start: 'krav_irreg', steg, kontroller: [] },
    bane,
    { valg: { klokke: dagklokke() } }
  );
  if (eldre) {
    const utfall = await k.send({ ...medP1('regningsarbeid'), sendt: '2026-09-21' });
    expect(utfall?.godtatt ? null : utfall?.avvisning).toBeNull();
  }
  return utledJournal(await bane.journal(), KJERNE);
}

const p1 = (u: Utledning) => ({
  id: kravposterI(u.spor.vederlag.krav[0]!)[0]!.id,
  oppgjoersform: 'regningsarbeid' as const,
});

describe('varselet skjemaet viser når et eldre krav er lagt til (OV-U120)', () => {
  it('er det eldre kravet varselet, viser den neste versjonen det som varselet posten hadde før', async () => {
    const u = await saken([medP1('regningsarbeid')], true);
    const [v] = varslenePerKravpost(u, u.spor.vederlag.krav, [p1(u)], null);
    expect(v).toMatchObject({ art: 'foer', krav: u.spor.vederlag.kravUtenforRekken[0]!.dokument });
  });

  it('kontrollsak: uten det eldre kravet er kravet 24.09 varselet posten hadde før (VS-U49)', async () => {
    const u = await saken([medP1('regningsarbeid')], false);
    const [v] = varslenePerKravpost(u, u.spor.vederlag.krav, [p1(u)], null);
    expect(v).toMatchObject({ art: 'foer', krav: u.spor.vederlag.krav.at(-1)!.dokument });
  });

  it('et krav som legges til, sendt før det eldre kravet, er selv varselet (OV-U120 vilkår 5, OV-U118)', async () => {
    const u = await saken([], true);
    expect(
      varslenePerKravpost(
        u,
        kravversjoneneKravetProevesMot(u, 'vederlag', '2026-09-20').tidligere,
        [p1(u)],
        '2026-09-20'
      )
    ).toEqual([{ art: 'kravet', hjemmel: '34.4' }]);
  });

  it('kontrollsak: et krav fra løsningen har det eldre kravet som varsel (OV-U120)', async () => {
    const u = await saken([], true);
    const [v] = varslenePerKravpost(u, u.spor.vederlag.krav, [p1(u)], null);
    expect(v).toMatchObject({ art: 'gitt', varsel: u.spor.vederlag.kravUtenforRekken[0]!.id });
  });
});

describe('varselet skjemaet viser når et eldre krav er rettet (MM-U63, OV-U120, A2 i #2509)', () => {
  const lagtTil = (sendt: string, oppgjoersform: string) => ({
    type: 'krav',
    spor: 'vederlag',
    innhold: {
      kravposter: [
        {
          betegnelse: 'P1',
          beskrivelse: 'Riving',
          oppgjoersform,
          ...(oppgjoersform === 'tilbud' ? { beloep: 50000 } : {}),
        },
      ],
    },
    sendt,
    ...SOM_BREV,
    dokumentasjon: [crypto.randomUUID()],
  });
  const kravet = (rad: { data: Record<string, unknown> }) =>
    (rad.data.krav as { id: string }[])[0]!.id;
  /** K1 lagt til 30.09 med P1 til fast sum, og K2 26.09 og K3 28.09 med P1 som regningsarbeid. */
  function medEldreKrav() {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', lagtTil('2026-09-30', 'tilbud'));
    const k2 = kravet(s.send('TE', lagtTil('2026-09-26', 'regningsarbeid')));
    const k3 = kravet(s.send('TE', lagtTil('2026-09-28', 'regningsarbeid')));
    return { s, k2, k3 };
  }
  const iSkjemaet = (u: Utledning) =>
    varslenePerKravpost(u, u.spor.vederlag.krav, [p1(u)], null)[0];

  it('rettes K2 til en dag etter K3, er K3 varselet, som i brevet', () => {
    const { s, k2, k3 } = medEldreKrav();
    s.send('TE', { type: 'retting', gjelder: k2, dato: '2026-09-29' });
    expect(iSkjemaet(s.u())).toMatchObject({ art: 'gitt', varsel: k3 });
  });

  it('rettes K2 til dagen kravet fra løsningen sendes, er kravet selv varselet, som i brevet (OV-U104)', () => {
    for (const [dato, art] of [
      ['2026-10-05', 'kravet'],
      ['2026-10-04', 'gitt'],
    ] as const) {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      s.send('TE', lagtTil('2026-09-30', 'tilbud'));
      const k2 = kravet(s.send('TE', lagtTil('2026-09-26', 'regningsarbeid')));
      s.send('TE', { type: 'retting', gjelder: k2, dato }, true);
      const u = s.u();
      const [v] = varslenePerKravpost(u, u.spor.vederlag.krav, [p1(u)], null, '2026-10-05');
      expect(v, dato).toMatchObject({ art });
    }
  });

  it('rettes kravet som viser til varselet, til etter det neste kravet, viser skjemaet varselet det nye kravet får (VS-U115, #3411)', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', {
      type: 'varsel',
      varsler: [{ hjemmel: '34.4', arbeid: 'Riving' }],
      sendt: '2026-09-25',
      ...SOM_BREV,
      dokumentasjon: [crypto.randomUUID()],
    });
    const varsel = s.u().spor.vederlag.kravpostvarsler[0]!.id;
    const foerste = lagtTil('2026-09-26', 'regningsarbeid');
    const [post] = foerste.innhold.kravposter;
    const k1 = kravet(
      s.send('TE', {
        ...foerste,
        innhold: { kravposter: [{ ...post, varsel: { art: 'gitt', varsel } }] },
      })
    );
    s.send('TE', lagtTil('2026-09-28', 'regningsarbeid'));
    s.send('TE', { type: 'retting', gjelder: k1, dato: '2026-09-30' });
    expect(iSkjemaet(s.u())).toMatchObject({ art: 'foer', varsel });
    s.send('TE', vederlagskrav([{ ...p1(s.u()), beskrivelse: 'Riving' }]));
    const u = s.u();
    const krav = u.spor.vederlag.gjeldendeKrav!;
    expect(varseletForKravposten(sakenNaa(u), krav, p1(u).id), 'det nye kravet').toBe(varsel);
  });

  it('kontrollsak: uten rettingen er K2 varselet', () => {
    const { s, k2 } = medEldreKrav();
    expect(iSkjemaet(s.u())).toMatchObject({ art: 'gitt', varsel: k2 });
  });
});

describe('VS-U114: varslene skjemaet tilbyr for et krav lagt til', () => {
  /** Varselet V lagt til, sendt 28.9. */
  function medVarselet() {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', {
      type: 'varsel',
      varsler: [{ hjemmel: '34.4', arbeid: 'Riving' }],
      sendt: '2026-09-28',
      ...SOM_BREV,
      dokumentasjon: [crypto.randomUUID()],
    });
    return { u: s.u(), v: s.u().spor.vederlag.kravpostvarsler.at(-1)!.id };
  }

  it('et krav sendt 25.9 får ikke tilbud om V sendt 28.9', () => {
    const { u } = medVarselet();
    expect(varsleneKravetKanViseTil(u, '2026-09-25')).toEqual([]);
  });

  it('kontrollsak: et krav sendt 28.9 og et krav fra løsningen får tilbud om V', () => {
    const { u, v } = medVarselet();
    expect(varsleneKravetKanViseTil(u, '2026-09-28').map((x) => x.id)).toEqual([v]);
    expect(varsleneKravetKanViseTil(u).map((x) => x.id)).toEqual([v]);
  });
});

describe('datolinja ved brevet med det eldre kravet (#3109)', () => {
  it('nevner varselet om regningsarbeid som det eldre kravet gir for posten (OV-U120)', async () => {
    const u = await saken([medP1('regningsarbeid')], true);
    const eldre = u.spor.vederlag.kravUtenforRekken[0]!.dokument;
    expect(varsleneIBrevene(u, brevene(u)).get(eldre)).toEqual(['34.4']);
  });

  it('kontrollsak: uten det eldre kravet har ingen brev varselet etter punkt 34.4 i datolinja', async () => {
    const u = await saken([medP1('regningsarbeid')], false);
    expect([...varsleneIBrevene(u, brevene(u)).values()].flat()).not.toContain('34.4');
  });
});

describe('varselet skjemaet viser for en kravpost som hadde oppgjørsformen før (VS-U96 punkt 22 og 23, #3411)', () => {
  const FORMEN = {
    '34.3.3': { oppgjoersform: 'enhetspriser', justert: true },
    '34.4': { oppgjoersform: 'regningsarbeid' },
  } as const;
  /** P1 viser til et eget varsel etter punkt `hjemmel` i det første kravet. */
  function medEgetVarsel(hjemmel: keyof typeof FORMEN) {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel, arbeid: 'Riving' }] });
    const varsel = s.u().spor.vederlag.kravpostvarsler.at(-1)!.id;
    const krev = (form: keyof typeof FORMEN, rest: Record<string, unknown> = {}) =>
      s.send(
        'TE',
        vederlagskrav([{ betegnelse: 'P1', beskrivelse: 'Riving', ...FORMEN[form], ...rest }])
      );
    krev(hjemmel, { varsel: { art: 'gitt', varsel } });
    const iSkjemaet = (form: keyof typeof FORMEN) => {
      const u = s.u();
      const { id } = kravposterI(u.spor.vederlag.gjeldendeKrav!)[0]!;
      return varslenePerKravpost(
        u,
        u.spor.vederlag.krav,
        [{ id, ...FORMEN[form] }],
        null,
        '2026-10-30'
      )[0];
    };
    return { s, varsel, krev, iSkjemaet };
  }

  it('er kravet som rettet valget av varsel', () => {
    const { s, krev, iSkjemaet } = medEgetVarsel('34.4');
    krev('34.4', { varsel: { art: 'kravet' } });
    const rettet = s.u().spor.vederlag.gjeldendeKrav!.dokument;
    expect(iSkjemaet('34.4')).toEqual({
      art: 'foer',
      hjemmel: '34.4',
      krav: rettet,
      varsel: null,
      glemte: [expect.objectContaining({ hjemmel: '34.4', arbeid: 'Riving' })],
    });
  });

  it.each([
    ['34.3.3', '34.4'],
    ['34.4', '34.3.3'],
  ] as const)(
    'er varselet etter punkt %s når P1 har vært etter punkt %s imellom',
    (hjemmel, andre) => {
      const { s, varsel, krev, iSkjemaet } = medEgetVarsel(hjemmel);
      expect(iSkjemaet(andre)).toMatchObject({ art: 'kravet', hjemmel: andre });
      krev(andre);
      expect(iSkjemaet(hjemmel)).toMatchObject({ art: 'foer', hjemmel, varsel });
      expect(iSkjemaet(andre)).toEqual({
        art: 'foer',
        hjemmel: andre,
        krav: s.u().spor.vederlag.gjeldendeKrav!.dokument,
        varsel: null,
        // VS-U139: bare etter punkt 34.4 kan et glemt varsel oppgis.
        ...(andre === '34.4' ? { glemte: [] } : {}),
      });
    }
  );
});
