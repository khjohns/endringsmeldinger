/**
 * Posten i en endringsordre når flere saker har bestridt den (#3325): et krav og en aksept i den ene
 * saken stoppes når en annen sak bestrider posten eller har fått den gjort opp. Forventningene er
 * radene AK-01 til AK-08 i `docs/vedtaksregister/vurdering-tabeller-til-vedtakene-2027-01-01.md`
 * (EO-U92) og forløpene F3–F5 i vurderingen i #3325 (EO-U76 punkt 4).
 */

import { describe, expect, it } from 'vitest';
import { lesJournal } from '../format/leser.ts';
import {
  sperrenForPosten,
  type LestAnnenSak,
  type LestEndringsordre,
} from '../kommandoer/bestridelse.ts';
import type { Kommando } from '../kommandoer/kommando.ts';
import { postene, type SakenForPostene } from '../kommandoer/poster.ts';
import { utledJournal } from '../sakstyper/register.ts';
import type { BestridtUtsagn } from '../typer.ts';
import { virksommeBestridelser } from '../utledning/bestridelsen.ts';
import { bestridelseneIEndringsordren } from '../utledning/endringsordre.ts';
import { utsagneneDetGjelder } from '../utledning/oppgjoeret.ts';
import { KJERNE } from '../versjon.ts';
import { minnebane, type Bane } from './bane.ts';
import { sakskodeFra } from './brukerforloep.ts';
import { kjoer, type Kjoering } from './kjoerer.ts';
import type { Handling } from './klient.ts';

type Data = Record<string, unknown>;

async function kjoert(steg: readonly Handling[], neste: Handling[] = []): Promise<Kjoering> {
  const koder = [...new Set([...steg, ...neste].map((h) => h.sak as string))];
  const saker = koder.map((kode) => {
    const sakskode = sakskodeFra(kode);
    return minnebane({ sakstittel: `Saken ${kode}`, sakskode, tom: sakskode.kode === 'eo' });
  });
  const forloep = { id: 'posten', rader: [], start: null, steg: [...steg], kontroller: [] };
  return kjoer(forloep, minnebane(), { saker });
}

/** Avvisningen av `siste` etter `steg`, eller `null` når den godtas. */
async function avvisningen(steg: readonly Handling[], siste: Handling) {
  const utfall = await (await kjoert(steg, [siste])).prov(siste);
  return utfall.godtatt ? null : utfall.avvisning;
}

/** Etikettene på de bestridte utsagnene som virker i saken. */
async function bestrider(steg: readonly Handling[], sak: string): Promise<unknown> {
  const k = await kjoert(steg);
  const u = utledJournal(await k.sak(sak).journal(), KJERNE);
  return k.navn.navngi(virksommeBestridelser(u).map((b) => b.id));
}

const fristpost = (navn: string, fristId: number, dager: number, gjelder: string[] = []): Data => ({
  spor: 'frist',
  gjelder,
  frister: [{ frist_id: fristId, dager }],
  navn,
  omtale: `Arbeidet i ${navn}.`,
});
const vederlagspost = (navn: string, beloep: number): Data => ({
  spor: 'vederlag',
  gjelder: [],
  oppgjoersform: 'tilbud',
  beloep,
  navn,
  omtale: `Arbeidet i ${navn}.`,
});
const endringsordren = (
  n: number,
  omfatter: string[],
  { poster, avslag }: { poster?: Data[]; avslag?: Data[] }
) =>
  ({
    handling: 'utstede_endringsordre',
    sak: `EO-${n}`,
    sakstittel: `Endringsordren EO-${n}`,
    omfatter,
    beskrivelse: 'Endringen byggherren pålegger.',
    ...(poster ? { poster } : {}),
    ...(avslag ? { avslag } : {}),
  }) as Handling;
const bestridelsen = (n: number, eo: number, utsagn: string[]): Handling => ({
  handling: 'krav',
  sak: `KOE-${n}`,
  spor: 'forhold',
  navn: `K${n}-g`,
  underkategori: 'endringsordre',
  bestrider: { sak: `EO-${eo}`, utsagn },
});
const fristkravet = (n: number, dager: number[], navn = `K${n}-f`, mer: Data = {}): Handling => ({
  handling: 'krav',
  sak: `KOE-${n}`,
  spor: 'frist',
  navn,
  frister: dager.map((d, i) => ({ frist_id: i + 1, dager: d })),
  ...mer,
});
const vederlagskravet = (n: number, belop: number, navn = `K${n}-v`): Handling => ({
  handling: 'krav',
  sak: `KOE-${n}`,
  spor: 'vederlag',
  navn,
  kravposter: [{ ...(navn.endsWith('v2') ? { post: 'P1' } : {}), belop }],
});
const trekket = (n: number, spor = 'frist'): Handling => ({
  handling: 'trekk',
  sak: `KOE-${n}`,
  spor,
});
const vurderingene = (dager: number[]): Data => ({
  spor: 'frist',
  varsel_i_tide: true,
  spesifisering_i_tide: true,
  hindring: true,
  frister: dager.map((d) => ({ dager: d })),
});
const svaret = (n: number, dager: number[]): Handling => ({
  handling: 'brev',
  sak: `KOE-${n}`,
  navn: `S${n}`,
  svar: [
    { spor: 'forhold', navn: `S${n}-g`, resultat: 'godkjent' },
    { navn: `S${n}-f`, ...vurderingene(dager) },
  ],
});
const nyttSvar = (n: number, dager: number[], navn: string, erstatter: string): Handling => ({
  handling: 'revisjon',
  sak: `KOE-${n}`,
  navn,
  erstatter,
  ...vurderingene(dager),
});
const aksepten = (n: number, svar: string): Handling => ({
  handling: 'aksept',
  sak: `KOE-${n}`,
  spor: 'frist',
  svar,
});

/** EO-1 gir 10 dager. Avslaget i KOE-2 er godtatt, og byggherren svarer så 14 dager. */
const FJORTEN_DAGER: Handling[] = [
  endringsordren(1, [], { poster: [fristpost('F1', 1, 10)] }),
  bestridelsen(2, 1, ['F1']),
  fristkravet(2, [20]),
  svaret(2, [0]),
  aksepten(2, 'S2-f'),
  nyttSvar(2, [14], 'S2b', 'S2-f'),
];
const I_KOE_3: Handling[] = [bestridelsen(3, 1, ['F1']), fristkravet(3, [18])];
const AKSEPTEN = aksepten(2, 'S2b');

const BESTRIDT_I_KOE_3 = 'Post F1 i endringsordre EO-1 er bestridt i sak KOE-3 («Saken KOE-3»).';
const behandletIKoe3 = (hindret: string) =>
  `Post F1 i endringsordre EO-1 er behandlet i en ny endringsordre for sak KOE-3 («Saken KOE-3»). ${hindret}`;

describe('aksepten når posten kan være bestridt i en annen sak (EO-U92)', () => {
  it('AK-01 og F4: svaret i den eldre saken kan ikke godtas mens en nyere sak bestrider posten', async () => {
    expect(await avvisningen([...FJORTEN_DAGER, ...I_KOE_3], AKSEPTEN)).toEqual({
      regel: 'UTSAGNET_ER_BESTRIDT',
      melding: `${BESTRIDT_I_KOE_3} Svaret kan ikke godtas så lenge posten er bestridt der.`,
    });
    expect(await bestrider([...FJORTEN_DAGER, ...I_KOE_3], 'KOE-2')).toEqual([]);
    expect(await bestrider([...FJORTEN_DAGER, ...I_KOE_3], 'KOE-3')).toEqual(['F1']);
  });

  it('AK-02: svaret kan godtas når kravet i den nyere saken er trukket, og posten er til oppgjør i den eldre', async () => {
    const steg = [...FJORTEN_DAGER, ...I_KOE_3, trekket(3)];
    expect(await avvisningen(steg, AKSEPTEN)).toBeNull();
    expect(await bestrider([...steg, AKSEPTEN], 'KOE-2')).toEqual(['F1']);
  });

  it('AK-03 og F5: svaret kan ikke godtas når en ny endringsordre har gitt 12 dager i den nyere saken', async () => {
    const eo2 = endringsordren(2, ['KOE-3'], { poster: [fristpost('F2', 1, 12, ['K3-f'])] });
    expect(await avvisningen([...FJORTEN_DAGER, ...I_KOE_3, eo2], AKSEPTEN)).toEqual({
      regel: 'UTSAGNET_ER_GJORT_OPP',
      melding: behandletIKoe3('Svaret kan derfor ikke godtas.'),
    });
  });

  it('AK-04: svaret kan godtas når ingen annen sak bestrider posten', async () => {
    expect(await avvisningen(FJORTEN_DAGER, AKSEPTEN)).toBeNull();
  });

  it('AK-05: svaret kan ikke godtas når en ny endringsordre har avslått kravet i den nyere saken', async () => {
    const eo2 = endringsordren(2, ['KOE-3'], { avslag: [{ gjelder: 'K3-f', navn: 'A1' }] });
    expect(await avvisningen([...FJORTEN_DAGER, ...I_KOE_3, eo2], AKSEPTEN)).toEqual({
      regel: 'UTSAGNET_ER_GJORT_OPP',
      melding: behandletIKoe3('Svaret kan derfor ikke godtas.'),
    });
  });

  it('AK-06: svaret om to poster kan ikke godtas når en nyere sak bestrider den ene', async () => {
    const steg = [
      endringsordren(1, [], { poster: [fristpost('F1', 1, 10), fristpost('F2', 2, 3)] }),
      bestridelsen(2, 1, ['F1', 'F2']),
      fristkravet(2, [20, 6]),
      svaret(2, [0, 0]),
      aksepten(2, 'S2-f'),
      nyttSvar(2, [14, 5], 'S2b', 'S2-f'),
      ...I_KOE_3,
    ];
    expect(await avvisningen(steg, AKSEPTEN)).toMatchObject({
      regel: 'UTSAGNET_ER_BESTRIDT',
      melding: expect.stringContaining(BESTRIDT_I_KOE_3),
    });
    expect(await avvisningen([...steg, trekket(3)], AKSEPTEN)).toBeNull();
  });

  /** To poster, der kravet bare endrer dagene i F2. Avslagene er godtatt, og byggherren svarer `dager`. */
  const bareF2ErKrevd = (dager: number[]): Handling[] => [
    endringsordren(1, [], { poster: [fristpost('F1', 1, 10), fristpost('F2', 2, 3)] }),
    bestridelsen(2, 1, ['F1', 'F2']),
    fristkravet(2, [10, 6]),
    svaret(2, [0, 0]),
    aksepten(2, 'S2-f'),
    nyttSvar(2, dager, 'S2b', 'S2-f'),
  ];

  it('svaret endrer en post kravet lot stå uendret, og kan ikke godtas når en nyere sak bestrider den (EO-U92 tilfelle 1, VS-U146 punkt 12)', async () => {
    const steg = bareF2ErKrevd([8, 5]);
    expect(await avvisningen([...steg, ...I_KOE_3], AKSEPTEN)).toMatchObject({
      regel: 'UTSAGNET_ER_BESTRIDT',
      melding: expect.stringContaining(BESTRIDT_I_KOE_3),
    });
    expect(await avvisningen(steg, AKSEPTEN)).toBeNull();
  });

  it('avvisningen nevner alle postene den andre saken bestrider', async () => {
    const steg = [
      ...bareF2ErKrevd([8, 5]),
      bestridelsen(3, 1, ['F1', 'F2']),
      fristkravet(3, [18, 9]),
    ];
    expect((await avvisningen(steg, AKSEPTEN))?.melding).toBe(
      'Postene F1 og F2 i endringsordre EO-1 er bestridt i sak KOE-3 («Saken KOE-3»). Svaret kan ikke godtas så lenge postene er bestridt der.'
    );
  });

  it.each([
    ['bekrefter dagene i', [10, 5]],
    ['avslår kravet om', [0, 5]],
  ])('svaret %s posten den nyere saken bestrider, og kan godtas', async (_, dager) => {
    expect(await avvisningen([...bareF2ErKrevd(dager), ...I_KOE_3], AKSEPTEN)).toBeNull();
  });

  it('AK-07: svaret som gir alt som er krevd, kan heller ikke godtas mens en nyere sak bestrider posten', async () => {
    const steg = [...FJORTEN_DAGER, ...I_KOE_3, nyttSvar(2, [20], 'S2c', 'S2b')];
    expect(await bestrider(steg, 'KOE-2')).toEqual([]);
    const avvist = await avvisningen(steg, aksepten(2, 'S2c'));
    expect(avvist?.regel).toBe('UTSAGNET_ER_BESTRIDT');
    expect(await avvisningen([...steg, trekket(3)], aksepten(2, 'S2c'))).toBeNull();
  });

  it('AK-08: posten kan ikke bestrides i en ny sak når svaret er godtatt, og oppgjøret ikke er sendt', async () => {
    const avvist = await avvisningen([...FJORTEN_DAGER, AKSEPTEN], I_KOE_3[0]!);
    expect(avvist?.regel).toBe('UTSAGNET_ER_BESTRIDT');
  });
});

describe('kravet når en annen sak har bestridt posten (EO-U76 punkt 4)', () => {
  const trukket: Handling[] = [
    endringsordren(1, [], { poster: [fristpost('F1', 1, 10), fristpost('F2', 2, 3)] }),
    bestridelsen(2, 1, ['F1', 'F2']),
    fristkravet(2, [20, 6]),
    trekket(2),
  ];

  it('F3 og FF-08F: et nytt krav i den eldre saken stoppes mens en nyere sak bestrider posten', async () => {
    const steg = [...trukket, bestridelsen(3, 1, ['F1']), fristkravet(3, [15])];
    expect(await avvisningen(steg, fristkravet(2, [16, 3], 'K2-f2'))).toEqual({
      regel: 'UTSAGNET_ER_BESTRIDT',
      melding: `${BESTRIDT_I_KOE_3} Kravet kan ikke sendes så lenge posten er bestridt der.`,
    });
  });

  it('FF-08: kravet tas imot når ingen annen sak bestrider posten', async () => {
    expect(await avvisningen(trukket, fristkravet(2, [16, 3], 'K2-f2'))).toBeNull();
  });

  it('EO-U84: fristen i posten en annen sak bestrider, kan stå uendret i kravet om en annen post', async () => {
    const steg = [...trukket, bestridelsen(3, 1, ['F1']), fristkravet(3, [15])];
    expect(await avvisningen(steg, fristkravet(2, [10, 7], 'K2-f2'))).toBeNull();
  });

  it('en ny endringsordre har gjort opp posten i den nyere saken', async () => {
    const eo2 = endringsordren(2, ['KOE-3'], { poster: [fristpost('F3', 1, 12, ['K3-f'])] });
    const steg = [...trukket, bestridelsen(3, 1, ['F1']), fristkravet(3, [15]), eo2];
    expect(await avvisningen(steg, fristkravet(2, [16, 3], 'K2-f2'))).toEqual({
      regel: 'UTSAGNET_ER_GJORT_OPP',
      melding: behandletIKoe3('Kravet kan derfor ikke sendes her.'),
    });
  });

  it('kjeden på tre ledd: posten bak avslaget i EO-2 kan ikke kreves på nytt i saken som bestred den i EO-1', async () => {
    const steg = [
      ...trukket,
      bestridelsen(3, 1, ['F1']),
      fristkravet(3, [15]),
      endringsordren(2, ['KOE-3'], { avslag: [{ gjelder: 'K3-f', navn: 'A1' }] }),
      bestridelsen(4, 2, ['A1']),
      fristkravet(4, [15]),
    ];
    const eldste = fristkravet(2, [16, 3], 'K2-f2');
    expect((await avvisningen(steg, eldste))?.regel).toBe('UTSAGNET_ER_GJORT_OPP');
    // Saken som bestrider avslaget, er den eneste som bestrider posten nå.
    expect(await avvisningen(steg, fristkravet(4, [14], 'K4-f2'))).toBeNull();
    const eo3 = endringsordren(3, ['KOE-4'], { poster: [fristpost('F3', 1, 13, ['K4-f'])] });
    expect((await avvisningen([...steg, eo3], eldste))?.regel).toBe('UTSAGNET_ER_GJORT_OPP');
  });

  it('påberopelsen i den eldre saken kan sendes i en ny versjon', async () => {
    const steg = [...trukket, bestridelsen(3, 1, ['F1'])];
    const paaberopelsen = { ...bestridelsen(2, 1, []), navn: 'K2-g2', bestrider: undefined };
    expect(await avvisningen(steg, paaberopelsen)).toBeNull();
  });
});

describe('to saker som bestrider den samme posten samtidig', () => {
  /**
   * Byggherren endrer svaret på forholdet fram og tilbake, så bestridelsen i KOE-2 begynner igjen
   * (#3325). Tilstanden er en feil som rettes med EO-U93, og kommandoene må tåle at den er lagret.
   */
  const forholdet = (navn: string, erstatter: string, resultat: string): Handling => ({
    handling: 'revisjon',
    sak: 'KOE-2',
    spor: 'forhold',
    navn,
    erstatter,
    resultat,
  });
  const iBegge: Handling[] = [
    endringsordren(1, [], { poster: [vederlagspost('V1', 180_000)] }),
    bestridelsen(2, 1, ['V1']),
    vederlagskravet(2, 300_000),
    {
      handling: 'brev',
      sak: 'KOE-2',
      navn: 'S2',
      svar: [
        { spor: 'forhold', navn: 'S2-g', resultat: 'avslaatt' },
        { spor: 'vederlag', navn: 'S2-v', vurdering: 'avslaatt' },
      ],
    },
    { handling: 'aksept', sak: 'KOE-2', spor: 'vederlag', svar: 'S2-v' },
    forholdet('S2-g2', 'S2-g', 'godkjent'),
    bestridelsen(3, 1, ['V1']),
    vederlagskravet(3, 240_000),
    forholdet('S2-g3', 'S2-g2', 'avslaatt'),
  ];

  it('begge bestrider posten', async () => {
    expect(await bestrider(iBegge, 'KOE-2')).toEqual(['V1']);
    expect(await bestrider(iBegge, 'KOE-3')).toEqual(['V1']);
  });

  it.each([2, 3])('et nytt vederlagskrav i KOE-%i stoppes', async (n) => {
    const avvist = await avvisningen(iBegge, vederlagskravet(n, 260_000, `K${n}-v2`));
    expect(avvist?.regel).toBe('UTSAGNET_ER_BESTRIDT');
  });

  it('en endringsordre kan ikke gjøre opp posten i begge sakene', async () => {
    const utfall = await avvisningen(
      iBegge,
      endringsordren(2, ['KOE-2', 'KOE-3'], {
        poster: [
          { ...vederlagspost('V2', 240_000), gjelder: ['K2-v#P1'] },
          { ...vederlagspost('V3', 240_000), gjelder: ['K3-v#P1'] },
        ],
      })
    );
    expect(utfall).toEqual({
      regel: 'BESTRIDT_I_FLERE_SAKER',
      melding:
        'Post V1 i endringsordre EO-1 er bestridt både i sak KOE-2 og i sak KOE-3. Posten kan bare gjøres opp i én av dem. Fjern en av sakene fra endringsordren.',
    });
  });

  it('to avslag som lot den samme posten stå, er den samme posten', () => {
    const avslaget = (id: string): BestridtUtsagn => ({
      id,
      spor: 'vederlag',
      staar: [
        {
          id: 'v1',
          navn: 'V1',
          endringsordre: 'EO-1',
          spor: 'vederlag',
          oppgjoersform: 'tilbud',
          beloep: 180_000,
        },
      ],
    });
    const saken = (n: number, id: string): SakenForPostene => ({
      omtalt: `sak KOE-${n}`,
      kravene: [],
      enighet: null,
      bestridt: [{ b: avslaget(id), omtale: 'et avslag i endringsordre EO-2', krevd: null }],
    });
    const utfall = postene([], [], [saken(2, 'a1'), saken(3, 'a2')], {
      kontraktsfrister: [],
      nyId: () => '',
    });
    expect(utfall).toMatchObject({ avvisning: { regel: 'BESTRIDT_I_FLERE_SAKER' } });
  });
});

describe('EO-saken kjernen prøver kravet og aksepten mot', () => {
  const steg = [...FJORTEN_DAGER, ...I_KOE_3];
  const kommandoen: Kommando = { type: 'aksept', spor: 'frist', svar: 'svaret', regelversjon: 1 };

  async function sperren(
    endre: (eo: LestEndringsordre) => LestEndringsordre | undefined,
    { foer = steg, kommando = kommandoen }: { foer?: Handling[]; kommando?: Kommando } = {}
  ) {
    const k = await kjoert(foer);
    const lest = async (bane: Bane) => ({
      journal: await bane.journal(),
      sakskode: bane.sakskode!,
    });
    const eo = k.sak('EO-1');
    const saker = new Map(
      await Promise.all(
        ['KOE-2', 'KOE-3'].map(async (kode) => {
          const bane = k.sak(kode);
          return [bane.sakId, await lest(bane)] as const;
        })
      )
    );
    const koe2 = k.sak('KOE-2');
    return sperrenForPosten(
      kommando,
      koe2.sakId,
      utledJournal(await koe2.journal(), KJERNE),
      endre({ sakId: eo.sakId, ...(await lest(eo)), saker }),
      KJERNE
    );
  }
  /** Saken der radene fra og med `fra` har et format kjernen ikke kjenner. */
  const ukjent = (sak: LestAnnenSak, fra = 1): LestAnnenSak => ({
    ...sak,
    journal: sak.journal.map((r, i) => (i >= fra ? { ...r, format: 9999 } : r)),
  });
  const medUkjentKoe3 = (fra?: number) => (eo: LestEndringsordre) => {
    const koe3 = bestridelseneIEndringsordren(lesJournal(eo.journal, KJERNE.leserformat))[1]!.sak;
    return { ...eo, saker: new Map(eo.saker).set(koe3, ukjent(eo.saker.get(koe3)!, fra)) };
  };

  it('sperren stopper aksepten med sakene slik serveren leser dem, også saken selv', async () => {
    expect((await sperren((eo) => eo))?.regel).toBe('UTSAGNET_ER_BESTRIDT');
  });

  it('kaster når kalleren ikke har lest EO-saken, eller har lest en annen', async () => {
    const feilen = (endre: Parameters<typeof sperren>[0]) =>
      sperren(endre).then(
        () => 'ingen feil',
        (feil: Error) => feil.message
      );
    expect(await feilen(() => undefined)).toContain('Kalleren leste ikke EO-saken');
    expect(await feilen((eo) => ({ ...eo, sakId: 'en-annen' }))).toContain(
      'ikke den KOE-en bestrider'
    );
  });

  it('en annen sak kjernen ikke forstår, stopper aksepten når den har bestridt den samme posten (MM-U2)', async () => {
    expect((await sperren(medUkjentKoe3(2)))?.regel).toBe('SAK_IKKE_FORSTAATT');
    expect(await sperren(medUkjentKoe3())).toEqual({
      regel: 'SAK_IKKE_FORSTAATT',
      melding:
        'Sak KOE-3 («Saken KOE-3») har innhold som ikke kan leses her. Det er derfor uklart om det samme er bestridt der. Last siden på nytt og prøv igjen.',
    });
  });

  /** EO-1 avslår fristkravet i KOE-4 og KOE-5, som aldri ga noen post, og KOE-2 og KOE-3 bestrider hvert sitt avslag. */
  const toAvslag: Handling[] = [
    ...[4, 5].flatMap((n): Handling[] => [
      {
        handling: 'krav',
        sak: `KOE-${n}`,
        spor: 'forhold',
        navn: `K${n}-g`,
        underkategori: 'irregulaer_endring',
      },
      fristkravet(n, [7]),
    ]),
    endringsordren(1, ['KOE-4', 'KOE-5'], {
      avslag: [
        { gjelder: 'K4-f', navn: 'A1' },
        { gjelder: 'K5-f', navn: 'A2' },
      ],
    }),
    bestridelsen(2, 1, ['A1']),
    bestridelsen(3, 1, ['A2']),
    fristkravet(3, [9]),
  ];
  const kravet: Kommando = {
    type: 'krav',
    spor: 'frist',
    innhold: { frister: [{ frist_id: 1, navn: 'Fristen', dager: 7 }] },
  };

  it('en annen sak kjernen ikke kan lese, stopper ikke når avslagene er ulike og mitt ikke har noen post bak seg', async () => {
    expect(await sperren(medUkjentKoe3(), { foer: toAvslag, kommando: kravet })).toBeNull();
  });

  it('en annen sak kjernen ikke forstår, stopper ikke når den bestred et avslag uten den samme posten bak seg', async () => {
    // KOE-4 bestred F1, så avslaget A1 lot posten stå.
    const foer: Handling[] = [
      endringsordren(2, [], { poster: [fristpost('F1', 1, 10)] }),
      bestridelsen(4, 2, ['F1']),
      fristkravet(4, [14]),
      ...toAvslag.slice(2),
    ];
    expect(await sperren(medUkjentKoe3(2), { foer, kommando: kravet })).toBeNull();
    expect((await sperren(medUkjentKoe3(), { foer, kommando: kravet }))?.regel).toBe(
      'SAK_IKKE_FORSTAATT'
    );
  });

  it('en annen sak kjernen ikke forstår, stopper ikke når den har bestridt en annen post', async () => {
    const foer: Handling[] = [
      endringsordren(1, [], { poster: [fristpost('F1', 1, 10), fristpost('F2', 2, 3)] }),
      bestridelsen(2, 1, ['F1']),
      fristkravet(2, [20]),
      bestridelsen(3, 1, ['F2']),
      fristkravet(3, [], 'K3-f', { frister: [{ frist_id: 2, dager: 9 }] }),
    ];
    expect(await sperren(medUkjentKoe3(2), { foer, kommando: kravet })).toBeNull();
  });
});

describe('utsagnene et fristkrav gjelder (EO-U84)', () => {
  const utsagnet = (id: string, ...frister: [number, number][]): BestridtUtsagn => ({
    id,
    spor: 'frist',
    ...(frister.length
      ? {
          staar: [
            {
              id: `${id}-post`,
              navn: id,
              endringsordre: 'EO-1',
              spor: 'frist',
              frister: frister.map(([id, dager]) => ({ frist_id: id, navn: 'Fristen', dager })),
            },
          ],
        }
      : {}),
  });
  const kravet = (...frister: [number, number][]) => ({
    spor: 'frist' as const,
    innhold: {
      frister: frister.map(([id, dager]) => ({ frist_id: id, navn: 'Fristen', dager })),
    },
  });
  const f1 = utsagnet('F1', [1, 10]);
  const f2 = utsagnet('F2', [2, 3]);
  const a1 = utsagnet('A1');

  it.each([
    ['en endret frist gjelder posten med fristen', [f1, f2], kravet([1, 20], [2, 3]), ['F1']],
    ['ingen endret frist gjelder ingen post', [f1, f2], kravet([1, 10], [2, 3]), []],
    [
      'en frist ingen av postene har, gjelder alle',
      [f1, f2],
      kravet([1, 10], [2, 3], [3, 5]),
      ['F1', 'F2'],
    ],
    ['et avslag uten post har ingen dager som står', [f1, a1], kravet([1, 20]), ['F1', 'A1']],
    [
      'dagene i to poster for samme frist legges sammen',
      [f1, utsagnet('F3', [1, 5])],
      kravet([1, 15]),
      [],
    ],
  ] as const)('%s', (_, bestridt, krav, gjelder) => {
    expect(utsagneneDetGjelder(bestridt, { krav }).map((b) => b.id)).toEqual(gjelder);
  });
});

describe('vederlagskravet og postene det gjelder (EO-U75)', () => {
  const krav = (n: number, kravposter: Data[], navn = `K${n}-v`): Handling => ({
    handling: 'krav',
    sak: `KOE-${n}`,
    spor: 'vederlag',
    navn,
    kravposter,
  });
  const TO_POSTER = endringsordren(1, [], {
    poster: [vederlagspost('V1', 180_000), vederlagspost('V2', 50_000)],
  });
  const enige = (kravposter: Data[]): Handling[] => [
    {
      handling: 'brev',
      sak: 'KOE-2',
      navn: 'S2',
      svar: [
        { spor: 'forhold', navn: 'S2-g', resultat: 'godkjent' },
        { spor: 'vederlag', navn: 'S2-v', kravposter },
      ],
    },
    { handling: 'aksept', sak: 'KOE-2', spor: 'vederlag', svar: 'S2-v' },
  ];
  const avslaget = (post: string): Data => ({ post, vurdering: 'avslaatt' });
  const delvis = (post: string): Data => ({ post, vurdering: 'delvis', godkjent_belop: 70_000 });
  const mot = (bestrider: string, belop: number, mer: Data = {}) => ({ bestrider, belop, ...mer });

  it('gjelder bare posten det oppgir, og kan sendes når en annen sak bestrider den andre (EO-U76 punkt 4)', async () => {
    const steg = [
      TO_POSTER,
      bestridelsen(2, 1, ['V1', 'V2']),
      krav(2, [mot('V1', 300_000), mot('V2', 80_000)]),
      ...enige([avslaget('P1'), delvis('P2')]),
      bestridelsen(3, 1, ['V1']),
    ];
    const nytt = { ...krav(2, [mot('V2', 90_000, { post: 'P2' })], 'K2-v2'), trekker: ['P1'] };
    expect(await avvisningen(steg, nytt)).toBeNull();
  });

  it.each([
    ['begge kravpostene', avslaget('P2'), []],
    ['bare den ene kravposten', delvis('P2'), ['V1']],
  ])('avslaget på %s mot posten er godtatt (EO-U73, EO-U74)', async (_, andre, staar) => {
    const steg = [
      TO_POSTER,
      bestridelsen(2, 1, ['V1']),
      krav(2, [mot('V1', 200_000), mot('V1', 100_000)]),
      ...enige([avslaget('P1'), andre]),
    ];
    expect(await bestrider(steg, 'KOE-2')).toEqual(staar);
  });

  it('et nytt krav avvises med postene avslaget er godtatt for, i rekkefølgen i kravet (EO-U74)', async () => {
    const steg = [
      TO_POSTER,
      bestridelsen(2, 1, ['V1', 'V2']),
      krav(2, [mot('V1', 300_000), mot('V2', 80_000)]),
      ...enige([avslaget('P1'), avslaget('P2')]),
    ];
    const nytt = krav(
      2,
      [mot('V2', 90_000, { post: 'P2' }), mot('V1', 310_000, { post: 'P1' })],
      'K2-v2'
    );
    expect(await avvisningen(steg, nytt)).toEqual({
      regel: 'AVSLAGET_ER_GODTATT',
      melding:
        'Totalentreprenøren har godtatt at hele kravet mot V2 i endringsordre EO-1 og V1 i endringsordre EO-1 er avslått. Kravet kan ikke tas inn igjen i denne KOE-en.',
    });
  });
});
