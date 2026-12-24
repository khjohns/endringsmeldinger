// Alle forløpene med opptil fem brev, i alle rekkefølgene de kan legges til i (#3462, del 1). Forsøkskode.
// Reglene er skrevet fra vedtaket.md, OV-U123, OV-U143, OV-U144 og OV-U146, og ikke fra kjernen.
//   node rekkefoelgen.ts [lengde] [grunn | utvidet | frist]      standard er 5 og grunn

/** I saken fra før: påberopelsen, varsel A og B, og krav 1 på 80 med P1 (50, varsel A) og P2 (30, varsel B). */
const BREV = {
  K2: 'TE: krav 2, P1 økt til 70 (samlet 100)',
  T: 'TE: trekker påberopelsen',
  P: 'TE: påberoper forholdet på nytt',
  Af: 'TE: godtar avslaget på forholdet',
  Ag: 'TE: godtar svaret som godtar alt, nevner ikke innsigelsen',
  Ad: 'TE: godtar svaret som godtar en del, nevner ikke innsigelsen',
  Adn: 'TE: godtar svaret som godtar en del, og innsigelsen som står',
  Ia: 'BH: varsel A kom for sent',
  Ib: 'BH: varsel B kom for sent',
  Oa: 'BH: gir opp innsigelsen mot varsel A',
  G: 'BH: godtar hele krav 1, nevner ikke varselet',
  Gn: 'BH: godtar beløpet i krav 1, og sier at varsel A kom for sent',
  D: 'BH: godtar 50 av krav 1, nevner ikke varselet',
  G2: 'BH: godtar hele krav 2, nevner ikke varselet',
  E: 'BH: godkjenner forholdet (en endringsordre)',
  V: 'BH: avslår forholdet',
  // Bare i den utvidede prøven og i fristen.
  K3: 'TE: krav 3, ny P3 på 20 som bygger på varsel A (samlet 100)',
  K4: 'TE: krav 4, trekker P2 (samlet 50)',
  G3: 'BH: godtar hele krav 3, nevner ikke varselet',
  G4: 'BH: godtar hele krav 4, nevner ikke varselet',
  R: 'TE: retter datoen for varsel A',
  Ib2: 'BH: dagene i krav 2 ble krevd for sent',
} as const;
type Brev = keyof typeof BREV;
const GRUNN = (Object.keys(BREV) as Brev[]).slice(0, 16);
/**
 * Fristen: Varsel A er varselet om fristforlengelse (33.4), og B er dagene i krav 1 (33.6.1). Krav 2 er et nytt varsel om dager.
 * Tallene er da dager, og kravet er delt på to frister.
 */
const SETT = {
  grunn: { brev: GRUNN, frist: false },
  utvidet: { brev: [...GRUNN, 'K3', 'K4', 'G3', 'G4', 'R'] as Brev[], frist: false },
  frist: { brev: [...GRUNN, 'Ib2', 'R'] as Brev[], frist: true },
};
let sett: (typeof SETT)[keyof typeof SETT] = SETT.grunn;
/** Varslene kravet bygger på. */
const BYGGER_PAA = { 1: ['A', 'B'], 2: ['A', 'B'], 3: ['A', 'B'], 4: ['A'] } as const;
type Kravnr = keyof typeof BYGGER_PAA;
const KRAVET: Partial<Record<Brev, Kravnr>> = { K2: 2, K3: 3, K4: 4 };
/** Kravet svaret viser til. */
const PAA: Partial<Record<Brev, Brev>> = { G2: 'K2', G3: 'K3', G4: 'K4', Ib2: 'K2' };
/** Svaret aksepten viser til. */
const GODTAR: Partial<Record<Brev, Brev>> = { Ag: 'G', Ad: 'D', Adn: 'D', Af: 'V' };

type Varsel = 'A' | 'B';
interface Enighet { om: Brev; sum: number; beloepFra: Brev; /** Innsigelser som sto, og som verken svaret eller aksepten nevner. */ aapne: Varsel[]; godtatt: Varsel[]; helFra: Brev | null }
interface Sak {
  forholdet: 'venter' | 'avslått' | 'endringsordre' | 'avsluttet' | 'trukket'; forholdetAv: Brev | null;
  krav: Kravnr | null; svar: Brev | null; innsigelser: Record<Varsel, Brev | null>; enighet: Enighet | null;
  /** Datoen for varsel A er rettet etter det byggherren sist sa om varselet, så løsningen spør (prinsipp 4). */
  spoer: boolean;
}
const START: Sak = { forholdet: 'venter', forholdetAv: null, krav: 1, svar: null, innsigelser: { A: null, B: null }, enighet: null, spoer: false };
/** Varslene med en innsigelse som står. Med «Den står» ses det bort fra en innsigelse som ble lagt til etter enigheten om svaret `om`. */
const staar = (s: Sak, bortFra: readonly string[] = [], om?: Brev): Varsel[] =>
  (['A', 'B'] as const).filter((v) => s.innsigelser[v] !== null && (s.krav === null || (BYGGER_PAA[s.krav] as readonly Varsel[]).includes(v)) && !bortFra.includes(`${s.innsigelser[v]} ${om}`));
const ferdig = (e: Enighet, brev: Brev): Enighet => ({ ...e, helFra: e.aapne.length ? null : (e.helFra ?? brev) });

/** Hva ett utsagn gjør med saken, når utsagnene leses etter datoen. */
function les(s: Sak, b: Brev, bortFra: readonly string[] | null = null): Sak {
  const innsigelse = (v: Varsel): Sak => ({ ...s, spoer: v === 'A' ? false : s.spoer, innsigelser: { ...s.innsigelser, [v]: s.innsigelser[v] ?? b } });
  const svar = (paa: Kravnr, sum: number, alt: boolean, nevner: Varsel[]): Sak => {
    let n = s;
    for (const v of nevner) n = { ...n, spoer: v === 'A' ? false : n.spoer, innsigelser: { ...n.innsigelser, [v]: n.innsigelser[v] ?? b } };
    if (s.krav !== paa || s.enighet?.helFra) return n;
    // Et svar med en innsigelse er ikke uten forbehold. Uten: enighet om beløpet når svaret godtar alt.
    const aapne = staar(n, bortFra ?? [], b);
    const enighet = alt ? ferdig({ om: b, sum, beloepFra: b, aapne, godtatt: [], helFra: null }, b) : null;
    return { ...n, svar: b, enighet };
  };
  const godta = (sum: number, nevner: boolean): Sak => {
    if (s.svar !== GODTAR[b] || s.enighet?.helFra) return s;
    const aapne = staar(s, bortFra ?? [], GODTAR[b]);
    return { ...s, enighet: ferdig({ om: GODTAR[b]!, sum, beloepFra: s.enighet?.beloepFra ?? b, aapne: nevner ? [] : aapne, godtatt: nevner ? aapne : [], helFra: null }, b) };
  };
  switch (b) {
    case 'Ia': return innsigelse('A');
    // I fristen er dagene i krav 2 et nytt varsel, så innsigelsen mot dagene i krav 1 gjelder ikke dem (33.6.1).
    case 'Ib': return sett.frist && s.krav !== 1 ? s : innsigelse('B');
    case 'Ib2': return s.krav === 2 ? innsigelse('B') : s;
    case 'R': return s.innsigelser.A === null ? s : { ...s, spoer: true };
    case 'Oa': {
      const e = s.enighet && !s.enighet.helFra ? ferdig({ ...s.enighet, aapne: s.enighet.aapne.filter((v) => v !== 'A') }, b) : s.enighet;
      return { ...s, spoer: false, innsigelser: { ...s.innsigelser, A: null }, enighet: e };
    }
    case 'K2': case 'K3': case 'K4':
      return s.krav === null ? s : { ...s, krav: KRAVET[b]!, svar: null, enighet: null, innsigelser: sett.frist ? { ...s.innsigelser, B: null } : s.innsigelser };
    case 'G': return svar(1, 80, true, []);
    case 'Gn': return svar(1, 80, true, ['A']);
    case 'D': return svar(1, 50, false, []);
    case 'G2': return svar(2, 100, true, []);
    case 'G3': return svar(3, 100, true, []);
    case 'G4': return svar(4, 50, true, []);
    case 'Ag': return godta(80, false);
    case 'Ad': return godta(50, false);
    case 'Adn': return godta(50, true);
    case 'V': return s.forholdet === 'avsluttet' || s.forholdet === 'trukket' ? s : { ...s, forholdet: 'avslått', forholdetAv: b };
    // OV-U146 punkt 2: Saken er åpen igjen etter et godtatt avslag, men etter et trekk er det ikke noe å svare på.
    // Med «Den står» følges det. I de andre modellene står endringsordren, fordi den er et utsagn (punkt 31.3).
    case 'E': return s.forholdet === 'trukket' && bortFra ? s : { ...s, forholdet: 'endringsordre', forholdetAv: b };
    case 'Af': return s.forholdet === 'avslått' ? { ...s, forholdet: 'avsluttet', forholdetAv: b, krav: null, svar: null, enighet: null } : s;
    case 'T':
      if (s.forholdet === 'endringsordre' && !bortFra) return { ...s, krav: null, svar: null, enighet: null };
      return s.forholdet === 'avsluttet' ? s : { ...s, forholdet: 'trukket', forholdetAv: b, krav: null, svar: null, enighet: null };
    // Etter en endringsordre er en ny påberopelse en ny versjon, og endringsordren står.
    case 'P': return s.forholdet === 'avsluttet' || s.forholdet === 'trukket' ? { ...s, forholdet: 'venter', forholdetAv: b } : s;
  }
}

type Modell = 'Den står' | 'Regnes på nytt' | 'Løsningen velger ikke' | 'Hver for seg';
/** Det løsningen viser. Tre av modellene leser den samme saken og viser den ulikt. */
function vis(s: Sak, m: Modell): string {
  const e = s.enighet;
  const inns = staar(s).map((v) => `${v}:${s.innsigelser[v]}`).join(',') || '-';
  const varslet = e?.godtatt.length ? ` (for sent: ${e.godtatt})` : '';
  const vederlag = !e ? (s.krav ? `krav ${s.krav} uten enighet` : 'ikke noe krav')
    : e.helFra ? `enighet ${e.sum}${varslet} fra ${e.helFra}`
    : m === 'Løsningen velger ikke' ? `avklares: ${e.om} mot ${e.aapne}`
    : m === 'Hver for seg' ? `beløpet: enige om ${e.sum} fra ${e.beloepFra}; varselet: ${e.aapne} åpent`
    : `krav ${s.krav} uten enighet`;
  return `${s.forholdet}${s.forholdet === 'venter' && s.forholdetAv ? ' (ny påberopelse)' : ''} | ${vederlag} | ${inns}${s.spoer ? ' (spør)' : ''}`;
}

const INNSIGELSER: readonly Brev[] = ['Ia', 'Ib', 'Gn', 'Ib2'];
/** Om brevene kan ha vært sendt i denne rekkefølgen: En aksept kommer etter svaret, en ny påberopelse etter at den første falt bort. */
function gyldig(f: readonly Brev[]): boolean {
  const har = (b: Brev, i: number) => f.indexOf(b) >= 0 && f.indexOf(b) < i;
  return f.every((b, i) => {
    if (GODTAR[b] && !har(GODTAR[b]!, i)) return false;
    if (b === 'P') return har('T', i) || har('Af', i);
    if (PAA[b]) return har(PAA[b]!, i);
    if (b === 'Oa') return har('Ia', i) || har('Gn', i);
    if (b === 'Adn') return INNSIGELSER.some((x) => har(x, i));
    return true;
  });
}
/** Et brev kan ikke legges til før det brevet det viser til: svaret aksepten godtar, innsigelsene den nevner, og kravet svaret gjelder. */
const viserTil = (b: Brev, f: readonly Brev[]): Brev[] => [
  ...(GODTAR[b] ? [GODTAR[b]!] : []),
  ...(PAA[b] ? [PAA[b]!] : []),
  ...(b === 'Adn' ? INNSIGELSER.filter((x) => f.includes(x) && f.indexOf(x) < f.indexOf(b)) : []),
];

/** Det «Den står» har lagt til side: brev som bare vises, og innsigelser det ses bort fra for en enighet. */
interface Holdt { utenfor: readonly Brev[]; bortFra: readonly string[]; hva: readonly string[] }
const regn = (f: readonly Brev[], maske: number, h: Holdt): Sak =>
  f.reduce((s, b, i) => (maske & (1 << i) && !h.utenfor.includes(b) ? les(s, b, h.bortFra) : s), START);

/**
 * OV-U143: Et eldre brev endrer ikke et svar, en enighet, et trekk, en endringsordre eller en lukking som står.
 * Endrer det noe av dette, vises det ved siden av. En innsigelse gjelder likevel for senere krav.
 */
function denStaar(f: readonly Brev[], maske: number, i: number, foer: Sak, h: Holdt): [Sak, Holdt] {
  const nyMaske = maske | (1 << i);
  const senere = (b: Brev | null | undefined) => !!b && f.indexOf(b) > i;
  const endrer = (n: Sak): string | null =>
    foer.enighet?.helFra && senere(foer.enighet.helFra) && JSON.stringify(foer.enighet) !== JSON.stringify(n.enighet) ? 'enigheten'
    : senere(foer.forholdetAv) && (foer.forholdet !== n.forholdet || foer.forholdetAv !== n.forholdetAv)
      ? { avsluttet: 'lukkingen', trukket: 'trekket', endringsordre: 'endringsordren', venter: 'den nye påberopelsen', avslått: 'avslaget' }[foer.forholdet]
    : null;
  const nytt = regn(f, nyMaske, h);
  const hva = endrer(nytt);
  if (!hva) return [nytt, h];
  const merket = { ...h, hva: [...h.hva, `${hva} mot ${f[i]}`] };
  if (hva === 'enigheten' && INNSIGELSER.includes(f[i])) {
    const uten = { ...merket, bortFra: [...h.bortFra, `${f[i]} ${foer.enighet!.om}`] };
    const n = regn(f, nyMaske, uten);
    if (!endrer(n)) return [n, uten];
  }
  const uten = { ...merket, utenfor: [...h.utenfor, f[i]] };
  return [regn(f, nyMaske, uten), uten];
}

export interface Forskjell { utfall: Set<string>; holdt: Set<string>; perRekke: Map<string, string> }
/** Alle rekkefølgene brevene kan legges til i. `fraLoesningen` er brevene som er sendt fra løsningen. Gir det «Den står» viser til slutt i hver. */
export function rekkefoelgene(f: readonly Brev[], fraLoesningen = 0): Forskjell {
  const krever = f.map((b) => viserTil(b, f).reduce((m, x) => m | (1 << f.indexOf(x)), 0));
  const ut: Forskjell = { utfall: new Set(), holdt: new Set(), perRekke: new Map() };
  const gaa = (maske: number, s: Sak, h: Holdt, lagtTil: string) => {
    if (maske === (1 << f.length) - 1) {
      ut.utfall.add(vis(s, 'Den står'));
      if (f.length <= 4) ut.perRekke.set(lagtTil, vis(s, 'Den står'));
      return h.hva.forEach((x) => ut.holdt.add(x));
    }
    for (let i = 0; i < f.length; i++) {
      if (maske & (1 << i) || (krever[i] & maske) !== krever[i]) continue;
      // Et brev fra løsningen er registrert dagen det ble sendt, så brev med en senere dato kommer etter det.
      if (fraLoesningen & (1 << i) && maske >> i) continue;
      gaa(maske | (1 << i), ...denStaar(f, maske, i, s, h), lagtTil + i);
    }
  };
  gaa(0, START, { utenfor: [], bortFra: [], hva: [] }, '');
  return ut;
}

const alleBrev = (f: readonly Brev[]) => f.reduce((s, b) => les(s, b), START);
/** Hvem som la til de to brevene der det avgjør utfallet hvilket av dem som legges til først. */
function hvemKanVelge(f: readonly Brev[], r: Forskjell): Set<string> {
  const hvem = (i: string) => BREV[f[+i]].slice(0, 2);
  const ut = new Set<string>();
  for (const [rekke, utfall] of r.perRekke)
    for (let i = 0; i + 1 < rekke.length; i++) {
      const byttet = rekke.slice(0, i) + rekke[i + 1] + rekke[i] + rekke.slice(i + 2);
      if (r.perRekke.has(byttet) && r.perRekke.get(byttet) !== utfall) ut.add([hvem(rekke[i]), hvem(rekke[i + 1])].sort().join(' og '));
    }
  return ut;
}

/** Løsningen regner på nytt, men avviser fortsatt et brev som ikke har virkning da det legges til (OV-U123 punkt 10, 16 og 17). */
export function medAvvisninger(f: readonly Brev[]): Set<string> {
  const krever = f.map((b) => viserTil(b, f).reduce((m, x) => m | (1 << f.indexOf(x)), 0));
  const ut = new Set<string>();
  const kan = (b: Brev) => !INNSIGELSER.includes(b) && b !== 'Oa' && b !== 'R';
  const gaa = (sett: number, virker: number) => {
    if (sett === (1 << f.length) - 1) return void ut.add(vis(f.reduce((s, b, i) => (virker & (1 << i) ? les(s, b) : s), START), 'Hver for seg'));
    for (let i = 0; i < f.length; i++) {
      if (sett & (1 << i) || (krever[i] & sett) !== krever[i]) continue;
      const da = f.slice(0, i).reduce((s, b, j) => (virker & (1 << j) ? les(s, b) : s), START);
      gaa(sett | (1 << i), kan(f[i]) && les(da, f[i]) === da ? virker : virker | (1 << i));
    }
  };
  gaa(0, 0);
  return ut;
}

const FIN = (f: readonly Brev[]) => f.join(' → ');
export function* forloepene(lengde: number, f: Brev[] = []): Generator<Brev[]> {
  if (f.length && gyldig(f)) yield f;
  if (f.length < lengde) for (const b of sett.brev) if (!f.includes(b) && gyldig([...f, b])) yield* forloepene(lengde, [...f, b]);
}
/** De korteste forløpene med forskjellen: Tas et brev bort, er forskjellen borte. */
const minste = (funn: Map<string, Brev[]>) => [...funn.values()].filter((f) => f.every((_, i) => !funn.has(FIN(f.filter((_, j) => j !== i)))));

/** Typene: hva som ble holdt fast, og hva slags eldre brev som ville endret det. */
const slag = (b: Brev) => INNSIGELSER.includes(b) ? 'en eldre innsigelse' : KRAVET[b] ? 'et eldre krav' : b === 'R' ? 'en eldre retting' : b === 'T' ? 'et eldre trekk' : b === 'P' ? 'en eldre påberopelse'
  : b === 'E' ? 'en eldre endringsordre' : b === 'V' ? 'et eldre avslag' : b === 'Af' ? 'en eldre aksept av avslaget' : b === 'Oa' ? 'et eldre brev som gir opp innsigelsen' : GODTAR[b] ? 'en eldre aksept' : 'et eldre svar på kravet';
const typen = (h: string) => { const [hva, b] = h.split(' mot '); return `${hva} mot ${slag(b as Brev)}`; };

if (import.meta.main) {
  const lengde = Number(process.argv[2] ?? 5);
  sett = SETT[(process.argv[3] ?? 'grunn') as keyof typeof SETT];
  const antall = Array(lengde + 1).fill(0), rekker = Array(lengde + 1).fill(0);
  const denStaarFunn = new Map<string, Brev[]>(), holdtFunn = new Map<string, Forskjell>();
  const sammeDag: Record<string, Map<string, Brev[]>> = { 'Regnes på nytt': new Map(), 'Løsningen velger ikke': new Map(), 'Hver for seg': new Map() };
  const typer = new Map<string, number>(), velger = new Map<string, number>();
  const aapent: Record<string, number> = { helt: 0, 'bare beløpet': 0 };
  for (const f of forloepene(lengde)) {
    antall[f.length]++;
    const r = rekkefoelgene(f);
    if (r.utfall.size > 1) { rekker[f.length]++; for (const t of new Set([...r.holdt].map(typen))) typer.set(t, (typer.get(t) ?? 0) + 1); denStaarFunn.set(FIN(f), f); if (f.length <= 4) { holdtFunn.set(FIN(f), r); for (const h of hvemKanVelge(f, r)) velger.set(h, (velger.get(h) ?? 0) + 1); } }
    const s = alleBrev(f);
    if (s.enighet) aapent[s.enighet.helFra ? 'helt' : 'bare beløpet']++;
    // To brev etter hverandre er sendt samme dag. Er svaret det samme begge veier, betyr det ikke noe hva som kom først.
    for (const m of Object.keys(sammeDag) as Modell[])
      for (let i = 0; i + 1 < f.length; i++) {
        const byttet = [...f];
        [byttet[i], byttet[i + 1]] = [f[i + 1], f[i]];
        // Samme dag gir samme dato, så det betyr ikke noe hvilket av de to brevene datoen kommer fra.
        const uten = (t: string) => t.replace(new RegExp(`(?<=[ :])(${f[i]}|${f[i + 1]})(?=[ ;,]|$)`, 'g'), 'dagen');
        if (!gyldig(byttet) || uten(vis(s, m)) === uten(vis(alleBrev(byttet), m))) continue;
        sammeDag[m].set(`${FIN(f)} @${i}`, f);
        break;
      }
  }
  const sum = (x: number[]) => x.reduce((a, b) => a + b, 0);
  console.log(`Forløp med ulik dato på hvert brev: ${sum(antall)} (${antall.slice(1).join(', ')} med 1–${lengde} brev)`);
  console.log(`\nDen står: rekkefølgen betyr noe i ${sum(rekker)} (${rekker.slice(1).join(', ')})`);
  console.log('Hva som holdes fast, og mot hva (et forløp kan ha flere):');
  for (const [t, n] of [...typer].sort((a, b) => b[1] - a[1])) console.log(`  ${n}  ${t}`);
  console.log(`Hvem som la til de to brevene der rekkefølgen avgjør, i forløpene med opptil fire brev: ${[...velger].map(([h, n]) => `${h} ${n}`).join(', ')}`);
  const kort = minste(denStaarFunn);
  const kortTyper = new Map<string, number>();
  for (const f of kort) for (const t of new Set([...(holdtFunn.get(FIN(f)) ?? rekkefoelgene(f)).holdt].map(typen))) kortTyper.set(t, (kortTyper.get(t) ?? 0) + 1);
  console.log(`De korteste, som alle de andre bygger på: ${kort.length}. ${[...kortTyper].map(([t, n]) => `${t} ${n}`).join(', ')}`);
  for (const f of kort) {
    const r = holdtFunn.get(FIN(f)) ?? rekkefoelgene(f);
    console.log(`  ${FIN(f)}   [${[...r.holdt].join('; ')}]`);
    for (const u of r.utfall) console.log(`      ${u}`);
  }
  // Med brev både fra løsningen og lagt til, opptil fire brev.
  const kanal = new Map<number, [number, number]>();
  const avvist = new Map<string, Brev[]>();
  let til4 = 0;
  for (const f of forloepene(Math.min(lengde, 4))) {
    til4++;
    if (medAvvisninger(f).size > 1) avvist.set(FIN(f), f);
    for (let l = 0; l < 1 << f.length; l++) {
      const lagt = f.length - [...l.toString(2)].filter((x) => x === '1').length;
      const n = kanal.get(lagt) ?? kanal.set(lagt, [0, 0]).get(lagt)!;
      n[0]++;
      if (rekkefoelgene(f, l).utfall.size > 1) n[1]++;
    }
  }
  console.log(`\nOpptil ${Math.min(lengde, 4)} brev, der noen er sendt fra løsningen og resten er lagt til. «Den står»:`);
  for (const [lagt, [n, ulike]] of [...kanal].sort((a, b) => a[0] - b[0])) console.log(`  ${lagt} lagt til: rekkefølgen betyr noe i ${ulike} av ${n}`);
  console.log(`\nRegnes på nytt, men et brev uten virkning avvises: rekkefølgen betyr noe i ${avvist.size} av ${til4}. De korteste:`);
  for (const f of minste(avvist)) console.log(`  ${FIN(f)}: ${[...medAvvisninger(f)].join('  /  ')}`);
  console.log('\nModellene som leser datoen, gir det samme i alle rekkefølgene når datoene er ulike (beviset i #3462).');
  for (const [m, funn] of Object.entries(sammeDag)) {
    const par = new Map<string, number>();
    for (const k of funn.keys()) { const [f, i] = k.split(' @'); const p = f.split(' → ').slice(+i, +i + 2).sort().join(' og '); par.set(p, (par.get(p) ?? 0) + 1); }
    console.log(`${m}: to brev samme dag, og svaret avhenger av hva som kom først, i ${funn.size}`);
    console.log(`  ${[...par].sort((a, b) => b[1] - a[1]).map(([p, n]) => `${p} ${n}`).join(', ')}`);
  }
  console.log(`\nForløp som ender med enighet om alt: ${aapent.helt}, bare om beløpet: ${aapent['bare beløpet']}`);
}
