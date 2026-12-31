/**
 * Varslene kravskjemaet og de korte brevene kan velge i vederlaget (#3560): lista har det kommandoen tar imot, og
 * ikke noe annet, i saker trukket med et fast frø.
 */

import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { varsleneByttetKanVelge } from '../kommandoer/varselendring.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import {
  type ValgbartIVederlaget,
  varselvalgetForKravposten,
  varsleneHenvisningenKanVelge,
  varsleneSomKanVelgesEtter,
} from '../spor/vederlag/kommando.ts';
import { brukteVarsler, varseletFoerBrevet } from '../utledning/varslene.ts';
import { SOM_BREV } from './brevet.ts';
import { type Data, FRISTKRAV, PAABEROPELSE, sak, svar, vederlagskrav } from './brevsak.ts';

type Sak = ReturnType<typeof sak>;
type Hjemmel = '34.1.2' | '34.1.3' | '34.3.3' | '34.4';

const HJEMLENE = ['34.1.2', '34.1.3', '34.3.3', '34.4'] as const;
const FORM = {
  '34.3.3': { oppgjoersform: 'enhetspriser', justert: true, enhetspris: '100 kr per time' },
  '34.4': { oppgjoersform: 'regningsarbeid' },
} as const;
const SAERSKILT = [
  { saerskilt: 'produktivitet', oppgjoersform: 'tilbud' },
  { saerskilt: 'rigg_og_drift' },
] as const;
type Saerskilt = (typeof SAERSKILT)[number];
/** Den særskilte kravposten i saken, produktivitet før det første kravet er sendt. */
const saerskiltI = (s: Sak): Saerskilt => {
  const k = kravet(s);
  const art = k && kravposterI(k)[0]!.saerskilt;
  return SAERSKILT.find((x) => x.saerskilt === art) ?? SAERSKILT[0];
};
const valgbare = (s: Sak, hjemmel: Hjemmel, post = saerskiltI(s)) =>
  varsleneSomKanVelgesEtter(s.u(), hjemmel, hjemmel === '34.1.3' ? post.saerskilt : undefined);

const kravet = (s: Sak) => s.u().spor.vederlag.gjeldendeKrav;
const posten = (s: Sak, i: number) => {
  const k = kravet(s);
  return k ? { id: kravposterI(k)[i]!.id } : {};
};

/** Vederlagskravet med en særskilt kravpost og en vanlig, der varslene etter hver bestemmelse er `valgene`. */
function krev(
  valgene: Partial<Record<Hjemmel, Data[]>>,
  form: '34.3.3' | '34.4' = '34.4',
  saerskilt?: Saerskilt
): (s: Sak) => Data {
  const varsler = (hjemmel: Hjemmel) => {
    const v = valgene[hjemmel] ?? [{ kravet: true }];
    return v.length ? { varsler: v.map((x) => ({ hjemmel, ...x })) } : {};
  };
  return (s) =>
    vederlagskrav(
      [
        {
          ...posten(s, 0),
          beskrivelse: 'Forstyrrelser',
          beloep: 1000,
          ...(saerskilt ?? saerskiltI(s)),
          ...varsler('34.1.3'),
        },
        { ...posten(s, 1), beskrivelse: 'Graving', ...FORM[form], ...varsler(form) },
      ],
      valgene['34.1.2']?.length ? { viser_til: valgene['34.1.2'] } : {}
    );
}
const medValg = (hjemmel: Hjemmel, valg: Data[]) =>
  krev({ [hjemmel]: valg }, hjemmel === '34.3.3' ? hjemmel : '34.4');

const VARSEL: Record<Hjemmel, Data> = {
  '34.1.2': { hjemmel: '34.1.2' },
  '34.1.3': { hjemmel: '34.1.3', gjelder: 'Lavere produktivitet' },
  '34.3.3': { hjemmel: '34.3.3', arbeid: 'Riving' },
  '34.4': { hjemmel: '34.4', arbeid: 'Riving' },
};
const dokument = (hjemmel: Hjemmel, sendt: string, rest: Data = {}, punkt: Data = {}): Data => ({
  type: 'registrert_brev',
  innhold: [
    { avsender: 'TE', art: 'varsel', spor: 'vederlag', hjemmel, gjelder: 'Riving', ...punkt },
    { avsender: 'BH', art: 'varsel', spor: 'vederlag', hjemmel },
  ],
  sendt,
  ...SOM_BREV,
  dokumentasjon: [randomUUID()],
  ...rest,
});

function terning(froe: number) {
  let a = froe;
  return (n: number) => {
    a = (Math.imul(a, 1103515245) + 12345) & 0x7fffffff;
    return (a >>> 8) % n;
  };
}

/** Saken etter `steg` tilfeldige brev og dokumenter fra totalentreprenøren. */
function saken(froe: number, steg: number): Sak {
  const kast = terning(froe);
  const saerskilt = SAERSKILT[froe % 2]!;
  const s = sak();
  s.send('TE', PAABEROPELSE);
  const noen = (hjemmel: Hjemmel) =>
    valgbare(s, hjemmel, saerskilt)
      .filter(() => kast(3) === 0)
      .map((v) => v.valg as Data);
  const utgifter = (hjemmel: Hjemmel): Data =>
    hjemmel === '34.1.3' ? { utgifter: SAERSKILT[kast(2)]!.saerskilt } : {};
  for (let i = 0; i < steg; i++) {
    const hjemmel = HJEMLENE[kast(4)]!;
    const handling = kast(8);
    if (handling === 0)
      s.send('TE', {
        type: 'send_varsel',
        varsler: [{ ...VARSEL[hjemmel], ...utgifter(hjemmel) }],
      });
    else if (handling === 1)
      s.send('TE', dokument(hjemmel, `2026-09-2${kast(9)}`, {}, utgifter(hjemmel)));
    else if (handling === 2 && kast(2)) s.send('TE', FRISTKRAV);
    else if (handling === 3 && kravet(s)) {
      const til = varsleneHenvisningenKanVelge(s.u())[0];
      if (til) s.send('TE', { type: 'viser_til_varsel', til: [til.valg] });
    } else if (handling === 7 && kravet(s)) {
      const sammeDag = kast(2) === 0;
      s.send('TE', { type: 'trekk', spor: 'vederlag' }, sammeDag);
      s.send('TE', krev({}, kast(2) ? '34.3.3' : '34.4', saerskilt)(s), sammeDag);
    } else {
      const form = kast(2) ? '34.3.3' : '34.4';
      const valgene = Object.fromEntries(
        HJEMLENE.map((h) => [
          h,
          [...noen(h), ...(h === '34.1.2' || kast(2) ? [] : [{ kravet: true }])],
        ]).map(([h, v]) => [h, h === '34.1.2' || v!.length ? v : [{ kravet: true }]])
      ) as Partial<Record<Hjemmel, Data[]>>;
      s.send('TE', krev(valgene, form, saerskilt)(s));
    }
  }
  return s;
}

/** Alt i saken som kan ligne et valg: utsagnene, kravene, varslene og punktene i dokumentene, fra begge parter. */
function alleValg(s: Sak): Data[] {
  const u = s.u();
  return [
    ...Object.keys(u.elementer).map((varsel) => ({ varsel })),
    ...u.dokumentene.flatMap((d) =>
      d.innhold.flatMap((p) =>
        p.varsel_id ? [{ varsel: p.varsel_id, dokument: d.id, dato: d.sendt }] : []
      )
    ),
    { varsel: randomUUID() },
  ];
}

const SAKENE = Array.from({ length: 24 }, (_, i) => [i + 1, 1 + (i % 8)] as const);

describe.each(SAKENE)('varslene som kan velges i sak %i, etter %i brev', (froe, steg) => {
  const s = saken(froe, steg);

  it.each(HJEMLENE)('er det kravet kan bygge på etter punkt %s', (hjemmel) => {
    const lista = valgbare(s, hjemmel);
    for (const { valg } of lista)
      expect([valg, s.avvist('TE', medValg(hjemmel, [valg])(s))]).toEqual([valg, null]);
    if (lista.length)
      expect(
        s.avvist(
          'TE',
          medValg(
            hjemmel,
            lista.map((v) => v.valg)
          )(s)
        )
      ).toBeNull();
    // Kommandoen tar også imot en annen ID for et varsel på et sted i lista: ID-en til kravet som selv er
    // varselet, eller ID-en et varsel i et dokument har etter en annen bestemmelse.
    const steder = lista.map((v) => ('hendelse' in v.sted ? v.sted.hendelse : v.sted.dokument));
    for (const valg of alleValg(s)) {
      if (lista.some((v) => v.valg.varsel === valg.varsel)) continue;
      const element = s.u().elementer[valg.varsel as string];
      if (element?.part === 'TE' && steder.includes(element.hendelse)) continue;
      expect([valg, s.avvist('TE', medValg(hjemmel, [valg])(s))]).toEqual([
        valg,
        expect.stringMatching(/^(UKJENT_VARSEL|REGISTRERINGEN_ER_RETTET)$/),
      ]);
    }
  });

  it.each(['34.1.3', '34.3.3', '34.4'] as const)(
    'må velges etter punkt %s når kommandoen krever det',
    (hjemmel) => {
      const post = hjemmel === '34.1.3' ? saerskiltI(s) : FORM[hjemmel];
      const valget = varselvalgetForKravposten(s.u(), post).find((v) => v.hjemmel === hjemmel)!;
      expect(s.avvist('TE', medValg(hjemmel, [])(s))).toBe(
        valget.maaVelges ? 'VARSELVALGET_MANGLER' : null
      );
      expect(valget.varslene).toEqual(valgbare(s, hjemmel));
    }
  );

  it('er brukt av kravet bare når det ikke er eldre enn varselet innsigelsen etter punkt 34.1.2 gjelder (VS-U164, #3603)', () => {
    const k = kravet(s);
    if (!k) return;
    const gjelder = varseletFoerBrevet(s.u(), '34.1.2')!;
    const iBrukt = brukteVarsler(s.u())
      .filter((v) => v.hjemmel === '34.1.2')
      .find((v) => v.id === gjelder)?.henvisning;
    const dato = iBrukt && 'dokument' in iBrukt ? iBrukt.dato : null;
    const brukte = valgbare(s, '34.1.2').filter(
      (v) => 'dokument' in v.valg && v.bruktAv.includes(k.id)
    );
    // Dokumentene i saken er alle eldre enn brevene, så uten et slikt varsel er ingen av dem brukt.
    if (dato === null) expect(brukte).toEqual([]);
    else expect(brukte[0]?.dato).toBe(dato);
  });

  it('er det kortet brevet og byttet kan vise til', () => {
    const iBrevet = varsleneHenvisningenKanVelge(s.u()).map((v) => v.valg.varsel);
    for (const { valg } of valgbare(s, '34.1.2'))
      expect([valg, s.avvist('TE', { type: 'viser_til_varsel', til: [valg] }) === null]).toEqual([
        valg,
        iBrevet.includes(valg.varsel),
      ]);
    const k = kravet(s);
    for (const { id: fra, hjemmel } of k ? kravposterI(k).flatMap((p) => p.varsler ?? []) : []) {
      const iByttet = varsleneByttetKanVelge(s.u(), fra).map((v) => v.valg.varsel);
      for (const { valg } of valgbare(s, hjemmel))
        expect([
          valg,
          s.avvist('TE', { type: 'bytte_av_varsel', fra, til: [valg] }) === null,
        ]).toEqual([valg, iByttet.includes(valg.varsel)]);
    }
  });
});

describe('varselet etter at et krav bygger på det (VS-U146 punkt 9 til 11 og 17)', () => {
  const kort = (liste: ValgbartIVederlaget[]) =>
    liste.map((v) => ({ art: v.art, hjemmel: v.hjemmel, dato: v.dato, bruktAv: v.bruktAv }));

  it('står én gang, med datoen kravet oppga, og kravpostene som bygger på det', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    s.send('TE', dokument('34.4', '2026-09-20'));
    const [foer] = valgbare(s, '34.4').filter((v) => 'dokument' in v.sted);
    expect(foer).toMatchObject({ dato: '2026-09-20', gjelder: 'Riving', bruktAv: [] });
    s.send('TE', medValg('34.4', [{ ...foer!.valg, dato: '2026-09-18' }])(s));
    const p2 = kravposterI(kravet(s)!)[1]!.id;
    const naa = valgbare(s, '34.4').filter((v) => 'dokument' in v.sted);
    expect(kort(naa)).toEqual([
      { art: 'varsel', hjemmel: '34.4', dato: '2026-09-18', bruktAv: [p2] },
    ]);
  });

  it('sier hvilke varsler etter punkt 34.1.2 et nytt krav bygger på uten å vise til dem (VS-U163 punkt 2, VS-U164)', () => {
    const s = sak();
    s.send('TE', {
      ...PAABEROPELSE,
      innhold: {
        hovedkategori: 'svikt',
        underkategori: 'medvirkning',
        klar_over_forholdet: '2026-09-25',
      },
    });
    const uansett = () =>
      valgbare(s, '34.1.2').map((v) => [v.valg.varsel, v.byggerPaaUansett] as const);
    const sendVarsel = (hjemmel: string) =>
      (s.send('TE', { type: 'send_varsel', varsler: [{ hjemmel }] }).data.utsagn as Data[])[0]!
        .id as string;
    const eget = sendVarsel('34.1.2');
    const omFristen = sendVarsel('33.4');
    s.send('TE', dokument('34.1.2', '2026-09-20'));
    const [iDokumentet] = valgbare(s, '34.1.2').filter((v) => 'dokument' in v.sted);
    const paaberopelsen = s.u().spor.forhold.krav[0]!.id;
    expect(new Map(uansett())).toEqual(
      new Map([
        [paaberopelsen, false],
        [eget, true],
        [omFristen, false],
        [iDokumentet!.valg.varsel, false],
      ])
    );

    s.send('TE', krev({})(s));
    const foerste = kravet(s)!.id;
    expect(new Map(uansett()).get(foerste), 'kravet viser allerede til det egne varselet').toBe(
      false
    );
    expect(new Map(uansett()).get(eget), 'det egne varselet').toBe(true);
    const senere = sendVarsel('34.1.2');
    s.send('TE', { type: 'viser_til_varsel', til: [iDokumentet!.valg] });
    const vistTil = valgbare(s, '34.1.2').find((v) => 'dokument' in v.sted)!;
    expect(vistTil.byggerPaaUansett, 'varselet det er vist til').toBe(true);
    expect(new Map(uansett()).get(senere), 'varselet sendt etter kravet').toBe(true);
    // Utfallet av feltet: byggherren svarer på varslene i svaret på det nye kravet.
    const forSeg = {
      type: 'brev',
      svar: [svar('vederlag', senere, { varslet_i_tide: false }, {}, null)],
    };
    expect(s.avvist('BH', forSeg)).toBeNull();
    s.send('TE', krev({})(s));
    expect(s.avvist('BH', forSeg)).toBe('KRAVET_BYGGER_PAA_VARSELET');
    s.send('TE', krev({ '34.1.2': [{ kravet: true }] })(s));
    const selv = brukteVarsler(s.u())
      .filter((v) => v.hjemmel === '34.1.2')
      .find((v) => 'hendelse' in v.henvisning && v.henvisning.hendelse === kravet(s)!.dokument)!;
    expect(new Map(uansett()).get(selv.id), 'kravet er også et varsel').toBe(true);

    s.send('TE', { type: 'trekk', spor: 'vederlag' });
    expect(new Map(uansett()).get(foerste), 'det trukne kravet varslet ikke').toBe(false);
    expect(new Map(uansett()).get(selv.id), 'det trukne kravet var selv et varsel (VS-U173)').toBe(
      true
    );
    expect(
      valgbare(s, '34.3.3').some((v) => v.byggerPaaUansett),
      'feltet gjelder bare punkt 34.1.2'
    ).toBe(false);
  });

  it('kan velges når dokumentet er rettet og varselet tatt bort, men bare når kravet bygger på det', () => {
    const rettetBort = (bygger: boolean) => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      const d = s.send('TE', dokument('34.4', '2026-09-20'));
      const [v] = valgbare(s, '34.4').filter((x) => 'dokument' in x.sted);
      s.send('TE', medValg('34.4', bygger ? [v!.valg as Data] : [{ kravet: true }])(s));
      s.send(
        'TE',
        dokument('34.4', '2026-09-20', {
          innhold: [{ avsender: 'TE', art: 'annet', gjelder: 'Framdrift' }],
          retter: d.event_id,
        })
      );
      const lista = valgbare(s, '34.4').filter((x) => 'dokument' in x.sted);
      return { lista, avvist: s.avvist('TE', medValg('34.4', [v!.valg as Data])(s)) };
    };
    expect(rettetBort(true)).toMatchObject({ lista: [{}], avvist: null });
    expect(rettetBort(false)).toEqual({ lista: [], avvist: 'REGISTRERINGEN_ER_RETTET' });
  });

  it('har den siste opplysningen om når totalentreprenøren ble klar over utgiftene', () => {
    const s = sak();
    s.send('TE', PAABEROPELSE);
    const oppgitt = { kravet: true, klar_over_utgiftene: '2026-09-12' };
    s.send('TE', medValg('34.1.3', [oppgitt])(s));
    const eget = valgbare(s, '34.1.3').find((v) => v.bruktAv.length)!;
    expect(eget.klarOverUtgiftene).toBe('2026-09-12');
    const medDatoen = (dato: string) =>
      s.avvist('TE', medValg('34.1.3', [{ ...eget.valg, klar_over_utgiftene: dato }])(s));
    expect(medDatoen(eget.klarOverUtgiftene!)).toBeNull();
    expect(medDatoen('2026-09-13')).toBe('DATOEN_KAN_IKKE_ENDRES');
  });

  it.each(['kravet', 'et kort brev'])(
    'kan vises til i %s når dokumentet sier hva varselet etter punkt 34.1.2 gjelder (VS-U164)',
    (hvor) => {
      const s = sak();
      s.send('TE', PAABEROPELSE);
      s.send('TE', dokument('34.1.2', '2026-09-20'));
      const til = valgbare(s, '34.1.2').flatMap((v) => ('dokument' in v.sted ? [v.valg] : []));
      expect(til).toHaveLength(1);
      s.send('TE', medValg('34.1.2', hvor === 'kravet' ? til : [])(s));
      if (hvor === 'et kort brev') s.send('TE', { type: 'viser_til_varsel', til });
      expect(valgbare(s, '34.1.2').filter((v) => v.bruktAv.length)).toMatchObject([
        { dato: '2026-09-20', bruktAv: [kravet(s)!.id] },
      ]);
    }
  );
});
