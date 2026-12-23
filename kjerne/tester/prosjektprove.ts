/**
 * Metodeprøve: et konstruert prosjekt sendt gjennom kjernen og telleregelen (EO-U59, EO-U64, #3185).
 * Skriptet lager krav om endringsordre, endringsordrer med fradrag, bestridelser og endringsordrer
 * som erstatter, fra et frø og andelene i `ANDELER`, og sender dem som kommandoer. Det skriver hva
 * kjernen avviste, hvor lange kjedene ble, og om tellingen stemmer med skriptets eget regnskap.
 * Et avvik gir utgangskoden 1.
 *
 * Prosjektet er konstruert. Andelene er antakelser, ikke målinger, så prøven viser hvordan
 * modellen oppfører seg under dem, og ikke hvordan et ekte prosjekt ser ut. Skriptets regnskap
 * er skrevet etter vedtakene av samme hånd som leser kjernen, og et samsvar er ikke bevis for at
 * regelen er riktig (`.claude/rules/tester.md`, «Domeneforventninger og metodeprøver»). Prøven har
 * ingen særskilt vederlagsjustering og ingen bestridte poster om fristen.
 *
 *   node kjerne/tester/prosjektprove.ts [--koe 300] [--froe 1] [--runder 2] [--flere 0.5] [--bestrides 0.15]
 */

import type { Rapportsummer } from '../utledning/rapport.ts';
import { minnebane, type Bane } from './bane.ts';
import { sakskodeFra } from './brukerforloep.ts';
import { Kjoering } from './kjoerer.ts';

const arg = (navn: string, standard: number): number => {
  const i = process.argv.indexOf(`--${navn}`);
  return i < 0 ? standard : Number(process.argv[i + 1]);
};
const ANTALL_KOE = arg('koe', 300);
const FROE = arg('froe', 1);
const RUNDER = arg('runder', 2);

/** Antakelsene om prosjektet. Hver andel er sannsynligheten for utfallet. */
const ANDELER = {
  kravUtenBeloep: 0.12,
  /** Et krav med fast beløp har også en kravpost etter regningsarbeid (#3186). */
  kravpostUtenBeloepITillegg: 0.1,
  kravMedFrist: 0.4,
  trukket: 0.03,
  faarEndringsordre: 0.6,
  postUtenBeloep: 0.05,
  avslagIEndringsordren: 0.05,
  endringsordreUtenKrav: 0.1,
  fradragMedBeloep: 0.15,
  fradragUtenBeloep: 0.08,
  /** En endringsordre omfatter ett krav, eller to til fire med denne andelen. */
  flereKravIEndringsordren: arg('flere', 0.5),
  bestrides: arg('bestrides', 0.15),
  /** Kravet som bestrider en post, bestrider også en annen post i samme endringsordre. */
  toBestridesSamlet: 0.4,
  /** Utsagnet som er bestridt, erstattes av to poster. */
  erstattesAvTo: 0.2,
  bestridelsenTrekkes: 0.1,
  bestridelsenGjoeresOpp: 0.5,
};

/** mulberry32, så samme frø gir samme prosjekt. */
function tilfeldig(froe: number): () => number {
  let a = froe >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const r = tilfeldig(FROE);
const skjer = (andel: number): boolean => r() < andel;
const mellom = (fra: number, til: number): number => fra + Math.floor(r() * (til - fra + 1));
const tusen = (n: number): number => Math.max(1000, Math.round(n / 1000) * 1000);

/** Et utsagn i en endringsordre, slik skriptet fører det. */
interface Utsagn {
  navn: string;
  eo: string;
  /** Beløpet i kroner, `null` for en post uten beløp, 0 for et avslag. */
  beloep: number | null;
  avslag: boolean;
  fradrag: boolean;
  erstattet: boolean;
  /** En ny endringsordre har tatt stilling til bestridelsen, så bare det som står der, bestrides. */
  gjortOpp: boolean;
  /** Postene som gjelder: posten selv, eller for et avslag postene det lot stå (EO-U73 ledd 1). */
  staar: Utsagn[];
  arbeid: Arbeid | null;
}
/** En kravpost, med utsagnet den gjelder i en KOE som bestrider (EO-U75). */
interface Kravpost {
  beloep: number | null;
  mot: Utsagn | null;
}
/** Et krav om endringsordre, slik skriptet fører det. */
interface Krav {
  kode: string;
  /** De faste beløpene i kroner, `null` når ingen kravpost har det. */
  beloep: number | null;
  kravposter: Kravpost[];
  /** Kravpostene uten fast beløp. */
  utenBeloep: number;
  frist: number;
  trukket: boolean;
  iEndringsordre: boolean;
  bestrider: Utsagn[];
  arbeid: Arbeid;
}
/** Det samme arbeidet gjennom kravene og utsagnene om det. Kjernen har ikke begrepet. */
interface Arbeid {
  brev: number;
}

const krav: Krav[] = [];
const utsagn: Utsagn[] = [];
const endringsordrer = new Map<string, Utsagn[]>();
const medFristpost = new Set<string>();
const avvist = new Map<string, { antall: number; eksempel: string }>();
let loepenummer = 0;
let eoNummer = 0;
let navnenummer = 0;
const gjelderFradrag = (u: Utsagn): boolean => u.staar.some((s) => s.fradrag);
/** Beløpet som står bak utsagnet, `null` når det er uten beløp. */
const beloepetBak = (u: Utsagn): number | null =>
  u.staar.reduce<number | null>(
    (sum, s) => (sum === null || s.beloep === null ? null : sum + s.beloep),
    0
  );
const nyttNavn = (forstavelse: string): string => `${forstavelse}${++navnenummer}`;

const foerste = minnebane({ sakskode: sakskodeFra('KOE-1'), sakstittel: 'KOE-1' });
const k = new Kjoering(foerste);
const baner = new Map<string, Bane>([['KOE-1', foerste]]);

function sak(kode: string): void {
  if (baner.has(kode)) return;
  const sakskode = sakskodeFra(kode);
  const bane = minnebane({ sakskode, sakstittel: kode, tom: sakskode.kode === 'eo' });
  baner.set(kode, bane);
  k.leggTilSak(bane);
}

/** Sender handlingen og fører en avvisning. Svarer med om kjernen godtok den. */
async function send(h: Record<string, unknown>): Promise<boolean> {
  let regel: string;
  try {
    const u = await k.send(h as never);
    if (!u || u.godtatt) return true;
    regel = `${u.avvisning.regel}: ${u.avvisning.melding}`;
  } catch (e) {
    regel = `kjøreren: ${(e as Error).message}`;
  }
  const noekkel = `${String(h.handling)}${h.spor ? ` (${String(h.spor)})` : ''} · ${regel.replace(/[A-ZÆØÅ]+-\d+|[VKAF]\d+(-[a-z])?(#P\d)?/g, '…')}`;
  const rad = avvist.get(noekkel) ?? { antall: 0, eksempel: regel };
  rad.antall++;
  avvist.set(noekkel, rad);
  return false;
}

/**
 * Et krav om endringsordre i en ny sak. `bestrider` gjør det til et krav som bestrider utsagnene.
 * Med `ogsaaUtenBeloep` har kravet en kravpost etter regningsarbeid ved siden av beløpet.
 */
async function nyttKrav(
  arbeid: Arbeid,
  beloep: number | null,
  ogsaaUtenBeloep: boolean,
  bestrider: Utsagn[]
): Promise<Krav | null> {
  const kode = `KOE-${++loepenummer}`;
  sak(kode);
  const paaberopelse = await send({
    handling: 'krav',
    sak: kode,
    spor: 'forhold',
    navn: `${kode}-g`,
    underkategori: bestrider.length ? 'endringsordre' : 'irregulaer_endring',
    ...(bestrider.length
      ? { bestrider: { sak: bestrider[0].eo, utsagn: bestrider.map((u) => u.navn) } }
      : {}),
  });
  if (!paaberopelse) return null;
  const utenBeloep = {
    oppgjoersform: bestrider.some(gjelderFradrag) ? 'enhetspriser' : 'regningsarbeid',
  };
  // EO-U75: hver bestridt post har sin kravpost, med en like stor del av beløpet.
  const mot = bestrider.length ? bestrider : [null];
  const del = beloep === null ? null : tusen(beloep / mot.length);
  const kravposter: Kravpost[] = mot.map((u) => ({ beloep: del, mot: u }));
  if (ogsaaUtenBeloep) kravposter.push({ beloep: null, mot: mot[0] });
  const sendt = await send({
    handling: 'krav',
    sak: kode,
    spor: 'vederlag',
    navn: `${kode}-v`,
    kravposter: kravposter.map((p) => ({
      ...(p.beloep === null ? utenBeloep : { belop: p.beloep }),
      ...(p.mot ? { bestrider: p.mot.navn } : {}),
    })),
    // EO-U73 ledd 3: kravene i prøven kan være lavere enn det som står.
    ...(bestrider.length ? { bekrefter_lavere_krav: true } : {}),
  });
  if (!sendt) return null;
  const nytt: Krav = {
    kode,
    beloep: del === null ? null : del * mot.length,
    kravposter,
    utenBeloep: kravposter.filter((p) => p.beloep === null).length,
    frist: 0,
    trukket: false,
    iEndringsordre: false,
    bestrider,
    arbeid,
  };
  if (!bestrider.length && skjer(ANDELER.kravMedFrist)) {
    const dager = mellom(2, 30);
    if (
      await send({
        handling: 'krav',
        sak: kode,
        spor: 'frist',
        navn: `${kode}-f`,
        frister: [{ frist_id: 1, dager }],
      })
    )
      nytt.frist = dager;
  }
  arbeid.brev++;
  krav.push(nytt);
  return nytt;
}

/** Oppgjørsformen til en post om vederlag, etter beløpet og om den er et fradrag. */
const formen = (beloep: number | null, fradrag: boolean): Record<string, unknown> =>
  beloep !== null
    ? { oppgjoersform: 'tilbud', beloep }
    : fradrag
      ? { oppgjoersform: 'enhetspriser', fradrag: true }
      : { oppgjoersform: 'regningsarbeid' };

/** En endringsordre som omfatter kravene, med en post eller et avslag for hver kravpost. */
async function nyEndringsordre(omfatter: Krav[]): Promise<void> {
  const kode = `EO-${++eoNummer}`;
  sak(kode);
  const poster: Record<string, unknown>[] = [];
  const avslag: Record<string, unknown>[] = [];
  const nye: Utsagn[] = [];
  const nyPost = (
    beloep: number | null,
    fradrag: boolean,
    arbeid: Arbeid | null,
    resten: Record<string, unknown>
  ): void => {
    const navn = nyttNavn('V');
    poster.push({ spor: 'vederlag', gjelder: [], navn, ...formen(beloep, fradrag), ...resten });
    const post: Utsagn = {
      navn,
      eo: kode,
      beloep,
      avslag: false,
      fradrag,
      erstattet: false,
      gjortOpp: false,
      staar: [],
      arbeid,
    };
    post.staar.push(post);
    nye.push(post);
  };
  const erstattes = new Set<Utsagn>();
  for (const x of omfatter) {
    const noekkel = (p: Kravpost): string => `${x.kode}-v#P${x.kravposter.indexOf(p) + 1}`;
    // Kravposten uten beløp ved siden av de andre får alltid en egen post.
    const ekstra = x.beloep !== null ? x.kravposter.filter((p) => p.beloep === null) : [];
    const resten = x.kravposter.filter((p) => !ekstra.includes(p));
    const gjelder = resten.map(noekkel);
    const [bestridt] = x.bestrider;
    for (const p of ekstra) if (p.mot) erstattes.add(p.mot);
    if (skjer(ANDELER.avslagIEndringsordren))
      for (const p of resten) {
        const navn = nyttNavn('A');
        avslag.push({ navn, gjelder: noekkel(p) });
        nye.push({
          navn,
          eo: kode,
          beloep: 0,
          avslag: true,
          fradrag: false,
          erstattet: false,
          gjortOpp: false,
          staar: p.mot && !erstattes.has(p.mot) ? [...p.mot.staar] : [],
          arbeid: x.arbeid,
        });
      }
    else {
      for (const u of x.bestrider) erstattes.add(u);
      const staar = x.bestrider.reduce((sum, u) => sum + (beloepetBak(u) ?? 0), 0);
      if (bestridt && gjelderFradrag(bestridt)) {
        // EO-U63: et fradrag, eller en post når det nye beløpet er 0 kr eller mer.
        const ukjent = beloepetBak(bestridt) === null;
        const fra = ukjent ? -tusen(mellom(5, 80) * 1000) : staar;
        const beloep = skjer(ukjent ? 0.5 : ANDELER.postUtenBeloep)
          ? null
          : fra + Math.round(((x.beloep ?? 0) * r()) / 1000) * 1000;
        nyPost(beloep, beloep === null || beloep < 0, x.arbeid, { gjelder });
      } else {
        const utenBeloep = x.beloep === null || skjer(ANDELER.postUtenBeloep);
        // Posten som gjør opp en bestridelse, ligger mellom det den erstatter og kravet.
        const fra = bestridt ? staar : (x.beloep ?? 0) * 0.6;
        const beloep = utenBeloep ? null : tusen(fra + r() * ((x.beloep ?? 0) - fra));
        nyPost(beloep, false, x.arbeid, { gjelder });
        if (bestridt && skjer(ANDELER.erstattesAvTo))
          nyPost(tusen(mellom(5, 60) * 1000), false, x.arbeid, {
            omtale: 'Arbeid i tillegg til kravposten.',
            erstatter: x.bestrider.map((u) => u.navn),
          });
      }
    }
    for (const p of ekstra) nyPost(null, false, x.arbeid, { gjelder: [noekkel(p)] });
    if (x.frist)
      poster.push({
        spor: 'frist',
        gjelder: [`${x.kode}-f`],
        navn: nyttNavn('F'),
        frister: [{ frist_id: 1, dager: Math.max(1, Math.round(x.frist * 0.7)) }],
      });
  }
  if (!omfatter.length)
    nyPost(tusen(mellom(20, 900) * 1000), false, null, {
      omtale: 'Arbeid uten krav om endringsordre.',
    });
  if (skjer(ANDELER.fradragMedBeloep))
    nyPost(-tusen(mellom(5, 120) * 1000), true, { brev: 0 }, { omtale: 'Arbeid som utgår.' });
  if (skjer(ANDELER.fradragUtenBeloep))
    nyPost(null, true, { brev: 0 }, { omtale: 'Mengder som utgår.' });
  const godtatt = await send({
    handling: 'utstede_endringsordre',
    sak: kode,
    sakstittel: `Endringsordren ${kode}`,
    omfatter: omfatter.map((x) => x.kode),
    beskrivelse: 'Endringen byggherren pålegger.',
    poster,
    ...(avslag.length ? { avslag } : {}),
  });
  if (!godtatt) return;
  for (const x of omfatter) {
    x.iEndringsordre = true;
    for (const u of x.bestrider) u.gjortOpp = true;
  }
  for (const u of erstattes) for (const v of [u, ...u.staar]) v.erstattet = true;
  for (const arbeid of new Set(nye.map((u) => u.arbeid))) if (arbeid) arbeid.brev++;
  if (omfatter.some((x) => x.frist)) medFristpost.add(kode);
  utsagn.push(...nye);
  endringsordrer.set(kode, nye);
}

/** Deler kravene i endringsordrer med ett til fire krav hver. */
async function endringsordrerFor(kandidater: Krav[]): Promise<void> {
  for (let i = 0; i < kandidater.length; ) {
    const antall = skjer(ANDELER.flereKravIEndringsordren) ? mellom(2, 4) : 1;
    await nyEndringsordre(kandidater.slice(i, i + antall));
    i += antall;
  }
}

const start = Date.now();
for (let i = 0; i < ANTALL_KOE; i++) {
  const beloep = skjer(ANDELER.kravUtenBeloep) ? null : tusen(Math.exp(10.5 + r() * 5));
  const nytt = await nyttKrav(
    { brev: 0 },
    beloep,
    beloep !== null && skjer(ANDELER.kravpostUtenBeloepITillegg),
    []
  );
  if (nytt && skjer(ANDELER.trukket))
    nytt.trukket = await send({ handling: 'trekk', sak: nytt.kode, spor: 'vederlag' });
}
await endringsordrerFor(krav.filter((x) => !x.trukket && skjer(ANDELER.faarEndringsordre)));
for (let i = 0; i < Math.round(eoNummer * ANDELER.endringsordreUtenKrav); i++)
  await nyEndringsordre([]);

/** Kravet som bestrider utsagnet, og som ikke er trukket. */
const bestrides = (u: Utsagn): boolean =>
  krav.some((x) => !x.trukket && x.bestrider.some((b) => b === u));

for (let runde = 0; runde < RUNDER; runde++) {
  const aapne = utsagn.filter((u) => u.arbeid && !u.erstattet && !u.gjortOpp && !bestrides(u));
  const nye: Krav[] = [];
  for (const u of aapne) {
    if (bestrides(u) || !skjer(ANDELER.bestrides)) continue;
    // EO-U58: et krav som bestrider et fradrag, bestrider bare fradraget.
    const andre = aapne.find(
      (x) => x !== u && x.eo === u.eo && !gjelderFradrag(x) && !bestrides(x)
    );
    const valgt =
      !gjelderFradrag(u) && andre && skjer(ANDELER.toBestridesSamlet) ? [u, andre] : [u];
    // Det opprinnelige kravet for hvert arbeid postene gjelder, én gang.
    const krevde = [...new Set(valgt.map((x) => x.arbeid))].map(
      (arbeid) => krav.find((x) => x.arbeid === arbeid)?.beloep ?? null
    );
    const bak = beloepetBak(u);
    const beloep = gjelderFradrag(u)
      ? bak === null
        ? null
        : tusen(-bak * (0.1 + r() * 1.2))
      : krevde.some((b) => b === null)
        ? null
        : krevde.reduce<number>((sum, b) => sum + b!, 0);
    const nytt = await nyttKrav(
      u.arbeid!,
      beloep,
      !gjelderFradrag(u) && beloep !== null && skjer(ANDELER.kravpostUtenBeloepITillegg),
      valgt
    );
    if (!nytt) continue;
    if (skjer(ANDELER.bestridelsenTrekkes))
      nytt.trukket = await send({ handling: 'trekk', sak: nytt.kode, spor: 'vederlag' });
    if (!nytt.trukket) nye.push(nytt);
  }
  await endringsordrerFor(nye.filter(() => skjer(ANDELER.bestridelsenGjoeresOpp)));
}

/* ── Skriptets eget regnskap etter EO-U59 og EO-U64, mot tellingen i kjernen ── */
const kroner = (n: number): string => `${Math.round(n).toLocaleString('nb-NO')} kr`;
const bladposter = utsagn.filter((u) => !u.erstattet && !u.avslag);
const ventetEo = bladposter.reduce((a, u) => a + (u.beloep ?? 0), 0);
const utenBeloep = bladposter.filter((u) => u.beloep === null);
const utenfor = krav.filter((x) => !x.bestrider.length && !x.trukket && !x.iEndringsordre);
const ventetKrav = utenfor.reduce((a, x) => a + (x.beloep ?? 0), 0);
const aapneBestridelser = krav.filter((x) => x.bestrider.length && !x.iEndringsordre && !x.trukket);
const regnes = aapneBestridelser.filter(
  (x) => x.beloep !== null && !x.utenBeloep && x.bestrider.every((u) => beloepetBak(u) !== null)
);
const ventetUenighet = regnes.reduce(
  (a, x) =>
    a + x.beloep! - x.bestrider.reduce((b, u) => b + (gjelderFradrag(u) ? 0 : beloepetBak(u)!), 0),
  0
);

const t = await k.telling();
const bestridende = t.koene.filter((x) => x.bestridelse);
const tall = (oere: bigint): number => Number(oere) / 100;
const linjer: [string, number, number][] = [
  ['Summen av endringsordrene', ventetEo, tall(t.summenAvEndringsordrene)],
  ['Summen av kravene', ventetKrav, tall(t.summenAvKravene)],
  ['Uenigheten om endringsordrene', ventetUenighet, tall(t.uenigheten.sum)],
];
const antall: [string, number, number][] = [
  ['Poster uten beløp', utenBeloep.filter((u) => !u.fradrag).length, t.posterUtenBeloep],
  ['Fradrag uten beløp', utenBeloep.filter((u) => u.fradrag).length, t.fradragUtenBeloep],
  ['Krav som bestrider og står for seg', aapneBestridelser.length, bestridende.length],
  [
    'Krav der differansen ikke kan regnes',
    aapneBestridelser.length - regnes.length,
    t.uenigheten.kanIkkeRegnes,
  ],
  ['Krav uten beløp', utenfor.filter((x) => x.beloep === null).length, t.kravUtenBeloep],
  ['Kravposter uten beløp', utenfor.reduce((a, x) => a + x.utenBeloep, 0), t.kravposterUtenBeloep],
  [
    'Krav om fristforlengelse',
    krav.filter((x) => x.frist && !x.bestrider.length && !x.iEndringsordre).length,
    t.fristen.krav,
  ],
  ['Endringsordrer med fristforlengelse', medFristpost.size, t.fristen.endringsordrer],
];

const ulike = bestridende.flatMap((b) => {
  const x = krav.find((y) => baner.get(y.kode)!.sakId === b.sak)!;
  if (!aapneBestridelser.includes(x))
    return [`${x.kode} er trukket, og kjernen fører det blant kravene som bestrider`];
  if (b.bestridelse!.differansene.some((d) => d.beloep === null) === !regnes.includes(x)) return [];
  const bestridt = x.bestrider.map(
    (u) => `${u.navn} i ${u.eo} (${u.avslag ? 'avslag' : (u.beloep ?? 'uten beløp')})`
  );
  return [`${x.kode} krever ${x.beloep ?? 'uten beløp'} mot ${bestridt.join(' og ')}`];
});

/* ── Radene i rapporten mot summene i den (#3098) ── */
const rapport = await k.rapporten('2026-12-31');
const hele = rapport.hele_prosjektet;
const iGruppene = (f: (s: Rapportsummer) => number): number =>
  rapport.gruppene.reduce((a, g) => a + f(g.summer), 0);
const postrader = rapport.endringsordrene.flatMap((e) => e.poster);
const avRadene: [string, number, number][] = [
  ['Krevd: gruppene', hele.krevd.sum, iGruppene((x) => x.krevd.sum)],
  [
    'Krevd: radene',
    hele.krevd.sum,
    rapport.koene
      .filter((x) => x.vederlag.stilling === 'krevd')
      .reduce((a, x) => a + x.vederlag.krav!.beloep!, 0),
  ],
  [
    'I endringsordrer: gruppene',
    hele.i_endringsordrer.sum,
    iGruppene((x) => x.i_endringsordrer.sum),
  ],
  [
    'I endringsordrer: radene for postene',
    hele.i_endringsordrer.sum,
    postrader.reduce((a, p) => a + p.telles, 0),
  ],
  ['Uenigheten: gruppene', hele.uenighet.sum, iGruppene((x) => x.uenighet.sum)],
  [
    'Uenigheten: radene',
    hele.uenighet.sum,
    rapport.koene
      .flatMap((x) => x.bestrider?.differansene ?? [])
      .reduce((a, d) => a + (d.differanse ?? 0), 0),
  ],
  [
    'Uenigheten: kjedene',
    hele.uenighet.sum,
    rapport.kjedene
      .flatMap((x) => x.regnestykker)
      .reduce((a, r) => a + (r.art === 'uenighet' ? (r.differanse ?? 0) : 0), 0),
  ],
];

/**
 * Utsagnene som skal stå i én kjede hver: bestridt, erstattet eller erstatter, eller svarer på et
 * vederlagskrav i en KOE som bestrider eller har bestridt (U-18 i BF-53).
 */
const harBestridt = new Set(
  krav.filter((x) => x.bestrider.length && !x.trukket).map((x) => x.kode)
);
const varBestridt = new Set(
  krav.filter((x) => !x.trukket).flatMap((x) => x.bestrider.map((u) => k.navn.id(u.navn)))
);
const iKjedeneEtterRadene = rapport.endringsordrene
  .flatMap((e) => [...e.poster, ...e.fristposter, ...e.avslag])
  .filter(
    (x) =>
      varBestridt.has(x.id) ||
      x.erstattet_av.length ||
      x.erstatter.length ||
      x.svarer_paa.some((s) => s.spor === 'vederlag' && harBestridt.has(k.kodeFor(s.sak_id)))
  )
  .map((x) => x.id);
const iKjedene = rapport.kjedene
  .flatMap((x) => x.ledd)
  .flatMap((l) => (l.art === 'endringsordre' ? l.utsagn.map((x) => x.id) : []));
const ulikeKjeder = [...iKjedene].sort().join() !== [...iKjedeneEtterRadene].sort().join();

const arbeidene = [...new Set(krav.map((x) => x.arbeid))];
const lengder = new Map<number, number>();
for (const a of arbeidene) lengder.set(a.brev, (lengder.get(a.brev) ?? 0) + 1);
const alleBrev =
  utsagn.filter((u) => !u.avslag).reduce((a, u) => a + (u.beloep ?? 0), 0) +
  krav.reduce((a, x) => a + (x.beloep ?? 0), 0);

const ut: string[] = [];
ut.push(
  `# Prosjektprøven: ${krav.length} krav om endringsordre og ${endringsordrer.size} endringsordrer (frø ${FROE})`,
  ''
);
ut.push(
  `Kjørt på ${((Date.now() - start) / 1000).toFixed(1)} s. Andelene: ${JSON.stringify(ANDELER)}`,
  ''
);
ut.push(
  '## Tellingen i kjernen mot skriptets regnskap',
  '',
  '| Tall | Skriptet | Kjernen | Avvik |',
  '| --- | ---: | ---: | ---: |'
);
for (const [navn, ventet, faktisk] of linjer)
  ut.push(`| ${navn} | ${kroner(ventet)} | ${kroner(faktisk)} | ${kroner(faktisk - ventet)} |`);
for (const [navn, ventet, faktisk] of antall)
  ut.push(`| ${navn} | ${ventet} | ${faktisk} | ${faktisk - ventet} |`);
if (ulike.length)
  ut.push(
    '',
    'Kravene som bestrider, der skriptet og kjernen er uenige:',
    ...ulike.map((u) => `- ${u}`)
  );
ut.push(
  '',
  '## Summene i rapporten mot radene',
  '',
  '| Tall | Summen | Radene | Avvik |',
  '| --- | ---: | ---: | ---: |',
  ...avRadene.map(
    ([navn, summen, radene]) =>
      `| ${navn} | ${kroner(summen)} | ${kroner(radene)} | ${kroner(radene - summen)} |`
  ),
  '',
  `Utsagnene i kjedene: ${iKjedene.length}, og ${iKjedeneEtterRadene.length} etter radene.`,
  `Tilleggene i radene: ${postrader.filter((p) => p.tillegg).length}, og ${postrader.filter((p) => p.tillegg && p.tillegg.beloep === null).length} av dem kan ikke regnes.`
);
const antallet = (ut: Utsagn[]): string =>
  `${ut.length}, ${ut.filter((u) => u.erstattet).length} av dem erstattet og ${ut.filter(bestrides).length} bestridt`;
const fradragene = utsagn.filter((u) => u.fradrag);
ut.push(
  '',
  `Fradrag med beløp: ${antallet(fradragene.filter((u) => u.beloep !== null))}. Fradrag uten beløp: ${antallet(fradragene.filter((u) => u.beloep === null))}.`,
  `Krav som bestrider to poster samlet: ${krav.filter((x) => x.bestrider.length > 1).length}. Trukne krav som bestrider: ${krav.filter((x) => x.bestrider.length && x.trukket).length}.`
);
ut.push('', `Alle brevene lagt sammen uten relasjonene: ${kroner(alleBrev)}.`, '');
ut.push(
  '## Kjedene',
  '',
  'Et krav som bestrider to poster, er ført på arbeidet i den første.',
  '',
  '| Brev om det samme arbeidet | Antall |',
  '| ---: | ---: |'
);
for (const [brev, n] of [...lengder].sort((a, b) => a[0] - b[0])) ut.push(`| ${brev} | ${n} |`);
const medKjede = new Set(krav.filter((x) => x.bestrider.length).map((x) => x.arbeid)).size;
ut.push(
  '',
  `${medKjede} av ${arbeidene.length} arbeider har en bestridelse (${((medKjede / arbeidene.length) * 100).toFixed(1)} %).`,
  ''
);
ut.push('## Det kjernen avviste', '');
if (!avvist.size) ut.push('Ingenting.');
else {
  ut.push('| Antall | Handling og regel |', '| ---: | --- |');
  for (const [noekkel, { antall: n }] of [...avvist].sort((a, b) => b[1].antall - a[1].antall))
    ut.push(`| ${n} | ${noekkel} |`);
}
console.log(ut.join('\n'));
if (
  [...linjer, ...antall].some(([, ventet, faktisk]) => faktisk !== ventet) ||
  ulike.length ||
  ulikeKjeder
)
  process.exitCode = 1;
