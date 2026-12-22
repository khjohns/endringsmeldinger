/**
 * Metodeprøve: et konstruert prosjekt sendt gjennom kjernen og telleregelen (EO-U59, #3098).
 * Skriptet regner etter regelen kjernen har i dag, der en endringsordre med en post uten beløp står
 * for seg. Telling per post (#3185) står bare som en sammenligning nederst i rapporten.
 * Skriptet lager krav om endringsordre, endringsordrer, bestridelser og endringsordrer som
 * erstatter, fra et frø og andelene i `ANDELER`, og sender dem som kommandoer. Det skriver hva
 * kjernen avviste, hvor lange kjedene ble, og om tellingen stemmer med skriptets eget regnskap.
 *
 * Prosjektet er konstruert. Andelene er antakelser, ikke målinger, så prøven viser hvordan
 * modellen oppfører seg under dem, og ikke hvordan et ekte prosjekt ser ut. Skriptets regnskap
 * er skrevet etter EO-U59 av samme hånd som leser kjernen, og et samsvar er ikke bevis for at
 * regelen er riktig (`.claude/rules/tester.md`, «Domeneforventninger og metodeprøver»).
 *
 *   node kjerne/tester/prosjektprove.ts [--koe 300] [--froe 1] [--runder 2] [--flere 0.5] [--bestrides 0.15]
 */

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
  kravMedFrist: 0.4,
  trukket: 0.03,
  faarEndringsordre: 0.6,
  postUtenBeloep: 0.05,
  avslagIEndringsordren: 0.05,
  endringsordreUtenKrav: 0.1,
  /** En endringsordre omfatter ett krav, eller to til fire med denne andelen. */
  flereKravIEndringsordren: arg('flere', 0.5),
  bestrides: arg('bestrides', 0.15),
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
  erstattet: boolean;
  arbeid: Arbeid | null;
}
/** Et krav om endringsordre, slik skriptet fører det. */
interface Krav {
  kode: string;
  /** Det krevde i kroner, `null` for regningsarbeid. */
  beloep: number | null;
  frist: number;
  trukket: boolean;
  iEndringsordre: boolean;
  bestrider: Utsagn | null;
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

/** Et krav om endringsordre i en ny sak. `bestrider` gjør det til et krav som bestrider utsagnet. */
async function nyttKrav(
  arbeid: Arbeid,
  beloep: number | null,
  bestrider: Utsagn | null
): Promise<Krav | null> {
  const kode = `KOE-${++loepenummer}`;
  sak(kode);
  const paaberopelse = await send({
    handling: 'krav',
    sak: kode,
    spor: 'forhold',
    navn: `${kode}-g`,
    underkategori: bestrider ? 'endringsordre' : 'irregulaer_endring',
    ...(bestrider ? { bestrider: { sak: bestrider.eo, utsagn: [bestrider.navn] } } : {}),
  });
  if (!paaberopelse) return null;
  const sendt = await send({
    handling: 'krav',
    sak: kode,
    spor: 'vederlag',
    navn: `${kode}-v`,
    kravposter: [beloep === null ? { oppgjoersform: 'regningsarbeid' } : { belop: beloep }],
  });
  if (!sendt) return null;
  const nytt: Krav = {
    kode,
    beloep,
    frist: 0,
    trukket: false,
    iEndringsordre: false,
    bestrider,
    arbeid,
  };
  if (!bestrider && skjer(ANDELER.kravMedFrist)) {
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

/** En endringsordre som omfatter kravene, med en post eller et avslag for hvert. */
async function nyEndringsordre(omfatter: Krav[]): Promise<void> {
  const kode = `EO-${++eoNummer}`;
  sak(kode);
  const poster: Record<string, unknown>[] = [];
  const avslag: Record<string, unknown>[] = [];
  const nye: Utsagn[] = [];
  for (const x of omfatter) {
    const erstatter = x.bestrider ? { erstatter: [x.bestrider.navn] } : {};
    const gjelder = [`${x.kode}-v#P1`];
    if (skjer(ANDELER.avslagIEndringsordren)) {
      const navn = nyttNavn('A');
      avslag.push({ navn, gjelder: gjelder[0], ...erstatter });
      nye.push({ navn, eo: kode, beloep: 0, avslag: true, erstattet: false, arbeid: x.arbeid });
    } else {
      const navn = nyttNavn('V');
      const utenBeloep = x.beloep === null || skjer(ANDELER.postUtenBeloep);
      // Posten som gjør opp en bestridelse, ligger mellom posten den erstatter og kravet.
      const fra = x.bestrider?.beloep ?? (x.beloep ?? 0) * 0.6;
      const beloep = utenBeloep ? null : tusen(fra + r() * ((x.beloep ?? 0) - fra));
      poster.push({
        spor: 'vederlag',
        gjelder,
        navn,
        ...(beloep === null
          ? { oppgjoersform: 'regningsarbeid' }
          : { oppgjoersform: 'tilbud', beloep }),
        ...erstatter,
      });
      nye.push({ navn, eo: kode, beloep, avslag: false, erstattet: false, arbeid: x.arbeid });
    }
    if (x.frist)
      poster.push({
        spor: 'frist',
        gjelder: [`${x.kode}-f`],
        navn: nyttNavn('F'),
        frister: [{ frist_id: 1, dager: Math.max(1, Math.round(x.frist * 0.7)) }],
      });
  }
  if (!omfatter.length) {
    const navn = nyttNavn('V');
    const beloep = tusen(mellom(20, 900) * 1000);
    poster.push({
      spor: 'vederlag',
      gjelder: [],
      omtale: 'Arbeid uten krav om endringsordre.',
      navn,
      oppgjoersform: 'tilbud',
      beloep,
    });
    nye.push({ navn, eo: kode, beloep, avslag: false, erstattet: false, arbeid: null });
  }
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
    if (x.bestrider) x.bestrider.erstattet = true;
  }
  for (const u of nye) if (u.arbeid) u.arbeid.brev++;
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
  const nytt = await nyttKrav({ brev: 0 }, beloep, null);
  if (nytt && skjer(ANDELER.trukket))
    nytt.trukket = await send({ handling: 'trekk', sak: nytt.kode, spor: 'vederlag' });
}
await endringsordrerFor(krav.filter((x) => !x.trukket && skjer(ANDELER.faarEndringsordre)));
for (let i = 0; i < Math.round(eoNummer * ANDELER.endringsordreUtenKrav); i++)
  await nyEndringsordre([]);

for (let runde = 0; runde < RUNDER; runde++) {
  const aapne = utsagn.filter(
    (u) => u.arbeid && !u.erstattet && !krav.some((x) => x.bestrider === u)
  );
  const nye: Krav[] = [];
  for (const u of aapne) {
    if (!skjer(ANDELER.bestrides)) continue;
    const opphav = krav.find((x) => x.arbeid === u.arbeid)!;
    const nytt = await nyttKrav(u.arbeid!, opphav.beloep, u);
    if (nytt) nye.push(nytt);
  }
  await endringsordrerFor(nye.filter(() => skjer(ANDELER.bestridelsenGjoeresOpp)));
}

/* ── Skriptets eget regnskap etter EO-U59, mot tellingen i kjernen ── */
const kroner = (n: number): string => `${Math.round(n).toLocaleString('nb-NO')} kr`;
const forSeg = new Set(
  [...endringsordrer]
    .filter(([, us]) => us.some((u) => !u.erstattet && !u.avslag && u.beloep === null))
    .map(([kode]) => kode)
);
const blad = utsagn.filter(
  (u) => !u.erstattet && !u.avslag && u.beloep !== null && !forSeg.has(u.eo)
);
const ventetEo = blad.reduce((a, u) => a + u.beloep!, 0);
const utenfor = krav.filter((x) => !x.bestrider && !x.trukket && !x.iEndringsordre);
const ventetKrav = utenfor.reduce((a, x) => a + (x.beloep ?? 0), 0);
const aapneBestridelser = krav.filter((x) => x.bestrider && !x.iEndringsordre && !x.trukket);
const regnes = aapneBestridelser.filter(
  (x) =>
    x.beloep !== null &&
    !forSeg.has(x.bestrider!.eo) &&
    (x.bestrider!.avslag || x.bestrider!.beloep !== null)
);
const ventetUenighet = regnes.reduce((a, x) => a + x.beloep! - (x.bestrider!.beloep ?? 0), 0);

const t = await k.telling();
const tall = (oere: bigint): number => Number(oere) / 100;
const linjer: [string, number, number][] = [
  ['Summen av endringsordrene', ventetEo, tall(t.summenAvEndringsordrene)],
  ['Summen av kravene', ventetKrav, tall(t.summenAvKravene)],
  ['Uenigheten om endringsordrene', ventetUenighet, tall(t.uenigheten.sum)],
];
const antall: [string, number, number][] = [
  [
    'Endringsordrer som står for seg',
    forSeg.size,
    t.endringsordrene.filter((e) => !e.medISummen).length,
  ],
  ['Krav som bestrider og står for seg', aapneBestridelser.length, t.bestridende.length],
  [
    'Krav der differansen ikke kan regnes',
    aapneBestridelser.length - regnes.length,
    t.uenigheten.kanIkkeRegnes,
  ],
  ['Krav uten beløp', utenfor.filter((x) => x.beloep === null).length, t.kravUtenBeloep.length],
  [
    'Krav om fristforlengelse',
    krav.filter((x) => x.frist && !x.bestrider && !x.iEndringsordre).length,
    t.fristen.krav,
  ],
  ['Endringsordrer med fristforlengelse', medFristpost.size, t.fristen.endringsordrer],
];

const ulike = t.bestridende
  .filter((b) => b.kanIkkeRegnes !== !regnes.some((x) => baner.get(x.kode)!.sakId === b.sak))
  .map((b) => {
    const x = krav.find((y) => baner.get(y.kode)!.sakId === b.sak)!;
    return `${x.kode} krever ${x.beloep} mot ${x.bestrider!.navn} i ${x.bestrider!.eo} (${x.bestrider!.avslag ? 'avslag' : x.bestrider!.beloep}), ${forSeg.has(x.bestrider!.eo) ? 'som står for seg' : 'som er med i summen'}`;
  });
const kjentUtenfor = utsagn
  .filter((u) => !u.erstattet && !u.avslag && u.beloep !== null && forSeg.has(u.eo))
  .reduce((a, u) => a + u.beloep!, 0);
/* Alternativet til MM-U76: hver post med beløp telles, uansett de andre postene i endringsordren. */
const perPost = utsagn
  .filter((u) => !u.erstattet && !u.avslag && u.beloep !== null)
  .reduce((a, u) => a + u.beloep!, 0);
const posterUtenBeloep = utsagn.filter(
  (u) => !u.erstattet && !u.avslag && u.beloep === null
).length;
const regnesPerPost = aapneBestridelser.filter(
  (x) => x.beloep !== null && (x.bestrider!.avslag || x.bestrider!.beloep !== null)
);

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
    'Kravene der skriptet og kjernen er uenige om differansen kan regnes:',
    ...ulike.map((u) => `- ${u}`)
  );
ut.push(
  '',
  `Endringsordrene som står for seg, har ${kroner(kjentUtenfor)} i poster med beløp. Det er ${((kjentUtenfor / (kjentUtenfor + ventetEo)) * 100).toFixed(0)} % av beløpene i postene som ikke er erstattet.`
);
ut.push(
  '',
  '## Om hver post ble talt for seg',
  '',
  `Summen av endringsordrene ville vært ${kroner(perPost)}, med ${posterUtenBeloep} poster uten beløp ved siden av. Differansen kunne regnes for ${regnesPerPost.length} av ${aapneBestridelser.length} krav som bestrider, mot ${regnes.length} i dag.`
);
ut.push('', `Alle brevene lagt sammen uten relasjonene: ${kroner(alleBrev)}.`, '');
ut.push('## Kjedene', '', '| Brev om det samme arbeidet | Antall |', '| ---: | ---: |');
for (const [brev, n] of [...lengder].sort((a, b) => a[0] - b[0])) ut.push(`| ${brev} | ${n} |`);
const medKjede = arbeidene.filter((a) => a.brev > 2).length;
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
