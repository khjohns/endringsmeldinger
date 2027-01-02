/**
 * Totalentreprenøren trekker bestridelsen av en post eller et avslag (EO-U95, EO-U96, #3325). Radene TB
 * er fra `docs/vedtaksregister/vurdering-tabeller-til-vedtakene-2027-01-01.md`, og M1 til M6 er
 * moteksemplene i https://github.com/khjohns/endringsmeldinger/issues/3325#issuecomment-8295163707.
 */

import { describe, expect, it } from 'vitest';
import { enighetsveien } from '../kommandoer/handlinger.ts';
import { lesJournal } from '../format/leser.ts';
import { telling } from '../utledning/telling.ts';
import { KJERNE } from '../versjon.ts';
import { fristeneSomErKrevd } from '../utledning/krevdefrister.ts';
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
  trekketAvBestridelsen,
  utledningen,
  vederlagspost,
  type Data,
} from './postforloep.ts';

const regelen = async (steg: readonly Handling[], siste: Handling) =>
  (await avvisningen(steg, siste))?.regel ?? null;

/** Forløpet med `siste`, som er prøvd og godtatt. */
async function medGodtatt(steg: readonly Handling[], siste: Handling): Promise<Handling[]> {
  expect(await regelen(steg, siste)).toBeNull();
  return [...steg, siste];
}

/** Den låste teksten i det siste brevet i saken. */
async function brevet(steg: readonly Handling[], sak = 'KOE-2'): Promise<string> {
  const journal = await (await kjoert(steg)).sak(sak).journal();
  const avsnitt = (journal.at(-1)!.data.brevtekst ?? []) as { laast: string }[];
  return avsnitt
    .map((a) => a.laast)
    .join('\n')
    .replaceAll('\u00a0', ' ');
}

const tittelen = async (steg: readonly Handling[]) =>
  (await (await kjoert(steg)).sak('KOE-2').journal()).at(-1)!.data.brevtittel;

describe('vederlaget', () => {
  const krav = (kravposter: Data[], navn = 'K2-v', mer: Data = {}): Handling => ({
    handling: 'krav',
    sak: 'KOE-2',
    spor: 'vederlag',
    navn,
    kravposter,
    ...mer,
  });
  const mot = (bestriderPosten: string, belop: number, mer: Data = {}) => ({
    bestrider: bestriderPosten,
    belop,
    ...mer,
  });
  const svar = (navn: string, kravposter: Data[], forholdet: Data[]): Handling => ({
    handling: 'brev',
    sak: 'KOE-2',
    navn,
    svar: [...forholdet, { spor: 'vederlag', navn: `${navn}-v`, kravposter }],
  });
  const forholdet = { spor: 'forhold', navn: 'S2-g', resultat: 'godkjent' };
  const godkjenner = (post: string, belop: number) => ({
    post,
    vurdering: 'delvis',
    godkjent_belop: belop,
  });
  const godta = (navn: string): Handling => ({
    handling: 'aksept',
    sak: 'KOE-2',
    spor: 'vederlag',
    svar: navn,
  });
  const toPoster = [
    endringsordren(1, [], { poster: [vederlagspost('V1', 180_000), vederlagspost('V2', 50_000)] }),
    bestridelsen(2, 1, ['V1', 'V2']),
  ];
  /** KOE-2 krever bare noe for V1. */
  const bareV1 = [...toPoster, krav([mot('V1', 300_000)])];
  const utenV2 = trekketAvBestridelsen(2, ['V2']);

  it('TB-02 og TB-03: bestridelsen av V2 trekkes alene, eller i samme brev som kravet', async () => {
    expect(await bestrider([...bareV1, utenV2], 'KOE-2')).toEqual(['V1']);
    const begge = { ...trekket(2, 'vederlag'), trekker_bestridelsen: ['V2'] };
    expect(await bestrider([...bareV1, begge], 'KOE-2')).toEqual([]);
  });

  it('TB-01 og TB-04: et trekk av kravet lar V2 være bestridt, og et nytt krav gjør V1 bestridt igjen', async () => {
    const trukket = [...bareV1, trekket(2, 'vederlag')];
    expect(await bestrider(trukket, 'KOE-2')).toEqual(['V2']);
    const igjen = krav([mot('V1', 300_000)], 'K2-v2');
    expect(await bestrider([...trukket, igjen], 'KOE-2')).toEqual(['V1', 'V2']);
  });

  it('TB-05 og TB-06: totalentreprenøren kan kreve noe for V2 igjen, hvis ikke KOE-3 har bestridt den', async () => {
    const angrer = krav([mot('V1', 300_000, { post: 'P1' }), mot('V2', 80_000)], 'K2-v2');
    const steg = [...bareV1, utenV2];
    expect(await bestrider([...steg, angrer], 'KOE-2')).toEqual(['V1', 'V2']);
    const iKoe3 = await medGodtatt(steg, bestridelsen(3, 1, ['V2']));
    expect(await regelen(iKoe3, angrer)).toBe('UTSAGNET_ER_BESTRIDT');
    expect(await bestrider(iKoe3, 'KOE-3')).toEqual(['V2']);
  });

  it('TB-07: endringsordren trenger ikke å erstatte V2 når bestridelsen er trukket', async () => {
    const trukket = [...bareV1, trekket(2, 'vederlag')];
    const eo2 = endringsordren(2, ['KOE-2'], {});
    expect(await regelen(trukket, eo2)).toBe('BESTRIDT_UTEN_ERSTATNING');
    expect(await regelen([...trukket, utenV2], eo2)).toBeNull();
  });

  it('TB-08 og TB-13: KOE-3 kan bestride V2 først når KOE-2 har trukket bestridelsen', async () => {
    const trukket = [...bareV1, trekket(2, 'vederlag')];
    const iKoe3 = bestridelsen(3, 1, ['V2']);
    expect(await regelen(trukket, iKoe3)).toBe('UTSAGNET_ER_BESTRIDT');
    expect(await regelen([...trukket, utenV2], iKoe3)).toBeNull();
    // TB-13: KOE-3 må trekke bestridelsen før KOE-2 kan kreve noe for V2.
    const igjen = krav([mot('V2', 90_000)], 'K2-v2');
    const steg = [...trukket, utenV2, iKoe3];
    expect(await regelen(steg, igjen)).toBe('UTSAGNET_ER_BESTRIDT');
    expect(await regelen([...steg, trekketAvBestridelsen(3, ['V2'])], igjen)).toBeNull();
  });

  it('TB-13: et senere svar i KOE-2 kan godtas når KOE-3 har trukket bestridelsen av V2 (EO-U92)', async () => {
    const steg = [
      ...toPoster,
      krav([mot('V2', 90_000)]),
      svar('S2', [{ post: 'P1', vurdering: 'avslaatt' }], [forholdet]),
      godta('S2-v'),
      bestridelsen(3, 1, ['V2']),
      {
        handling: 'revisjon',
        sak: 'KOE-2',
        spor: 'vederlag',
        navn: 'S3-v',
        erstatter: 'S2-v',
        vurdering: 'delvis',
        godkjent_belop: 70_000,
      } as Handling,
    ];
    expect(await regelen(steg, godta('S3-v'))).toBe('UTSAGNET_ER_BESTRIDT');
    expect(await regelen([...steg, trekketAvBestridelsen(3, ['V2'])], godta('S3-v'))).toBeNull();
  });

  it('M2: svaret på kravet for V1 kan godtas etter at bestridelsen av V2 er trukket', async () => {
    const steg = [...bareV1, svar('S2', [godkjenner('P1', 240_000)], [forholdet]), utenV2];
    expect(await regelen(steg, godta('S2-v'))).toBeNull();
    expect(await bestrider([...steg, godta('S2-v')], 'KOE-2')).toEqual(['V1']);
  });

  it('M5: bare kravet for V1 trekkes, og V2 må behandles i den nye endringsordren', async () => {
    const steg = [...bareV1, trekket(2, 'vederlag')];
    const eo2 = (erstatter: string[]) =>
      endringsordren(2, ['KOE-2'], { poster: [{ ...vederlagspost('V3', 60_000), erstatter }] });
    expect(await regelen(steg, eo2(['V2']))).toBeNull();
    expect(await regelen(steg, eo2(['V1', 'V2']))).toBe('ERSTATTER_IKKE_BESTRIDT');
  });

  describe('KOE-2 krever noe for V1 og V2', () => {
    const begge = [...toPoster, krav([mot('V1', 300_000), mot('V2', 80_000)])];
    const utenKravetForV2 = krav([mot('V1', 300_000, { post: 'P1' })], 'K2-v2', {
      trekker: ['P2'],
      trekker_bestridelsen: ['V2'],
    });
    const svart = svar(
      'S2',
      [godkjenner('P1', 240_000), { ...godkjenner('P2', 20_000) }],
      [forholdet]
    );

    it('TB-14: kravet for V2 trekkes i samme brev som bestridelsen', async () => {
      expect(await bestrider([...begge, utenKravetForV2], 'KOE-2')).toEqual(['V1']);
      expect(await avvisningen(begge, utenV2)).toEqual({
        regel: 'KRAVET_GJELDER_POSTEN',
        melding:
          'Post V2 i endringsordre EO-1 er fortsatt med i kravet om vederlagsjustering. Trekk også denne delen av kravet i det samme brevet.',
      });
      const medV2 = {
        ...utenKravetForV2,
        kravposter: [mot('V1', 300_000, { post: 'P1' }), mot('V2', 80_000, { post: 'P2' })],
        trekker: [],
      };
      expect(await regelen(begge, medV2)).toBe('KRAVET_GJELDER_POSTEN');
    });

    it('TB-17: byggherren må svare på nytt, og det gamle svaret kan ikke godtas', async () => {
      const steg = [...begge, svart, utenKravetForV2];
      expect(await regelen(steg, godta('S2-v'))).not.toBeNull();
      const u = await utledningen(await kjoert(steg), 'KOE-2');
      expect(u.spor.vederlag.gjeldendeSvar).toBeNull();
      expect(u.spor.vederlag.sisteSvar).not.toBeNull();
      expect(enighetsveien(u, 'vederlag', () => null)).toMatchObject({
        art: 'nytt_svar',
        grunn: 'sperret',
      });
    });

    it('M4: bare det nye svaret kan godtas', async () => {
      const nytt = svar('S3', [godkjenner('P1', 200_000)], []);
      const steg = [...begge, svart, utenKravetForV2, nytt];
      expect(await regelen(steg, godta('S2-v'))).not.toBeNull();
      expect(await regelen(steg, godta('S3-v'))).toBeNull();
      expect(await bestrider([...steg, godta('S3-v')], 'KOE-2')).toEqual(['V1']);
    });

    it('brevet sier at kravposten og bestridelsen trekkes', async () => {
      expect(await brevet([...begge, utenKravetForV2])).toMatchInlineSnapshot(`
        "1 Forholdet

        Påberopt i Brev 1 av 20. september 2026

        Forholdet Endringsordre (NS 8407 punkt 31.3)
        2 Vederlagsjustering

        Totalentreprenøren krever justering av vederlaget. Kravet erstatter totalentreprenørens krav i brev 2 av 20. september 2026.

        Nr.	Kravpost	Oppgjør	Krevd
        P1	Kravposten i bevis-saken	Spesifisert tilbud punkt 34.2.1	300 000 kr

        Gjelder V1 i endringsordre EO-1

        Med kravet blir V1 i endringsordre EO-1 300 000 kr. Det er 120 000 kr mer enn før.
        Totalentreprenøren trekker kravet i P2 Kravposten i bevis-saken, fremsatt i brev 2 av 20. september 2026.
        3 Ikke lenger bestridt

        Totalentreprenøren trekker bestridelsen av post V2 i endringsordre EO-1. Posten står som i endringsordren."
      `);
    });
  });

  it('TB-12 og M3: bestridelsen av et avslag trekkes, og avslaget står', async () => {
    const avslag = [
      endringsordren(1, [], { poster: [vederlagspost('V1', 180_000)] }),
      {
        handling: 'krav',
        sak: 'KOE-4',
        spor: 'forhold',
        navn: 'K4-g',
        underkategori: 'irregulaer_endring',
      } as Handling,
      { ...krav([{ belop: 90_000 }], 'K4-v'), sak: 'KOE-4' },
      endringsordren(2, ['KOE-4'], {
        poster: [vederlagspost('V9', 20_000)],
        avslag: [{ gjelder: 'K4-v#P1', navn: 'A1' }],
      }),
      bestridelsen(2, 2, ['V9', 'A1']),
    ];
    const steg = [...avslag, krav([mot('V9', 30_000)]), trekketAvBestridelsen(2, ['A1'])];
    expect(await bestrider(steg, 'KOE-2')).toEqual(['V9']);
    expect(await brevet(steg)).toMatchInlineSnapshot(
      `"Totalentreprenøren trekker bestridelsen av avslaget på kravposten «P1» i sak KOE-4 («Saken KOE-4») i endringsordre EO-2. Avslaget står."`
    );
  });

  it('KOE-2 regnes ikke blant sakene som bestrider når bestridelsen er trukket (EO-U59 regel 3)', async () => {
    const bestridende = async (steg: Handling[]) => {
      const k = await kjoert(steg);
      const saker = await Promise.all(
        ['EO-1', 'KOE-2'].map(async (kode) => ({
          sakId: kode,
          lest: lesJournal(await k.sak(kode).journal(), KJERNE.leserformat),
          u: await utledningen(k, kode),
        }))
      );
      return telling(saker).uenigheten.bestrider;
    };
    expect(await bestridende(bareV1)).toBe(1);
    const begge = { ...trekket(2, 'vederlag'), trekker_bestridelsen: ['V2'] };
    expect(await bestridende([...bareV1, begge])).toBe(0);
  });

  it('bestridelsen av et avslag kan ikke trekkes så lenge det kreves noe for den samme posten', async () => {
    const steg = [
      endringsordren(1, [], { poster: [vederlagspost('V1', 180_000)] }),
      bestridelsen(2, 1, ['V1']),
      krav([mot('V1', 200_000), mot('V1', 100_000)]),
      endringsordren(2, ['KOE-2'], {
        avslag: [
          { gjelder: 'K2-v#P1', navn: 'A1' },
          { gjelder: 'K2-v#P2', navn: 'A2' },
        ],
      }),
      bestridelsen(3, 2, ['A1', 'A2']),
      { ...krav([mot('A1', 200_000)], 'K3-v'), sak: 'KOE-3' },
    ];
    expect(await regelen(steg, trekketAvBestridelsen(3, ['A2']))).toBe('KRAVET_GJELDER_POSTEN');
    const hele = { ...trekket(3, 'vederlag'), trekker_bestridelsen: ['A2'] };
    expect(await bestrider([...steg, hele], 'KOE-3')).toEqual([]);
  });

  it('bare det som er bestridt i saken, kan trekkes', async () => {
    expect(await regelen([...bareV1, utenV2], utenV2)).toBe('UTSAGNET_ER_IKKE_BESTRIDT');
    expect(await regelen([...bareV1, trekket(2, 'forhold')], utenV2)).toBe('SAK_AVSLUTTET');
    expect(await regelen(bareV1, { ...trekket(2, 'forhold'), trekker_bestridelsen: ['V2'] })).toBe(
      'UGYLDIG_FORM'
    );
  });

  it('brevet og tittelen når bare bestridelsen trekkes', async () => {
    expect(await brevet([...bareV1, utenV2])).toMatchInlineSnapshot(
      `"Totalentreprenøren trekker bestridelsen av post V2 i endringsordre EO-1. Posten står som i endringsordren."`
    );
    expect(await tittelen([...bareV1, utenV2])).toBe('Trekk av bestridelsen i sak KOE-2');
    const begge = { ...trekket(2, 'vederlag'), trekker_bestridelsen: ['V2'] };
    expect(await brevet([...bareV1, begge])).toMatchInlineSnapshot(`
      "Totalentreprenøren trekker kravet om justering av vederlaget i sak KOE-2 («Saken KOE-2»), fremsatt i brev K201-KOE-002-02 av 20. september 2026 (300 000 kr eks. mva. i P1).
      Totalentreprenøren trekker bestridelsen av post V2 i endringsordre EO-1. Posten står som i endringsordren."
    `);
    expect(
      await brevet([...toPoster, trekketAvBestridelsen(2, ['V1', 'V2'])])
    ).toMatchInlineSnapshot(
      `"Totalentreprenøren trekker bestridelsen av post V1 og post V2 i endringsordre EO-1. Postene står som i endringsordren."`
    );
  });
});

describe('fristen', () => {
  const overtakelse = 'Overtakelse';

  describe('F1 og F2 gjelder den samme fristen', () => {
    /** F1 er `f1` dager og F2 `f2`, og KOE-2 krever `krevd` samlet. */
    const samlet = (f1: number, f2: number, krevd: number): Handling[] => [
      endringsordren(1, [], { poster: [fristpost('F1', 1, f1), fristpost('F2', 1, f2)] }),
      bestridelsen(2, 1, ['F1', 'F2']),
      fristkravet(2, [krevd]),
    ];
    const bareF1 = (dager: number, mer: Data = {}) =>
      fristkravet(2, [dager], 'K2-f2', {
        bestrider: ['F1'],
        trekker_bestridelsen: ['F2'],
        ...mer,
      });
    const svaretPaaNytt = (dager: number): Handling => ({
      handling: 'brev',
      sak: 'KOE-2',
      navn: 'S3',
      svar: [{ ...(svaret(2, [dager]).svar as Data[])[1], navn: 'S3-f' }],
    });
    /** Summen av dagene fullmakten regner med for fristen. */
    async function dagene(steg: Handling[], koder = ['EO-1', 'KOE-2']) {
      const k = await kjoert(steg);
      const saker = await Promise.all(
        koder.map(async (sakId) => ({ sakId, u: await utledningen(k, sakId) }))
      );
      return forlengelseneISakene(saker).forFullmakten.reduce((sum, f) => sum + f.dager, 0);
    }

    it.each([
      ['TB-15', 10, 5, 20, 15, 20],
      ['TB-16', 10, 5, 20, 12, 17],
      ['M1', 8, 7, 24, 15, 22],
    ])(
      '%s: kravet for F1 alene, godkjent, og dagene i F2 blir til sammen riktig antall dager',
      async (_, f1, f2, krevd, ny, sum) => {
        const trukket = await medGodtatt(samlet(f1, f2, krevd), bareF1(ny));
        expect(await bestrider(trukket, 'KOE-2')).toEqual(['F1']);
        expect(await dagene([...trukket, svaret(2, [ny])])).toBe(sum);
      }
    );

    it('TB-18: det samme antallet må besvares på nytt', async () => {
      const steg = await medGodtatt([...samlet(10, 5, 20), svaret(2, [18])], bareF1(18));
      expect(await bestrider(steg, 'KOE-2')).toEqual(['F1']);
      const u = await utledningen(await kjoert(steg), 'KOE-2');
      expect(u.spor.frist.gjeldendeSvar).toBeNull();
      expect(u.spor.frist.sisteSvar).not.toBeNull();
      expect(await regelen(steg, aksepten(2, 'S2-f'))).not.toBeNull();
      expect(enighetsveien(u, 'frist', () => null)).toMatchObject({ grunn: 'sperret' });
      const svart = [...steg, svaretPaaNytt(18)];
      expect(await dagene(svart)).toBe(23);
      expect(await bestrider(svart, 'KOE-2')).toEqual(['F1']);
    });

    it('godtas avslaget på kravet for F1, er ingen av postene bestridt', async () => {
      const trukket = await medGodtatt(samlet(10, 5, 20), bareF1(15));
      const steg = [...trukket, svaret(2, [0]), aksepten(2, 'S2-f')];
      expect(await bestrider(steg, 'KOE-2')).toEqual([]);
      expect(await dagene(steg)).toBe(15);
    });

    it('endringsordren erstatter bare F1, og dagene i F2 står', async () => {
      const steg = await medGodtatt(samlet(10, 5, 20), bareF1(15));
      const eo2 = (erstatter?: string[]) =>
        endringsordren(2, ['KOE-2'], {
          poster: [{ ...fristpost('F3', 1, 15, ['K2-f2']), ...(erstatter && { erstatter }) }],
        });
      expect(await regelen(steg, eo2())).toBeNull();
      expect(await regelen(steg, eo2(['F1', 'F2']))).toBe('ERSTATTER_IKKE_BESTRIDT');
      expect(await dagene([...steg, eo2()], ['EO-1', 'EO-2', 'KOE-2'])).toBe(20);
    });

    it('M6: kravet sier hvilke poster det gjelder når F2 ikke lenger er bestridt', async () => {
      const steg = await medGodtatt(samlet(8, 7, 24), bareF1(15));
      const nytt = (gjelder?: string[]) =>
        fristkravet(2, [16], 'K2-f3', gjelder ? { bestrider: gjelder } : {});
      expect(await regelen(steg, nytt())).toBe('FRISTKRAVET_ER_UKLART');
      expect(await bestrider([...steg, nytt(['F1'])], 'KOE-2')).toEqual(['F1']);
      expect(await bestrider([...steg, nytt(['F1', 'F2'])], 'KOE-2')).toEqual(['F1', 'F2']);
      const iKoe3 = await medGodtatt(steg, bestridelsen(3, 1, ['F2']));
      expect(await regelen(iKoe3, nytt(['F1']))).toBeNull();
      expect(await regelen(iKoe3, nytt(['F1', 'F2']))).toBe('UTSAGNET_ER_BESTRIDT');
      const trukketIKoe3 = [...iKoe3, trekketAvBestridelsen(3, ['F2'])];
      expect(await regelen(trukketIKoe3, nytt(['F1', 'F2']))).toBeNull();
      expect(await bestrider([...trukketIKoe3, nytt(['F1', 'F2'])], 'KOE-2')).toEqual(['F1', 'F2']);
    });

    it('kravet for F1 må oppgis i samme brev som bestridelsen av F2 trekkes', async () => {
      const steg = samlet(10, 5, 20);
      expect(await regelen(steg, trekketAvBestridelsen(2, ['F2']))).toBe('KRAVET_GJELDER_POSTEN');
      expect(await regelen(steg, bareF1(15, { bestrider: undefined }))).toBe(
        'FRISTKRAVET_ER_UKLART'
      );
      expect(await regelen(steg, bareF1(16, { bestrider: ['F1', 'F2'] }))).toBe(
        'KRAVET_GJELDER_POSTEN'
      );
      expect(await regelen(steg, bareF1(15, { bestrider: ['F9'] }))).toBe(
        'FRISTKRAVET_UTEN_UTSAGN'
      );
    });

    it('dagene F1 alt har, og 0 dager, er ikke et krav (EO-U97, #3303)', async () => {
      const steg = samlet(10, 5, 20);
      expect(await regelen(steg, bareF1(10))).toBe('FRISTEN_ER_IKKE_TRUKKET');
      expect(await regelen(steg, bareF1(0))).toBe('UGYLDIG_FORM');
      const hele = { ...trekket(2), trekker_bestridelsen: ['F2'] };
      expect(await bestrider([...steg, hele], 'KOE-2')).toEqual([]);
    });

    it('brevet sier hvilken post kravet gjelder, og at dagene i F2 kommer i tillegg', async () => {
      expect(await brevet(await medGodtatt(samlet(10, 5, 20), bareF1(15)))).toMatchInlineSnapshot(`
        "1 Forholdet

        Påberopt i Brev 1 av 20. september 2026

        Forholdet Endringsordre (NS 8407 punkt 31.3)
        2 Varsel om fristforlengelse

        Totalentreprenøren varslet krav om fristforlengelse i brev 2 av 20. september 2026 (punkt 33.4).
        3 Fristforlengelse

        Kravet erstatter totalentreprenørens krav i brev 2 av 20. september 2026.

        Totalentreprenøren krever følgende fristforlengelse (punkt 33.6.1).

        Frist	Krevd
        2 Overtakelse	15 dager

        Kravet gjelder post F1 i endringsordre EO-1. Totalentreprenøren trekker kravet for post F2. Dagene i post F2 kommer i tillegg.

        Med kravet blir fristforlengelsen i F1 i endringsordre EO-1 15 dager for frist 2 Overtakelse. Det er 5 dager mer enn før.

        Totalentreprenørens begrunnelse
        4 Ikke lenger bestridt

        Totalentreprenøren trekker bestridelsen av post F2 i endringsordre EO-1. Posten står som i endringsordren."
      `);
    });

    it('svaret og varselet om et lavere krav sier at dagene gjelder post F1', async () => {
      const trukket = await medGodtatt(samlet(10, 5, 20), bareF1(15));
      const sagt = JSON.stringify(
        (await (await kjoert([...trukket, svaret(2, [12])])).sak('KOE-2').journal()).at(-1)!.data
      ).replaceAll('\u00a0', ' ');
      expect(sagt).toContain(
        'Med byggherrens svar blir fristforlengelsen i F1 i endringsordre EO-1 12 dager for frist 2 Overtakelse. Det er 2 dager mer enn før.'
      );
      expect(await avvisningen(samlet(10, 5, 20), bareF1(8))).toEqual({
        regel: 'KRAVET_ER_LAVERE',
        melding:
          'Med kravet blir fristforlengelsen i F1 i endringsordre EO-1 8 dager for frist 2 Overtakelse. Det er 2 dager mindre enn før. Rett kravet, eller bekreft at det skal være lavere.',
      });
    });

    it('kravet for F2 trekkes også når brevet ikke nevner bestridelsen, og brevet sier det', async () => {
      const ny = fristkravet(2, [15], 'K2-f2', { bestrider: ['F1'] });
      const steg = await medGodtatt(samlet(10, 5, 20), ny);
      expect(await bestrider(steg, 'KOE-2')).toEqual(['F1']);
      expect(await brevet(steg)).toContain(
        'Kravet gjelder post F1 i endringsordre EO-1. Totalentreprenøren trekker kravet for post F2. Dagene i post F2 kommer i tillegg.'
      );
    });
  });

  describe('F1 og F2 gjelder hver sin frist', () => {
    const krevd = (dager: number[]): Handling[] => [
      endringsordren(1, [], { poster: [fristpost('F1', 1, 10), fristpost('F2', 2, 5)] }),
      bestridelsen(2, 1, ['F1', 'F2']),
      fristkravet(2, dager),
    ];
    const avslaatt = [...krevd([10, 12]), svaret(2, [0, 0])];
    const godtattMedF1 = { ...aksepten(2, 'S2-f'), trekker_bestridelsen: ['F1'] };

    it('TB-20: bestridelsen av F1 trekkes når avslaget godtas', async () => {
      expect(await bestrider([...avslaatt, aksepten(2, 'S2-f')], 'KOE-2')).toEqual(['F1']);
      expect(await bestrider([...avslaatt, godtattMedF1], 'KOE-2')).toEqual([]);
      expect(await brevet([...avslaatt, godtattMedF1])).toMatchInlineSnapshot(`
        "Totalentreprenøren godtar byggherrens svar på kravet om fristforlengelse i brev K201-KOE-002-03 av 20. september 2026.
        Totalentreprenøren trekker bestridelsen av post F1 i endringsordre EO-1. Posten står som i endringsordren."
      `);
    });

    it('TB-21: KOE-3 kan bestride F1 når KOE-2 har trukket bestridelsen', async () => {
      const steg = [...avslaatt, aksepten(2, 'S2-f')];
      expect(await regelen(steg, bestridelsen(3, 1, ['F1']))).toBe('UTSAGNET_ER_BESTRIDT');
      const trukket = [...steg, trekketAvBestridelsen(2, ['F1'])];
      expect(await regelen(trukket, bestridelsen(3, 1, ['F1']))).toBeNull();
    });

    it('et svar som endrer F1, kan ikke godtas i samme brev som bestridelsen av F1 trekkes', async () => {
      const endret = [...krevd([10, 12]), svaret(2, [3, 0])];
      expect(await regelen(endret, godtattMedF1)).toBe('KRAVET_GJELDER_POSTEN');
      expect(await regelen(endret, trekketAvBestridelsen(2, ['F1']))).toBe('KRAVET_GJELDER_POSTEN');
    });

    it('kravet om F1 trekkes med bestridelsen, og kravet om F2 fortsetter', async () => {
      const ny = fristkravet(2, [], 'K2-f2', {
        frister: [{ frist_id: 2, dager: 12 }],
        trekker: [overtakelse],
        trekker_bestridelsen: ['F1'],
      });
      expect(await bestrider([...krevd([20, 12]), ny], 'KOE-2')).toEqual(['F2']);
      // Et senere krav om bare F2 tar ikke F1 med igjen.
      const senere = fristkravet(2, [], 'K2-f3', { frister: [{ frist_id: 2, dager: 13 }] });
      expect(await bestrider([...krevd([20, 12]), ny, senere], 'KOE-2')).toEqual(['F2']);
      expect(await brevet([...krevd([20, 12]), ny])).toMatchInlineSnapshot(`
        "1 Forholdet

        Påberopt i Brev 1 av 20. september 2026

        Forholdet Endringsordre (NS 8407 punkt 31.3)
        2 Varsel om fristforlengelse

        Totalentreprenøren varslet krav om fristforlengelse i brev 2 av 20. september 2026 (punkt 33.4).
        3 Fristforlengelse

        Kravet erstatter totalentreprenørens krav i brev 2 av 20. september 2026.

        Totalentreprenøren krever følgende fristforlengelse (punkt 33.6.1).

        Frist	Krevd
        3 Mekanisk ferdigstillelse	12 dager

        Frist 2 Overtakelse: Totalentreprenøren trekker kravet om forlengelse av fristen, fremsatt i brev 2 av 20. september 2026. Trekket endrer ikke fristforlengelsen i endringsordren.

        Med kravet blir fristforlengelsen 12 dager for frist 3 Mekanisk ferdigstillelse. Det er 7 dager mer enn før.

        Totalentreprenørens begrunnelse
        4 Ikke lenger bestridt

        Totalentreprenøren trekker bestridelsen av post F1 i endringsordre EO-1. Posten står som i endringsordren."
      `);
    });

    it('en frist bare en annen post har, regnes ikke med i kravet for F2', async () => {
      const ny = (mer: Data) => fristkravet(2, [10, 12], 'K2-f2', mer);
      const steg = krevd([20, 12]);
      expect(await avvisningen(steg, ny({ bestrider: ['F2'] }))).toEqual({
        regel: 'FRISTKRAVET_UTEN_UTSAGN',
        melding:
          'Kravet gjelder frist 2 Overtakelse. Fristen står i en annen post enn dem kravet gjelder. Oppgi også den posten, eller ta fristen ut av kravet.',
      });
      expect(await regelen(steg, ny({ bestrider: ['F1', 'F2'] }))).not.toBe(
        'FRISTKRAVET_UTEN_UTSAGN'
      );
    });

    it('brevet sier at kravet for et avslag uten en post bak er trukket (EO-U96)', async () => {
      const steg: Handling[] = [
        {
          handling: 'krav',
          sak: 'KOE-4',
          spor: 'forhold',
          navn: 'K4-g',
          underkategori: 'irregulaer_endring',
        },
        fristkravet(4, [9]),
        endringsordren(1, ['KOE-4'], {
          poster: [fristpost('F1', 1, 5)],
          avslag: [{ gjelder: 'K4-f', navn: 'A1' }],
        }),
        bestridelsen(2, 1, ['F1', 'A1']),
        fristkravet(2, [14]),
      ];
      const ny = await medGodtatt(steg, fristkravet(2, [12], 'K2-f2', { bestrider: ['F1'] }));
      expect(await bestrider(ny, 'KOE-2')).toEqual(['F1']);
      expect(await brevet(ny)).toContain(
        'Kravet gjelder post F1 i endringsordre EO-1. Totalentreprenøren trekker kravet for avslaget på kravet om fristforlengelse i sak KOE-4'
      );
    });
  });

  describe('en frist er ikke krevd når bestridelsen av det den gjaldt, er trukket', () => {
    /** F1 gjelder frist 1 og F2 frist 2, og kravet lar F1 stå på 10 dager. */
    const krevd: Handling[] = [
      endringsordren(1, [], { poster: [fristpost('F1', 1, 10), fristpost('F2', 2, 5)] }),
      bestridelsen(2, 1, ['F1', 'F2']),
      fristkravet(2, [10, 12]),
    ];
    const utenF1 = trekketAvBestridelsen(2, ['F1']);
    const fristene = (...dager: [number, number][]) =>
      dager.map(([fristId, antall]) => ({ frist_id: fristId, dager: antall }));
    const endringen = (navn: string, dager: [number, number][], mer: Data = {}) => ({
      ...fristpost(navn, 1, 1, ['K2-f']),
      frister: fristene(...dager),
      ...mer,
    });
    /** Dagene fullmakten regner med, per frist. */
    async function perFrist(steg: readonly Handling[], koder = ['EO-1', 'KOE-2']) {
      const k = await kjoert(steg);
      const saker = await Promise.all(
        koder.map(async (sakId) => ({ sakId, u: await utledningen(k, sakId) }))
      );
      const sum: Record<number, number> = {};
      for (const f of forlengelseneISakene(saker).forFullmakten)
        sum[f.fristId] = (sum[f.fristId] ?? 0) + f.dager;
      return sum;
    }
    const gjengir = async (steg: readonly Handling[], eo: string) => {
      const journal = await (await kjoert(steg)).sak(eo).journal();
      const postene = journal
        .flatMap((r) => (r.data.utsagn ?? []) as Data[])
        .filter((x) => x.art === 'post');
      return postene.map((p) => p.gjengir !== undefined);
    };

    it('byggherren kan ikke endre F1 i svaret', async () => {
      const steg = await medGodtatt(krevd, utenF1);
      expect(await regelen(steg, svaret(2, [3, 12]))).toBe('FRISTEN_ER_IKKE_KREVD');
      const [forhold, frist] = svaret(2, [0, 12]).svar as [Data, Data];
      const blirNull = [{ dager: 0, blir_null: true }, { dager: 12 }];
      expect(
        await regelen(steg, {
          ...svaret(2, [0, 12]),
          svar: [forhold, { ...frist, frister: blirNull }],
        })
      ).toBe('FRISTEN_ER_IKKE_KREVD');
      for (const dager of [
        [10, 12],
        [0, 12],
      ]) {
        const svart = await medGodtatt(steg, svaret(2, dager));
        expect(await perFrist(svart)).toEqual({ 1: 10, 2: 12 });
        expect(await bestrider(svart, 'KOE-2')).toEqual(['F2']);
      }
    });

    it('F1 er ikke med i enigheten neste endringsordre gjengir', async () => {
      const steg = [...krevd, utenF1, svaret(2, [10, 12])];
      const bareF2 = await medGodtatt(
        steg,
        endringsordren(2, ['KOE-2'], { poster: [endringen('F3', [[2, 12]])] })
      );
      expect(await gjengir(bareF2, 'EO-2')).toEqual([true]);
      expect(await perFrist(bareF2, ['EO-1', 'EO-2', 'KOE-2'])).toEqual({ 1: 10, 2: 12 });
      const begge = endringsordren(2, ['KOE-2'], {
        poster: [
          endringen('F3', [
            [1, 10],
            [2, 12],
          ]),
        ],
      });
      expect(await gjengir(await medGodtatt(steg, begge), 'EO-2')).toEqual([false]);
    });

    it('en post som også erstatter F2, gjengir ikke enigheten om F1', async () => {
      const steg = [
        endringsordren(1, [], { poster: [fristpost('F1', 1, 10), fristpost('F2', 1, 5)] }),
        bestridelsen(2, 1, ['F1', 'F2']),
        fristkravet(2, [15], 'K2-f', { bestrider: ['F1'] }),
        svaret(2, [15]),
      ];
      const eo2 = (erstatter: string[]) =>
        endringsordren(2, ['KOE-2'], {
          poster: [
            endringen('F3', [[1, 15]], { erstatter }),
            ...(erstatter.includes('F2') ? [] : [{ ...fristpost('F4', 1, 5), erstatter: ['F2'] }]),
          ],
        });
      expect(await gjengir(await medGodtatt(steg, eo2(['F1', 'F2'])), 'EO-2')).toEqual([false]);
      const hverFor = await medGodtatt(steg, eo2(['F1']));
      expect((await gjengir(hverFor, 'EO-2'))[0]).toBe(true);
      expect(await perFrist(hverFor, ['EO-1', 'EO-2', 'KOE-2'])).toEqual({ 1: 20 });
    });

    it('F1 er gjort opp av en ny endringsordre i en annen sak', async () => {
      const steg = [
        ...krevd,
        utenF1,
        bestridelsen(3, 1, ['F1']),
        fristkravet(3, [18]),
        endringsordren(2, ['KOE-3'], { poster: [fristpost('F3', 1, 18, ['K3-f'])] }),
      ];
      const svart = await medGodtatt(steg, svaret(2, [10, 12]));
      expect(await perFrist(svart, ['EO-1', 'EO-2', 'KOE-2', 'KOE-3'])).toEqual({ 1: 18, 2: 12 });
      expect(await regelen(steg, svaret(2, [3, 12]))).toBe('FRISTEN_ER_IKKE_KREVD');
    });

    it('kravet må sendes på nytt når F1 og F2 har dager for den samme fristen', async () => {
      const steg = [
        endringsordren(1, [], {
          poster: [
            fristpost('F1', 1, 10),
            { ...fristpost('F2', 1, 5), frister: fristene([1, 5], [2, 7]) },
          ],
        }),
        bestridelsen(2, 1, ['F1', 'F2']),
        fristkravet(2, [15, 12]),
      ];
      expect(await regelen(steg, utenF1)).toBe('FRISTKRAVET_ER_UKLART');
      const ny = await medGodtatt(
        steg,
        fristkravet(2, [8, 12], 'K2-f2', { bestrider: ['F2'], trekker_bestridelsen: ['F1'] })
      );
      const svart = await medGodtatt(ny, svaret(2, [7, 12]));
      expect(await perFrist(svart)).toEqual({ 1: 17, 2: 12 });
      expect(await bestrider([...svart, aksepten(2, 'S2-f')], 'KOE-2')).toEqual(['F2']);
    });

    it('en frist ingen av postene har, er fortsatt krevd når F1 er ute av kravet', async () => {
      const ny3 = { nummer: '9', navn: 'Tett bygg', dager: 7 };
      const steg = [
        ...krevd.slice(0, 2),
        fristkravet(2, [], 'K2-f', { frister: [...fristene([1, 10], [2, 12]), ny3] }),
      ];
      expect(await regelen(steg, utenF1)).toBe('KRAVET_GJELDER_POSTEN');
      const ny = await medGodtatt(
        steg,
        fristkravet(2, [], 'K2-f2', {
          frister: [...fristene([2, 12]), ny3],
          trekker: [overtakelse],
          bestrider: ['F2'],
          trekker_bestridelsen: ['F1'],
        })
      );
      const svart = await medGodtatt(ny, svaret(2, [12, 6]));
      const u = await utledningen(await kjoert(svart), 'KOE-2');
      expect(fristeneSomErKrevd(u, u.spor.frist.gjeldendeKrav!).map((f) => f.navn)).toContain(
        'Tett bygg'
      );
      expect(await perFrist(svart)).toEqual({ 1: 10, 2: 12 });
    });

    it('F1 er krevd igjen når totalentreprenøren krever noe for den', async () => {
      const steg = await medGodtatt([...krevd, utenF1], fristkravet(2, [15, 12], 'K2-f2'));
      expect(await bestrider(steg, 'KOE-2')).toEqual(['F1', 'F2']);
      const svart = await medGodtatt(steg, svaret(2, [14, 12]));
      expect(await perFrist(svart)).toEqual({ 1: 14, 2: 12 });
    });

    it('TB-20: bestridelsen trekkes i samme brev som avslaget godtas, og byggherren svarer på nytt', async () => {
      const steg = await medGodtatt([...krevd, svaret(2, [0, 0])], {
        ...aksepten(2, 'S2-f'),
        trekker_bestridelsen: ['F1'],
      });
      expect(await regelen(steg, nyttSvar(2, [3, 12], 'S3-f', 'S2-f'))).toBe(
        'FRISTEN_ER_IKKE_KREVD'
      );
      const svart = await medGodtatt(steg, nyttSvar(2, [10, 12], 'S3-f', 'S2-f'));
      expect(await perFrist(svart)).toEqual({ 1: 10, 2: 12 });
      expect(await bestrider([...svart, aksepten(2, 'S3-f')], 'KOE-2')).toEqual(['F2']);
    });

    it('F1 er ute av det saken bestrider når fullmakten regnes', async () => {
      const k = await kjoert(await medGodtatt(krevd, utenF1));
      const saker = await Promise.all(
        ['EO-1', 'KOE-2'].map(async (sakId) => ({ sakId, u: await utledningen(k, sakId) }))
      );
      const { forFullmakten, iEndringsordrene } = forlengelseneISakene(saker, 'KOE-2');
      expect(forFullmakten.map((f) => [f.fristId, f.dager])).toEqual([[1, 10]]);
      // Kravet sier fortsatt 10 dager for frist 1, så visningen av det legger dem ikke til.
      expect(iEndringsordrene.find((f) => f.fristId === 1)).toMatchObject({
        erstattesAv: ['KOE-2'],
        bestridtAv: [],
      });
    });

    it('EO-U92: er avslaget godtatt uten et trekk, kan byggherren svare på nytt om den samme fristen', async () => {
      const steg = [
        endringsordren(1, [], { poster: [fristpost('F1', 1, 10)] }),
        bestridelsen(2, 1, ['F1']),
        fristkravet(2, [20]),
        svaret(2, [0]),
        aksepten(2, 'S2-f'),
      ];
      const svart = await medGodtatt(steg, nyttSvar(2, [14], 'S3-f', 'S2-f'));
      expect(await perFrist([...svart, aksepten(2, 'S3-f')])).toEqual({ 1: 14 });
      const trukket = { ...aksepten(2, 'S2-f'), trekker_bestridelsen: ['F1'] };
      const utenF1Her = await medGodtatt(steg.slice(0, -1), trukket);
      expect(await regelen(utenF1Her, nyttSvar(2, [14], 'S3-f', 'S2-f'))).toBe(
        'FRISTEN_ER_IKKE_KREVD'
      );
    });

    it.each([
      ['i løsningen', {}],
      ['i et dokument lagt til i ettertid', { sendt: '2026-09-20' }],
    ])('et trekk står når et senere svar godtas %s', async (_, mer: Data) => {
      const steg = [
        ...krevd.slice(0, 2),
        fristkravet(2, [20, 12]),
        svaret(2, [0, 0]),
        { ...aksepten(2, 'S2-f'), trekker_bestridelsen: ['F1'] },
      ];
      const svart = await medGodtatt(steg, nyttSvar(2, [0, 11], 'S3-f', 'S2-f'));
      const godtatt = await medGodtatt(svart, { ...aksepten(2, 'S3-f'), ...mer });
      expect(await regelen(godtatt, nyttSvar(2, [14, 11], 'S4-f', 'S3-f'))).toBe(
        'FRISTEN_ER_IKKE_KREVD'
      );
      expect(await perFrist(godtatt)).toEqual({ 1: 10, 2: 11 });
    });

    it('byggherren kan ikke endre F1 i det subsidiære svaret, og dagene er ikke med i grunnlaget', async () => {
      const steg = [...krevd, utenF1];
      const forSent = (f1: number): Handling => {
        const [forhold, frist] = svaret(2, [f1, 12]).svar as [Data, Data];
        return {
          ...svaret(2, [f1, 12]),
          svar: [forhold, { ...frist, varsel_i_tide: false }],
        };
      };
      expect(await regelen(steg, forSent(7))).toBe('FRISTEN_ER_IKKE_KREVD');
      const k = await kjoert(await medGodtatt(steg, forSent(10)));
      const saker = await Promise.all(
        ['EO-1', 'KOE-2'].map(async (sakId) => ({ sakId, u: await utledningen(k, sakId) }))
      );
      const { ikkeTattMed } = forlengelseneISakene(saker);
      expect(ikkeTattMed.map((f) => [f.fristId, f.dager])).toEqual([[2, 12]]);
    });

    it('et svar i et dokument med en eldre dato endrer ikke F1', async () => {
      const steg = [...krevd, utenF1, svaret(2, [10, 12])];
      const medDokumentet = await medGodtatt(steg, {
        handling: 'brev',
        sak: 'KOE-2',
        navn: 'S0',
        svar: [{ ...(svaret(2, [3, 12]).svar as Data[])[1], navn: 'S0-f' }],
        sendt: '2026-09-20',
      });
      expect(await perFrist(medDokumentet)).toEqual({ 1: 10, 2: 12 });
      expect(await bestrider(medDokumentet, 'KOE-2')).toEqual(['F2']);
    });
  });
});
