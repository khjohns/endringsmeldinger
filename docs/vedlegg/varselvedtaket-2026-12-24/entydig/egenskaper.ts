// Egenskapene for forholdet, trekk og lukking, prøvd på alle forløp med brevene under (#3462).
//   node egenskaper.ts [lengde med samme dag] [lengde med hver sin dag]
import { sak as les } from './saken.ts';
import type { Sagt, Utsagn } from './utsagn.ts';

type Lager = (foer: Utsagn[], nr: number) => Sagt[] | null;
const sisteAv = (s: Utsagn[], hva: 'påberoper' | 'krever') => (s.filter((u) => u.hva === hva) as Extract<Utsagn, { versjon: string }>[]).at(-1)?.versjon;
const post = (versjon: string) => ({ versjon, post: 'P', forutsetter: [] });
const krav = (versjon: string, spor: 'vederlag' | 'frist' = 'vederlag'): Sagt => ({ hva: 'krever', spor, versjon, poster: [{ id: 'P', krevd: 100, varsler: [`34.1.2:${versjon}`] }] });
const forhold = (svar: 'ja' | 'nei' | 'frafaller') => (s: Utsagn[]): Sagt[] => [{ hva: 'svarer', om: { forholdet: sisteAv(s, 'påberoper')! }, svar }];
const beloep = (svar: number) => (s: Utsagn[]): Sagt[] => [{ hva: 'svarer', om: post(sisteAv(s, 'krever')!), svar }];
/** Brevene. Et svar, et trekk og en godtakelse gjelder det siste som er sendt. */
const BREV: Record<string, Lager> = {
  nytt: (_, n) => [{ hva: 'påberoper', versjon: `X${n}` }],
  krav: (_, n) => [krav(`K${n}`)], 'nytt og krav': (_, n) => [{ hva: 'påberoper', versjon: `X${n}` }, krav(`K${n}`)],
  trekk: (s) => [{ hva: 'trekker', versjon: sisteAv(s, 'påberoper')! }], 'trekk av kravet': (s) => [{ hva: 'trekker', versjon: sisteAv(s, 'krever')! }],
  'godtar avslaget': (s) => { const x = s.findLast((u) => u.hva === 'svarer' && 'forholdet' in u.om && u.svar === 'nei'); return x?.hva === 'svarer' ? [{ hva: 'godtar', om: x.om, svaret: x.brev }] : null; },
  'godtar beløpet': (s) => { const x = s.findLast((u) => u.hva === 'svarer' && 'versjon' in u.om); return x?.hva === 'svarer' ? [{ hva: 'godtar', om: x.om, svaret: x.brev }] : null; },
  ja: forhold('ja'), nei: forhold('nei'), frafaller: forhold('frafaller'), 60: beloep(60), 100: beloep(100), 'nei og 60': (s) => [...forhold('nei')(s), ...beloep(60)(s)],
};
const BH = new Set(['ja', 'nei', 'frafaller', '60', '100', 'nei og 60']);
/** Brev fra totalentreprenøren som ikke nevner kravet, et trekk eller en godtakelse. */
const ANDRE = ['nytt'];
const START: Utsagn[] = [{ hva: 'påberoper', versjon: 'X0', fra: 'TE', dag: 1, brev: 's0' }, { ...krav('F0', 'frist'), fra: 'TE', dag: 1, brev: 's2' }, { ...krav('K0'), fra: 'TE', dag: 1, brev: 's1' }];
export const lag = (s: Utsagn[], navn: string, dag: number, nr: number): Utsagn[] | null => BREV[navn](s, nr)?.map((x) => ({ ...x, fra: BH.has(navn) ? 'BH' : 'TE', dag, brev: `b${nr}` }) as Utsagn) ?? null;

export function* forloep(n: number, sammeDag: boolean): Generator<{ navn: string; s: Utsagn[]; dag: number }> {
  function* rekke(s: Utsagn[], navn: string, dag: number, igjen: number): Generator<{ navn: string; s: Utsagn[]; dag: number }> {
    yield { navn, s, dag };
    if (!igjen) return;
    for (const x of Object.keys(BREV)) for (const d of sammeDag && dag > 1 ? [dag, dag + 1] : [dag + 1]) {
      const nytt = lag(s, x, d, n - igjen + 1);
      if (nytt) yield* rekke([...s, ...nytt], `${navn}${d === dag ? '=' : ' '}${x}`, d, igjen - 1);
    }
  }
  yield* rekke(START, '', 1, n);
}

export const EGENSKAPER = {
  rekkefoelgen: 'rekkefølgen brevene legges til i, betyr noe',
  tilbake: 'et krav kommer tilbake uten et brev fra totalentreprenøren om det',
  bort: 'et krav blir borte med et brev fra byggherren',
  nyttKrav: 'et nytt krav står ikke',
  godtatt: 'et krav står når totalentreprenøren nettopp har godtatt avslaget',
  trukket: 'noe står når påberopelsen nettopp er trukket',
  igjen: 'byggherren gjentar seg, og svaret blir et annet',
  veien: 'saken kan ikke bli avklart',
  godta: 'totalentreprenøren kan ikke godta beløpet byggherren sier etter at avslaget er godtatt',
  enighet: 'en enighet blir borte når en godtakelse av avslaget fra før den legges til',
  vaakner: 'noe som ble krevd, svart eller godtatt om et krav før avkallet, betyr noe etterpå',
  aapner: 'et subsidiært svar som godtas etter avkallet, åpner saken eller blir avklart',
  skilt: 'svaret på forholdet endrer hva partene er enige om i kravet som står',
};
if (process.argv[1] === import.meta.filename) {
  const [, , samme = '4', hver = '4'] = process.argv;
  {
    const brutt = new Map<string, { antall: number; korteste: string }>();
    let antall = 0;
    for (const { navn, s, dag } of (function* () { yield* forloep(+samme, true); if (+hver > +samme) for (const x of forloep(+hver, false)) if (x.dag - 1 > +samme) yield x; })()) {
      antall++;
      const x = les(s), versjoner = (y: typeof x) => [y.vederlag, y.frist].map((k) => (k && typeof k === 'object' ? k.versjon : k));
      const noter = (n: keyof typeof EGENSKAPER) => { const b = brutt.get(n); if (!b) brutt.set(n, { antall: 1, korteste: navn }); else { b.antall++; if (navn.split(/[ =]/).length < b.korteste.split(/[ =]/).length) b.korteste = navn; } };
      const med = (b: string, d = dag + 1) => { const nytt = lag(s, b, d, 90); return nytt && [...s, ...nytt]; };
      const lik = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
      if (!lik(les([...s].reverse()), x) || !lik(les([...s.slice(2), ...s.slice(0, 2)]), x)) noter('rekkefoelgen');
      for (const b of [...BH, ...ANDRE]) {
        const [foer, etter] = [versjoner(x), versjoner(les(med(b)!))];
        if (etter.some((v, i) => v !== null && foer[i] === null)) noter('tilbake');
        if (BH.has(b) && etter.some((v, i) => v === null && foer[i] !== null)) noter('bort');
      }
      const kravet = les(med('krav')!).vederlag;
      if (!kravet || typeof kravet === 'string' || kravet.versjon !== 'K90') noter('nyttKrav');
      const g = lag([...s, ...lag(s, 'nei', dag + 1, 90)!], 'godtar avslaget', dag + 2, 91)!, avslag = med('nei')!;
      const etterAksept = les([...avslag, ...g]);
      // Er en påberopelse trukket, kan forholdet være trukket i stedet.
      if (etterAksept.aapen || (!s.some((u) => u.hva === 'trekker' && u.versjon.startsWith('X')) && etterAksept.forholdet !== 'enige om avslaget')) noter('godtatt');
      const t = les(med('trekk')!);
      if (t.aapen || t.forholdet !== 'trukket') noter('trukket');
      // Også når trekket kommer samme dag som påberopelsen eller kravet. To påberopelser fra samme dag må trekkes hver for seg.
      const idag = les(med('trekk', dag)!), x2 = s.filter((u) => u.hva === 'påberoper' && u.dag === s.findLast((y) => y.hva === 'påberoper')!.dag);
      if (x2.length === 1 && (idag.aapen || idag.forholdet !== 'trukket')) noter('trukket');
      const sist = s.findLast((u) => u.fra === 'BH');
      if (sist && !s.some((u) => u.fra === 'BH' && u.dag === sist.dag && u.brev !== sist.brev) && !lik(les([...s, ...s.filter((u) => u.brev === sist.brev).map((u) => ({ ...u, dag: dag + 1, brev: 'igjen' }))]), x)) noter('igjen');
      let v = [...s, ...lag(s, 'nytt og krav', dag + 1, 90)!];
      v = [...v, ...lag(v, 'ja', dag + 2, 91)!, ...lag(v, '100', dag + 2, 91)!];
      if (!lik(les(v).vederlag, { versjon: 'K90', krevd: { P: 100 }, svar: 100, enige: 100, avklart: 100, sum: 100, utenBeloep: [], uenige: [] }) || les(v).forholdet !== 'godkjent') noter('veien');
      const avklart = (y: typeof x) => y.vederlag && typeof y.vederlag === 'object' && [y.vederlag.versjon, y.vederlag.enige];
      // Det siste kravet, når verken det eller en påberopelse er trukket.
      const k = sisteAv(s, 'krever')!, trukket = s.some((u) => u.hva === 'trekker' && (u.versjon === k || u.versjon.startsWith('X'))), flere = s.filter((u) => u.hva === 'krever' && u.spor === 'vederlag' && u.dag === s.findLast((y) => y.hva === 'krever')!.dag).length > 1;
      const bhSiden = [...avslag, ...g], tilbud = [...bhSiden, ...lag(bhSiden, 'ja', dag + 3, 92)!, ...lag(bhSiden, '60', dag + 3, 92)!], ja = [...tilbud, ...lag(tilbud, 'godtar beløpet', dag + 4, 93)!];
      if (!trukket && !flere && !lik(avklart(les(ja)), [k, 60])) noter('godta');
      if (!trukket && !flere) {
        const uten = [...avslag, ...tilbud.filter((u) => u.brev === 'b92'), ...ja.filter((u) => u.brev === 'b93')];
        if (!lik(avklart(les([...uten, ...g])), avklart(les(uten)))) noter('enighet');
        // Hadde de krevd noe annet, sendt en versjon til, og hadde ingen svart på noe krav før avkallet, er svaret det samme.
        const foer = [...avslag, ...g], eldre = { ...krav('K99'), fra: 'TE', dag: dag + 1, brev: 'b99' } as Utsagn, annet = (y: Utsagn[]) => [...y, eldre].filter((u) => !(foer.includes(u) && (u.hva === 'godtar' || u.hva === 'svarer') && 'versjon' in u.om)).map((u) => (foer.includes(u) && u.hva === 'krever' ? { ...u, poster: u.poster.map((p) => ({ ...p, krevd: 777 })) } : u));
        for (const hale of [['100'], ['ja', '60'], ['ja', '60', 'godtar beløpet'], ['60', 'godtar beløpet', '100'], ['60', 'godtar beløpet', '100', '60']]) {
          const y = hale.reduce((z, h, i) => [...z, ...lag(z, h, dag + 3 + i, 95 + i)!], foer);
          if (!lik(les(y), les(annet(y)))) { noter('vaakner'); break; }
        }
      }
      const uten = (y: typeof x) => y.vederlag && typeof y.vederlag === 'object' ? { ...y.vederlag, avklart: 0, sum: 0 } : y.vederlag;
      if (x.vederlag) for (const b of ['ja', 'nei', 'frafaller']) { const y = les(med(b)!); if (y.vederlag && !lik(uten(y), uten(x))) noter('skilt'); }
      // Et subsidiært svar som godtas etter avkallet, gir verken et avklart beløp eller en åpen sak.
      const subsidiaert = [...avslag, ...g, ...lag([...avslag, ...g], 'nei og 60', dag + 3, 94)!], enig = les([...subsidiaert, ...lag(subsidiaert, 'godtar beløpet', dag + 4, 95)!]);
      if (enig.aapen || (enig.vederlag && typeof enig.vederlag === 'object' && (enig.vederlag.avklart !== null || enig.vederlag.sum))) noter('aapner');
    }
    console.log(`modellen: ${antall} forløp, ${brutt.size} av ${Object.keys(EGENSKAPER).length} egenskaper brytes`);
    for (const [n, b] of brutt) console.log(`  ${b.antall} | ${EGENSKAPER[n as 'bort']} |${b.korteste}`);
  }
}
