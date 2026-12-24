// Modellen for hele saken (#3462). Saken er en mengde utsagn, og hver definisjon leser mengden. Ingen av dem leser rekkefølgen i lista.
// Definisjonene står med de samme navnene i `modellen.md`.
import { type Dag, UAVKLART, type Uavklart, type Varsel } from './format.ts';
import type { KravSvar, Oppgjoer, Post, Sak, Sagt, Spoersmaal, Spor, Utsagn } from './utsagn.ts';

type Av<H extends Sagt['hva']> = Extract<Utsagn, { hva: H }>;
export type Svar = Av<'svarer'>;
type Verdi = Svar['svar'];
const FOELGEN: Record<string, 'tapt' | 'begrenset' | 'ingen'> = { '32.2': 'tapt', '33.4': 'tapt', '33.6.1': 'begrenset', '33.6.2': 'tapt', '34.1.2': 'tapt', '34.1.3': 'begrenset', '34.3.3': 'begrenset', '34.4': 'ingen' };
const punkt = (v: Varsel) => v.split(':')[0];
const slag = <H extends Sagt['hva']>(s: Utsagn[], h: H) => s.filter((u) => u.hva === h) as Av<H>[];
const sisteDag = (x: { dag: Dag }[]) => Math.max(...x.map((u) => u.dag));
/** De siste utsagnene i en mengde: alle fra den siste dagen. */
const siste = <T extends { dag: Dag }>(x: T[]) => x.filter((u) => u.dag === sisteDag(x));

/** Utsagnene som teller: fra den parten de hører til, og om noe som var sagt da. */
export function gyldige(alle: Utsagn[]): Utsagn[] {
  const dagen = new Map(alle.flatMap((u) => (u.fra === 'TE' && (u.hva === 'krever' || u.hva === 'påberoper') ? [[u.versjon, u.dag] as const] : [])));
  const finnes = (versjon: string, dag: Dag) => (dagen.get(versjon) ?? Infinity) <= dag;
  return alle.filter((u) => {
    if ((u.fra === 'BH') !== ['svarer', 'gir endringsordre'].includes(u.hva)) return false;
    if (u.hva === 'trekker') return finnes(u.versjon, u.dag);
    if (u.hva !== 'svarer') return true;
    return 'forholdet' in u.om ? finnes(u.om.forholdet, u.dag) : 'versjon' in u.om ? finnes(u.om.versjon, u.dag) : true;
  });
}

const sammeMengde = (a: string[], b: string[]) => new Set(a).size === new Set(b).size && a.every((x) => b.includes(x));
/** Om et utsagn gjelder spørsmålet. Et utsagn om et varsel uten kravpost gjelder alle. */
const gjelder = (om: Spoersmaal, q: Spoersmaal): boolean =>
  'varsel' in q ? 'varsel' in om && om.varsel === q.varsel && (om.post === undefined || om.post === q.post)
  : 'versjon' in q ? 'versjon' in om && om.versjon === q.versjon && om.post === q.post && sammeMengde(om.forutsetter, q.forutsetter)
  : 'forholdet' in om && om.forholdet === q.forholdet;
const svarene = (s: Utsagn[], q: Spoersmaal) => slag(s, 'svarer').filter((u) => gjelder(u.om, q));

/** Det byggherren sier nå: alt de sa den siste dagen de svarte. */
const naa = (svar: Svar[]): Verdi[] => [...new Set(siste(svar).map((u) => u.svar))];
/** Byggherren har ikke sagt noe annet enn `x` fra den dagen, i svarene `svar`. */
const staarVed = (x: Svar, svar: Svar[]) => svar.every((y) => y.dag < x.dag || y.svar === x.svar);
/** Svarene en godtakelse gjelder: dem den viser til, og ellers det byggherren sist hadde sagt da. */
const godtar = (g: Av<'godtar'>, svar: Svar[]) => { const da = svar.filter((x) => x.dag <= g.dag); return g.svaret ? da.filter((x) => x.brev === g.svaret) : siste(da); };
const godtatt = (s: Utsagn[], q: Spoersmaal) => { const svar = svarene(s, q); return slag(s, 'godtar').some((g) => gjelder(g.om, q) && godtar(g, svar).some((x) => staarVed(x, svar))); };
/** Verdien partene er enige om: byggherrens svar, når det er det som er krevd, eller når det er godtatt. */
export function enig(s: Utsagn[], q: Spoersmaal, krevd: Verdi): Verdi | null | Uavklart {
  const sagt = naa(svarene(s, q));
  if (sagt.length !== 1) return sagt.length ? UAVKLART : null;
  return sagt[0] === krevd || godtatt(s, q) ? sagt[0] : null;
}

export interface PostNaa { innsigelser: Record<string, { status: 'åpen' | 'godtatt' | Uavklart; datoer: Dag[] | Uavklart }>; /** Oppgjøret partene er enige om når alle varslene kom i tide. */ enigeHvisITide: Oppgjoer | null | Uavklart; avklart: Oppgjoer | null; /** Det byggherren sier nå, i det tilfellet som gjelder. */ oppgitt: Verdi[] }
export function posten(s: Utsagn[], versjon: string, p: Post): PostNaa {
  const innsigelser: PostNaa['innsigelser'] = {};
  for (const varsel of p.varsler) {
    const q = { varsel, post: p.id }, svar = svarene(s, q), sagt = naa(svar);
    if (!sagt.includes('nei') || FOELGEN[punkt(varsel)] === 'ingen') continue;
    innsigelser[varsel] = sagt.length > 1 ? { status: UAVKLART, datoer: UAVKLART }
      : { status: godtatt(s, q) ? 'godtatt' : 'åpen', datoer: [...new Set(svar.filter((u) => u.svar === 'nei').map((u) => u.dag))].sort((a, b) => a - b) };
  }
  const forSent = Object.keys(innsigelser) as Varsel[];
  const oppgjoeret = (forutsetter: Varsel[]) => { const e = enig(s, { versjon, post: p.id, forutsetter }, p.krevd); return e === 'krever tilbud' ? null : (e as Oppgjoer | null | Uavklart); };
  // Tapt når innsigelsen mot hvert varsel etter en bestemmelse som gir tap, er godtatt.
  const tapt = forSent.some((v) => FOELGEN[punkt(v)] === 'tapt' && p.varsler.every((x) => punkt(x) !== punkt(v) || forSent.includes(x)));
  const verdi = Object.values(innsigelser).some((i) => i.status !== 'godtatt') ? null : tapt ? 0 : oppgjoeret(forSent);
  return { innsigelser, enigeHvisITide: oppgjoeret([]), avklart: verdi === UAVKLART ? null : verdi, oppgitt: naa(svarene(s, { versjon, post: p.id, forutsetter: forSent })).sort((a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : String(a) < String(b) ? -1 : 1)) };
}

/** Dagene totalentreprenøren ga opp forholdet: ved et trekk, eller ved å godta avslaget byggherren sto ved den dagen. */
export interface Oppgitt { dag: Dag; trekk: boolean; avslaget?: Svar }
/** Den siste påberopelsen. Flere fra samme dag sier det samme, og en ny går foran en utfylt. */
const paaberopelsene = (s: Utsagn[], til = Infinity) => { const x = siste(slag(s, 'påberoper').filter((v) => v.dag <= til)), nye = x.filter((v) => v.paaNytt); return nye.length ? nye : x; };
const omForholdet = (s: Utsagn[]) => slag(s, 'svarer').filter((u) => 'forholdet' in u.om);
export function oppgitt(s: Utsagn[]): Oppgitt[] {
  const versjoner = slag(s, 'påberoper');
  const dagen = (u: Svar) => versjoner.find((v) => v.versjon === (u.om as { forholdet: string }).forholdet)!.dag;
  return [
    ...slag(s, 'trekker').filter((u) => versjoner.some((v) => v.versjon === u.versjon)).map((u) => ({ dag: u.dag, trekk: true })),
    ...slag(s, 'godtar').flatMap((g) => {
      if (!('forholdet' in g.om)) return [];
      // Det siste avslaget, også når påberopelsen er utfylt etterpå (KA-U92).
      const da = omForholdet(s).filter((x) => x.dag <= g.dag), nyeste = Math.max(...da.map(dagen)), svar = da.filter((x) => dagen(x) === nyeste);
      const x = godtar(g, svar).find((y) => y.svar === 'nei' && gjelder(g.om, y.om) && staarVed(y, svar));
      return x ? [{ dag: g.dag, trekk: false, avslaget: x }] : [];
    }),
  ];
}
/** Om noe sendt under påberopelsen `v` dagen `dag` kom etter at forholdet ble gitt opp. Samme dag bare når brevet sier at forholdet påberopes på nytt. */
const etter = (dag: Dag, v: Av<'påberoper'> | undefined, o: Oppgitt) => dag > o.dag || (dag === o.dag && v?.paaNytt === true && v.dag === o.dag);

export function forholdet(s: Utsagn[]): Sak['forholdet'] {
  const sistePaaberopelser = paaberopelsene(s), v = sistePaaberopelser[0];
  if (!v) return 'ikke påberopt';
  const gittOpp = oppgitt(s).filter((o) => !etter(v.dag, v, o));
  if (gittOpp.some((o) => o.trekk)) return 'trukket';
  // Etter et godtatt avslag trengs det ikke en ny påberopelse for at byggherren skal kunne svare på nytt (OV-U146 punkt 2).
  const aksept = gittOpp.find((o) => omForholdet(s).every((y) => y.dag < o.avslaget!.dag || y.svar === 'nei'));
  if (aksept) return 'enige om avslaget';
  const sagt = naa(gittOpp.length ? omForholdet(s) : sistePaaberopelser.flatMap((x) => svarene(s, { forholdet: x.versjon })));
  return sagt.length > 1 ? UAVKLART : sagt.length ? ({ ja: 'godkjent', nei: 'avslått', frafaller: 'frafalt' } as const)[sagt[0] as 'ja'] : 'venter på svar';
}

/**
 * Regelen for hvilke kravposter som ikke lenger står etter at forholdet er gitt opp. Den er den eneste koblingen mellom forholdet og kravene.
 * B: Kravposten er frafalt når totalentreprenøren ikke har sagt noe om den siden. De har sagt noe når de har sendt kravet, eller godtatt et svar på beløpet.
 * Er påberopelsen trukket, er det ikke noe beløp å svare på eller godta (OV-U146 punkt 2).
 */
export type Regel = (s: Utsagn[], k: Av<'krever'>, under: Av<'påberoper'> | undefined, p: Post) => boolean;
export const godtattDager = (s: Utsagn[], versjon: string, post: string) => slag(s, 'godtar').filter((g) => 'versjon' in g.om && g.om.versjon === versjon && g.om.post === post && godtar(g, svarene(s, g.om)).length).map((g) => g.dag);
export const frafaltDa: Regel = (s, k, under, p) => oppgitt(s).some((o) => ![k.dag, ...(o.trekk ? [] : godtattDager(s, k.versjon, p.id))].some((d) => etter(d, under, o)));

/** Kravet som står i sporet: den siste versjonen, når den ikke er trukket, med kravpostene som ikke er frafalt. */
export function kravet(s: Utsagn[], spor: Spor, regel: Regel = frafaltDa): Av<'krever'> | null | Uavklart {
  const trukket = new Set(slag(s, 'trekker').map((u) => u.versjon));
  const staar = siste(slag(s, 'krever').filter((k) => k.spor === spor)).filter((k) => !trukket.has(k.versjon)).flatMap((k) => {
    const under = slag(s, 'påberoper').find((v) => v.versjon === k.under) ?? paaberopelsene(s, k.dag)[0];
    const poster = k.poster.filter((p) => !regel(s, k, under, p));
    return poster.length ? [{ ...k, poster }] : [];
  });
  return staar.length > 1 ? UAVKLART : (staar[0] ?? null);
}

export function sak(alle: Utsagn[], regel: Regel = frafaltDa): Sak {
  const s = gyldige(alle), f = forholdet(s);
  const spor = (x: Spor): KravSvar => {
    const k = kravet(s, x, regel);
    if (k === UAVKLART) return 'ikke avklart hvilken versjon';
    if (!k) return null;
    const p = k.poster.map((y) => posten(s, k.versjon, y));
    // Bare faste summer og dager er med i summen. Det andre står for seg.
    const sum = (x: Verdi[]) => x.reduce<number>((a, b) => a + (typeof b === 'number' ? b : 0), 0);
    const avklart = p.flatMap((y) => (y.avklart === null ? [] : [y.avklart])), svar = p.flatMap((y) => (y.oppgitt.length === 1 ? y.oppgitt : []));
    const uten = k.poster.filter((_, i) => typeof p[i].avklart === 'string').map((y) => y.id);
    return { versjon: k.versjon, svar: svar.length === p.length ? sum(svar) : null, avklart: avklart.length === p.length ? sum(avklart) : null, ...(uten.length ? { utenBeloep: uten } : {}) };
  };
  const vederlag = spor('vederlag'), frist = spor('frist');
  // Åpen når noe står (OV-U147).
  return { forholdet: f, vederlag, frist, aapen: vederlag !== null || frist !== null || !['ikke påberopt', 'trukket', 'enige om avslaget'].includes(f), endringsordre: slag(s, 'gir endringsordre').length > 0 };
}

/** Varslene løsningen spør om: uten svar, med to ulike svar samme dag, eller der totalentreprenøren har endret noe etter svaret (punkt 7). */
export function spoer(s: Utsagn[], k: Av<'krever'>, p: Post): Varsel[] {
  const versjoner = slag(s, 'krever').filter((x) => x.spor === k.spor).flatMap((x) => { const q = x.poster.find((y) => y.id === p.id); return q ? [{ dag: x.dag, varsler: q.varsler }] : []; });
  const dager = [...new Set(versjoner.map((x) => x.dag))].sort((a, b) => a - b);
  return p.varsler.filter((v) => {
    const svar = svarene(s, { varsel: v, post: p.id });
    const nytt = dager.filter((d, i) => i > 0 && versjoner.some((x) => x.dag === d && x.varsler.includes(v)) && versjoner.some((x) => x.dag === dager[i - 1] && !x.varsler.includes(v)));
    const endret = [...nytt, ...slag(s, 'retter datoen').filter((u) => u.varselbrev === v.split(':')[1]).map((u) => u.dag), ...slag(s, 'påberoper').filter((u) => u.paaNytt).map((u) => u.dag)];
    return !svar.length || naa(svar).length > 1 || endret.some((d) => d > sisteDag(svar));
  }).sort();
}
