/**
 * Radene og summene i rapporten for prosjektet (#3098, BF-53). Sakene er bevis-saker for
 * telleregelen og forløp i den samme formen, så hver rad leses av en journal kjernen har skrevet.
 */

import { describe, expect, it } from 'vitest';
import { rapporten, type Rapporten } from '../utledning/rapport.ts';
import { minnebane } from './bane.ts';
import { sakskodeFra } from './brukerforloep.ts';
import { kjoer, MAALMODELL, type Forloep, type Kjoering } from './kjoerer.ts';
import type { Handling } from './klient.ts';

const DATO = '2026-10-20';

/** Kjøringen av stegene, der hver sak har koden i `sak`, og KOE-17 er den første. */
async function kjoert(steg: readonly Handling[], til = steg.length): Promise<Kjoering> {
  const koder = new Set(steg.flatMap((h) => (typeof h.sak === 'string' ? [h.sak] : [])));
  koder.delete('KOE-17');
  const saker = [...koder].map((kode) => {
    const sakskode = sakskodeFra(kode);
    return minnebane({ sakstittel: `Saken ${kode}`, sakskode, tom: sakskode.kode === 'eo' });
  });
  const forloep: Forloep = {
    id: 'rapport',
    rader: [],
    start: null,
    steg: [...steg],
    kontroller: [],
  };
  return kjoer(forloep, minnebane({ sakstittel: 'Saken KOE-17' }), { saker, til });
}

/** Rapporten med koden i stedet for hver sak-ID og etiketten i stedet for hver annen ID. */
/** Rapporten etter stegene, eller etter steg `til`, når kjernen ikke forstår saken `ikkeForstaatt`. */
async function rapportFor(
  steg: readonly Handling[],
  til?: number,
  ikkeForstaatt?: string
): Promise<Rapporten> {
  const k = await kjoert(steg, til);
  const saker = (await k.sakene()).map((s) =>
    k.kodeFor(s.sakId) === ikkeForstaatt ? { ...s, u: { ...s.u, forstaatt: false } } : s
  );
  let tekst = JSON.stringify(k.navn.navngi(rapporten(saker, DATO)));
  for (const [kode, bane] of k.saker) tekst = tekst.replaceAll(bane.sakId, kode);
  return JSON.parse(tekst) as Rapporten;
}

const bevissaken = (id: string) => MAALMODELL.forlop.find((f) => f.id === id)!.steg;
const koen = (r: Rapporten, kode: string) => r.koene.find((x) => x.sak_id === kode)!;
const eoen = (r: Rapporten, kode: string) => r.endringsordrene.find((x) => x.sak_id === kode)!;
const gruppen = (r: Rapporten, navn: string) => r.gruppene.find((g) => g.gruppe === navn)!.summer;

const paaberopelsen = (
  kode: string,
  hovedkategori = 'endring',
  underkategori = 'irregulaer_endring'
): Handling => ({
  handling: 'krav',
  sak: kode,
  spor: 'forhold',
  navn: `${kode}-g`,
  hovedkategori,
  underkategori,
});
const vederlagskravet = (kode: string, kravposter: Record<string, unknown>[]): Handling => ({
  handling: 'krav',
  sak: kode,
  spor: 'vederlag',
  navn: `${kode}-v`,
  kravposter,
});
const fristkravet = (kode: string, dager: number): Handling => ({
  handling: 'krav',
  sak: kode,
  spor: 'frist',
  navn: `${kode}-f`,
  frister: [{ frist_id: 1, dager }],
});
const endringsordren = (
  kode: string,
  omfatter: string[],
  poster: Record<string, unknown>[],
  mer: Record<string, unknown> = {}
): Handling => ({
  handling: 'utstede_endringsordre',
  sak: kode,
  sakstittel: `Endringsordren ${kode}`,
  omfatter,
  beskrivelse: 'Endringen byggherren pålegger.',
  poster,
  ...mer,
});
const posten = (gjelder: string[], beloep: number, navn: string) => ({
  spor: 'vederlag',
  gjelder,
  oppgjoersform: 'tilbud',
  beloep,
  navn,
  ...(gjelder.length ? {} : { omtale: `Arbeidet i ${navn}.` }),
});
const svaret = (kode: string, svar: Record<string, unknown>[]): Handling => ({
  handling: 'brev',
  sak: kode,
  svar: svar.map((s, i) => ({ navn: `${kode}-s${i}`, ...s })),
});
const forholdet = (resultat: string, iTide?: boolean) => ({
  spor: 'forhold',
  resultat,
  ...(iTide === undefined ? {} : { varslet_i_tide: iTide }),
});

const INGENTING_I_DOKUMENT = { varsel: false, krav: false, svar: false };

describe('raden for en KOE', () => {
  it('kravet uten svar har datoen det ble sendt og dagene til datoen for rapporten (S-4 A, U-9)', async () => {
    const r = await rapportFor([
      paaberopelsen('KOE-17'),
      vederlagskravet('KOE-17', [{ belop: 180_000 }, { oppgjoersform: 'regningsarbeid' }]),
    ]);
    const rad = koen(r, 'KOE-17');
    expect(rad).toMatchObject({ gruppe: 'endring', underkategori: 'irregulaer_endring' });
    expect(rad.vederlag).toEqual({
      stilling: 'krevd',
      krav: { beloep: 180_000, antall_uten_fast_beloep: 1, uten_fast_beloep: ['regningsarbeid'] },
      svar: null,
      enigheter: [],
      uten_svar: { sendt: [{ dato: '2026-09-20', oppgitt_av: null }], dager: 30 },
      i_dokument: INGENTING_I_DOKUMENT,
    });
    expect(rad.forhold.uten_svar?.dager).toBe(30);
    expect(rad.frist).toEqual({
      stilling: 'ikke_krevd',
      krav: null,
      svar: null,
      enigheter: [],
      uten_svar: null,
      i_dokument: INGENTING_I_DOKUMENT,
    });
  });

  it('et krav uten fast beløp har ukjent beløp og ikke 0 (MM-U45 punkt 2, U-7)', async () => {
    const r = await rapportFor([
      paaberopelsen('KOE-17'),
      vederlagskravet('KOE-17', [{ oppgjoersform: 'enhetspriser' }]),
    ]);
    expect(koen(r, 'KOE-17').vederlag).toMatchObject({
      stilling: 'uten_beloep',
      krav: { beloep: null, uten_fast_beloep: ['enhetspriser'] },
    });
    expect(r.hele_prosjektet.krevd).toMatchObject({ sum: 0, krav: 0, uten_beloep: 1 });
  });

  it('svaret har det prinsipale og det subsidiære standpunktet i vederlaget og fristen (A-3, U-7)', async () => {
    const r = await rapportFor([
      paaberopelsen('KOE-17', 'svikt', 'prosjektering'),
      vederlagskravet('KOE-17', [{ belop: 180_000 }]),
      fristkravet('KOE-17', 10),
      svaret('KOE-17', [
        forholdet('godkjent'),
        { spor: 'vederlag', varslet_i_tide: false, vurdering: 'delvis', godkjent_belop: 120_000 },
        {
          spor: 'frist',
          varsel_i_tide: true,
          spesifisering_i_tide: true,
          hindring: true,
          dager: 6,
        },
      ]),
    ]);
    const rad = koen(r, 'KOE-17');
    expect(rad.forhold.svar).toEqual({ resultat: 'godkjent', subsidiaert: false });
    expect(rad.vederlag.svar).toEqual({
      prinsipalt: { resultat: 'avslaatt', beloep: 0, antall_uten_fast_beloep: 0, tapt: ['P1'] },
      subsidiaert: { resultat: 'delvis_godkjent', beloep: 120_000, antall_uten_fast_beloep: 0 },
    });
    expect(rad.frist.svar?.frister).toEqual([
      {
        id: rad.frist.krav!.frister[0]!.id,
        betegnelse: expect.any(String),
        prinsipalt: { resultat: 'delvis_godkjent', dager: 6 },
        subsidiaert: null,
      },
    ]);
    expect([rad.vederlag.uten_svar, rad.frist.uten_svar, rad.forhold.uten_svar]).toEqual([
      null,
      null,
      null,
    ]);
  });

  it('når byggherren avviser forholdet, er vederlaget og fristen avslått prinsipalt (OV-U33, U-7)', async () => {
    const r = await rapportFor([
      paaberopelsen('KOE-17'),
      vederlagskravet('KOE-17', [{ belop: 180_000 }]),
      fristkravet('KOE-17', 10),
      svaret('KOE-17', [
        forholdet('avslaatt', true),
        { spor: 'vederlag', vurdering: 'delvis', godkjent_belop: 120_000 },
        {
          spor: 'frist',
          varsel_i_tide: true,
          spesifisering_i_tide: true,
          hindring: true,
          dager: 6,
        },
      ]),
    ]);
    const rad = koen(r, 'KOE-17');
    expect(rad.vederlag.svar).toEqual({
      prinsipalt: { resultat: 'avslaatt', beloep: 0, antall_uten_fast_beloep: 0 },
      subsidiaert: { resultat: 'delvis_godkjent', beloep: 120_000, antall_uten_fast_beloep: 0 },
    });
    expect(rad.frist.svar?.frister[0]).toMatchObject({
      prinsipalt: { resultat: 'avslaatt', dager: 0 },
      subsidiaert: { resultat: 'delvis_godkjent', dager: 6 },
    });
  });

  it('påberoper byggherren at varselet om forholdet kom for sent, er godkjenningen subsidiær (U-7)', async () => {
    const svar = async (iTide: boolean) =>
      koen(
        await rapportFor([
          paaberopelsen('KOE-17'),
          svaret('KOE-17', [forholdet('godkjent', iTide)]),
        ]),
        'KOE-17'
      ).forhold.svar;
    expect(await svar(true), 'kontrollsak').toEqual({ resultat: 'godkjent', subsidiaert: false });
    expect(await svar(false)).toEqual({
      resultat: 'godkjent',
      subsidiaert: true,
      mener_om_varselet: 'for_sent',
    });
  });

  it.each(['for_sent', 'mangler', 'for_sent_og_mangler'])(
    'raden har det byggherren mener om varselet etter punkt 32.2: %s (VS-U146 punkt 14)',
    async (mener) => {
      const r = await rapportFor([
        paaberopelsen('KOE-17'),
        svaret('KOE-17', [{ ...forholdet('godkjent', false), mener_om_varselet: mener }]),
      ]);
      expect(koen(r, 'KOE-17').forhold.svar).toMatchObject({ mener_om_varselet: mener });
    }
  );

  it('en ny kravversjon har ikke svaret på den forrige, og enigheten om det står (J-1 A, D-8)', async () => {
    const steg = [
      paaberopelsen('KOE-17'),
      vederlagskravet('KOE-17', [{ belop: 180_000 }]),
      svaret('KOE-17', [
        forholdet('godkjent', true),
        {
          spor: 'vederlag',
          vurdering: 'delvis',
          godkjent_belop: 120_000,
        },
      ]),
      { handling: 'aksept', sak: 'KOE-17', spor: 'vederlag', navn: 'A1' },
      { ...vederlagskravet('KOE-17', [{ post: 'P1', belop: 200_000 }]), navn: 'KOE-17-v2' },
    ];
    const foer = koen(await rapportFor(steg, 4), 'KOE-17').vederlag;
    expect(foer.enigheter, 'kontrollsak').toEqual([
      { virkning: 'virksom', beloep: 120_000, uten_fast_beloep: [] },
    ]);
    const rad = koen(await rapportFor(steg), 'KOE-17').vederlag;
    expect(rad.krav?.beloep).toBe(200_000);
    expect(rad.svar).toBeNull();
    expect(rad.uten_svar).not.toBeNull();
    expect(rad.enigheter).toEqual([{ virkning: null, beloep: 120_000, uten_fast_beloep: [] }]);
  });

  it('enigheten om en eldre kravversjon har fristen med navnet den hadde da, det siste navnet og samme ID som i kravet (MM-U50, KA-U79, D-8)', async () => {
    const steg = [
      paaberopelsen('KOE-17'),
      { ...fristkravet('KOE-17', 10), frister: [{ navn: 'Tett bygg', dager: 10 }] },
      svaret('KOE-17', [
        forholdet('godkjent', true),
        {
          spor: 'frist',
          varsel_i_tide: true,
          spesifisering_i_tide: true,
          hindring: true,
          dager: 10,
        },
      ]),
      {
        ...fristkravet('KOE-17', 12),
        navn: 'KOE-17-f2',
        frister: [{ erstatter: 'Tett bygg', navn: 'Overtakelse', dager: 12 }],
      },
    ];
    const rad = koen(await rapportFor(steg), 'KOE-17').frist;
    const id = rad.krav!.frister[0]!.id;
    expect(id).toEqual(expect.any(String));
    expect(rad.krav?.frister).toEqual([{ id, betegnelse: 'Overtakelse', dager: 12 }]);
    expect(rad.enigheter.map((e) => e.frister)).toEqual([
      [{ id, betegnelse: 'Tett bygg', siste_betegnelse: 'Overtakelse', dager: 10 }],
    ]);
  });

  it('enigheten om en kravpost uten fast beløp har ukjent beløp og ikke 0 (MM-U45 punkt 2, U-7)', async () => {
    const steg = [
      paaberopelsen('KOE-17'),
      vederlagskravet('KOE-17', [{ oppgjoersform: 'regningsarbeid' }]),
      svaret('KOE-17', [forholdet('godkjent', true), { spor: 'vederlag' }]),
    ];
    const rad = koen(await rapportFor(steg), 'KOE-17').vederlag;
    expect(rad.svar?.prinsipalt).toMatchObject({ beloep: null, antall_uten_fast_beloep: 1 });
    expect(rad.enigheter).toMatchObject([{ beloep: null, uten_fast_beloep: ['P1'] }]);
  });

  it.each([
    ['godkjent', { metode_akseptert: true }, { resultat: 'godkjent', antall_uten_fast_beloep: 1 }],
    [
      'avslått, og byggherren krever tilbud',
      { metode_akseptert: false, krever_tilbud: true },
      { antall_uten_fast_beloep: 0, venter_paa_tilbud: ['P2'] },
    ],
    [
      'avslått uten en annen form',
      { metode_akseptert: false },
      { antall_uten_fast_beloep: 0, avslaatt_oppgjoersform: ['P2'] },
    ],
  ])(
    'svaret skiller kravposten uten beløp når oppgjørsformen er %s (OV-U115 punkt 5a)',
    async (_navn, p2, forventet) => {
      const steg = [
        paaberopelsen('KOE-17'),
        vederlagskravet('KOE-17', [{ belop: 100_000 }, { oppgjoersform: 'regningsarbeid' }]),
        svaret('KOE-17', [
          forholdet('godkjent', true),
          {
            spor: 'vederlag',
            kravposter: [
              { post: 'P1', vurdering: 'godkjent' },
              { post: 'P2', varslet_i_tide: true, ...p2 },
            ],
          },
        ]),
      ];
      const { svar } = koen(await rapportFor(steg), 'KOE-17').vederlag;
      expect(svar).toEqual({
        prinsipalt: { resultat: 'delvis_godkjent', beloep: 100_000, ...forventet },
        subsidiaert: null,
      });
    }
  );
});

describe('kravene når innsigelsen etter punkt 32.2 er godtatt (VS-U146 punkt 12, K-19 i målbildet)', () => {
  const kravene = [
    paaberopelsen('KOE-17'),
    { handling: 'varsel', sak: 'KOE-17', spor: 'frist' },
    vederlagskravet('KOE-17', [{ belop: 180_000 }]),
    fristkravet('KOE-17', 10),
    svaret('KOE-17', [forholdet('godkjent', false)]),
  ] as Handling[];
  const godta: Handling = { handling: 'aksept', sak: 'KOE-17', spor: 'forhold', navn: 'A1' };
  const stillingene = (r: Rapporten) => {
    const { vederlag, frist } = koen(r, 'KOE-17');
    return [vederlag.stilling, frist.stilling];
  };

  it('kravene er falt bort og telles ikke, også når varselet etter punkt 33.4 står', async () => {
    expect(stillingene(await rapportFor(kravene)), 'før aksepten').toEqual(['krevd', 'krevd']);
    const r = await rapportFor([...kravene, godta]);
    expect(stillingene(r)).toEqual(['falt_bort', 'falt_bort']);
    expect(koen(r, 'KOE-17').vederlag).toMatchObject({
      krav: { beloep: 180_000 },
      uten_svar: null,
    });
    expect(r.hele_prosjektet.krevd).toMatchObject({ sum: 0, krav: 0, varslet: 0 });
    expect(r.hele_prosjektet.frist).toMatchObject({ krav: 0, varslet: 0 });
  });

  it('et nytt krav etterpå er krevd, og kravet i det andre sporet er fortsatt falt bort', async () => {
    const nytt = { ...vederlagskravet('KOE-17', [{ belop: 90_000 }]), navn: 'KOE-17-v2' };
    const r = await rapportFor([...kravene, godta, nytt as Handling]);
    expect(stillingene(r)).toEqual(['krevd', 'falt_bort']);
    expect(r.hele_prosjektet.krevd).toMatchObject({ sum: 90_000, krav: 1 });
  });

  it('uten et krav er sporet fortsatt varslet eller ikke krevd', async () => {
    const r = await rapportFor([...kravene.slice(0, 2), kravene.at(-1)!, godta]);
    expect(stillingene(r)).toEqual(['ikke_krevd', 'varslet']);
  });

  it('trekkes påberopelsen etterpå, sier raden det', async () => {
    const r = await rapportFor([
      ...kravene,
      godta,
      { handling: 'trekk', sak: 'KOE-17', spor: 'forhold' },
    ]);
    expect(stillingene(r)).toEqual(['paaberopelsen_trukket', 'paaberopelsen_trukket']);
  });
});

describe('stillingen til kravene (MM-U45 punkt 2 og 8, EO-U59 regel 3)', () => {
  it('et varsel telles for seg, og et trukket krav og en avsluttet sak telles ikke', async () => {
    const r = await rapportFor([
      paaberopelsen('KOE-17'),
      { handling: 'varsel', sak: 'KOE-17', spor: 'frist' },
      vederlagskravet('KOE-17', [{ belop: 180_000 }]),
      { handling: 'trekk', sak: 'KOE-17', spor: 'vederlag' },
      paaberopelsen('KOE-18'),
      vederlagskravet('KOE-18', [{ belop: 90_000 }]),
      { handling: 'trekk', sak: 'KOE-18', spor: 'forhold' },
    ]);
    expect(koen(r, 'KOE-17').vederlag).toMatchObject({
      stilling: 'trukket',
      krav: { beloep: 180_000 },
      uten_svar: null,
    });
    expect(koen(r, 'KOE-17').frist.stilling).toBe('varslet');
    expect(koen(r, 'KOE-18').vederlag.stilling).toBe('paaberopelsen_trukket');
    expect(r.hele_prosjektet.krevd).toEqual({
      sum: 0,
      krav: 0,
      uten_beloep: 0,
      kravposter_uten_beloep: 0,
      varslet: 0,
      bestrider: 0,
    });
    expect(r.hele_prosjektet.frist).toMatchObject({ krav: 0, varslet: 1 });
  });

  it('et krav som er trukket for seg, er trukket også når forholdet avsluttes etterpå, og det andre kravet har avslutningen (MM-U80, MM-U81)', async () => {
    const trekk = (kode: string, spor: string): Handling => ({
      handling: 'trekk',
      sak: kode,
      spor,
    });
    const sakenMed = (kode: string, trukket: string): Handling[] => [
      paaberopelsen(kode),
      vederlagskravet(kode, [{ belop: 90_000 }]),
      fristkravet(kode, 10),
      trekk(kode, trukket),
    ];
    const r = await rapportFor([
      ...sakenMed('KOE-17', 'vederlag'),
      trekk('KOE-17', 'forhold'),
      ...sakenMed('KOE-18', 'frist'),
      svaret('KOE-18', [forholdet('avslaatt', true)]),
      { handling: 'aksept', sak: 'KOE-18', spor: 'forhold', navn: 'A18' },
    ]);
    const stillingene = (kode: string) => {
      const { vederlag, frist } = koen(r, kode);
      return [vederlag.stilling, frist.stilling];
    };
    expect(stillingene('KOE-17')).toEqual(['trukket', 'paaberopelsen_trukket']);
    expect(stillingene('KOE-18')).toEqual(['avslaget_paa_forholdet_godtatt', 'trukket']);
  });

  it('et nytt krav etter et trekk har avslutningen når påberopelsen trekkes (MM-U80)', async () => {
    const r = await rapportFor([
      paaberopelsen('KOE-17'),
      vederlagskravet('KOE-17', [{ belop: 180_000 }]),
      { handling: 'trekk', sak: 'KOE-17', spor: 'vederlag' },
      { ...vederlagskravet('KOE-17', [{ belop: 90_000 }]), navn: 'KOE-17-v2' },
      { handling: 'trekk', sak: 'KOE-17', spor: 'forhold' },
    ]);
    expect(koen(r, 'KOE-17').vederlag).toMatchObject({
      stilling: 'paaberopelsen_trukket',
      krav: { beloep: 90_000 },
    });
  });

  it('et varsel i en KOE som bestrider, står for seg og er ikke med i antallet varsler', async () => {
    const steg = bevissaken('F-3175-1');
    const bestridelsen = steg.findIndex((h) => h.bestrider !== undefined);
    const { sak: kode } = steg[bestridelsen];
    const r = await rapportFor([
      ...steg.slice(0, bestridelsen + 1),
      { handling: 'varsel', sak: kode, spor: 'frist' },
    ]);
    expect(koen(r, kode as string).frist.stilling).toBe('bestrider');
    expect(r.hele_prosjektet.frist).toMatchObject({ varslet: 0, bestrider: 0 });
  });
});

describe('kjeden av KOE og endringsordre (F-3175-1)', () => {
  it('KOE-en som bestrider, har de bestridte utsagnene og differansen, og posten viser til den', async () => {
    const r = await rapportFor(bevissaken('F-3175-1'), 5);
    const rad = koen(r, 'KOE-20');
    expect(rad.vederlag.stilling).toBe('bestrider');
    expect(rad.bestrider).toEqual({
      utsagn: [{ id: 'V1', sak_id: 'EO-14', navn: 'V1', beloep: 180_000 }],
      differansene: [
        {
          bestridt: ['V1'],
          staar: [{ id: 'V1', sak_id: 'EO-14', navn: 'V1', beloep: 180_000 }],
          etter_kravet: 300_000,
          kravet_har_beloep: true,
          i_endringsordren: 180_000,
          differanse: 120_000,
          enige: false,
        },
      ],
    });
    expect(eoen(r, 'EO-14').poster[0]).toMatchObject({ bestridt_i: 'KOE-20', telles: 180_000 });
    expect(koen(r, 'KOE-17').vederlag.stilling).toBe('inngaar_i_endringsordre');
    expect(koen(r, 'KOE-17').inngaar_i).toEqual({ sak_id: 'EO-14', dato: '2026-09-20' });
    expect(r.hele_prosjektet.krevd).toMatchObject({ sum: 0, bestrider: 1 });
    expect(r.hele_prosjektet.uenighet).toEqual({ sum: 120_000, regnet: 1, kan_ikke_regnes: 0 });
  });

  it('en erstattet post telles ikke, og posten som erstatter, har tillegget (EO-U59, EO-U61)', async () => {
    const r = await rapportFor(bevissaken('F-3175-1'), 6);
    const [foerste, neste] = [eoen(r, 'EO-14'), eoen(r, 'EO-20')];
    expect(foerste).toMatchObject({ i_brevet: 180_000, telles: 0 });
    expect(foerste.poster[0]).toMatchObject({
      telles: 0,
      bestridt_i: null,
      erstattet_av: [{ sak_id: 'EO-20', navn: 'V1', beloep: 240_000 }],
      tillegg: null,
    });
    expect(neste.poster[0]).toMatchObject({
      telles: 240_000,
      erstatter: [{ sak_id: 'EO-14', navn: 'V1', beloep: 180_000 }],
      tillegg: { beloep: 60_000, erstattet: [{ sak_id: 'EO-14', navn: 'V1' }] },
      svarer_paa: [{ sak_id: 'KOE-20', spor: 'vederlag', betegnelse: 'P1' }],
    });
    expect(koen(r, 'KOE-20')).toMatchObject({
      bestrider: null,
      vederlag: { stilling: 'inngaar_i_endringsordre' },
    });
    expect(r.hele_prosjektet.i_endringsordrer).toMatchObject({ sum: 240_000, poster: 1 });
    expect(r.hele_prosjektet.uenighet).toEqual({ sum: 0, regnet: 0, kan_ikke_regnes: 0 });
  });
});

describe('raden for en endringsordre', () => {
  it('postene uten beløp og fradragene uten beløp er merket, og overslaget er ikke med i summen (EO-U64, U-16)', async () => {
    const r = await rapportFor([
      endringsordren(
        'EO-1',
        [],
        [
          posten([], 80_000, 'V1'),
          {
            spor: 'vederlag',
            gjelder: [],
            oppgjoersform: 'regningsarbeid',
            omtale: 'Grunnvann.',
            overslag: 120_000,
            navn: 'V2',
          },
          {
            spor: 'vederlag',
            gjelder: [],
            oppgjoersform: 'enhetspriser',
            omtale: 'Mengder som utgår.',
            fradrag: true,
            navn: 'V3',
          },
        ]
      ),
    ]);
    const rad = eoen(r, 'EO-1');
    expect(rad).toMatchObject({ gruppe: 'uten_krav', i_brevet: 80_000, telles: 80_000 });
    expect(
      rad.poster.map((p) => [p.navn, p.omtale, p.beloep, p.fradrag, p.overslag, p.telles])
    ).toEqual([
      ['V1', 'Arbeidet i V1.', 80_000, false, null, 80_000],
      ['V2', 'Grunnvann.', null, false, 120_000, 0],
      ['V3', 'Mengder som utgår.', null, true, null, 0],
    ]);
    expect(r.hele_prosjektet.i_endringsordrer).toEqual({
      sum: 80_000,
      poster: 1,
      endringsordrer: 1,
      uten_beloep: 1,
      overslag: { sum: 120_000, poster: 1 },
      fradrag_uten_beloep: 1,
    });
  });

  it('en endringsordre uten beløp i postene har ukjent beløp i brevet, og avslaget og fristen står for seg', async () => {
    const r = await rapportFor([
      paaberopelsen('KOE-17'),
      vederlagskravet('KOE-17', [{ belop: 180_000 }, { oppgjoersform: 'regningsarbeid' }]),
      fristkravet('KOE-17', 10),
      endringsordren(
        'EO-1',
        ['KOE-17'],
        [
          {
            spor: 'vederlag',
            gjelder: ['KOE-17-v#P2'],
            oppgjoersform: 'regningsarbeid',
            navn: 'V1',
          },
          {
            spor: 'frist',
            gjelder: ['KOE-17-f'],
            navn: 'F1',
            frister: [{ frist_id: 1, dager: 8 }],
          },
        ],
        { avslag: [{ gjelder: 'KOE-17-v#P1', navn: 'A1' }] }
      ),
    ]);
    const rad = eoen(r, 'EO-1');
    expect(rad).toMatchObject({ i_brevet: null, telles: 0, gir_fristforlengelse: true });
    expect(rad.fristposter[0]).toMatchObject({ navn: 'F1', frister: [{ dager: 8 }] });
    expect(rad.avslag[0].svarer_paa).toMatchObject([{ sak_id: 'KOE-17', betegnelse: 'P1' }]);
    expect(r.hele_prosjektet.frist).toMatchObject({ krav: 0, endringsordrer: 1 });
  });

  it('tillegget kan ikke regnes når en post som erstatter, ikke gjelder noen kravpost (EO-U57, EO-U61)', async () => {
    const steg = bevissaken('F-3175-1');
    const siste = steg[5];
    const [forste] = siste.poster as Record<string, unknown>[];
    const r = await rapportFor([
      ...steg.slice(0, 5),
      {
        ...siste,
        poster: [forste, { ...posten([], 500_000, 'W2'), erstatter: forste.erstatter }],
      },
    ]);
    const { poster } = eoen(r, siste.sak as string);
    expect(poster.map((p) => p.tillegg?.beloep)).toEqual([undefined, null]);
  });

  it('tillegget kan ikke regnes når den bestridte posten er uten beløp (EO-U61)', async () => {
    const r = await rapportFor(bevissaken('F-3185-6'));
    expect(eoen(r, 'EO-3').poster[0].tillegg).toMatchObject({
      beloep: null,
      erstattet: [{ sak_id: 'EO-1', navn: 'V2', beloep: null }],
    });
  });
});

describe('kjedene (U-18 i BF-53)', () => {
  const bestridelsen = (kode: string, endringsordre: string, utsagn: string[]): Handling => ({
    ...paaberopelsen(kode, 'endring', 'endringsordre'),
    bestrider: { sak: endringsordre, utsagn },
  });
  /** EO-1 med V1 og V2, som svarer på hver sin kravpost i KOE-17. */
  const toPosterIEo1 = [
    paaberopelsen('KOE-17'),
    vederlagskravet('KOE-17', [{ belop: 100_000 }, { belop: 200_000 }]),
    endringsordren(
      'EO-1',
      ['KOE-17'],
      [posten(['KOE-17-v#P1'], 80_000, 'V1'), posten(['KOE-17-v#P2'], 160_000, 'V2')]
    ),
  ];

  /** Koden og navnene på utsagnene, eller koden og det krevde, for hvert ledd. */
  const leddene = (kjede: Rapporten['kjedene'][number]) =>
    kjede.ledd.map((l) =>
      l.art === 'krav' ? [l.sak_id, l.krevd] : [l.sak_id, ...l.utsagn.map((x) => x.navn)]
    );

  it('poster som bestrides samlet, har én kjede og ett regnestykke (svar 1 A 22.12)', async () => {
    const steg = bevissaken('F-3175-6');
    expect(
      (await rapportFor(steg, 5)).kjedene.map(leddene),
      'før en ny endringsordre erstatter postene'
    ).toEqual([
      [
        ['KOE-17', null],
        ['EO-16', 'V1', 'V2'],
        ['KOE-6', 120_000],
      ],
    ]);
    const { kjedene } = await rapportFor(steg);
    expect(kjedene.map(leddene)).toEqual([
      [
        ['KOE-17', null],
        ['EO-16', 'V1', 'V2'],
        ['KOE-6', 120_000],
        ['EO-22', 'V1'],
      ],
    ]);
    expect(kjedene[0].ledd.map((l) => l.fra)).toEqual([[], ['KOE-17'], ['EO-16'], ['KOE-6']]);
    expect(kjedene[0].regnestykker, 'en av de bestridte postene er uten beløp').toEqual([
      { art: 'tillegg', ved: 'V9', nye: null, erstattede: null, tillegg: null },
    ]);
  });

  it('poster som ikke henger sammen, har hver sin kjede, også i samme endringsordre (svar 1 A 22.12)', async () => {
    const { kjedene } = await rapportFor(bevissaken('F-3175-9'));
    expect(kjedene.map(leddene)).toEqual([
      [
        ['KOE-17', 180_000],
        ['EO-14', 'V1'],
        ['KOE-2', 300_000],
      ],
      [
        ['KOE-17', null],
        ['EO-14', 'V2'],
        ['KOE-5', null],
        ['EO-30', 'V1'],
      ],
    ]);
  });

  it('kjeden har uenigheten mens et krav bestrider, og tillegget når den er gjort opp', async () => {
    const steg = bevissaken('F-3175-1');
    const uenigheten = (await rapportFor(steg)).kjedene;
    expect(leddene(uenigheten[0])).toEqual([
      ['KOE-17', 300_000],
      ['EO-14', 'V1'],
      ['KOE-20', 300_000],
      ['EO-20', 'V1'],
      ['KOE-30', 300_000],
    ]);
    expect(uenigheten[0].regnestykker).toMatchObject([
      {
        art: 'uenighet',
        sak_id: 'KOE-30',
        etter_kravet: 300_000,
        i_endringsordren: 240_000,
        differanse: 60_000,
      },
    ]);
    expect((await rapportFor(steg, 6)).kjedene[0].regnestykker).toEqual([
      { art: 'tillegg', ved: 'V7', nye: 240_000, erstattede: 180_000, tillegg: 60_000 },
    ]);
  });

  it('et avslag har kjede og teller som 0 kr (svar 2 A 22.12, EO-U61)', async () => {
    const { kjedene } = await rapportFor(bevissaken('F-3175-3'));
    expect(kjedene.map(leddene)).toEqual([
      [
        ['KOE-17', 80_000],
        ['EO-14', null],
        ['KOE-3', 80_000],
        ['EO-21', 'V1'],
      ],
    ]);
    expect(kjedene[0].regnestykker).toMatchObject([
      { nye: 50_000, erstattede: 0, tillegg: 50_000 },
    ]);
  });

  it('kjeden for fristen har dagene per frist og ikke noe regnestykke (svar 2 A 22.12)', async () => {
    const steg = bevissaken('F-3175-8');
    const { kjedene, endringsordrene } = await rapportFor(steg);
    expect(kjedene).toMatchObject([
      {
        spor: 'frist',
        ledd: [
          { sak_id: 'KOE-17', krevd: null, frister: [{ dager: 40 }] },
          { sak_id: 'EO-14', utsagn: [{ id: 'F1' }] },
          { sak_id: 'KOE-2', krevd: null, frister: [{ dager: 40 }] },
          { sak_id: 'EO-20', utsagn: [{ id: 'F7' }] },
        ],
        regnestykker: [],
      },
    ]);
    const postene = steg.flatMap(({ poster = [] }) => poster as { frister: { dager: number }[] }[]);
    expect(
      endringsordrene.flatMap((e) => e.fristposter.map((p) => p.frister.map((f) => f.dager))),
      'dagene i postene står i radene kjeden viser til'
    ).toEqual(postene.map((p) => p.frister.map((f) => f.dager)));
  });

  it('kravet har bare beløpet for det postene i kjeden svarer på (svar 3 A 22.12)', async () => {
    const { kjedene } = await rapportFor([
      paaberopelsen('KOE-17'),
      vederlagskravet('KOE-17', [{ belop: 300_000 }, { belop: 50_000 }]),
      endringsordren(
        'EO-1',
        ['KOE-17'],
        [posten(['KOE-17-v#P1'], 180_000, 'V1'), posten(['KOE-17-v#P2'], 50_000, 'V2')]
      ),
      bestridelsen('KOE-18', 'EO-1', ['V1']),
      vederlagskravet('KOE-18', [{ belop: 300_000 }]),
    ]);
    expect(kjedene.map(leddene)).toEqual([
      [
        ['KOE-17', 300_000],
        ['EO-1', 'V1'],
        ['KOE-18', 300_000],
      ],
    ]);
    expect(kjedene[0].ledd[0]).toMatchObject({ krav: [{ betegnelse: 'P1' }] });
  });

  it('utsagn i to endringsordrer som erstattes samlet, står i én kjede, og hvert ledd viser hva det følger av', async () => {
    const { kjedene } = await rapportFor(bevissaken('F-3175-K7'));
    const [vederlag, frist] = kjedene;
    expect([vederlag.spor, frist.spor, kjedene.length]).toEqual(['vederlag', 'frist', 2]);
    expect(Object.fromEntries(vederlag.ledd.map((l) => [l.sak_id, l.fra]))).toEqual({
      'KOE-17': [],
      'KOE-4': [],
      'EO-10': ['KOE-17'],
      'EO-20': ['KOE-4'],
      'KOE-2': ['EO-10'],
      'KOE-3': ['EO-20'],
      'EO-30': ['KOE-2', 'KOE-3'],
    });
    const plass = (kode: string) => vederlag.ledd.findIndex((l) => l.sak_id === kode);
    for (const l of vederlag.ledd)
      for (const sakId of l.fra) expect(plass(sakId)).toBeLessThan(plass(l.sak_id));
    expect(vederlag.regnestykker).toMatchObject([
      { nye: 220_000, erstattede: 180_000, tillegg: 40_000 },
    ]);
  });

  it('endringsordren følger av hver KOE i kjeden den omfatter, også en som bestrider uten å kreve noe (T-12)', async () => {
    const steg = [
      ...toPosterIEo1,
      bestridelsen('KOE-18', 'EO-1', ['V1']),
      vederlagskravet('KOE-18', [{ belop: 100_000 }]),
      bestridelsen('KOE-19', 'EO-1', ['V2']),
      endringsordren(
        'EO-2',
        ['KOE-18', 'KOE-19'],
        [{ ...posten(['KOE-18-v#P1'], 250_000, 'V7'), erstatter: ['V1', 'V2'] }]
      ),
    ];
    const { kjedene } = await rapportFor(steg);
    expect(kjedene.map((k) => k.ledd.map((l) => [l.sak_id, l.fra]))).toEqual([
      [
        ['KOE-17', []],
        ['EO-1', ['KOE-17']],
        ['KOE-18', ['EO-1']],
        ['KOE-19', ['EO-1']],
        ['EO-2', ['KOE-18', 'KOE-19']],
      ],
    ]);
  });

  it('kjeden har tillegget ved hver post som ikke er erstattet, også når de står i hver sin endringsordre (U-18)', async () => {
    const steg = [
      ...toPosterIEo1,
      bestridelsen('KOE-18', 'EO-1', ['V1', 'V2']),
      vederlagskravet('KOE-18', [
        { belop: 120_000, bestrider: 'V1' },
        { belop: 200_000, bestrider: 'V2' },
      ]),
      endringsordren(
        'EO-2',
        ['KOE-18'],
        [
          { ...posten(['KOE-18-v#P1'], 90_000, 'V3'), erstatter: ['V1'] },
          { ...posten(['KOE-18-v#P2'], 170_000, 'V4'), erstatter: ['V2'] },
        ]
      ),
      bestridelsen('KOE-19', 'EO-2', ['V3']),
      vederlagskravet('KOE-19', [{ belop: 120_000 }]),
      bestridelsen('KOE-20', 'EO-2', ['V4']),
      vederlagskravet('KOE-20', [{ belop: 200_000 }]),
      endringsordren(
        'EO-3',
        ['KOE-19'],
        [{ ...posten(['KOE-19-v#P1'], 95_000, 'V5'), erstatter: ['V3'] }]
      ),
      endringsordren(
        'EO-4',
        ['KOE-20'],
        [{ ...posten(['KOE-20-v#P1'], 180_000, 'V6'), erstatter: ['V4'] }]
      ),
    ];
    const regnestykkene = async (til: number) =>
      (await rapportFor(steg, til)).kjedene.map((k) => k.regnestykker);
    expect(await regnestykkene(6)).toEqual([
      [
        { art: 'tillegg', ved: 'V3', nye: 90_000, erstattede: 80_000, tillegg: 10_000 },
        { art: 'tillegg', ved: 'V4', nye: 170_000, erstattede: 160_000, tillegg: 10_000 },
      ],
    ]);
    expect(await regnestykkene(steg.length)).toEqual([
      [
        { art: 'tillegg', ved: 'V5', nye: 95_000, erstattede: 90_000, tillegg: 5_000 },
        { art: 'tillegg', ved: 'V6', nye: 180_000, erstattede: 170_000, tillegg: 10_000 },
      ],
    ]);
  });

  it.each([
    ['den siste posten i gruppen', 'V4', 60_000],
    ['den første posten i gruppen', 'V3', 50_000],
  ])(
    'tillegget for flere poster som erstatter én, står i kjeden når bare %s er erstattet (EO-U61)',
    async (_navn, bestridt, foer) => {
      const { kjedene } = await rapportFor([
        paaberopelsen('KOE-17'),
        vederlagskravet('KOE-17', [{ belop: 100_000 }]),
        endringsordren('EO-1', ['KOE-17'], [posten(['KOE-17-v#P1'], 80_000, 'V1')]),
        bestridelsen('KOE-18', 'EO-1', ['V1']),
        vederlagskravet('KOE-18', [{ belop: 70_000 }, { belop: 70_000 }]),
        endringsordren(
          'EO-2',
          ['KOE-18'],
          [
            { ...posten(['KOE-18-v#P1'], 50_000, 'V3'), erstatter: ['V1'] },
            { ...posten(['KOE-18-v#P2'], 60_000, 'V4'), erstatter: ['V1'] },
          ]
        ),
        bestridelsen('KOE-19', 'EO-2', [bestridt]),
        vederlagskravet('KOE-19', [{ belop: 90_000 }]),
        endringsordren(
          'EO-3',
          ['KOE-19'],
          [{ ...posten(['KOE-19-v#P1'], 70_000, 'V5'), erstatter: [bestridt] }]
        ),
      ]);
      expect(kjedene.map((k) => k.regnestykker)).toEqual([
        [
          { art: 'tillegg', ved: 'V4', nye: 110_000, erstattede: 80_000, tillegg: 30_000 },
          { art: 'tillegg', ved: 'V5', nye: 70_000, erstattede: foer, tillegg: 70_000 - foer },
        ],
      ]);
    }
  );

  it('når kjernen ikke forstår kravet som bestrider, har kjeden de andre brevene, og tillegget kan ikke regnes (S-5 A)', async () => {
    const poster = await rapportFor(bevissaken('F-3175-1'), 6, 'KOE-20');
    expect(poster.kjedene.map(leddene)).toEqual([
      [
        ['KOE-17', 300_000],
        ['EO-14', 'V1'],
        ['EO-20', 'V1'],
      ],
    ]);
    expect(poster.kjedene[0]).toMatchObject({
      spor: 'vederlag',
      regnestykker: [{ nye: null, erstattede: null, tillegg: null }],
    });
  });

  it('et avslag på et bestridt avslag henger bare sammen med det gjennom kravet, for et avslag erstatter ingenting (EO-U73 ledd 1)', async () => {
    const steg = bevissaken('F-3175-3b');
    const { kjedene } = await rapportFor(steg);
    expect(kjedene.map((k) => [k.spor, ...leddene(k)])).toEqual([
      ['vederlag', ['KOE-17', 80_000], ['EO-14', null], ['KOE-3', 80_000], ['EO-21', null]],
    ]);
    expect(kjedene[0].regnestykker).toEqual([]);
    const utenKravet = await rapportFor(steg, 6, 'KOE-3');
    expect(utenKravet.kjedene, 'kjernen forstår ikke KOE-3').toEqual([]);
  });

  it('en sak der ingen post er bestridt eller erstattet, har ingen kjede', async () => {
    const { kjedene } = await rapportFor(bevissaken('F-3175-1'), 3);
    expect(kjedene).toEqual([]);
  });
});

describe('gruppene (S-3 B, T-1 A)', () => {
  const stegene = [
    paaberopelsen('KOE-17'),
    vederlagskravet('KOE-17', [{ belop: 100_000 }]),
    paaberopelsen('KOE-18', 'endring', 'valg_av_loesning'),
    vederlagskravet('KOE-18', [{ belop: 50_000 }]),
    paaberopelsen('KOE-19', 'svikt', 'prosjektering'),
    vederlagskravet('KOE-19', [{ belop: 30_000 }]),
    paaberopelsen('KOE-20', 'svikt', 'prosjektering'),
    vederlagskravet('KOE-20', [{ belop: 20_000 }]),
    paaberopelsen('KOE-21', 'svikt', 'prosjektering'),
    vederlagskravet('KOE-21', [{ belop: 7_000 }]),
    endringsordren(
      'EO-1',
      ['KOE-17', 'KOE-18'],
      [posten(['KOE-17-v#P1', 'KOE-18-v#P1'], 140_000, 'V1')]
    ),
    paaberopelsen('KOE-22'),
    vederlagskravet('KOE-22', [{ belop: 11_000 }]),
    endringsordren(
      'EO-2',
      ['KOE-19', 'KOE-22'],
      [posten(['KOE-19-v#P1', 'KOE-22-v#P1'], 40_000, 'V2')]
    ),
    endringsordren('EO-3', [], [posten([], 25_000, 'V3')]),
  ];

  it('endringsordren står under forholdet sakene har felles, ellers i «flere forhold» eller «uten krav»', async () => {
    const r = await rapportFor(stegene);
    expect(r.endringsordrene.map((e) => [e.sak_id, e.gruppe])).toEqual([
      ['EO-1', 'endring'],
      ['EO-2', 'flere_forhold'],
      ['EO-3', 'uten_krav'],
    ]);
    expect(gruppen(r, 'endring')).toMatchObject({
      saker: { krav: 3, endringsordrer: 1 },
      krevd: { sum: 0 },
      i_endringsordrer: { sum: 140_000 },
    });
    expect(gruppen(r, 'svikt')).toMatchObject({
      krevd: { sum: 27_000, krav: 2 },
      i_endringsordrer: { sum: 0 },
    });
    expect(r.hele_prosjektet).toMatchObject({
      krevd: { sum: 27_000 },
      i_endringsordrer: { sum: 205_000, poster: 3, endringsordrer: 3 },
    });
  });

  it('en sak kjernen ikke forstår, har bare tittelen, og endringsordren som omfatter den, står i «flere forhold»', async () => {
    const k = await kjoert(stegene);
    const saker = (await k.sakene()).map((s) =>
      k.kodeFor(s.sakId) === 'KOE-18' ? { ...s, u: { ...s.u, forstaatt: false } } : s
    );
    const r = rapporten(saker, DATO);
    expect(r.ikke_forstaatt).toEqual([
      { sak_id: saker.find((s) => !s.u.forstaatt)!.sakId, sakstittel: 'Saken KOE-18' },
    ]);
    expect(r.endringsordrene[0].gruppe).toBe('flere_forhold');
    expect(r.hele_prosjektet.saker).toEqual({ krav: 5, endringsordrer: 3 });
  });

  it('en erstattet kravversjon telles ikke, og summen er regnet av radene i testen', async () => {
    const steg = [
      ...stegene,
      { ...vederlagskravet('KOE-20', [{ post: 'P1', belop: 350_000 }]), navn: 'KOE-20-v2' },
    ];
    const r = await rapportFor(steg);
    expect(koen(r, 'KOE-20').vederlag.krav?.beloep).toBe(350_000);
    expect(r.hele_prosjektet.krevd.sum).toBe(357_000);
  });

  it('rapporten har ingen sum av svarene eller enighetene (MM-U46)', async () => {
    const r = await rapportFor([
      paaberopelsen('KOE-17'),
      vederlagskravet('KOE-17', [{ belop: 180_000 }]),
      svaret('KOE-17', [
        forholdet('godkjent', true),
        { spor: 'vederlag', vurdering: 'delvis', godkjent_belop: 123_456 },
      ]),
      { handling: 'aksept', sak: 'KOE-17', spor: 'vederlag', navn: 'A1' },
    ]);
    expect(koen(r, 'KOE-17').vederlag.enigheter[0].beloep, 'kontrollsak').toBe(123_456);
    expect(JSON.stringify([r.hele_prosjektet, r.gruppene])).not.toContain('123456');
  });

  it('en sak uten påberopelse har raden, men er ikke et krav i antallet, som i gruppene (KT-U12 punkt 4)', async () => {
    const r = await rapportFor([paaberopelsen('KOE-18')]);
    expect(r.koene.map((k) => [k.sak_id, k.gruppe])).toEqual([
      ['KOE-17', null],
      ['KOE-18', 'endring'],
    ]);
    expect(gruppen(r, 'endring').saker.krav).toBe(1);
    expect(r.hele_prosjektet.saker.krav).toBe(1);
  });

  it.each([
    ['trukket før svaret', null, { handling: 'trekk', spor: 'forhold' }, 'paaberopelsen_trukket'],
    [
      'trukket etter avslaget',
      'avslaatt',
      { handling: 'trekk', spor: 'forhold' },
      'paaberopelsen_trukket',
    ],
    [
      'avslaget godtatt',
      'avslaatt',
      { handling: 'aksept', spor: 'forhold', navn: 'A1' },
      'avslaget_paa_forholdet_godtatt',
    ],
    ['avslått, og påberopelsen står', 'avslaatt', null, null],
  ] as const)(
    'raden sier hvorfor en påberopelse uten krav ikke lenger står: %s (U-8, MM-U45 punkt 8)',
    async (_, resultat, sist, betegnelsen) => {
      const r = await rapportFor([
        paaberopelsen('KOE-17'),
        ...(resultat ? [svaret('KOE-17', [forholdet(resultat, true)])] : []),
        ...(sist ? [{ ...sist, sak: 'KOE-17' }] : []),
      ]);
      const rad = koen(r, 'KOE-17');
      expect(rad.saksbetegnelse).toBe(betegnelsen);
      expect([rad.vederlag.stilling, rad.frist.stilling]).toEqual(['ikke_krevd', 'ikke_krevd']);
      expect(rad.forhold.svar?.resultat ?? null).toBe(resultat);
    }
  );

  it('et prosjekt uten saker har 0 i alle summene (U-11)', () => {
    const r = rapporten([], DATO);
    expect(r.hele_prosjektet.krevd.sum).toBe(0);
    expect(r.gruppene).toHaveLength(6);
  });
});
