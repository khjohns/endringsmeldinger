/**
 * Regnetabellen til vedtakene om oppgjøret av det som er bestridt (EO-U72–EO-U75), rad for rad:
 * `docs/vedtaksregister/vurdering-tabeller-til-vedtakene-2026-12-22.md#regnetabellen`. Forventningene
 * er kolonnene «Oppgjøret» og «Forskjellen» der. Det totalentreprenøren og byggherren skriver i
 * skjemaet, regner visningen om til kravet (#3303), og skjemaet viser avviket fra enigheten i RT-14.
 */

import { describe, expect, it } from 'vitest';
import { enighetsveien } from '../kommandoer/handlinger.ts';
import { utledJournal } from '../sakstyper/register.ts';
import { rapporten, type Rapporten } from '../utledning/rapport.ts';
import { sakslinjen } from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';
import { minnebane } from './bane.ts';
import { sakskodeFra } from './brukerforloep.ts';
import { kjoer, type Kjoering } from './kjoerer.ts';
import type { Handling } from './klient.ts';

type Data = Record<string, unknown>;

async function kjoert(steg: readonly Handling[]): Promise<Kjoering> {
  const koder = [...new Set(steg.map((h) => h.sak as string))];
  const saker = koder.map((kode) => {
    const sakskode = sakskodeFra(kode);
    return minnebane({ sakstittel: `Saken ${kode}`, sakskode, tom: sakskode.kode === 'eo' });
  });
  const forloep = { id: 'regnetabellen', rader: [], start: null, steg: [...steg], kontroller: [] };
  return kjoer(forloep, minnebane(), { saker });
}

/** Rapporten med koden i stedet for hver sak-ID og etiketten i stedet for hver annen ID. */
async function rapportFor(steg: readonly Handling[]): Promise<Rapporten> {
  const k = await kjoert(steg);
  expect(k.sist?.utfall, JSON.stringify(k.sist?.utfall)).toMatchObject({ godtatt: true });
  const tekst = JSON.stringify(k.navn.navngi(rapporten(await k.sakene(), '2026-10-20')));
  return JSON.parse(
    [...k.saker].reduce((t, [kode, bane]) => t.replaceAll(bane.sakId, kode), tekst)
  ) as Rapporten;
}

/** Regelen som avviser det siste steget, eller `null` når det er godtatt. */
async function avvistAv(steg: readonly Handling[]): Promise<string | null> {
  await kjoert(steg.slice(0, -1));
  try {
    await kjoert(steg);
    return null;
  } catch (feil) {
    return /avvist: (\w+)/.exec((feil as Error).message)![1];
  }
}

const koe2 = (r: Rapporten) => r.koene.find((k) => k.sak_id === 'KOE-2')!;
const oppgjoeret = (r: Rapporten) => r.hele_prosjektet.i_endringsordrer.sum;

/** Dagene i postene som ikke er erstattet. */
const dagene = (r: Rapporten) =>
  r.endringsordrene
    .flatMap((e) => e.fristposter)
    .filter((p) => !p.erstattet_av.length)
    .reduce((sum, p) => sum + p.frister.reduce((n, f) => n + f.dager, 0), 0);

// ---------- Byggeklossene ----------

const post = (navn: string, beloep: number | null, mer: Data = {}): Data => ({
  spor: 'vederlag',
  gjelder: [],
  oppgjoersform: 'tilbud',
  navn,
  omtale: `Arbeidet i ${navn}.`,
  ...(beloep === null ? {} : { beloep }),
  ...mer,
});
const fradragUtenBeloep = (navn: string, mer: Data = {}): Data =>
  post(navn, null, { oppgjoersform: 'enhetspriser', fradrag: true, ...mer });
const fristpost = (navn: string, dager: number, gjelder: string[] = []): Data => ({
  spor: 'frist',
  gjelder,
  frister: [{ frist_id: 1, dager }],
  navn,
  omtale: `Arbeidet i ${navn}.`,
});

const endringsordren = (n: number, omfatter: string[], poster: Data[], avslag: Data[] = []) =>
  ({
    handling: 'utstede_endringsordre',
    sak: `EO-${n}`,
    sakstittel: `Endringsordren EO-${n}`,
    omfatter,
    beskrivelse: 'Endringen byggherren pålegger.',
    ...(poster.length ? { poster } : {}),
    ...(avslag.length ? { avslag } : {}),
  }) as Handling;

/** KOE-en som bestrider `utsagn` i EO-`eo`. */
const bestridelsen = (n: number, eo: number, utsagn: string[]): Handling => ({
  handling: 'krav',
  sak: `KOE-${n}`,
  spor: 'forhold',
  navn: `K${n}-g`,
  underkategori: 'endringsordre',
  bestrider: { sak: `EO-${eo}`, utsagn },
});
const kravet = (n: number, kravposter: Data[], mer: Data = {}): Handling => ({
  handling: 'krav',
  sak: `KOE-${n}`,
  spor: 'vederlag',
  navn: `K${n}-v`,
  kravposter,
  ...mer,
});
const produktivitetskravet = (belop: number): Handling => ({
  handling: 'krav',
  sak: 'KOE-2',
  spor: 'vederlag',
  navn: 'K2-v',
  produktivitet: belop,
});
const fristkravet = (n: number, dager: number, mer: Data = {}): Handling => ({
  handling: 'krav',
  sak: `KOE-${n}`,
  spor: 'frist',
  navn: `K${n}-f`,
  frister: [{ frist_id: 1, dager }],
  ...mer,
});
const svaret = (svar: Data): Handling => ({
  handling: 'brev',
  sak: 'KOE-2',
  navn: 'S2',
  svar: [
    { spor: 'forhold', navn: 'S2-g', resultat: 'godkjent' },
    { navn: 'S2-x', ...svar },
  ],
});
const fristsvaret = (mer: Data): Data => ({
  spor: 'frist',
  varsel_i_tide: true,
  spesifisering_i_tide: true,
  hindring: true,
  ...mer,
});
const aksepten = (spor: string): Handling => ({
  handling: 'aksept',
  sak: 'KOE-2',
  spor,
  svar: 'S2-x',
});

const ENHETSPRISER = { oppgjoersform: 'enhetspriser' };
const P1 = 'K2-v#P1';

/** En post i EO-1, bestridt i KOE-2, med det `kravene` krever. */
const bestridt = (somStaar: Data, ...kravene: Handling[]): Handling[] => [
  endringsordren(1, [], [somStaar]),
  bestridelsen(2, 1, [somStaar.navn as string]),
  ...kravene,
];
const posten180 = (krevd = 300_000, mer: Data = {}) =>
  bestridt(post('V1', 180_000), kravet(2, [{ belop: krevd }], mer));
const fradraget100 = (tillegg: number) =>
  bestridt(post('V1', -100_000), kravet(2, [{ belop: tillegg }]));
const dagene20 = (dager: number, mer: Data = {}) =>
  bestridt(fristpost('F1', 20), fristkravet(2, dager, mer));

const AVSLAG = [{ gjelder: P1, navn: 'A2' }];
const ny = (beloep: number, mer: Data = {}) => post('V2', beloep, { gjelder: [P1], ...mer });
const eo2 = (poster: Data[], avslag: Data[] = []) => endringsordren(2, ['KOE-2'], poster, avslag);

/** Oppgjøret i kroner før og etter det siste steget. */
async function foerOgEtter(steg: readonly Handling[]) {
  const [foer, etter] = [await rapportFor(steg.slice(0, -1)), await rapportFor(steg)];
  return {
    oppgjoeret: oppgjoeret(etter),
    forskjellen: oppgjoeret(etter) - oppgjoeret(foer),
    etter,
  };
}

/** Tillegget i raden for posten, som brevet også regner (EO-U61). */
const tillegget = (r: Rapporten, eo: string, navn: string) =>
  r.endringsordrene.find((e) => e.sak_id === eo)!.poster.find((p) => p.id === navn)!.tillegg
    ?.beloep;

// ---------- Radene ----------

describe('en post med beløp', () => {
  it.each([
    ['RT-01', 'avslag', eo2([], AVSLAG), 180_000, 0],
    ['RT-04', 'ny post på 240 000 kr', eo2([ny(240_000)]), 240_000, 60_000],
    ['RT-05', 'ny post på 300 000 kr', eo2([ny(300_000)]), 300_000, 120_000],
    ['RT-06', 'ny post på 150 000 kr', eo2([ny(150_000)]), 150_000, -30_000],
    ['RT-07', 'ny post på 0 kr', eo2([ny(0)]), 0, -180_000],
  ])('%s: krav på 300 000 kr og %s', async (_, _hva, steg, blir, forskjellen) => {
    const r = await foerOgEtter([...posten180(), steg]);
    expect(r).toMatchObject({ oppgjoeret: blir, forskjellen });
    if (steg.poster) expect(tillegget(r.etter, 'EO-2', 'V2')).toBe(forskjellen);
  });

  const medProduktivitet = (svar: Data): Handling[] => [
    ...bestridt(post('V1', 180_000, { saerskilt: 'produktivitet' }), produktivitetskravet(300_000)),
    svaret({
      spor: 'vederlag',
      produktivitet: { varslet_i_tide: false, begrenset_belop: 0, ...svar },
    }),
    aksepten('vederlag'),
  ];
  it.each([
    ['RT-02', { vurdering: 'avslaatt' }],
    ['RT-13', { vurdering: 'delvis', godkjent_belop: 250_000 }],
  ])('%s: varselet kom for sent, og posten står når svaret er godtatt', async (_, svar) => {
    const r = await rapportFor(medProduktivitet(svar));
    expect(oppgjoeret(r)).toBe(180_000);
    expect(koe2(r).bestrider?.utsagn).toEqual([]);
    expect(r.hele_prosjektet.uenighet).toEqual({ sum: 0, regnet: 0, kan_ikke_regnes: 0 });
  });

  const enige = (svar: Data) => [
    ...posten180(),
    svaret({ spor: 'vederlag', ...svar }),
    aksepten('vederlag'),
  ];
  const avslaget = { vurdering: 'avslaatt' };
  const delvis = (beloep: number, mer: Data = {}) => ({
    vurdering: 'delvis',
    godkjent_belop: beloep,
    ...mer,
  });

  it('RT-03 og RT-50: totalentreprenøren godtar avslaget, og posten er ikke lenger bestridt', async () => {
    const r = await rapportFor(enige(avslaget));
    expect(oppgjoeret(r)).toBe(180_000);
    expect(koe2(r).bestrider).toEqual({ utsagn: [], differansene: [] });
    expect(r.endringsordrene[0].poster[0].bestridt_i).toBeNull();
    expect(r.hele_prosjektet.uenighet.sum).toBe(0);
  });

  it('RT-51: partene er enige om 240 000 kr, så uenigheten er 0 kr, og byggherren må føre beløpet', async () => {
    const steg = enige(delvis(240_000));
    const r = await rapportFor(steg);
    expect(koe2(r).bestrider?.differansene).toMatchObject([{ bestridt: ['V1'], differanse: 0 }]);
    expect(r.endringsordrene[0].poster[0].bestridt_i).toBe('KOE-2');
    expect(oppgjoeret(await rapportFor([...steg, eo2([ny(240_000)])]))).toBe(240_000);
  });

  it('RT-08: byggherren svarer at posten skal bli 0 kr, og det er ikke et avslag', async () => {
    const steg = enige(delvis(0, { blir_null: true }));
    const r = await rapportFor(steg);
    expect(koe2(r).bestrider?.utsagn.map((u) => u.id)).toEqual(['V1']);
    expect(oppgjoeret(await rapportFor([...steg, eo2([ny(0)])]))).toBe(0);
  });

  it('RT-08: 0 kr mot et krav om et mindre fradrag er ikke et svar byggherren kan gi', async () => {
    const steg = [
      ...fradraget100(40_000),
      svaret({ spor: 'vederlag', ...delvis(0, { blir_null: true }) }),
    ];
    expect(await avvistAv(steg)).toBe('INGEN_POST_BLIR_NULL');
  });

  it('RT-09: løsningen stopper et krav som er lavere enn posten, og tar imot det rettede', async () => {
    const foer = post('V1', 200_000);
    expect(await avvistAv(bestridt(foer, kravet(2, [{ belop: 50_000 }])))).toBe('KRAVET_ER_LAVERE');
    const steg = [...bestridt(foer, kravet(2, [{ belop: 250_000 }])), eo2([ny(250_000)])];
    expect(await foerOgEtter(steg)).toMatchObject({ oppgjoeret: 250_000, forskjellen: 50_000 });
  });

  it('RT-10: totalentreprenøren bekrefter at posten skal bli lavere', async () => {
    const krav = kravet(2, [{ belop: 50_000 }], { bekrefter_lavere_krav: true });
    const steg = [...bestridt(post('V1', 200_000), krav), eo2([ny(50_000)])];
    expect(await foerOgEtter(steg)).toMatchObject({ oppgjoeret: 50_000, forskjellen: -150_000 });
  });

  it('OV-U143: et lavere krav lagt til er alt sendt, og bekreftes ikke', async () => {
    const lagtTil = kravet(2, [{ belop: 50_000 }], { sendt: '2026-09-20' });
    expect(await avvistAv(bestridt(post('V1', 200_000), lagtTil))).toBeNull();
  });

  it('RT-11: et krav på 0 kr tas ikke imot', async () => {
    expect(await avvistAv(posten180(0, { bekrefter_lavere_krav: true }))).toBe('UGYLDIG_FORM');
  });

  it('RT-12: et krav på det samme som posten tas imot uten bekreftelse', async () => {
    expect(await avvistAv(posten180(180_000))).toBeNull();
  });

  it('RT-14: byggherren avslår i endringsordren etter en enighet om 240 000 kr', async () => {
    const steg = [...enige(delvis(240_000)), eo2([], AVSLAG)];
    expect(await foerOgEtter(steg)).toMatchObject({ oppgjoeret: 180_000, forskjellen: 0 });
  });
});

describe('et fradrag på 100 000 kr', () => {
  it.each([
    ['RT-15', 'fradrag på 60 000 kr', 40_000, eo2([ny(-60_000)]), -60_000, 40_000],
    ['RT-16', 'fradrag på 80 000 kr', 40_000, eo2([ny(-80_000)]), -80_000, 20_000],
    ['RT-17', 'avslag', 40_000, eo2([], AVSLAG), -100_000, 0],
    ['RT-18', 'post på 0 kr', 100_000, eo2([ny(0)]), 0, 100_000],
    ['RT-19', 'post på 20 000 kr', 120_000, eo2([ny(20_000)]), 20_000, 120_000],
    ['RT-21', 'fradrag på 120 000 kr', 40_000, eo2([ny(-120_000)]), -120_000, -20_000],
  ])('%s: %s', async (_, _hva, tillegg, steg, blir, forskjellen) => {
    const r = await foerOgEtter([...fradraget100(tillegg), steg]);
    expect(r).toMatchObject({ oppgjoeret: blir, forskjellen });
    if (steg.poster) expect(tillegget(r.etter, 'EO-2', 'V2')).toBe(forskjellen);
  });

  it('RT-17: fradraget står når avslaget er godtatt', async () => {
    const r = await rapportFor([
      ...fradraget100(40_000),
      svaret({ spor: 'vederlag', vurdering: 'avslaatt' }),
      aksepten('vederlag'),
    ]);
    expect(oppgjoeret(r)).toBe(-100_000);
    expect(koe2(r).bestrider?.utsagn).toEqual([]);
  });

  it('RT-20: et krav som gjør fradraget større, tas ikke imot', async () => {
    expect(await avvistAv(fradraget100(-20_000))).toBe('UGYLDIG_FORM');
  });

  it('RT-22: en post erstatter ikke fradraget når kravet er mindre enn det', async () => {
    expect(await avvistAv([...fradraget100(40_000), eo2([ny(40_000)])])).toBe(
      'KRAVET_ER_MINDRE_ENN_FRADRAGET'
    );
  });
});

describe('et fradrag uten beløp', () => {
  /** Kravet med fast beløp er det totalentreprenøren krever i tillegg, lagt til fra en e-post (EO-U66). */
  const fastBeloep = (belop: number) =>
    bestridt(fradragUtenBeloep('V1'), kravet(2, [{ belop }], { sendt: '2026-09-20' }));
  // RT-29: kravet følger enhetsprisene, som er formen fra løsningen (EO-U58).
  const steg = bestridt(fradragUtenBeloep('V1'), kravet(2, [ENHETSPRISER]));
  const svarende = { gjelder: [P1] };
  it.each([
    ['RT-23', 'nytt fradrag uten beløp', eo2([fradragUtenBeloep('V2', svarende)]), 0, 1],
    ['RT-24', 'fradrag på 60 000 kr', eo2([ny(-60_000)]), -60_000, 0],
    ['RT-25', 'post på 0 kr', eo2([ny(0)]), 0, 0],
    [
      'RT-26',
      'nytt fradrag uten beløp og en egen post',
      eo2([fradragUtenBeloep('V3', { erstatter: ['V1'] }), ny(40_000)]),
      40_000,
      1,
    ],
    ['RT-27', 'bare en post på 40 000 kr', eo2([ny(40_000)]), 40_000, 0],
    ['RT-28', 'avslag', eo2([], AVSLAG), 0, 1],
  ])('%s og RT-29: %s', async (id, _hva, endringsordre, sum, fradrag) => {
    const tillegget = id === 'RT-25' ? 100_000 : 40_000;
    const r = await rapportFor([...fastBeloep(tillegget), endringsordre]);
    const etterEnhetspriser = await rapportFor([...steg, endringsordre]);
    expect(etterEnhetspriser.hele_prosjektet.i_endringsordrer).toEqual(
      r.hele_prosjektet.i_endringsordrer
    );
    expect(oppgjoeret(r)).toBe(sum);
    expect(r.hele_prosjektet.i_endringsordrer.fradrag_uten_beloep).toBe(fradrag);
    const v1 = r.endringsordrene[0].poster[0];
    expect(v1.erstattet_av.length > 0).toBe(!endringsordre.avslag);
    for (const p of r.endringsordrene[1].poster) expect(p.tillegg?.beloep ?? null).toBeNull();
  });

  it('EO-U59 regel 4 og EO-U64: uenigheten kan ikke regnes mot et fradrag uten beløp, heller ikke når kravet har fast beløp', async () => {
    const r = await rapportFor(fastBeloep(40_000));
    expect(r.hele_prosjektet.uenighet).toEqual({ sum: 0, regnet: 0, kan_ikke_regnes: 1 });
  });

  it('EO-U72: et fradrag med nettobeløpet står alene', async () => {
    const poster = [post('V3', -60_000, { erstatter: ['V1'] }), ny(40_000)];
    expect(await avvistAv([...steg, eo2(poster)])).toBe('FRADRAG_MED_BELOEP_OG_POST');
  });
});

describe('en post på regningsarbeid uten beløp', () => {
  const steg = bestridt(
    post('V1', null, { oppgjoersform: 'regningsarbeid' }),
    kravet(2, [{ belop: 90_000 }])
  );
  it('RT-30: posten står når kravet avslås', async () => {
    const r = await rapportFor([...steg, eo2([], AVSLAG)]);
    expect(r.hele_prosjektet.i_endringsordrer).toMatchObject({ sum: 0, uten_beloep: 1 });
  });
  it('RT-31: en ny post erstatter den, og forskjellen kan ikke regnes', async () => {
    const r = await rapportFor([...steg, eo2([ny(80_000)])]);
    expect(r.hele_prosjektet.i_endringsordrer).toMatchObject({ sum: 80_000, uten_beloep: 0 });
    expect(tillegget(r, 'EO-2', 'V2')).toBeNull();
  });
});

describe('dager', () => {
  const nye = (dager: number) => eo2([fristpost('F2', dager, ['K2-f'])]);
  const avslag = eo2([], [{ gjelder: 'K2-f', navn: 'A2' }]);
  it.each([
    ['RT-32', 'avslag', avslag, 20],
    ['RT-33', '30 dager', nye(30), 30],
    ['RT-34', '40 dager', nye(40), 40],
    ['RT-36', '0 dager', nye(0), 0],
  ])('%s: krav på 40 dager og %s', async (_, _hva, steg, blir) => {
    expect(dagene(await rapportFor([...dagene20(40), steg]))).toBe(blir);
  });

  it('RT-32: varselet kom for sent, og dagene står når svaret er godtatt', async () => {
    const r = await rapportFor([
      ...dagene20(40),
      svaret({
        spor: 'frist',
        varsel_i_tide: false,
        spesifisering_i_tide: true,
        hindring: true,
        dager: 30,
      }),
      aksepten('frist'),
    ]);
    expect(dagene(r)).toBe(20);
    expect(koe2(r).bestrider?.utsagn).toEqual([]);
    expect(r.hele_prosjektet.frist.bestrider).toBe(0);
  });

  const nullDager = (mer: Data) => [
    ...dagene20(40),
    svaret({
      spor: 'frist',
      varsel_i_tide: true,
      spesifisering_i_tide: true,
      hindring: true,
      dager: 0,
      ...mer,
    }),
    aksepten('frist'),
  ];
  it('RT-08: 0 dager er det fristen skal bli når byggherren sier det, og ellers et avslag', async () => {
    const bestrider = async (mer: Data) =>
      koe2(await rapportFor(nullDager(mer))).bestrider?.utsagn.map((u) => u.id);
    expect(await bestrider({ blir_null: true })).toEqual(['F1']);
    expect(await bestrider({})).toEqual([]);
  });

  it('RT-35: et krav på færre dager enn det som står, må bekreftes', async () => {
    expect(await avvistAv(dagene20(10))).toBe('KRAVET_ER_LAVERE');
    const steg = [...dagene20(10, { bekrefter_lavere_krav: true }), nye(10)];
    expect(dagene(await rapportFor(steg))).toBe(10);
  });

  it('RT-37: et krav på 0 dager tas ikke imot', async () => {
    expect(await avvistAv(dagene20(0, { bekrefter_lavere_krav: true }))).toBe('UGYLDIG_FORM');
  });
});

describe('flere poster i samme gruppe', () => {
  const krav = (kravposter: Data[]) => [
    endringsordren(1, [], [post('V1', 180_000), post('V2', 50_000)]),
    bestridelsen(2, 1, ['V1', 'V2']),
    kravet(2, kravposter),
  ];
  const mot = (bestrider: string, belop: number) => ({ bestrider, belop });
  const begge = krav([mot('V1', 300_000), mot('V2', 80_000)]);
  const p2 = 'K2-v#P2';
  const ny1 = (beloep: number, gjelder: string[]) => post('V3', beloep, { gjelder });
  const avslaa = (...gjelder: string[]) => gjelder.map((g, i) => ({ gjelder: g, navn: `A${i}` }));
  it.each([
    ['RT-38', begge, eo2([], avslaa(P1, p2)), 230_000, 0],
    ['RT-39', begge, eo2([ny1(300_000, [P1])], avslaa(p2)), 350_000, 120_000],
    ['RT-40', begge, eo2([ny1(330_000, [P1, p2])]), 330_000, 100_000],
    [
      'RT-41',
      krav([mot('V1', 250_000), mot('V1', 50_000), mot('V2', 80_000)]),
      eo2([ny1(200_000, [P1])], avslaa(p2, 'K2-v#P3')),
      250_000,
      20_000,
    ],
  ])('%s', async (_, steg, endringsordre, blir, forskjellen) => {
    const r = await foerOgEtter([...steg, endringsordre]);
    expect(r).toMatchObject({ oppgjoeret: blir, forskjellen });
    if (endringsordre.poster) expect(tillegget(r.etter, 'EO-2', 'V3')).toBe(forskjellen);
  });

  it('RT-42: byggherren svarer i KOE-en, og bare posten der kravet er avslått, er ute av bestridelsen', async () => {
    const steg = [
      ...begge,
      svaret({
        spor: 'vederlag',
        kravposter: [
          { post: 'P1', vurdering: 'godkjent' },
          { post: 'P2', vurdering: 'avslaatt' },
        ],
      }),
      aksepten('vederlag'),
    ];
    const r = await rapportFor(steg);
    expect(koe2(r).bestrider?.utsagn.map((u) => u.id)).toEqual(['V1']);
    expect(koe2(r).bestrider?.differansene).toMatchObject([{ etter_kravet: 300_000 }]);
    expect(r.hele_prosjektet.uenighet.sum).toBe(0);
    // Kravet om P2 er avgjort (EO-U74), så endringsordren tar ikke stilling til det.
    const endringsordre = eo2([ny1(300_000, [P1])]);
    expect(oppgjoeret(await rapportFor([...steg, endringsordre]))).toBe(350_000);
    expect(await avvistAv([...steg, eo2([ny1(300_000, [P1])], avslaa(p2))])).toBe(
      'KRAVET_ER_IKKE_I_SAKENE'
    );
  });

  it('EO-U75: en kravpost uten posten den gjelder, tas ikke imot når flere er bestridt', async () => {
    expect(await avvistAv(krav([mot('V1', 300_000), { belop: 80_000 }]))).toBe(
      'KRAVPOSTEN_UTEN_UTSAGN'
    );
  });
});

describe('bestridelsen etter at totalentreprenøren har godtatt svaret (EO-U74, EO-U59 regel 6)', () => {
  const vederlaget: Handling[] = [
    ...posten180(),
    svaret({ spor: 'vederlag', vurdering: 'avslaatt' }),
    aksepten('vederlag'),
  ];
  const fristen: Handling[] = [
    ...dagene20(40),
    svaret(fristsvaret({ dager: 0 })),
    aksepten('frist'),
  ];

  it('posten kan bestrides i en ny KOE når avslaget er godtatt', async () => {
    const steg = [...vederlaget, bestridelsen(3, 1, ['V1'])];
    expect(await avvistAv(steg)).toBeNull();
    const r = await rapportFor([...steg, kravet(3, [{ belop: 250_000 }])]);
    expect(r.endringsordrene[0].poster[0].bestridt_i).toBe('KOE-3');
    expect(r.hele_prosjektet.uenighet).toEqual({ sum: 70_000, regnet: 1, kan_ikke_regnes: 0 });
  });

  it('MM-U50: et nytt svar fra byggherren gjør ikke posten bestridt igjen', async () => {
    const revisjonen = {
      handling: 'revisjon',
      sak: 'KOE-2',
      spor: 'vederlag',
      navn: 'S3',
      vurdering: 'delvis',
      godkjent_belop: 240_000,
    } as Handling;
    const r = await rapportFor([...vederlaget, revisjonen]);
    expect(koe2(r).bestrider?.utsagn).toEqual([]);
    // Godtar totalentreprenøren beløpet i det nye svaret, er det den enigheten som gjelder.
    const enige = [...vederlaget, revisjonen, { ...aksepten('vederlag'), svar: 'S3' }];
    expect(koe2(await rapportFor(enige)).bestrider?.utsagn.map((x) => x.id)).toEqual(['V1']);
    expect(oppgjoeret(await rapportFor([...enige, eo2([ny(240_000)])]))).toBe(240_000);
  });

  it.each([
    ['vederlag', vederlaget, kravet(2, [{ belop: 280_000 }], { navn: 'K2-ny' })],
    ['frist', fristen, fristkravet(2, 35, { navn: 'K2-ny' })],
  ])('kravet om %s kan ikke tas inn igjen i den samme KOE-en', async (_, foer, nytt) => {
    expect(await avvistAv([...foer, nytt])).toBe('AVSLAGET_ER_GODTATT');
  });

  it('en ny endringsordre omfatter KOE-en uten å ta stilling til kravet, og posten står', async () => {
    expect(await avvistAv([...vederlaget, eo2([])])).toBeNull();
    expect(oppgjoeret(await rapportFor([...vederlaget, eo2([])]))).toBe(180_000);
    expect(await avvistAv([...vederlaget, eo2([ny(240_000)])])).toBe('KRAVET_ER_IKKE_I_SAKENE');
  });

  it.each([
    ['et subsidiært beløp', { vurdering: 'delvis', godkjent_belop: 240_000 }],
    ['avslaget på kravet', { vurdering: 'avslaatt' }],
  ])(
    'GR-U7: godtar totalentreprenøren %s mens forholdet er avslått, er posten fortsatt bestridt',
    async (_, svar) => {
      const betinget = svaret({ spor: 'vederlag', ...svar });
      (betinget.svar as Data[])[0].resultat = 'avslaatt';
      const r = await rapportFor([...posten180(), betinget, aksepten('vederlag')]);
      expect(koe2(r).bestrider?.utsagn.map((u) => u.id)).toEqual(['V1']);
      expect(r.hele_prosjektet.uenighet.sum).toBe(120_000);
    }
  );

  it('posten er fortsatt bestridt når byggherren godkjenner dager for en frist ingen post har', async () => {
    const r = await rapportFor([
      endringsordren(1, [], [fristpost('F1', 20)]),
      bestridelsen(2, 1, ['F1']),
      fristkravet(2, 40, {
        frister: [
          { frist_id: 1, dager: 40 },
          { frist_id: 2, dager: 10 },
        ],
      }),
      svaret(fristsvaret({ frister: [{ dager: 0 }, { dager: 10 }] })),
      aksepten('frist'),
    ]);
    expect(koe2(r).bestrider?.utsagn.map((u) => u.id)).toEqual(['F1']);
  });

  describe('to fristposter, der kravet om den ene fristen er avslått (EO-U75)', () => {
    const frist = (fristId: number, dager: number) => ({ frist_id: fristId, dager });
    const steg: Handling[] = [
      endringsordren(
        1,
        [],
        [fristpost('F1', 20), { ...fristpost('F2', 5), frister: [frist(2, 5)] }]
      ),
      bestridelsen(2, 1, ['F1', 'F2']),
      fristkravet(2, 40, { frister: [frist(1, 40), frist(2, 10)] }),
      svaret(fristsvaret({ frister: [{ dager: 30 }, { dager: 0 }] })),
      aksepten('frist'),
    ];
    it('bare posten der byggherren godkjente dager, er fortsatt bestridt', async () => {
      const r = await rapportFor(steg);
      expect(koe2(r).bestrider?.utsagn.map((u) => u.id)).toEqual(['F1']);
      const ny30 = { ...fristpost('F3', 30, ['K2-f']) };
      expect(dagene(await rapportFor([...steg, eo2([ny30])]))).toBe(35);
    });
  });
});

describe('svaret «blir 0 dager» (EO-U73 ledd 2)', () => {
  it('gjelder bare en frist posten har dager for', async () => {
    const steg = (foerste: Data, andre: Data): Handling[] => [
      ...dagene20(40, {
        frister: [
          { frist_id: 1, dager: 40 },
          { frist_id: 2, dager: 10 },
        ],
      }),
      svaret(fristsvaret({ frister: [foerste, andre] })),
    ];
    const nullet = { dager: 0, blir_null: true };
    expect(await avvistAv(steg({ dager: 0 }, nullet))).toBe('INGEN_POST_BLIR_NULL');
    expect(await avvistAv(steg(nullet, { dager: 0 }))).toBeNull();
  });
});

describe('partene er enige om svaret på fristen etter en ny kravversjon (KA-U92)', () => {
  /** Veien etter et svar med `frister` på en KOE som bestrider en post på 20 dager. */
  async function veien(frister: Data[]) {
    const krevd = (dager: number) => ({
      frister: frister.map((_, i) => ({ frist_id: i + 1, dager })),
    });
    // Uten utdypningen i punktet om hver frist setter klienten den under «Forbehold».
    const utdypninger = Object.fromEntries(
      ['Overtakelse', 'Mekanisk ferdigstillelse']
        .slice(0, frister.length)
        .map((navn) => [navn, 'Dagene er vurdert.'])
    );
    const k = await kjoert([
      ...dagene20(40, krevd(40)),
      svaret(fristsvaret({ frister, utdypninger })),
      { ...fristkravet(2, 30, krevd(30)), navn: 'K2-f2' },
    ]);
    return enighetsveien(utledJournal(await k.saker.get('KOE-2')!.journal(), KJERNE), 'frist');
  }
  const nullet = { dager: 0, blir_null: true };

  it.each([
    ['skal bli 0 dager', [nullet]],
    ['skal bli 0 dager, og en annen frist er godkjent', [nullet, { dager: 10 }]],
  ])('fristen %s, så byggherren sender et nytt svar først (EO-U73 ledd 2)', async (_, frister) => {
    expect(await veien(frister)).toMatchObject({ art: 'nytt_svar', grunn: 'blir_null' });
  });

  it('avslaget lar posten stå, så kravet trekkes (EO-U73 ledd 1)', async () => {
    expect(await veien([{ dager: 0 }])).toMatchObject({ art: 'trekk' });
  });

  it('dagene kan kreves når de er færre enn i posten, og bekreftes ved sendingen (EO-U73 ledd 3)', async () => {
    expect(await veien([{ dager: 15 }])).toMatchObject({
      art: 'nytt_krav',
      innhold: { frister: [{ frist_id: 1, dager: 15 }] },
    });
  });
});

describe('partene er enige om svaret på vederlaget etter en ny kravversjon (KA-U92)', () => {
  /** Veien i KOE-2 etter svaret på det siste kravet i `steg`, og et nytt krav med `nye`. */
  async function veien(
    steg: readonly Handling[],
    svarene: Data[],
    nye: Data[],
    mer: { svar?: Data; krav?: Data } = {}
  ) {
    const k = await kjoert([
      ...steg,
      svaret({
        spor: 'vederlag',
        kravposter: svarene.map((s, i) => ({ post: `P${i + 1}`, ...s })),
        ...mer.svar,
      }),
      { ...kravet(2, nye, mer.krav), navn: 'K2-v2' },
    ]);
    const vei = enighetsveien(
      utledJournal(await k.saker.get('KOE-2')!.journal(), KJERNE),
      'vederlag'
    );
    return k.navn.navngi(vei);
  }
  const delvis = (belop: number) => ({ vurdering: 'delvis', godkjent_belop: belop });
  const nullet = { ...delvis(0), blir_null: true };
  const avslaget = { vurdering: 'avslaatt' };
  const p1 = (belop: number) => ({ post: 'P1', belop });

  it('posten skal bli 0 kr, så byggherren sender et nytt svar først (EO-U73 ledd 2)', async () => {
    expect(await veien(posten180(), [nullet], [p1(280_000)])).toMatchObject({
      art: 'nytt_svar',
      grunn: 'blir_null',
    });
  });

  it('avslaget lar posten stå, så kravet trekkes (EO-U73 ledd 1)', async () => {
    expect(await veien(posten180(), [avslaget], [p1(280_000)])).toMatchObject({ art: 'trekk' });
  });

  it('beløpet kan kreves når det er lavere enn posten, og bekreftes ved sendingen (EO-U73 ledd 3)', async () => {
    expect(await veien(posten180(), [delvis(150_000)], [p1(280_000)])).toMatchObject({
      art: 'nytt_krav',
      innhold: { kravposter: [{ betegnelse: 'P1', bestrider: 'V1', beloep: 150_000 }] },
    });
  });

  it('mot et fradrag med beløp kreves tillegget byggherren godkjente (EO-U58)', async () => {
    expect(await veien(fradraget100(40_000), [delvis(25_000)], [p1(30_000)])).toMatchObject({
      art: 'nytt_krav',
      innhold: { kravposter: [{ betegnelse: 'P1', beloep: 25_000 }] },
    });
  });

  it('kravet om særskilt vederlagsjustering er trukket og kan ikke tas inn igjen, så byggherren sender et nytt svar først (EO-U59 regel 6)', async () => {
    const steg = [
      endringsordren(
        1,
        [],
        [post('V1', 180_000), post('V2', 50_000, { saerskilt: 'produktivitet' })]
      ),
      bestridelsen(2, 1, ['V1', 'V2']),
      kravet(2, [{ belop: 300_000 }], { produktivitet: 80_000 }),
    ];
    const svar = { produktivitet: { varslet_i_tide: true, ...delvis(60_000) } };
    const etter = (krav: Data) => veien(steg, [delvis(200_000)], [p1(280_000)], { svar, krav });
    expect(await etter({ produktivitet: 70_000 }), 'kontrollsak').toMatchObject({
      art: 'nytt_krav',
      innhold: { saerskilt: { produktivitet: { beloep: 60_000 } } },
    });
    expect(await etter({ trekker_saerskilt: true })).toMatchObject({
      art: 'nytt_svar',
      grunn: 'sperret',
    });
  });

  describe('to bestridte poster (EO-U75)', () => {
    const steg = [
      endringsordren(1, [], [post('V1', 180_000), post('V2', 50_000)]),
      bestridelsen(2, 1, ['V1', 'V2']),
      kravet(2, [
        { bestrider: 'V1', belop: 300_000 },
        { bestrider: 'V2', belop: 80_000 },
      ]),
    ];

    it('kravposten gjelder den posten byggherren svarte på, også når den nye versjonen sier en annen', async () => {
      const nye = [
        { ...p1(280_000), bestrider: 'V2' },
        { post: 'P2', bestrider: 'V2', belop: 70_000 },
      ];
      expect(await veien(steg, [delvis(200_000), avslaget], nye)).toMatchObject({
        art: 'nytt_krav',
        innhold: {
          kravposter: [{ betegnelse: 'P1', bestrider: 'V1', beloep: 200_000 }],
          trekker: ['K2-v2#P2'],
        },
      });
    });

    it('den ene posten skal bli 0 kr, så byggherren sender et nytt svar først', async () => {
      const nye = [
        { ...p1(280_000), bestrider: 'V1' },
        { post: 'P2', bestrider: 'V2', belop: 70_000 },
      ];
      expect(await veien(steg, [delvis(200_000), nullet], nye)).toMatchObject({
        art: 'nytt_svar',
        grunn: 'blir_null',
      });
    });
  });
});

describe('et fradrag bak to avslag (EO-U63)', () => {
  it('erstattes av en post når kravene mot det samlet er større enn fradraget', async () => {
    const kravposter = [{ belop: 60_000 }, { belop: 60_000 }];
    const steg: Handling[] = [
      ...bestridt(post('V1', -100_000), kravet(2, kravposter)),
      eo2(
        [],
        [
          { gjelder: P1, navn: 'A2' },
          { gjelder: 'K2-v#P2', navn: 'A3' },
        ]
      ),
      bestridelsen(3, 2, ['A2', 'A3']),
      kravet(3, [
        { bestrider: 'A2', belop: 60_000 },
        { bestrider: 'A3', belop: 60_000 },
      ]),
      endringsordren(3, ['KOE-3'], [post('V3', 20_000, { gjelder: ['K3-v#P1', 'K3-v#P2'] })]),
    ];
    expect(await avvistAv(steg)).toBeNull();
    expect(await foerOgEtter(steg)).toMatchObject({ oppgjoeret: 20_000, forskjellen: 120_000 });
  });
});

describe('enigheten i rapporten og sakslisten når avslaget er godtatt (EO-U73 ledd 1, #3308)', () => {
  /** Enigheten om sporet i KOE-2: de i rapporten og den i linja i sakslisten. */
  async function enighetene(steg: readonly Handling[], spor: 'vederlag' | 'frist') {
    const k = await kjoert(steg);
    const u = utledJournal(await k.saker.get('KOE-2')!.journal(), KJERNE);
    return {
      rapporten: koe2(await rapportFor(steg))[spor].enigheter,
      sakslisten: sakslinjen(u)[spor].enighet,
    };
  }
  const enige = (foer: Handling[], svar: Data): Handling[] => [
    ...foer,
    svaret(svar),
    aksepten(svar.spor as string),
  ];
  const avslaatt = { spor: 'vederlag', vurdering: 'avslaatt' };
  const blirNull = { spor: 'vederlag', vurdering: 'delvis', godkjent_belop: 0, blir_null: true };
  const v1 = { navn: 'V1', endringsordre: 'EO-1', beloep: 180_000 };
  const f1 = { navn: 'F1', endringsordre: 'EO-1', dager: 20 };
  const staarSomFoer = (staar?: Data[]) => (staar ? { avslaatt: staar } : {});

  it.each([
    ['RT-03: posten står på 180 000 kr', enige(posten180(), avslaatt), null, [v1]],
    ['RT-08: posten blir 0 kr', enige(posten180(), blirNull), 0, undefined],
    [
      'RT-17: fradraget på 100 000 kr står',
      enige(fradraget100(40_000), avslaatt),
      null,
      [{ ...v1, beloep: -100_000 }],
    ],
    [
      'RT-30: posten på regningsarbeid står uten beløp',
      enige(
        bestridt(
          post('V1', null, { oppgjoersform: 'regningsarbeid' }),
          kravet(2, [{ belop: 90_000 }])
        ),
        avslaatt
      ),
      null,
      [{ ...v1, beloep: null }],
    ],
  ])('%s', async (_, steg, beloep, staar) => {
    const { rapporten: enigheter, sakslisten } = await enighetene(steg, 'vederlag');
    const enigheten = { virkning: 'virksom', beloep, uten_fast_beloep: [], ...staarSomFoer(staar) };
    expect(enigheter).toEqual([enigheten]);
    expect(sakslisten).toEqual(enigheten);
  });

  it('EO-U75: bare posten med avslått krav står som før når svaret godkjenner et beløp for den andre', async () => {
    const steg = enige(
      [
        endringsordren(1, [], [post('V1', 180_000), post('V2', 50_000)]),
        bestridelsen(2, 1, ['V1', 'V2']),
        kravet(2, [
          { belop: 300_000, bestrider: 'V1' },
          { belop: 90_000, bestrider: 'V2' },
        ]),
      ],
      {
        spor: 'vederlag',
        kravposter: [
          { post: 'P1', vurdering: 'avslaatt' },
          { post: 'P2', vurdering: 'delvis', godkjent_belop: 70_000 },
        ],
      }
    );
    const { rapporten: enigheter } = await enighetene(steg, 'vederlag');
    expect(enigheter).toEqual([
      { virkning: 'virksom', beloep: 70_000, uten_fast_beloep: [], avslaatt: [v1] },
    ]);
  });

  it('MM-U45 punkt 2: enigheten er ikke 0 kr når kravet mot den ene posten er avslått og den andre ikke har et fast beløp', async () => {
    const steg = enige(
      [
        endringsordren(1, [], [post('V1', 180_000), post('V2', 50_000)]),
        bestridelsen(2, 1, ['V1', 'V2']),
        kravet(2, [
          { belop: 300_000, bestrider: 'V1' },
          { belop: 90_000, bestrider: 'V2' },
        ]),
      ],
      {
        spor: 'vederlag',
        kravposter: [
          { post: 'P1', vurdering: 'avslaatt' },
          { post: 'P2', metode_akseptert: false, oensket_metode: 'regningsarbeid' },
        ],
      }
    );
    const { rapporten: enigheter, sakslisten } = await enighetene(steg, 'vederlag');
    const enigheten = {
      virkning: 'virksom',
      beloep: null,
      uten_fast_beloep: ['P2'],
      avslaatt: [v1],
    };
    expect(enigheter).toEqual([enigheten]);
    expect(sakslisten).toEqual(enigheten);
  });

  it('dagene i posten står også når kravet gjelder en annen frist enn posten har', async () => {
    const krav = fristkravet(2, 40, {
      frister: [{ frist_id: 2, dager: 40 }],
      bekrefter_lavere_krav: true,
    });
    const steg = enige(bestridt(fristpost('F1', 20), krav), fristsvaret({ dager: 0 }));
    const { rapporten: enigheter } = await enighetene(steg, 'frist');
    expect(enigheter).toMatchObject([
      { frister: [{ dager: null, avslaatt: [{ ...f1, frist: expect.any(String) }] }] },
    ]);
  });

  it('EO-U73 ledd 2: dagene kravet ikke nevner, står ikke når byggherren godkjenner dager for en annen frist i posten', async () => {
    const f1MedTo = {
      ...fristpost('F1', 20),
      frister: [
        { frist_id: 1, dager: 20 },
        { frist_id: 2, dager: 10 },
      ],
    };
    const krav = fristkravet(2, 30, {
      frister: [
        { frist_id: 1, dager: 30 },
        { navn: 'Prøvedrift', dager: 5 },
      ],
      bekrefter_lavere_krav: true,
    });
    const steg = enige(
      bestridt(f1MedTo, krav),
      fristsvaret({ frister: [{ dager: 30 }, { dager: 0 }] })
    );
    const { rapporten: enigheter } = await enighetene(steg, 'frist');
    expect(enigheter).toMatchObject([{ frister: [{ dager: 30 }, { dager: null, avslaatt: [] }] }]);
  });

  it('MM-U50 og D-8: enigheten om avslaget står også når byggherren har sendt et nytt svar', async () => {
    const steg = [
      ...enige(posten180(), avslaatt),
      {
        handling: 'revisjon',
        sak: 'KOE-2',
        spor: 'vederlag',
        navn: 'S3',
        vurdering: 'delvis',
        godkjent_belop: 240_000,
      } as Handling,
    ];
    const { rapporten: enigheter } = await enighetene(steg, 'vederlag');
    expect(enigheter).toEqual([
      { virkning: null, beloep: null, uten_fast_beloep: [], avslaatt: [v1] },
    ]);
  });

  it('en KOE som ikke bestrider noe, har enighet om 0 kr når avslaget er godtatt', async () => {
    const steg: Handling[] = [
      {
        handling: 'krav',
        sak: 'KOE-2',
        spor: 'forhold',
        navn: 'K2-g',
        hovedkategori: 'endring',
        underkategori: 'irregulaer_endring',
      },
      kravet(2, [{ belop: 300_000 }]),
      {
        ...svaret(avslaatt),
        svar: [
          { spor: 'forhold', navn: 'S2-g', resultat: 'godkjent', varslet_i_tide: true },
          { navn: 'S2-x', ...avslaatt },
        ],
      },
      aksepten('vederlag'),
    ];
    const { rapporten: enigheter } = await enighetene(steg, 'vederlag');
    expect(enigheter).toEqual([{ virkning: 'virksom', beloep: 0, uten_fast_beloep: [] }]);
  });

  it.each([
    ['RT-32: dagene står på 20 dager', {}, null, [f1]],
    ['RT-08: fristforlengelsen blir 0 dager', { blir_null: true }, 0, undefined],
  ])('%s', async (_, mer, dager, staar) => {
    const steg = enige(dagene20(40), fristsvaret({ dager: 0, ...mer }));
    const { rapporten: enigheter, sakslisten } = await enighetene(steg, 'frist');
    const frist = { betegnelse: expect.any(String), dager, ...staarSomFoer(staar) };
    expect(enigheter).toEqual([
      {
        virkning: 'virksom',
        frister: [{ ...frist, id: expect.any(String), siste_betegnelse: expect.any(String) }],
      },
    ]);
    expect(sakslisten).toEqual({ virkning: 'virksom', frister: [frist] });
  });
});

describe('regnestykket for uenigheten i rapporten (EO-U58, EO-U74, EO-U75)', () => {
  const stykket = async (steg: readonly Handling[]) =>
    koe2(await rapportFor(steg)).bestrider!.differansene[0];

  it('mot et fradrag er det fradraget blir med kravet, minus fradraget som står', async () => {
    expect(await stykket(fradraget100(40_000))).toMatchObject({
      etter_kravet: -60_000,
      i_endringsordren: -100_000,
      differanse: 40_000,
    });
  });

  it('er 0 kr når partene er enige om et beløp mot en post uten beløp', async () => {
    const regning = post('V1', null, { oppgjoersform: 'regningsarbeid' });
    const steg = [
      ...bestridt(regning, kravet(2, [{ belop: 90_000 }])),
      svaret({ spor: 'vederlag', vurdering: 'delvis', godkjent_belop: 80_000 }),
      aksepten('vederlag'),
    ];
    expect(await stykket(steg)).toMatchObject({
      i_endringsordren: null,
      differanse: 0,
      enige: true,
    });
  });
});

describe('en ny bestridelse etter avslaget', () => {
  const paaNytt = 'K3-v#P1';
  const etterAvslaget = (foer: Data, krevd1: Data, krevd2: Data): Handling[] => [
    ...bestridt(foer, kravet(2, [krevd1])),
    eo2([], AVSLAG),
    bestridelsen(3, 2, ['A2']),
    kravet(3, [krevd2]),
  ];
  const ny3 = (beloep: number) => post('V3', beloep, { gjelder: [paaNytt] });
  const eo3 = (poster: Data[], avslag: Data[] = []) => endringsordren(3, ['KOE-3'], poster, avslag);
  const avslagIgjen = [{ gjelder: paaNytt, navn: 'A3' }];
  const posten = etterAvslaget(post('V1', 180_000), { belop: 300_000 }, { belop: 300_000 });

  it('RT-43: den nye posten erstatter både avslaget og posten som sto', async () => {
    const r = await foerOgEtter([...posten, eo3([ny3(260_000)])]);
    expect(r).toMatchObject({ oppgjoeret: 260_000, forskjellen: 80_000 });
    expect(tillegget(r.etter, 'EO-3', 'V3')).toBe(80_000);
    expect(r.etter.endringsordrene[0].poster[0].erstattet_av.map((u) => u.id)).toEqual(['V3']);
  });

  it('RT-44: posten står når byggherren avslår igjen', async () => {
    const r = await foerOgEtter([...posten, eo3([], avslagIgjen)]);
    expect(r).toMatchObject({ oppgjoeret: 180_000, forskjellen: 0 });
  });

  it('RT-45: uenigheten er kravet minus posten som står', async () => {
    const r = await rapportFor(posten);
    expect(oppgjoeret(r)).toBe(180_000);
    expect(r.hele_prosjektet.uenighet).toEqual({ sum: 120_000, regnet: 1, kan_ikke_regnes: 0 });
  });

  it('RT-46: et fradrag bak avslaget behandles som fradraget selv', async () => {
    const krav = { belop: 40_000 };
    const steg = [...etterAvslaget(post('V1', -100_000), krav, krav), eo3([ny3(-60_000)])];
    expect(await foerOgEtter(steg)).toMatchObject({ oppgjoeret: -60_000, forskjellen: 40_000 });
  });

  it('RT-47: et avslag på et krav som aldri ga noen post, lar ingenting stå', async () => {
    const steg: Handling[] = [
      { ...bestridelsen(2, 1, []), underkategori: 'irregulaer_endring', bestrider: undefined },
      kravet(2, [{ belop: 80_000 }]),
      eo2([], AVSLAG),
      bestridelsen(3, 2, ['A2']),
      kravet(3, [{ belop: 80_000 }]),
    ];
    expect((await rapportFor(steg)).hele_prosjektet.uenighet.sum).toBe(80_000);
    const r = await foerOgEtter([...steg, eo3([], avslagIgjen)]);
    expect(r).toMatchObject({ oppgjoeret: 0, forskjellen: 0 });
  });

  it('RT-48: uenigheten kan ikke regnes når posten som står, er uten beløp', async () => {
    const regning = post('V1', null, { oppgjoersform: 'regningsarbeid' });
    const krav = { belop: 90_000 };
    const r = await rapportFor(etterAvslaget(regning, krav, krav));
    expect(r.hele_prosjektet.i_endringsordrer.uten_beloep).toBe(1);
    expect(r.hele_prosjektet.uenighet).toEqual({ sum: 0, regnet: 0, kan_ikke_regnes: 1 });
  });

  it('RT-49: en post erstatter både avslaget og fradraget uten beløp', async () => {
    const steg = etterAvslaget(fradragUtenBeloep('V1'), ENHETSPRISER, ENHETSPRISER);
    const r = await rapportFor([...steg, eo3([ny3(40_000)])]);
    expect(r.hele_prosjektet.i_endringsordrer).toMatchObject({
      sum: 40_000,
      fradrag_uten_beloep: 0,
    });
    expect(tillegget(r, 'EO-3', 'V3')).toBeNull();
  });

  it('EO-U49 punkt 38 og 40: posten bak avslaget kan ikke bestrides ved siden av avslaget', async () => {
    const steg = [...posten.slice(0, -2), bestridelsen(3, 1, ['V1'])];
    expect(await avvistAv(steg)).toBe('UTSAGNET_ER_GJORT_OPP');
  });
});
