/**
 * Tilstanden for hvert bestridt utsagn i en KOE (#3325): Det siste totalentreprenøren har sagt om
 * posten, avgjør om den er bestridt. Radene AK, BO, PI, TB og FR er fra
 * `docs/vedtaksregister/vurdering-tabeller-til-vedtakene-2027-01-01.md`.
 */

import { describe, expect, it } from 'vitest';
import { kraveneSomStaar, virksommeBestridelser } from '../utledning/bestridelsen.ts';
import { lesJournal } from '../format/leser.ts';
import { rapporten } from '../utledning/rapport.ts';
import { telling } from '../utledning/telling.ts';
import { KJERNE } from '../versjon.ts';
import { forlengelseneISakene } from '../utledning/forlengelsene.ts';
import type { Handling } from './klient.ts';
import {
  aksepten,
  avvisningen,
  bestrider,
  bestridelsen,
  endringsordren,
  fristkravet,
  fristpost,
  kjoert,
  nyttSvar,
  svaret,
  trekket,
  utledningen,
  vederlagspost,
  vurderingene,
  type Data,
} from './postforloep.ts';

const avslaget = (gjelder: string, navn = 'A1') => ({ gjelder, navn });

describe('fristen', () => {
  const poster = (f1: number, f2: number) =>
    endringsordren(1, [], { poster: [fristpost('F1', 1, f1), fristpost('F2', 2, f2)] });
  /** KOE-2 bestrider F1 og F2, og krever `krevd`. */
  const bestridt = (f1: number, f2: number, krevd: number[]): Handling[] => [
    poster(f1, f2),
    bestridelsen(2, 1, ['F1', 'F2']),
    fristkravet(2, krevd),
  ];
  const avslaattOgGodtatt: Handling[] = [svaret(2, [0, 0]), aksepten(2, 'S2-f')];

  /** Post F1 blir 30 dager, og kravet om F2 er avslått. */
  const delvis: Handling[] = [
    ...bestridt(20, 5, [40, 10]),
    svaret(2, [30, 0]),
    aksepten(2, 'S2-f'),
  ];
  const f2IKoe3: Handling[] = [
    bestridelsen(3, 1, ['F2']),
    fristkravet(3, [], 'K3-f', { frister: [{ frist_id: 2, dager: 9 }] }),
  ];

  it('en endringsordre som avslår kravet, lar bare posten som fortsatt var bestridt, stå bak avslaget (EO-U76 punkt 1)', async () => {
    const k = await kjoert([
      ...delvis,
      ...f2IKoe3,
      endringsordren(2, ['KOE-2'], { avslag: [avslaget('K2-f')] }),
      bestridelsen(4, 2, ['A1']),
    ]);
    const staar = virksommeBestridelser(await utledningen(k, 'KOE-4')).flatMap((b) => b.staar!);
    expect(staar.map((p) => p.navn)).toEqual(['F1']);
  });

  it('én endringsordre kan gjøre opp F1 i KOE-2 og avslå kravet om F2 i KOE-3 (EO-U76 punkt 4)', async () => {
    const eo2 = endringsordren(2, ['KOE-2', 'KOE-3'], {
      poster: [fristpost('F9', 1, 30, ['K2-f'])],
      avslag: [avslaget('K3-f')],
    });
    expect(await avvisningen([...delvis, ...f2IKoe3], eo2)).toBeNull();
  });

  it('FR-03: en frist som står uendret i samme post, holder ikke bestridelsen i gang (EO-U84)', async () => {
    const post = {
      ...fristpost('F1', 1, 20),
      frister: [
        { frist_id: 1, dager: 20 },
        { frist_id: 2, dager: 5 },
      ],
    };
    const foer = [endringsordren(1, [], { poster: [post] }), bestridelsen(2, 1, ['F1'])];
    const steg = [...foer, fristkravet(2, [40, 5])];
    const svar = (dager: number[]) => [...steg, svaret(2, dager), aksepten(2, 'S2-f')];
    expect(await bestrider(svar([0, 5]), 'KOE-2')).toEqual([]);
    expect(await bestrider([...steg, trekket(2)], 'KOE-2'), 'FR-02').toEqual([]);
    // Svaret endrer den uendrede fristen, så det er ikke bare et avslag (EO-U92 tilfelle 1).
    expect(await bestrider(svar([0, 3]), 'KOE-2'), 'kontrollsak').toEqual(['F1']);
  });

  it('et nytt krav om F2 er ikke et krav om F1 når F1 står uendret (EO-U84, EO-U76 punkt 4)', async () => {
    const steg = [
      ...bestridt(10, 3, [20, 6]),
      ...avslaattOgGodtatt,
      bestridelsen(3, 1, ['F1']),
      fristkravet(3, [18]),
    ];
    const nytt = fristkravet(2, [10, 7], 'K2-f2');
    expect(await avvisningen(steg, nytt)).toBeNull();
    expect(await bestrider([...steg, nytt], 'KOE-2')).toEqual(['F2']);
    expect(await bestrider([...steg, nytt], 'KOE-3')).toEqual(['F1']);
  });

  it('TB-04: et nytt fristkrav etter at kravet er trukket, gjør bare posten det gjelder, bestridt igjen', async () => {
    const steg = [...bestridt(10, 3, [20, 6]), trekket(2)];
    expect(await bestrider(steg, 'KOE-2')).toEqual([]);
    expect(await bestrider([...steg, fristkravet(2, [16, 3], 'K2-f2')], 'KOE-2')).toEqual(['F1']);
  });

  it('TB-19 og TB-24: posten der fristen sto uendret i kravet, er fortsatt bestridt når kravet er over (EO-U97)', async () => {
    const steg = bestridt(10, 5, [10, 12]);
    expect(await bestrider([...steg, ...avslaattOgGodtatt], 'KOE-2')).toEqual(['F1']);
    expect(await bestrider([...steg, trekket(2)], 'KOE-2')).toEqual(['F1']);
  });

  it('TB-19: fristkravet teller ikke i rapporten når avslaget er godtatt, selv om F1 er bestridt uten krav (EO-U97)', async () => {
    const krevd = bestridt(10, 5, [10, 12]);
    const bestridende = async (steg: Handling[]) => {
      const k = await kjoert(steg);
      const saker = await Promise.all(
        ['EO-1', 'KOE-2'].map(async (kode) => {
          const lest = lesJournal(await k.sak(kode).journal(), KJERNE.leserformat);
          return { sakId: kode, lest, u: await utledningen(k, kode) };
        })
      );
      return telling(saker).fristen.bestrider;
    };
    expect(await bestridende(krevd)).toBe(1);
    expect(await bestridende([...krevd, ...avslaattOgGodtatt])).toBe(0);
  });

  it('TB-21: KOE-3 kan bestride F2, men ikke F1, som fortsatt er bestridt i KOE-2 (EO-U97)', async () => {
    const steg = [...bestridt(10, 5, [10, 12]), ...avslaattOgGodtatt];
    expect(await avvisningen(steg, bestridelsen(3, 1, ['F2']))).toBeNull();
    expect((await avvisningen(steg, bestridelsen(3, 1, ['F1'])))?.regel).toBe(
      'UTSAGNET_ER_BESTRIDT'
    );
  });

  it('TB-22: endringsordren må erstatte F1, som er bestridt uten krav, og kan ikke erstatte F2 (EO-U97)', async () => {
    const eo2 = (erstatter?: string[]) =>
      endringsordren(2, ['KOE-2'], {
        poster: [{ ...fristpost('F3', 1, 11), ...(erstatter && { erstatter }) }],
      });
    const k = await kjoert([...bestridt(10, 5, [10, 12]), ...avslaattOgGodtatt], [eo2()]);
    expect(kraveneSomStaar(await utledningen(k, 'KOE-2'))).toEqual([]);
    expect(await k.prov(eo2())).toMatchObject({
      avvisning: { regel: 'BESTRIDT_UTEN_ERSTATNING' },
    });
    expect(await k.prov(eo2(['F1', 'F2']))).toMatchObject({
      avvisning: { regel: 'ERSTATTER_IKKE_BESTRIDT' },
    });
    expect(await k.prov(eo2(['F1']))).toMatchObject({ godtatt: true });
  });

  it('et godtatt svar som endrer F1, er til oppgjør i endringsordren selv om kravet lot F1 stå (EO-U92 tilfelle 1)', async () => {
    const steg = [...bestridt(10, 5, [10, 12]), svaret(2, [3, 0]), aksepten(2, 'S2-f')];
    expect(await bestrider(steg, 'KOE-2')).toEqual(['F1']);
    const eo2 = endringsordren(2, ['KOE-2'], { poster: [fristpost('F3', 1, 3, ['K2-f'])] });
    expect(await avvisningen(steg, eo2)).toBeNull();
  });

  it('TB-23: kravet om F1 settes tilbake til dagene som står, så bestridelsen av F1 er over (EO-U97)', async () => {
    const steg = [...bestridt(10, 5, [20, 12]), fristkravet(2, [10, 12], 'K2-f2')];
    expect(await bestrider(steg, 'KOE-2')).toEqual(['F2']);
    const avslaatt = [...steg, ...avslaattOgGodtatt];
    expect(await bestrider(avslaatt, 'KOE-2')).toEqual([]);
    // Det står ikke igjen noe krav byggherren må ta stilling til.
    expect(kraveneSomStaar(await utledningen(await kjoert(avslaatt), 'KOE-2'))).toEqual([]);
  });

  it('TB-25: et krav om dagene i to poster samlet er over for begge (EO-U73, EO-U97)', async () => {
    const steg = [
      endringsordren(1, [], { poster: [fristpost('F1', 1, 10), fristpost('F2', 1, 5)] }),
      bestridelsen(2, 1, ['F1', 'F2']),
      fristkravet(2, [20]),
      svaret(2, [0]),
    ];
    expect(await bestrider(steg, 'KOE-2')).toEqual(['F1', 'F2']);
    expect(await bestrider([...steg, aksepten(2, 'S2-f')], 'KOE-2')).toEqual([]);
  });

  describe('dagene fullmakten regner med', () => {
    /** F1 er 10 dager. Avslaget i KOE-2 er godtatt, og byggherren svarer så 14 dager der. */
    const fjorten: Handling[] = [
      endringsordren(1, [], { poster: [fristpost('F1', 1, 10)] }),
      bestridelsen(2, 1, ['F1']),
      fristkravet(2, [20]),
      svaret(2, [0]),
      aksepten(2, 'S2-f'),
      nyttSvar(2, [14], 'S2b', 'S2-f'),
    ];
    const iKoe3: Handling[] = [bestridelsen(3, 1, ['F1']), fristkravet(3, [18])];
    /** Dagene, uavhengig av rekkefølgen sakene leses i. */
    async function dagene(steg: Handling[], koder: string[]) {
      const k = await kjoert(steg);
      const saker = await Promise.all(
        koder.map(async (sakId) => ({ sakId, u: await utledningen(k, sakId) }))
      );
      const iRekkefoelgen = (x: typeof saker) =>
        forlengelseneISakene(x)
          .forFullmakten.map((f) => f.dager)
          .sort((a, b) => a - b);
      const dager = iRekkefoelgen(saker);
      expect(iRekkefoelgen([...saker].reverse())).toEqual(dager);
      return dager;
    }

    it('svaret i KOE-2 teller ikke når en ny endringsordre har gjort opp posten i KOE-3 (EO-U92)', async () => {
      const eo2 = endringsordren(2, ['KOE-3'], { poster: [fristpost('F3', 1, 12, ['K3-f'])] });
      const steg = [...fjorten, ...iKoe3, eo2];
      expect(await dagene(steg, ['KOE-2', 'KOE-3', 'EO-1', 'EO-2'])).toEqual([12]);
    });

    it('svaret i saken som bestrider avslaget, teller selv om posten er gjort opp i en annen sak', async () => {
      const steg = [
        endringsordren(1, [], { poster: [fristpost('F1', 1, 10)] }),
        ...iKoe3,
        endringsordren(2, ['KOE-3'], { avslag: [avslaget('K3-f')] }),
        bestridelsen(4, 2, ['A1']),
        fristkravet(4, [15]),
        svaret(4, [14]),
      ];
      expect(await dagene(steg, ['KOE-3', 'KOE-4', 'EO-1', 'EO-2'])).toEqual([14]);
      // Avslaget i KOE-4 er godtatt, og byggherren svarer så 14 dager (EO-U77 punkt 4).
      const godtatt = [
        ...steg.slice(0, -1),
        svaret(4, [0]),
        aksepten(4, 'S4-f'),
        nyttSvar(4, [14], 'S4b', 'S4-f'),
      ];
      expect(await dagene(godtatt, ['KOE-3', 'KOE-4', 'EO-1', 'EO-2'])).toEqual([14]);
    });

    it('ingen av dagene i den eldre saken teller når alt den bestred, gjøres opp i en nyere (EO-U92)', async () => {
      const eo2 = endringsordren(2, ['KOE-3'], { poster: [fristpost('F3', 1, 12, ['K3-f'])] });
      const nyFrist = [
        ...fjorten.slice(0, 2),
        fristkravet(2, [20, 6]),
        svaret(2, [0, 0]),
        aksepten(2, 'S2-f'),
        nyttSvar(2, [14, 4], 'S2b', 'S2-f'),
      ];
      const saker = ['KOE-2', 'KOE-3', 'EO-1', 'EO-2'];
      expect(await dagene([...nyFrist, ...iKoe3, eo2], saker), 'ny frist').toEqual([12]);
      // EO-1 avslår et fristkrav som aldri ga noen post.
      const avslagUtenPost: Handling[] = [
        { ...bestridelsen(1, 0, []), underkategori: 'irregulaer_endring', bestrider: undefined },
        fristkravet(1, [7]),
        endringsordren(1, ['KOE-1'], { avslag: [avslaget('K1-f', 'F1')] }),
        ...fjorten.slice(1),
      ];
      expect(await dagene([...avslagUtenPost, ...iKoe3, eo2], saker), 'uten post').toEqual([12]);
    });
    it('to saker har hvert sitt svar etter et godtatt avslag', async () => {
      const begge = [
        ...fjorten,
        ...iKoe3,
        svaret(3, [0]),
        aksepten(3, 'S3-f'),
        nyttSvar(3, [12], 'S3b', 'S3-f'),
      ];
      const saker = ['KOE-2', 'KOE-3', 'EO-1'];
      const k = (await dagene(begge, saker)).join();
      const t = (await dagene([...fjorten, ...iKoe3, trekket(3)], saker)).join();
      expect({ k, t }).toEqual({ k: '12', t: '14' });
    });
    it('avslaget uten post er gjort opp i en nyere sak', async () => {
      const steg: Handling[] = [
        { ...bestridelsen(1, 0, []), underkategori: 'irregulaer_endring', bestrider: undefined },
        fristkravet(1, [7]),
        endringsordren(1, ['KOE-1'], {
          avslag: [avslaget('K1-f', 'A1')],
          poster: [fristpost('F2', 2, 5)],
        }),
        bestridelsen(2, 1, ['A1', 'F2']),
        fristkravet(2, [20, 9]),
        svaret(2, [0, 7]),
        aksepten(2, 'S2-f'),
        nyttSvar(2, [14, 8], 'S2b', 'S2-f'),
        bestridelsen(3, 1, ['A1']),
        fristkravet(3, [18]),
        endringsordren(2, ['KOE-3'], { poster: [fristpost('F3', 1, 12, ['K3-f'])] }),
      ];
      expect(await dagene(steg, ['KOE-1', 'KOE-2', 'KOE-3', 'EO-1', 'EO-2'])).toEqual([8, 12]);
    });

    const treSaker = ['KOE-2', 'KOE-3', 'EO-1'];
    /** Avslaget i KOE-3 er godtatt, og byggherren svarer så 12 dager der. */
    const tolv: Handling[] = [
      ...fjorten,
      ...iKoe3,
      svaret(3, [0]),
      aksepten(3, 'S3-f'),
      nyttSvar(3, [12], 'S3b', 'S3-f'),
    ];
    it('byggherren svarer på nytt i den eldre saken etterpå: den siste saken som bestred posten, gjelder fortsatt (#3746, A)', async () => {
      expect(await dagene([...tolv, nyttSvar(2, [16], 'S2c', 'S2b')], treSaker)).toEqual([12]);
    });
    it('kravet i KOE-3 er trukket etter de 12 dagene: de 14 dagene i KOE-2 gjelder', async () => {
      expect(await dagene([...tolv, trekket(3)], treSaker)).toEqual([14]);
    });
    it('avslaget i KOE-3 er godtatt uten et nytt svar: de 14 dagene i KOE-2 gjelder', async () => {
      expect(await dagene(tolv.slice(0, -1), treSaker)).toEqual([14]);
    });
    it('totalentreprenøren godtar de 14 dagene i KOE-2 etter de 12 i KOE-3: de 14 gjelder', async () => {
      expect(await dagene([...tolv, aksepten(2, 'S2b')], treSaker)).toEqual([14]);
    });
    it('et nytt krav i KOE-2 bestrider posten igjen: dagene i posten står til byggherren svarer', async () => {
      const steg = [...tolv, fristkravet(2, [17], 'K2-f2')];
      expect(await dagene(steg, treSaker)).toEqual([10]);
    });
    it('en ny endringsordre avslo kravet i KOE-3: verken de 14 dagene i KOE-2 eller et trukket krav i KOE-4 endrer posten', async () => {
      const steg = [
        ...fjorten,
        ...iKoe3,
        endringsordren(2, ['KOE-3'], { avslag: [avslaget('K3-f')] }),
      ];
      const saker = [...treSaker, 'EO-2'];
      expect(await dagene(steg, saker)).toEqual([10]);
      const iKoe4 = [bestridelsen(4, 2, ['A1']), fristkravet(4, [15])];
      expect(await dagene([...steg, ...iKoe4, trekket(4)], [...saker, 'KOE-4'])).toEqual([10]);
    });
    it('det nye svaret i KOE-3 er bare subsidiært: de godkjente dagene i KOE-2 gjelder (GFK-U29 punkt 8)', async () => {
      const steg = [
        ...fjorten,
        ...iKoe3,
        {
          ...svaret(3, [0]),
          svar: [
            { spor: 'forhold', navn: 'S3-g', resultat: 'avslaatt' },
            { navn: 'S3-f', ...vurderingene([0]) },
          ],
        } as Handling,
        aksepten(3, 'S3-f'),
        nyttSvar(3, [12], 'S3b', 'S3-f'),
      ];
      expect(await dagene(steg, treSaker)).toEqual([14]);
    });
    it('to poster med samme frist: dagene i KOE-2 gjelder begge samlet, og teller ikke når KOE-3 avgjør den ene (EO-U73)', async () => {
      const steg = [
        endringsordren(1, [], { poster: [fristpost('F1', 1, 10), fristpost('F2', 1, 5)] }),
        bestridelsen(2, 1, ['F1', 'F2']),
        fristkravet(2, [30]),
        svaret(2, [0]),
        aksepten(2, 'S2-f'),
        nyttSvar(2, [20], 'S2b', 'S2-f'),
      ];
      expect(await dagene(steg, ['KOE-2', 'EO-1'])).toEqual([20]);
      const videre = [
        ...steg,
        ...iKoe3,
        svaret(3, [0]),
        aksepten(3, 'S3-f'),
        nyttSvar(3, [12], 'S3b', 'S3-f'),
      ];
      expect(await dagene(videre, treSaker)).toEqual([5, 12]);
    });
    it('avslaget uten post og en post gjelder samme frist: posten står når avslaget avgjøres i KOE-3', async () => {
      const steg: Handling[] = [
        { ...bestridelsen(1, 0, []), underkategori: 'irregulaer_endring', bestrider: undefined },
        fristkravet(1, [7]),
        endringsordren(1, ['KOE-1'], {
          avslag: [avslaget('K1-f', 'A1')],
          poster: [fristpost('F2', 1, 5)],
        }),
        bestridelsen(2, 1, ['A1', 'F2']),
        fristkravet(2, [20]),
        svaret(2, [0]),
        aksepten(2, 'S2-f'),
        nyttSvar(2, [14], 'S2b', 'S2-f'),
        bestridelsen(3, 1, ['A1']),
        fristkravet(3, [18]),
        svaret(3, [12]),
      ];
      expect(await dagene(steg, ['KOE-1', ...treSaker])).toEqual([5, 12]);
    });
    it('fristen i posten står uendret i det siste kravet i KOE-2: de 12 dagene i KOE-3 gjelder (EO-U97)', async () => {
      const steg = [
        endringsordren(1, [], { poster: [fristpost('F1', 1, 10), fristpost('F2', 2, 5)] }),
        ...iKoe3,
        svaret(3, [0]),
        aksepten(3, 'S3-f'),
        nyttSvar(3, [12], 'S3b', 'S3-f'),
        bestridelsen(2, 1, ['F1', 'F2']),
        fristkravet(2, [20, 9]),
        fristkravet(2, [10, 9], 'K2-f2'),
        svaret(2, [10, 8]),
      ];
      expect(await dagene(steg, treSaker)).toEqual([8, 12]);
    });
    it('fullmakten i KOE-3 regner ikke med dagene for den samme posten i KOE-2', async () => {
      const k = await kjoert(tolv);
      const saker = await Promise.all(
        treSaker.map(async (sakId) => ({ sakId, u: await utledningen(k, sakId) }))
      );
      for (const sak of ['KOE-2', 'KOE-3'])
        expect(forlengelseneISakene(saker, sak).forFullmakten, sak).toEqual([]);
    });
  });
});

describe('vederlaget', () => {
  const toPoster = endringsordren(1, [], {
    poster: [vederlagspost('V1', 180_000), vederlagspost('V2', 50_000)],
  });
  const krav = (n: number, kravposter: Data[], navn = `K${n}-v`, trekker?: string[]): Handling => ({
    handling: 'krav',
    sak: `KOE-${n}`,
    spor: 'vederlag',
    navn,
    kravposter,
    ...(trekker ? { trekker } : {}),
  });
  const mot = (bestrider: string, belop: number, mer: Data = {}) => ({ bestrider, belop, ...mer });
  const svarbrevet = (resultat: Data, vederlag: Data): Handling => ({
    handling: 'brev',
    sak: 'KOE-2',
    navn: 'S2',
    svar: [
      { spor: 'forhold', navn: 'S2-g', ...resultat },
      { spor: 'vederlag', navn: 'S2-v', ...vederlag },
    ],
  });
  const aksept = (svar = 'S2-v', spor = 'vederlag'): Handling => ({
    handling: 'aksept',
    sak: 'KOE-2',
    spor,
    svar,
  });
  const forholdet = (navn: string, erstatter: string, resultat: Data): Handling => ({
    handling: 'revisjon',
    sak: 'KOE-2',
    spor: 'forhold',
    navn,
    erstatter,
    ...resultat,
  });
  const nyttBeloep = (belop: number): Handling => ({
    handling: 'revisjon',
    sak: 'KOE-2',
    spor: 'vederlag',
    navn: 'S2-v2',
    erstatter: 'S2-v',
    vurdering: 'delvis',
    godkjent_belop: belop,
  });
  const avslaattForholdet = { resultat: 'avslaatt' };
  const godkjent = { resultat: 'godkjent' };
  const forSent = { resultat: 'godkjent', varslet_i_tide: false };
  const avslaatt = { vurdering: 'avslaatt' };

  describe('avslaget er godtatt mens forholdet er omtvistet (EO-U93)', () => {
    /** Byggherren har avslått forholdet, og totalentreprenøren har godtatt svaret på kravet om V1. */
    const med = (svar: Data): Handling[] => [
      toPoster,
      bestridelsen(2, 1, ['V1']),
      krav(2, [mot('V1', 300_000)]),
      svarbrevet(avslaattForholdet, svar),
      aksept(),
    ];
    const avslag = med(avslaatt);
    const iKoe3 = [bestridelsen(3, 1, ['V1']), krav(3, [mot('V1', 260_000)])];
    const godkjentForholdet = forholdet('S2-g2', 'S2-g', godkjent);

    it('BO-01: bestridelsen er over straks', async () => {
      expect(await bestrider(avslag, 'KOE-2')).toEqual([]);
    });

    const bo02 = [
      ...avslag,
      godkjentForholdet,
      ...iKoe3,
      forholdet('S2-g3', 'S2-g2', avslaattForholdet),
    ];
    it.each([
      ['BO-02: avslår forholdet igjen', bo02],
      [
        'BO-03: godkjenner forholdet med innsigelsen etter punkt 32.2',
        [...avslag, godkjentForholdet, ...iKoe3, forholdet('S2-g3', 'S2-g2', forSent)],
      ],
    ])('%s, og bare KOE-3 bestrider V1', async (_, steg) => {
      expect(await bestrider(steg, 'KOE-2')).toEqual([]);
      expect(await bestrider(steg, 'KOE-3')).toEqual(['V1']);
    });

    it('BO-02: én endringsordre kan omfatte begge sakene og gjøre opp V1 i KOE-3', async () => {
      const eo2 = endringsordren(2, ['KOE-2', 'KOE-3'], {
        poster: [{ ...vederlagspost('V3', 240_000), gjelder: ['K3-v#P1'] }],
      });
      expect(await avvisningen(bo02, eo2)).toBeNull();
    });

    it('BO-04: en ny versjon av påberopelsen starter ikke bestridelsen igjen', async () => {
      const ny = { ...bestridelsen(2, 1, []), navn: 'K2-g2', bestrider: undefined };
      expect(await bestrider([...avslag, ...iKoe3, ny], 'KOE-2')).toEqual([]);
    });

    it('BO-05: endringsordren gjør opp V1 én gang, i KOE-3', async () => {
      const eo2 = endringsordren(2, ['KOE-3'], {
        poster: [{ ...vederlagspost('V3', 260_000), gjelder: ['K3-v#P1'] }],
      });
      const steg = [...avslag, godkjentForholdet, ...iKoe3, eo2];
      const etter = [...steg, forholdet('S2-g3', 'S2-g2', avslaattForholdet)];
      expect(await bestrider(etter, 'KOE-2')).toEqual([]);
      expect(
        (await avvisningen(etter, krav(2, [mot('V1', 280_000, { post: 'P1' })], 'K2-v2')))?.regel
      ).toBe('UTSAGNET_ER_GJORT_OPP');
    });

    it('BO-06 og BO-07: et nytt krav starter bestridelsen igjen når ingen annen sak bestrider V1', async () => {
      const nytt = krav(2, [mot('V1', 280_000, { post: 'P1' })], 'K2-v2');
      expect(await bestrider([...avslag, nytt], 'KOE-2')).toEqual(['V1']);
      expect((await avvisningen([...avslag, ...iKoe3], nytt))?.regel).toBe('UTSAGNET_ER_BESTRIDT');
      // BO-08: V1 er fortsatt bestridt i KOE-2 når byggherren godkjenner forholdet etterpå.
      expect(
        (await avvisningen([...avslag, nytt, godkjentForholdet], bestridelsen(3, 1, ['V1'])))?.regel
      ).toBe('UTSAGNET_ER_BESTRIDT');
    });

    it('BO-10: endringsordren kan ikke erstatte V1, som KOE-2 ikke lenger bestrider', async () => {
      const ny = { ...vederlagspost('V3', 240_000), erstatter: ['V1'] };
      expect(
        (await avvisningen(avslag, endringsordren(2, ['KOE-2'], { poster: [ny] })))?.regel
      ).toBe('ERSTATTER_IKKE_BESTRIDT');
      const uten = endringsordren(2, ['KOE-2'], {});
      expect(await avvisningen([...avslag, uten], bestridelsen(3, 1, ['V1']))).toBeNull();
    });

    it('BO-12: et godtatt beløp er til oppgjør i KOE-2, og KOE-3 kan ikke bestride V1', async () => {
      const steg = med({ vurdering: 'delvis', godkjent_belop: 240_000 });
      expect(await bestrider(steg, 'KOE-2')).toEqual(['V1']);
      expect((await avvisningen(steg, bestridelsen(3, 1, ['V1'])))?.regel).toBe(
        'UTSAGNET_ER_BESTRIDT'
      );
    });

    it('BO-14: et nytt svar starter ikke bestridelsen igjen, men det gjør aksepten av det', async () => {
      const svart = [...avslag, nyttBeloep(290_000)];
      expect(await bestrider(svart, 'KOE-2')).toEqual([]);
      expect(await bestrider([...svart, aksept('S2-v2')], 'KOE-2')).toEqual(['V1']);
    });

    it('BO-17: bare posten der hele kravet er avslått, er ute av bestridelsen', async () => {
      const steg = [
        toPoster,
        bestridelsen(2, 1, ['V1', 'V2']),
        krav(2, [mot('V1', 300_000), mot('V2', 80_000)]),
        svarbrevet(avslaattForholdet, {
          kravposter: [
            { post: 'P1', vurdering: 'delvis', godkjent_belop: 240_000 },
            { post: 'P2', ...avslaatt },
          ],
        }),
        aksept(),
      ];
      expect(await bestrider(steg, 'KOE-2')).toEqual(['V1']);
      const kjeden = rapporten(await (await kjoert(steg)).sakene(), '2026-10-20').kjedene;
      const ledd = kjeden.flatMap((x) => x.ledd).filter((l) => l.art === 'krav');
      expect(ledd.map((l) => l.krevd)).toEqual([300_000]);
    });
  });

  describe('KOE-2 bestrider V1 og V2, og krever bare noe for V1', () => {
    const steg = [toPoster, bestridelsen(2, 1, ['V1', 'V2']), krav(2, [mot('V1', 300_000)])];
    const godtattInnsigelsen = [
      ...steg,
      {
        handling: 'brev',
        sak: 'KOE-2',
        navn: 'S2',
        svar: [
          { spor: 'forhold', navn: 'S2-g', ...forSent },
          { spor: 'vederlag', navn: 'S2-v', vurdering: 'delvis', godkjent_belop: 240_000 },
        ],
      } as Handling,
      aksept('S2-g', 'forhold'),
    ];

    it.each([
      ['PI-01: innsigelsen etter punkt 32.2 er godtatt (EO-U94)', godtattInnsigelsen],
      ['TB-01 og PI-10: kravet er trukket (EO-U95)', [...steg, trekket(2, 'vederlag')]],
      [
        'TB-10: avslaget på kravet er godtatt (EO-U76 punkt 1)',
        [...steg, svarbrevet(godkjent, avslaatt), aksept()],
      ],
    ])('%s, og V2 er fortsatt bestridt', async (_, forloepet) => {
      expect(await bestrider(forloepet, 'KOE-2')).toEqual(['V2']);
      expect(await avvisningen(forloepet, bestridelsen(3, 1, ['V1']))).toBeNull();
      expect((await avvisningen(forloepet, bestridelsen(3, 1, ['V2'])))?.regel).toBe(
        'UTSAGNET_ER_BESTRIDT'
      );
      // TB-07 og PI-11.
      expect((await avvisningen(forloepet, endringsordren(2, ['KOE-2'], {})))?.regel).toBe(
        'BESTRIDT_UTEN_ERSTATNING'
      );
    });

    it('PI-03 og PI-07: bare et nytt krav gjør V1 bestridt igjen', async () => {
      const uten = forholdet('S2-g2', 'S2-g', { ...godkjent, varslet_i_tide: true });
      expect(await bestrider([...godtattInnsigelsen, uten], 'KOE-2')).toEqual(['V2']);
      const nytt = krav(2, [mot('V1', 300_000)], 'K2-v2');
      expect(await bestrider([...godtattInnsigelsen, nytt], 'KOE-2')).toEqual(['V1', 'V2']);
    });

    it('PI-06: et krav om V2 gjør ikke V1 bestridt igjen', async () => {
      const nytt = krav(2, [mot('V2', 80_000)], 'K2-v2');
      expect(await bestrider([...godtattInnsigelsen, nytt], 'KOE-2')).toEqual(['V2']);
    });

    it('PI-09 og TB-11: saken er avsluttet, og ingen av postene er bestridt (OV-U151)', async () => {
      const svart = [...steg, svarbrevet(avslaattForholdet, avslaatt)];
      expect(await bestrider([...svart, aksept('S2-g', 'forhold')], 'KOE-2')).toEqual([]);
      expect(await bestrider([...steg, trekket(2, 'forhold')], 'KOE-2')).toEqual([]);
      const utenKrav = [...steg.slice(0, 2), svarbrevetOmForholdet(avslaattForholdet)];
      expect(await bestrider([...utenKrav, aksept('S2-g', 'forhold')], 'KOE-2')).toEqual([]);
    });
  });
  const svarbrevetOmForholdet = (resultat: Data): Handling => ({
    handling: 'brev',
    sak: 'KOE-2',
    navn: 'S2',
    svar: [{ spor: 'forhold', navn: 'S2-g', ...resultat }],
  });

  describe('KOE-2 krever noe for V1 og V2', () => {
    const begge = [
      toPoster,
      bestridelsen(2, 1, ['V1', 'V2']),
      krav(2, [mot('V1', 300_000), mot('V2', 80_000)]),
    ];

    it('TB-09: hele kravet er trukket, og et nytt krav om V1 gjør bare den bestridt igjen', async () => {
      const trukket = [...begge, trekket(2, 'vederlag')];
      expect(await bestrider(trukket, 'KOE-2')).toEqual([]);
      const nytt = krav(2, [mot('V1', 280_000)], 'K2-v2');
      expect(await avvisningen(trukket, nytt)).toBeNull();
      expect(await bestrider([...trukket, nytt], 'KOE-2')).toEqual(['V1']);
    });

    it('en ny kravversjon uten kravposten om V2 avslutter bestridelsen av V2 (EO-U76 punkt 1)', async () => {
      const ny = krav(2, [mot('V1', 300_000, { post: 'P1' })], 'K2-v2', ['P2']);
      expect(await bestrider([...begge, ny], 'KOE-2')).toEqual(['V1']);
    });
  });

  describe('to avslag som lot den samme posten stå (EO-U76 punkt 3)', () => {
    const bestridtAvslag = [
      toPoster,
      bestridelsen(2, 1, ['V1']),
      krav(2, [mot('V1', 200_000), mot('V1', 100_000)]),
      endringsordren(2, ['KOE-2'], {
        avslag: [avslaget('K2-v#P1', 'A1'), avslaget('K2-v#P2', 'A2')],
      }),
      bestridelsen(3, 2, ['A1', 'A2']),
      krav(3, [mot('A1', 200_000), mot('A2', 100_000)]),
    ];
    const svart = (p2: Data): Handling[] => [
      ...bestridtAvslag,
      {
        handling: 'brev',
        sak: 'KOE-3',
        navn: 'S3',
        svar: [
          { spor: 'forhold', navn: 'S3-g', ...godkjent },
          {
            spor: 'vederlag',
            navn: 'S3-v',
            kravposter: [
              { post: 'P1', ...avslaatt },
              { post: 'P2', ...p2 },
            ],
          },
        ],
      },
      { handling: 'aksept', sak: 'KOE-3', spor: 'vederlag', svar: 'S3-v' },
    ];

    it('er én post, som er bestridt så lenge et av kravene ikke er avslått', async () => {
      const steg = svart({ vurdering: 'delvis', godkjent_belop: 90_000 });
      expect(await bestrider(steg, 'KOE-3')).toEqual(['A1', 'A2']);
      expect(await bestrider(svart(avslaatt), 'KOE-3')).toEqual([]);
    });

    it('er ikke bestridt når det ene kravet er trukket og avslaget på det andre er godtatt', async () => {
      const ny = krav(3, [mot('A2', 190_000, { post: 'P2' })], 'K3-v2', ['P1']);
      const svar: Handling[] = [
        {
          handling: 'brev',
          sak: 'KOE-3',
          navn: 'S3',
          svar: [
            { spor: 'forhold', navn: 'S3-g', ...godkjent },
            { spor: 'vederlag', navn: 'S3-v', kravposter: [{ post: 'P2', ...avslaatt }] },
          ],
        },
        { handling: 'aksept', sak: 'KOE-3', spor: 'vederlag', svar: 'S3-v' },
      ];
      expect(await bestrider([...bestridtAvslag, ny, ...svar], 'KOE-3')).toEqual([]);
    });

    it('er bestridt når bare kravet mot det ene avslaget er trukket', async () => {
      const ny = krav(3, [mot('A2', 190_000, { post: 'P2' })], 'K3-v2', ['P1']);
      expect(await bestrider([...bestridtAvslag, ny], 'KOE-3')).toEqual(['A1', 'A2']);
      // Er også det siste kravet borte, er bestridelsen over for begge.
      const uten = [...bestridtAvslag, ny, trekket(3, 'vederlag')];
      expect(await bestrider(uten, 'KOE-3')).toEqual([]);
      const igjen = krav(3, [mot('A2', 190_000)], 'K3-v3');
      expect(await bestrider([...uten, igjen, trekket(3, 'vederlag')], 'KOE-3')).toEqual([]);
    });
  });
});
