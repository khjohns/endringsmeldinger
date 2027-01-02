/**
 * Vilkårene i et sendt svar (MM-U79, OV-U155). Grunnene fra svaret på forholdet
 * står foran sporet når brevet hadde dem foran seg, og et svar på forholdet revidert etter
 * brevet endrer ikke det brevet sa (vedtaket 05.10: at svaret er subsidiært til forholdet, er
 * en relasjon som vises for seg, `subsidiaer`).
 */

import { describe, expect, it } from 'vitest';
import { minnebane } from '#kjerne/tester/bane.ts';
import { kjoer, type Forloep } from '#kjerne/tester/kjoerer.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { kroner } from '#kjerne/frosset/tekst.ts';
import {
  paaberopteVarsler,
  brevene,
  innleggSomViserTil,
  standpunktene,
  tilknyttetKrav,
  type Standpunktet,
} from '#lib/components/varden/lesing.ts';
import { vederlagetIAksepten } from '#lib/components/varden/akseptvirkning.ts';
import type { Innsigelsen } from '#lib/components/varden/svarvilkaar.ts';
import {
  FRISTEN,
  VEDERLAGET,
  leselinjene,
  SKJEMA,
  standpunkttekst,
  STILLING,
} from '#lib/components/varden/tekster/index.ts';
import type { Kravpost, Standpunkt } from '#kjerne/typer.ts';
import { kravposterI } from '#kjerne/spor/vederlag/format.ts';
import { kravetOgSvaret } from '#lib/components/varden/vederlagsoversikt.ts';

async function utledning(steg: Handling[], saker: ReturnType<typeof minnebane>[] = []) {
  const forloep: Forloep = { id: 'vilkaarene', rader: [], start: null, steg, kontroller: [] };
  const k = await kjoer(forloep, minnebane({ sakstittel: 'Fasaden' }), { saker });
  return k.utledning();
}

const PAABEROPELSE: Handling = {
  handling: 'krav',
  spor: 'forhold',
  underkategori: 'irregulaer_endring',
  navn: 'K-g1',
};
const VEDERLAG: Handling = { handling: 'krav', spor: 'vederlag', belop: 100000, navn: 'K-v1' };
const forholdet = (resultat: string) => ({
  spor: 'forhold',
  navn: 'S-g1',
  resultat,
  varslet_i_tide: true,
});
const vederlaget = { spor: 'vederlag', navn: 'S-v1', vurdering: 'delvis', godkjent_belop: 60000 };
const brevet = (...svar: Record<string, unknown>[]): Handling => ({
  handling: 'brev',
  navn: 'D3',
  svar,
});
const revisjon = (resultat: string): Handling => ({
  handling: 'revisjon',
  spor: 'forhold',
  navn: 'S-g2',
  dokument: 'D4',
  resultat,
  varslet_i_tide: true,
});

/** Linjene i svaret på vederlaget, med vilkåret fra forholdet. */
async function linjene(steg: Handling[]) {
  const u = await utledning(steg);
  const svar = u.spor.vederlag.svar[0];
  return {
    beloep: svar.standpunkter.filter((p) => p.art === 'beloep').map((p) => p.godkjent),
    subsidiaer: u.spor.vederlag.subsidiaer,
    linjer: standpunktene(svar, u).map((l) => [
      'grunn' in l ? l.grunn : l.standpunkt.art,
      Object.hasOwn(l, 'lag'),
      l.vilkaar?.map((i) => (i.art === 'grunn' ? i.grunn : i.art)) ?? [],
    ]),
  };
}

const MED_AVSLAGET = [
  ['avslaatt', false, []],
  ['oppgjoersform', false, ['avslaatt']],
  ['beloep', false, ['avslaatt']],
];
const UTEN_VILKAAR = [
  ['oppgjoersform', false, []],
  ['beloep', false, []],
];

describe('vilkårene i svaret følger brevet (MM-U79, OV-U155)', () => {
  it('forholdet avslått i samme brev: godkjenningen forutsetter at avslaget ikke fører frem', async () => {
    const l = await linjene([PAABEROPELSE, VEDERLAG, brevet(forholdet('avslaatt'), vederlaget)]);
    expect(l.beloep).toEqual([60000]);
    expect(l.linjer).toEqual(MED_AVSLAGET);
  });

  it('forholdet godkjent i brevet og senere revidert til avslått: brevet hadde ingen vilkår', async () => {
    const l = await linjene([
      PAABEROPELSE,
      VEDERLAG,
      brevet(forholdet('godkjent'), vederlaget),
      revisjon('avslaatt'),
    ]);
    expect(l.beloep).toEqual([60000]);
    expect(l.linjer).toEqual(UTEN_VILKAAR);
    // Relasjonen til det reviderte svaret vises for seg (vedtaket 05.10).
    expect(l.subsidiaer).toEqual(['avslaatt']);
  });

  it('forholdet avslått i brevet og senere revidert til godkjent: beløpet står fortsatt subsidiært', async () => {
    const l = await linjene([
      PAABEROPELSE,
      VEDERLAG,
      brevet(forholdet('avslaatt'), vederlaget),
      revisjon('godkjent'),
    ]);
    expect(l.beloep).toEqual([60000]);
    expect(l.linjer).toEqual(MED_AVSLAGET);
  });

  it('et utkast i forhåndsvisningen etter at forholdet er avslått: vilkåret fra avslaget (Vederlagssvar.svelte)', async () => {
    // `Vederlagssvar.svelte` gir `standpunktene` forhåndsvisningen med utkastet, som her er
    // saken etter at utkastet er sendt i et eget brev.
    const l = await linjene([
      PAABEROPELSE,
      VEDERLAG,
      brevet(forholdet('avslaatt')),
      { handling: 'brev', navn: 'D4', svar: [vederlaget] },
    ]);
    expect(l.beloep).toEqual([60000]);
    expect(l.linjer).toEqual(MED_AVSLAGET);
  });

  it('en ny påberopelsesversjon venter på svar: vilkårene er de samme', async () => {
    const l = await linjene([
      PAABEROPELSE,
      VEDERLAG,
      brevet(forholdet('avslaatt'), vederlaget),
      { ...PAABEROPELSE, navn: 'K-g2' },
    ]);
    expect(l.beloep).toEqual([60000]);
    expect(l.linjer).toEqual(MED_AVSLAGET);
  });
});

describe('beløpet og kravpostene uten fast beløp i aksepten (OV-U73, svar 6 A i #1663)', () => {
  const KRAVET: Handling = {
    handling: 'krav',
    spor: 'vederlag',
    navn: 'K-v1',
    kravposter: [{ belop: 100000 }, { belop: 40000 }],
  };
  const regningsarbeid = (post: string) => ({
    post,
    metode_akseptert: false,
    oensket_metode: 'regningsarbeid',
  });
  const fastSum = (post: string) => ({
    post,
    vurdering: 'godkjent',
    godkjent_belop: post === 'P1' ? 100000 : 40000,
  });

  const AKSEPTEN: Handling = { handling: 'aksept', spor: 'vederlag', navn: 'A-v1' };

  /** Linjene om beløpet i aksepten, av enigheten kjernen registrerer etter svaret. */
  async function linjeneOmBeloepet(kravposter: Record<string, unknown>[], godtar = true) {
    return linjeneEtter(
      await utledning([
        PAABEROPELSE,
        KRAVET,
        brevet(forholdet('godkjent'), { spor: 'vederlag', navn: 'S-v1', kravposter }),
        ...(godtar ? [AKSEPTEN] : []),
      ])
    );
  }
  function linjeneEtter(u: Awaited<ReturnType<typeof utledning>>) {
    const s = u.spor.vederlag;
    expect(s.enighet, 'Forutsetning: partene er enige om vederlaget').not.toBeNull();
    return vederlagetIAksepten(u, s.enighet, s.krav);
  }

  it('en kravpost BH mener skal gjøres opp som regningsarbeid, navngis med betegnelsen ved siden av beløpet for den andre', async () => {
    expect(await linjeneOmBeloepet([fastSum('P1'), regningsarbeid('P2')])).toEqual([
      `Du godtar en vederlagsjustering på ${kroner(100000)}.`,
      'P2 har ikke et fast beløp prinsipalt og er ikke regnet med i beløpet.',
    ]);
  });

  it('uten noen kravpost med fast beløp navngis kravpostene, og 0 kr står ikke', async () => {
    const linjene = await linjeneOmBeloepet([regningsarbeid('P1'), regningsarbeid('P2')]);
    expect(linjene).toEqual(['P1 og P2 har ikke et fast beløp prinsipalt.']);
  });

  it('et avslag på kravet mot en post i en endringsordre lar posten stå, og 0 kr står ikke (EO-U73 ledd 1, RT-03, #3308)', async () => {
    const medSvaret = (svar: Record<string, unknown>) =>
      utledning(
        [
          {
            handling: 'utstede_endringsordre',
            sak: 'EO-1',
            sakstittel: 'Endringsordren',
            omfatter: [],
            beskrivelse: 'Endringen byggherren pålegger.',
            poster: [
              {
                spor: 'vederlag',
                gjelder: [],
                oppgjoersform: 'tilbud',
                navn: 'V1',
                omtale: 'Arbeidet i V1.',
                beloep: 180_000,
              },
            ],
          },
          {
            ...PAABEROPELSE,
            underkategori: 'endringsordre',
            bestrider: { sak: 'EO-1', utsagn: ['V1'] },
          },
          { handling: 'krav', spor: 'vederlag', belop: 300_000, navn: 'K-v1' },
          brevet(
            { spor: 'forhold', navn: 'S-g1', resultat: 'godkjent' },
            { spor: 'vederlag', navn: 'S-v1', ...svar }
          ),
          AKSEPTEN,
        ],
        [minnebane({ sakskode: { kode: 'eo', loepenummer: 1 }, tom: true })]
      );
    expect(linjeneEtter(await medSvaret({ vurdering: 'avslaatt' }))).toEqual([
      'Du godtar at kravet er avslått.',
      `V1 i EO-1 står på ${kroner(180_000)} som før.`,
    ]);
    expect(
      linjeneEtter(await medSvaret({ vurdering: 'delvis', godkjent_belop: 0, blir_null: true })),
      'byggherren svarer at posten skal bli 0 kr (RT-08)'
    ).toEqual([`Du godtar en vederlagsjustering på ${kroner(0)}.`]);
  });

  it('0 kr fordi varselet etter punkt 34.1.3 kom for sent, er ikke et avslag, og posten står (KA-U88 punkt 4, RT-13)', async () => {
    const u = await utledning(
      [
        {
          handling: 'utstede_endringsordre',
          sak: 'EO-1',
          sakstittel: 'Endringsordren',
          omfatter: [],
          beskrivelse: 'Endringen byggherren pålegger.',
          poster: [
            {
              spor: 'vederlag',
              gjelder: [],
              oppgjoersform: 'tilbud',
              navn: 'V1',
              omtale: 'Arbeidet i V1.',
              beloep: 180_000,
              saerskilt: 'produktivitet',
            },
          ],
        },
        {
          ...PAABEROPELSE,
          underkategori: 'endringsordre',
          bestrider: { sak: 'EO-1', utsagn: ['V1'] },
        },
        { handling: 'krav', spor: 'vederlag', produktivitet: 300_000, navn: 'K-v1' },
        brevet(
          { spor: 'forhold', navn: 'S-g1', resultat: 'godkjent' },
          {
            spor: 'vederlag',
            navn: 'S-v1',
            produktivitet: {
              varslet_i_tide: false,
              begrenset_belop: 0,
              vurdering: 'delvis',
              godkjent_belop: 250_000,
            },
          }
        ),
        AKSEPTEN,
      ],
      [minnebane({ sakskode: { kode: 'eo', loepenummer: 1 }, tom: true })]
    );
    const linjene = linjeneEtter(u);
    expect(linjene).not.toContain('Du godtar at kravet er avslått.');
    expect(linjene).toContain(`V1 i EO-1 står på ${kroner(180_000)} som før.`);
  });

  it('et helt avslag godtas uten vilkår når forholdet er ubesvart (HF-U35 punkt 1)', async () => {
    const med = async (svar: Record<string, unknown>) =>
      linjeneEtter(
        await utledning([
          PAABEROPELSE,
          { handling: 'krav', spor: 'vederlag', belop: 300_000, navn: 'K-v1' },
          brevet({ spor: 'vederlag', navn: 'S-v1', ...svar }),
          AKSEPTEN,
        ])
      );
    expect(await med({ vurdering: 'avslaatt' })).toEqual(['Du godtar at kravet er avslått.']);
    expect(await med({ vurdering: 'delvis', godkjent_belop: 100_000 })).toEqual([
      'Det byggherren har godkjent, gjelder bare dersom forholdet gir grunnlag for kravet.',
      `Du godtar en vederlagsjustering på ${kroner(100_000)}.`,
    ]);
  });

  it('vilkåret gjelder det byggherren har godkjent, ikke kravposten som er avslått ved siden av (EO-U93, HF-U35 punkt 1)', async () => {
    const post = (navn: string, beloep: number) => ({
      spor: 'vederlag',
      gjelder: [],
      oppgjoersform: 'tilbud',
      navn,
      omtale: `Arbeidet i ${navn}.`,
      beloep,
    });
    const u = await utledning(
      [
        {
          handling: 'utstede_endringsordre',
          sak: 'EO-1',
          sakstittel: 'Endringsordren',
          omfatter: [],
          beskrivelse: 'Endringen byggherren pålegger.',
          poster: [post('V1', 180_000), post('V2', 50_000)],
        },
        {
          ...PAABEROPELSE,
          underkategori: 'endringsordre',
          bestrider: { sak: 'EO-1', utsagn: ['V1', 'V2'] },
        },
        {
          ...KRAVET,
          kravposter: [
            { belop: 300_000, bestrider: 'V1' },
            { belop: 90_000, bestrider: 'V2' },
          ],
        },
        brevet({
          spor: 'vederlag',
          navn: 'S-v1',
          kravposter: [
            { post: 'P1', vurdering: 'avslaatt' },
            { post: 'P2', vurdering: 'delvis', godkjent_belop: 70_000 },
          ],
        }),
        AKSEPTEN,
      ],
      [minnebane({ sakskode: { kode: 'eo', loepenummer: 1 }, tom: true })]
    );
    const linjene = linjeneEtter(u);
    expect(linjene[0]).toBe(
      'Det byggherren har godkjent, gjelder bare dersom forholdet gir grunnlag for kravet.'
    );
    expect(linjene).toContain(`V1 i EO-1 står på ${kroner(180_000)} som før.`);
  });

  it('0 kr står når en post skal bli 0 kr, også ved siden av en post uten fast beløp (EO-U73 ledd 2, #3308)', async () => {
    const post = (navn: string, beloep: number) => ({
      spor: 'vederlag',
      gjelder: [],
      oppgjoersform: 'tilbud',
      navn,
      omtale: `Arbeidet i ${navn}.`,
      beloep,
    });
    const u = await utledning(
      [
        {
          handling: 'utstede_endringsordre',
          sak: 'EO-1',
          sakstittel: 'Endringsordren',
          omfatter: [],
          beskrivelse: 'Endringen byggherren pålegger.',
          poster: [post('V1', 180_000), post('V2', 50_000)],
        },
        {
          ...PAABEROPELSE,
          underkategori: 'endringsordre',
          bestrider: { sak: 'EO-1', utsagn: ['V1', 'V2'] },
        },
        {
          ...KRAVET,
          kravposter: [
            { belop: 300_000, bestrider: 'V1' },
            { belop: 90_000, bestrider: 'V2' },
          ],
        },
        brevet(
          { spor: 'forhold', navn: 'S-g1', resultat: 'godkjent' },
          {
            spor: 'vederlag',
            navn: 'S-v1',
            kravposter: [
              { post: 'P1', vurdering: 'delvis', godkjent_belop: 0, blir_null: true },
              regningsarbeid('P2'),
            ],
          }
        ),
        AKSEPTEN,
      ],
      [minnebane({ sakskode: { kode: 'eo', loepenummer: 1 }, tom: true })]
    );
    expect(linjeneEtter(u)).toEqual([
      `Du godtar en vederlagsjustering på ${kroner(0)}.`,
      'P2 har ikke et fast beløp prinsipalt og er ikke regnet med i beløpet.',
    ]);
  });

  it('kontrollsak: BH godkjenner begge kravpostene med fast sum, enigheten registreres uten aksept, og bare beløpet står', async () => {
    expect(await linjeneOmBeloepet([fastSum('P1'), fastSum('P2')], false)).toEqual([
      `Du godtar en vederlagsjustering på ${kroner(140000)}.`,
    ]);
  });
});

describe('leselinjene i den lukkede kravposten (prototype v3, `leselinje`; KA-U57)', () => {
  it('linjene er korte og navngir ikke kravposten, og uten aksept av tilbudet står ingen linje for beløpet (KA-U72)', async () => {
    const u = await utledning([
      PAABEROPELSE,
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v1',
        kravposter: [{ belop: 100000 }, { belop: 40000 }],
      },
      brevet(forholdet('godkjent'), {
        spor: 'vederlag',
        navn: 'S-v1',
        kravposter: [
          { post: 'P1', vurdering: 'godkjent', godkjent_belop: 100000 },
          {
            post: 'P2',
            metode_akseptert: false,
            oensket_metode: 'regningsarbeid',
          },
        ],
      }),
    ]);
    const svar = u.spor.vederlag.svar[0];
    const [p1, p2] = kravposterI(u.spor.vederlag.gjeldendeKrav!);
    const linjer = standpunktene(svar, u);
    expect(leselinjene(linjer, p1!, VEDERLAGET.lagetVilkaar)).toEqual([
      'Godkjenner fast sum',
      `Hele beløpet på ${kroner(100000)} godkjent`,
    ]);
    expect(leselinjene(linjer, p2!, VEDERLAGET.lagetVilkaar)).toEqual(['Mener regningsarbeid']);
  });
});

describe('vilkåret i den lukkede kravposten (#2182, svar 4B)', () => {
  it('står én gang over standpunkter med samme vilkår', async () => {
    const u = await utledning([
      PAABEROPELSE,
      { handling: 'krav', spor: 'vederlag', navn: 'K-v1', kravposter: [{ belop: 100000 }] },
      brevet(forholdet('avslaatt'), {
        spor: 'vederlag',
        navn: 'S-v1',
        kravposter: [{ post: 'P1', vurdering: 'godkjent', godkjent_belop: 100000 }],
      }),
    ]);
    const [p1] = kravposterI(u.spor.vederlag.gjeldendeKrav!);
    const linjene = leselinjene(
      standpunktene(u.spor.vederlag.svar[0]!, u),
      p1!,
      VEDERLAGET.lagetVilkaar
    );
    expect(linjene.filter((l) => l.startsWith('Hvis '))).toHaveLength(1);
    expect(linjene[0]).toMatch(/^Hvis /);
    expect(linjene).toHaveLength(3);
  });
});

describe('vilkåret i leselinjen for én kravpost (#2280, LV-U4 punkt 4)', () => {
  const p1 = { id: 'P1', betegnelse: 'P1', oppgjoersform: 'enhetspriser' } as Kravpost;
  const justering = (gjelder: string): Standpunkt => ({
    id: `j-${gjelder}`,
    art: 'justering',
    gjelder,
    hjemmel: '34.3.2',
    godtar: false,
  });
  const varselet = (gjelder: string): Innsigelsen => ({
    art: 'varsel',
    hjemmel: '34.3.3',
    gjelder,
  });

  it('det første vilkåret for posten sier ikke «heller ikke», selv når andre poster har vilkår før det', () => {
    const linjer: Standpunktet[] = [
      {
        vilkaar: [varselet('P1')],
        heller: true,
        standpunkt: justering('P1'),
      },
    ];
    expect(leselinjene(linjer, p1, VEDERLAGET.lagetVilkaar)).toEqual([
      'Hvis innsigelsen om at varselet etter punkt\u00a034.3.3 kom for sent ikke fører frem',
      'Bestrider justeringen',
    ]);
  });

  it('kontrollsak: et senere vilkår for samme post sier «heller ikke»', () => {
    const linjer: Standpunktet[] = [
      {
        vilkaar: [{ art: 'varsel', hjemmel: '34.1.2' }],
        heller: false,
        standpunkt: { ...justering('P1'), id: 'a' },
      },
      {
        vilkaar: [varselet('P1')],
        heller: true,
        standpunkt: justering('P1'),
      },
    ];
    expect(
      leselinjene(linjer, p1, VEDERLAGET.lagetVilkaar).filter((l) => l.startsWith('Hvis '))
    ).toEqual([
      'Hvis innsigelsen om at varselet etter punkt\u00a034.1.2 kom for sent ikke fører frem',
      'Hvis heller ikke innsigelsen om at varselet etter punkt\u00a034.3.3 kom for sent fører frem',
    ]);
  });

  it('det samme vilkåret sier ikke «heller ikke» når et standpunkt uten vilkår står imellom (#3556)', () => {
    const vilkaar = (): Innsigelsen[] => [{ art: 'varsel', hjemmel: '34.1.2' }];
    const linjer: Standpunktet[] = [
      { vilkaar: vilkaar(), heller: false, standpunkt: { ...justering('P1'), id: 'a' } },
      { standpunkt: { ...justering('P1'), id: 'b' } },
      { vilkaar: vilkaar(), heller: true, standpunkt: justering('P1') },
    ];
    const vilkaaret =
      'Hvis innsigelsen om at varselet etter punkt\u00a034.1.2 kom for sent ikke fører frem';
    expect(leselinjene(linjer, p1, VEDERLAGET.lagetVilkaar)).toEqual([
      vilkaaret,
      'Bestrider justeringen',
      'Bestrider justeringen',
      vilkaaret,
      'Bestrider justeringen',
    ]);
  });

  it('kontrollsak: innsigelsen mot varselet for samme kravpost er vilkår for posten', () => {
    const linjer: Standpunktet[] = [
      {
        vilkaar: [varselet('P1')],
        heller: false,
        standpunkt: justering('P1'),
      },
    ];
    expect(leselinjene(linjer, p1, VEDERLAGET.lagetVilkaar)).toEqual([
      'Hvis innsigelsen om at varselet etter punkt\u00a034.3.3 kom for sent ikke fører frem',
      'Bestrider justeringen',
    ]);
  });

  it('kontrollsak: innsigelsen mot beregningsregelen for samme kravpost er vilkår for posten', () => {
    const linjer: Standpunktet[] = [
      {
        vilkaar: [{ art: 'beregningsregel', gjelder: 'P1' }],
        heller: false,
        standpunkt: justering('P1'),
      },
    ];
    expect(leselinjene(linjer, p1, VEDERLAGET.lagetVilkaar)).toEqual([
      'Hvis innsigelsen mot beregningsregelen ikke fører frem',
      'Bestrider justeringen',
    ]);
  });
});

describe('«Tilknyttede krav» og postene uten fast beløp (#1752 punkt 2, oppdragsgiver 12.11)', () => {
  const svaretPaaPostene = (...poster: Record<string, unknown>[]) =>
    brevet(forholdet('godkjent'), { spor: 'vederlag', navn: 'S-v1', kravposter: poster });
  const ikkeAkseptert = (post: string) => ({
    post,
    metode_akseptert: false,
    oensket_metode: 'regningsarbeid',
  });
  const TO_POSTER: Handling = {
    handling: 'krav',
    spor: 'vederlag',
    navn: 'K-v1',
    kravposter: [{ belop: 100000 }, { belop: 40000 }],
  };

  it('med to kravposter der tilbudet for P2 ikke er akseptert, er byggherrens beløp summen for P1, og én post er uten fast beløp (KA-U72)', async () => {
    const u = await utledning([
      PAABEROPELSE,
      TO_POSTER,
      svaretPaaPostene(
        { post: 'P1', vurdering: 'godkjent', godkjent_belop: 100000 },
        ikkeAkseptert('P2')
      ),
    ]);
    const svaret = tilknyttetKrav(u, 'vederlag').svaret!;
    expect(svaret).not.toHaveProperty('lagene');
    expect(svaret).toMatchObject({ godkjent: 100000, vilkaar: [] });
    expect(svaret.utenFast).toBe(1);
  });

  it('med to godkjente kravposter er byggherrens beløp summen av dem, og ingen post er uten fast beløp', async () => {
    const u = await utledning([
      PAABEROPELSE,
      TO_POSTER,
      svaretPaaPostene(
        { post: 'P1', vurdering: 'godkjent', godkjent_belop: 100000 },
        { post: 'P2', vurdering: 'delvis', godkjent_belop: 30000 }
      ),
    ]);
    const svaret = tilknyttetKrav(u, 'vederlag').svaret!;
    expect(svaret).not.toHaveProperty('lagene');
    expect(svaret).toMatchObject({ godkjent: 130000, vilkaar: [] });
    expect(svaret.utenFast).toBe(0);
  });

  it('med én kravpost uten aksept har svaret ingen beløp og én post uten fast beløp (KA-U72)', async () => {
    const u = await utledning([
      PAABEROPELSE,
      { handling: 'krav', spor: 'vederlag', navn: 'K-v1', kravposter: [{ belop: 100000 }] },
      svaretPaaPostene(ikkeAkseptert('P1')),
    ]);
    const svaret = tilknyttetKrav(u, 'vederlag').svaret!;
    expect(svaret).not.toHaveProperty('lagene');
    expect(svaret.godkjent).toBeNull();
    expect(svaret.utenFast).toBe(1);
  });

  it('når byggherren gjør gjeldende at varselet om vederlaget kom for sent, er kravposten der tilbudet ikke er akseptert, fortsatt uten fast beløp, som i brevet (KA-U72)', async () => {
    const u = await utledning([
      // § 34.1.2 gjelder svikt og andre forhold, som grunnforholdene.
      { ...PAABEROPELSE, hovedkategori: 'svikt', underkategori: 'grunnforhold' },
      TO_POSTER,
      brevet(
        { spor: 'forhold', navn: 'S-g1', resultat: 'godkjent' },
        {
          spor: 'vederlag',
          navn: 'S-v1',
          varslet_i_tide: false,
          kravposter: [
            { post: 'P1', vurdering: 'godkjent', godkjent_belop: 100000 },
            ikkeAkseptert('P2'),
          ],
        }
      ),
    ]);
    expect(tilknyttetKrav(u, 'vederlag').svaret!.utenFast).toBe(1);
  });

  it('kontrollsak: når tilbudet er akseptert, er ingen post uten fast beløp', async () => {
    const u = await utledning([
      PAABEROPELSE,
      { handling: 'krav', spor: 'vederlag', navn: 'K-v1', kravposter: [{ belop: 100000 }] },
      svaretPaaPostene({ post: 'P1', vurdering: 'godkjent', godkjent_belop: 100000 }),
    ]);
    expect(tilknyttetKrav(u, 'vederlag').svaret!.utenFast).toBe(0);
  });

  it('i kravet er summen de faste beløpene, og en kravpost etter en beregningsregel er uten fast beløp (KA-U61, BF-14 U-5)', async () => {
    const u = await utledning([
      PAABEROPELSE,
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v1',
        kravposter: [{ belop: 100000 }, { oppgjoersform: 'regningsarbeid' }],
      },
    ]);
    const krevd = tilknyttetKrav(u, 'vederlag').krevd!;
    expect(krevd.tall).toBe(100000);
    expect(krevd.utenFast).toBe(1);
  });

  it('har ingen kravpost et fast beløp, har kravet ikke et tall, og postene er uten fast beløp (KA-U61)', async () => {
    const u = await utledning([
      PAABEROPELSE,
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v1',
        kravposter: [{ oppgjoersform: 'regningsarbeid' }],
      },
    ]);
    const krevd = tilknyttetKrav(u, 'vederlag').krevd!;
    expect(krevd.tall).toBeNull();
    expect(krevd.utenFast).toBe(1);
  });
});

describe('fristene i «Tilknyttede krav» (KA-U74, punkt 3 i 2b-2 i #1745)', () => {
  const TO_FRISTER: Handling = {
    handling: 'krav',
    spor: 'frist',
    navn: 'K-f1',
    frister: [
      { nummer: '5', navn: 'Mekanisk ferdigstillelse', dager: 25 },
      { navn: 'Sluttfristen', dager: 10 },
    ],
  };
  const fristsvar = (dager: number) =>
    brevet(forholdet('godkjent'), {
      spor: 'frist',
      navn: 'S-f1',
      varsel_i_tide: true,
      spesifisering_i_tide: true,
      hindring: true,
      dager,
    });

  it('med to frister står dagene per frist med betegnelsen, og kravet har ikke ett tall', async () => {
    const u = await utledning([PAABEROPELSE, TO_FRISTER]);
    const k = tilknyttetKrav(u, 'frist');
    expect(k.krevd!.tall).toBeNull();
    expect(k.frister.map((f) => [f.nummer, f.navn, f.krevd, f.dager])).toEqual([
      ['5', 'Mekanisk ferdigstillelse', 25, null],
      [null, 'Sluttfristen', 10, null],
    ]);
  });

  it('med to frister står byggherrens dager per frist, og dagene legges ikke sammen', async () => {
    const u = await utledning([PAABEROPELSE, TO_FRISTER, fristsvar(10)]);
    const k = tilknyttetKrav(u, 'frist');
    expect(k.svaret!.dager).toBeNull();
    const ett = { innsigelser: [], alternativer: [{ ved: 'ellers', dager: 10 }] };
    expect(k.frister.map((f) => f.dager)).toEqual([ett, ett]);
  });

  it('etter en ny versjon med én frist står de krevde dagene for den, og svaret på den forrige versjonen gir ingen dager (KA-U74)', async () => {
    const u = await utledning([
      PAABEROPELSE,
      TO_FRISTER,
      fristsvar(10),
      {
        handling: 'krav',
        spor: 'frist',
        navn: 'K-f2',
        frister: [{ navn: 'Sluttfristen', dager: 10, erstatter: 'Sluttfristen' }],
        trekker: ['Mekanisk ferdigstillelse'],
      },
    ]);
    const k = tilknyttetKrav(u, 'frist');
    expect(k.krevd!.tall).toBe(10);
    expect(k.svaret).toBeNull();
    expect(k.frister).toEqual([]);
  });

  it('kontrollsak: med én frist står dagene som tallet for kravet og svaret, uten `frister`', async () => {
    const u = await utledning([
      PAABEROPELSE,
      { handling: 'krav', spor: 'frist', navn: 'K-f1', dager: 25 },
      fristsvar(10),
    ]);
    const k = tilknyttetKrav(u, 'frist');
    expect(k.krevd!.tall).toBe(25);
    expect(k.svaret!.dager).toEqual({
      innsigelser: [],
      alternativer: [{ ved: 'ellers', dager: 10 }],
    });
    expect(k.frister).toEqual([]);
  });
});

describe('sporene et brev hører til, fra kjernen (#1663)', () => {
  it('et brev med en korrigering hører til forholdet, også når det korrigerer en korrigering (MM-U59)', async () => {
    const u = await utledning([
      PAABEROPELSE,
      { handling: 'korrigering', navn: 'D2', dato: '2026-09-20' },
      { handling: 'korrigering', navn: 'D3', dato: '2026-09-19' },
    ]);
    const korrigeringene = u.journal.flatMap((h) =>
      h.art === 'dokument' && h.dokument.utsagn.some((x) => x.art === 'korrigering')
        ? [h.dokument.id]
        : []
    );
    expect(korrigeringene, 'forutsetning: to brev med en korrigering').toHaveLength(2);
    const brev = brevene(u);
    for (const id of korrigeringene)
      expect(brev.find((b) => b.id === id)!.spor, id).toEqual(['forhold']);
  });
});

describe('Brevene lest én gang per utledning (#2000)', () => {
  it('samme utledning gir samme liste, og lista er frosset, så ingen kaller endrer den for de andre', async () => {
    const u = await utledning([PAABEROPELSE]);
    const brev = brevene(u);
    expect(brevene(u)).toBe(brev);
    expect(Object.isFrozen(brev)).toBe(true);
    // Også listene i hvert brev (Codex-reviewet av #2368).
    for (const felt of ['spor', 'vedlegg', 'varselhjemler'] as const)
      expect(Object.isFrozen(brev[0]![felt])).toBe(true);
  });
});

describe('Standpunktet etter en leddsetning (#2000)', () => {
  it('et ubetinget standpunkt vises uten et vilkår fra visningen (BF-45 U-3, OV-U42)', () => {
    const hindring: Standpunkt = { id: 'h', art: 'hindring', oppfylt: false };
    expect(FRISTEN.standpunkt(hindring)).toBe(
      'Byggherren legger ikke til grunn at fremdriften er hindret, eller at en hindring skyldes forholdet.'
    );
    expect(standpunkttekst(hindring, false)).toBe(
      'Byggherren legger ikke til grunn at fremdriften er hindret, eller at en hindring skyldes forholdet'
    );
  });
});

it('standpunktet omtaler godkjent og avslått fast sum som et tilbud (#2624)', () => {
  const standpunkt = {
    id: 'form',
    art: 'oppgjoersform',
    gjelder: 'p1',
    hjemmel: '34.2.2',
    kravetsForm: 'tilbud',
    godkjenner: 'tilbud',
    aksepterer: true,
  } as const;
  const avslaatt = {
    ...standpunkt,
    aksepterer: false,
    godkjenner: 'enhetspriser',
    oensket: 'enhetspriser',
  } as const;
  expect(standpunkttekst(standpunkt, false)).toBe(
    'Byggherren godkjenner fast sum totalentreprenøren tilbyr'
  );
  expect(standpunkttekst(avslaatt, true)).toBe(
    'Du godkjenner ikke fast sum totalentreprenøren tilbyr, og mener vederlaget skal justeres etter enhetspriser'
  );
  // På sporsiden står henvisningen i parentes; i panelet står den ikke (#3021).
  expect(standpunkttekst(avslaatt, false)).toBe(
    'Byggherren godkjenner ikke fast sum totalentreprenøren tilbyr, og mener vederlaget skal justeres etter enhetspriser (punkt\u00a034.3)'
  );
  expect(
    standpunkttekst(
      {
        ...standpunkt,
        hjemmel: '34.3',
        kravetsForm: 'enhetspriser',
        godkjenner: 'enhetspriser',
      },
      true
    )
  ).toBe('Du godtar oppgjørsformen totalentreprenøren krever');
});

describe('Standpunktet til varselet etter punkt 34.4 (VS-U63, #2278)', () => {
  const varselet = (iTide: boolean): Standpunkt => ({
    id: 'r',
    art: 'rettidighet',
    gjelder: 'p1',
    hjemmel: '34.4',
    iTide,
  });
  const post = { id: 'p1', betegnelse: 'P1' } as Parameters<typeof leselinjene>[1];
  const linjene = (s: Standpunkt) =>
    leselinjene(
      [{ standpunkt: s }] as unknown as Parameters<typeof leselinjene>[0],
      post,
      VEDERLAGET.lagetVilkaar
    );

  it('«i tide» uten tidligere innsigelse er ingen innsigelse (VS-U146 punkt 12)', () => {
    expect(standpunkttekst(varselet(true), false, undefined, 'P1')).toBe(
      'Byggherren har ingen innsigelse mot varselet etter punkt 34.4 for P1'
    );
    expect(linjene(varselet(true))).toEqual(['Ingen innsigelse mot varselet etter punkt 34.4']);
  });

  it('kontrollsak: innsigelsen er at totalentreprenøren ikke varslet før arbeidet ble igangsatt (LV-U109)', () => {
    expect(standpunkttekst(varselet(false), false, undefined, 'P1')).toBe(
      'Byggherren gjør gjeldende at totalentreprenøren ikke varslet før arbeidet med P1 ble igangsatt (punkt 34.4)'
    );
    expect(linjene(varselet(false))).toEqual([
      'Gjør gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt (punkt 34.4)',
    ]);
  });
});

describe('Meldingen om oppgjørsformen (#1848)', () => {
  it('ber om oppgjørsformen med ordet i skjemaet, ikke koden (#1848, #3016)', () => {
    expect(SKJEMA.manglerForm).toBe('Velg oppgjørsformen.');
  });
});

describe('vilkåret for et standpunkt om én kravpost (OV-U117, LV-U79, #2337)', () => {
  // Scenariet i #2337: for P1 godtar byggherren beregningsregelen og gjør gjeldende at varselet
  // etter punkt 34.3.3 kom for sent. For P2 godtar byggherren ikke beregningsregelen.
  async function vilkaarene(godtarForP1 = true) {
    const u = await utledning([
      PAABEROPELSE,
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v1',
        kravposter: [
          { oppgjoersform: 'enhetspriser', justert: true },
          { oppgjoersform: 'enhetspriser', justert: true },
        ],
      },
      brevet({
        spor: 'vederlag',
        navn: 'S-v1',
        kravposter: [
          {
            post: 'P1',
            metode_akseptert: true,
            varslet_i_tide: false,
            godtar_justering: godtarForP1,
          },
          {
            post: 'P2',
            metode_akseptert: false,
            oensket_metode: 'regningsarbeid',
            varslet_i_tide: true,
            godtar_justering: false,
          },
        ],
      }),
    ]);
    const [p1, p2] = kravposterI(u.spor.vederlag.gjeldendeKrav!);
    const justeringen = (post: Kravpost) =>
      standpunktene(u.spor.vederlag.svar[0]!, u).find(
        (l) =>
          'standpunkt' in l && l.standpunkt.art === 'justering' && l.standpunkt.gjelder === post.id
      )!.vilkaar;
    return {
      p1: justeringen(p1!),
      p2: justeringen(p2!),
      varselet: standpunktene(u.spor.vederlag.svar[0]!, u).find(
        (l) =>
          'standpunkt' in l &&
          l.standpunkt.art === 'rettidighet' &&
          l.standpunkt.hjemmel === '34.3.3' &&
          l.standpunkt.gjelder === p1!.id
      )?.vilkaar,
      p1Id: p1!.id,
      p2Id: p2!.id,
      kort: kravetOgSvaret(u, brevene(u))!,
    };
  }

  it('innsigelsen mot varselet etter punkt 34.3.3 for P1 er ikke vilkår for justeringen for P2', async () => {
    const { p2, p2Id } = await vilkaarene();
    expect(p2).toEqual([{ art: 'beregningsregel', gjelder: p2Id }]);
  });

  it('kontrollsak: vilkåret for justeringen for P1 er innsigelsen mot varselet for P1, ikke beregningsregelen for P2', async () => {
    const { p1, p1Id } = await vilkaarene();
    expect(p1).toEqual([{ art: 'varsel', hjemmel: '34.3.3', gjelder: p1Id, mener: 'for_sent' }]);
  });

  it('vilkåret for P1 står ikke i overskriften for begge postene (OV-U155)', async () => {
    const { kort } = await vilkaarene();
    expect(kort.vilkaar).toEqual([]);
    expect(kort.tabell![0]!.at(-1)).not.toContain('34.3.3');
  });

  it('kortet skiller innsigelsen mot varselet for P1 fra beregningsregelen for P2 (OV-U117, LV-U107)', async () => {
    const { kort } = await vilkaarene();
    const [p1, p2] = kort.poster.map((p) => p.kravpost.id);
    expect(
      kort.liste.standpunkter.flatMap(({ standpunkt, vilkaar }) =>
        standpunkt.art === 'justering' ? [[standpunkt.gjelder, vilkaar?.vilkaar ?? []]] : []
      )
    ).toEqual([
      [p1, [{ art: 'varsel', hjemmel: '34.3.3', gjelder: p1, mener: 'for_sent' }]],
      [p2, []],
    ]);
    expect(kort.poster.map((p) => [p.post, p.besvart?.svar.ledd[0]!.foererFram])).toEqual([
      ['P1', ['34.3.3']],
      ['P2', ['annen']],
    ]);
  });

  it('avslår byggherren justeringen for P1, står avslaget uten vilkår og foran innsigelsen etter punkt 34.3.3 (VS-U158)', async () => {
    const { p1, p2, p1Id, p2Id, varselet } = await vilkaarene(false);
    expect(p1).toBeUndefined();
    expect(varselet).toEqual([{ art: 'justering', gjelder: p1Id }]);
    expect(p2).toEqual([{ art: 'beregningsregel', gjelder: p2Id }]);
  });

  it('samme vilkår for to kravposter er samme liste, så det står én gang (#2182)', async () => {
    const u = await utledning([
      {
        handling: 'krav',
        spor: 'forhold',
        hovedkategori: 'svikt',
        underkategori: 'grunnforhold',
        navn: 'K-g1',
      },
      {
        handling: 'krav',
        spor: 'vederlag',
        navn: 'K-v1',
        kravposter: [
          { oppgjoersform: 'tilbud', belop: 100000 },
          { oppgjoersform: 'tilbud', belop: 50000 },
        ],
      },
      brevet({
        spor: 'vederlag',
        navn: 'S-v1',
        varslet_i_tide: false,
        kravposter: [
          { post: 'P1', vurdering: 'godkjent' },
          { post: 'P2', vurdering: 'godkjent' },
        ],
      }),
    ]);
    const beloepene = standpunktene(u.spor.vederlag.svar[0]!, u).filter(
      (l) => 'standpunkt' in l && l.standpunkt.art === 'beloep' && l.vilkaar
    );
    expect(beloepene).toHaveLength(2);
    expect(beloepene[0]!.vilkaar).toEqual([
      { art: 'varsel', hjemmel: '34.1.2', mener: 'for_sent' },
    ]);
    expect(beloepene[1]!.vilkaar).toBe(beloepene[0]!.vilkaar);
  });
});

describe('innleggene i brevene (G-7 i BF-03)', () => {
  it('innlegget hører til sporet til brevet det viser til, også gjennom et annet innlegg', async () => {
    const u = await utledning([
      PAABEROPELSE,
      { handling: 'brev', navn: 'D2', svar: [forholdet('godkjent')] },
      VEDERLAG,
      { handling: 'brev', navn: 'D4', svar: [vederlaget] },
      { handling: 'innlegg', part: 'TE', gjelder: 'D4', navn: 'D5', tittel: 'Om svaret' },
      { handling: 'innlegg', part: 'BH', gjelder: 'D5', navn: 'D6', tittel: 'Begrunnelse' },
    ]);
    const alle = brevene(u);
    const [svaret, te, bh] = alle.slice(-3);
    expect(svaret.spor).toEqual(['vederlag']);
    expect([te.art, te.spor, te.viserTil]).toEqual(['innlegg', ['vederlag'], svaret.id]);
    expect([bh.art, bh.spor, bh.viserTil]).toEqual(['innlegg', ['vederlag'], te.id]);
    // D-8: bare innlegget som viser direkte til svaret.
    expect(innleggSomViserTil(alle, svaret.id).map((b) => b.id)).toEqual([te.id]);
  });
});

describe('linjene før aksepten om påberopelsene i svaret (D-1 i BF-03, MM-U34 punkt 16)', () => {
  const svaretPaa = async (
    post: Record<string, unknown>,
    svar: Record<string, unknown>,
    ...senere: Handling[]
  ) => {
    const u = await utledning([
      PAABEROPELSE,
      brevet(forholdet('godkjent')),
      { handling: 'krav', spor: 'vederlag', kravposter: [post], navn: 'K-v1' },
      { handling: 'brev', navn: 'D4', svar: [{ spor: 'vederlag', navn: 'S-v1', ...svar }] },
      ...senere,
    ]);
    return { svaret: u.spor.vederlag.gjeldendeSvar!, krav: u.spor.vederlag.krav, u };
  };

  it('varselet etter § 34.4 for sent: aksepten omfatter påberopelsen, og virkningen regnes ikke ut (K-1 i #1290, KA-U64, VS-U63)', async () => {
    const { svaret } = await svaretPaa(
      { oppgjoersform: 'regningsarbeid' },
      { kravposter: [{ post: 'P1', varslet_i_tide: false }] }
    );
    // Brevet sier at totalentreprenøren ikke varslet før arbeidet ble igangsatt, også når kravet er
    // varselet for posten (LV-U109).
    expect(paaberopteVarsler(svaret)).toEqual([{ hjemmel: '34.4', mener: 'for_sent' }]);
    expect(STILLING.omfatter('34.4', 'vederlag', 'for_sent')).toBe(
      'Aksepten omfatter også at byggherren gjør gjeldende at totalentreprenøren ikke varslet før arbeidet ble igangsatt (punkt\u00a034.4). Hva påberopelsen betyr for kravet, er ikke vurdert her.'
    );
  });

  it('kontrollsak: uten påberopelsen etter § 34.4 står ingen linje (VS-U63)', async () => {
    const { svaret } = await svaretPaa(
      { oppgjoersform: 'regningsarbeid' },
      { kravposter: [{ post: 'P1' }] }
    );
    expect(paaberopteVarsler(svaret)).toEqual([]);
  });
  const nyttSvar = (kravpost: Record<string, unknown>): Handling => ({
    handling: 'revisjon',
    spor: 'vederlag',
    navn: 'S-v2',
    kravposter: [{ post: 'P1', ...kravpost }],
  });

  it('#2677 kontrollsak: et nytt svar uten innsigelse har ingen påberopt innsigelse (VS-U178)', async () => {
    const { svaret } = await svaretPaa(
      { oppgjoersform: 'regningsarbeid' },
      { kravposter: [{ post: 'P1', varslet_i_tide: false }] },
      nyttSvar({ varslet_i_tide: true })
    );
    expect(paaberopteVarsler(svaret)).toEqual([]);
  });
});
