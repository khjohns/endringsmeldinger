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
  return medSvaret(alle.filter((u) => {
    if ((u.fra === 'BH') !== ['svarer', 'gir endringsordre'].includes(u.hva)) return false;
    // Et trekk i et brev sendt utenfor løsningen er dokumentasjon (OV-U123 punkt 3).
    if (u.hva === 'trekker') return finnes(u.versjon, u.dag) && !u.utenfor;
    if (u.hva !== 'svarer') return true;
    return 'forholdet' in u.om ? finnes(u.om.forholdet, u.dag) : 'versjon' in u.om ? finnes(u.om.versjon, u.dag) : true;
  }));
}
/** Uten godtakelsene av et svar som ikke er gitt, eller som er strøket. */
const medSvaret = (s: Utsagn[]) => s.filter((u) => u.hva !== 'godtar' || s.some((x) => x.hva === 'svarer' && x.dag <= u.dag && (!u.svaret || x.brev === u.svaret) && (gjelder(x.om, u.om) || gjelder(u.om, x.om))));

const sammeMengde = (a: string[], b: string[]) => new Set(a).size === new Set(b).size && a.every((x) => b.includes(x));
/** Om et utsagn gjelder spørsmålet. Et utsagn om et varsel uten kravpost gjelder alle, og en oppgjørsform uten forutsetning gjelder uansett hva som kom for sent. */
const gjelder = (om: Spoersmaal, q: Spoersmaal): boolean =>
  'varsel' in q ? 'varsel' in om && om.varsel === q.varsel && (om.post === undefined || om.post === q.post)
  : 'versjon' in q ? 'versjon' in om && om.versjon === q.versjon && om.post === q.post && (!om.forutsetter || sammeMengde(om.forutsetter, q.forutsetter ?? []))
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
export function enig(s: Utsagn[], q: Spoersmaal, krevd: Verdi | null): Verdi | null | Uavklart {
  const sagt = naa(svarene(s, q));
  if (sagt.length !== 1) return sagt.length ? UAVKLART : null;
  return sagt[0] === krevd || godtatt(s, q) ? sagt[0] : null;
}

export interface PostNaa { /** Kravposten er tapt, og partene er enige om det. */ tapt: boolean; innsigelser: Record<string, { status: 'åpen' | 'godtatt' | Uavklart; datoer: Dag[] | Uavklart }>; /** Oppgjøret partene er enige om når alle varslene kom i tide. `avklart` er det de er enige om med innsigelsene som står. Begge forutsetter at forholdet gir rett. */ enigeHvisITide: Oppgjoer | null | Uavklart; avklart: Oppgjoer | null; /** Det byggherren sier nå, i det tilfellet som gjelder. */ oppgitt: Verdi[] }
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
  // Tapt når innsigelsen mot hvert varsel etter en bestemmelse som gir tap, er godtatt. Da betyr det ikke noe hva annet som er åpent.
  const tapt = p.varsler.some((v) => FOELGEN[punkt(v)] === 'tapt' && p.varsler.every((x) => punkt(x) !== punkt(v) || innsigelser[x]?.status === 'godtatt'));
  /** Kravposten er tapt etter byggherrens syn. */
  const tapHvis = p.varsler.some((v) => FOELGEN[punkt(v)] === 'tapt' && p.varsler.every((x) => punkt(x) !== punkt(v) || (innsigelser[x] && innsigelser[x].status !== UAVKLART)));
  const verdi = tapt ? 0 : Object.values(innsigelser).some((i) => i.status !== 'godtatt') ? null : oppgjoeret(forSent);
  return { innsigelser, tapt, enigeHvisITide: oppgjoeret([]), avklart: verdi === UAVKLART ? null : verdi, oppgitt: tapHvis ? [0] : naa(svarene(s, { versjon, post: p.id, forutsetter: forSent })).sort((a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : String(a) < String(b) ? -1 : 1)) };
}

type Paaberopelse = Av<'påberoper'>;
/** Totalentreprenøren ga opp forholdet: ved et trekk, eller ved å godta det siste avslaget mens byggherren sto ved det. `gjelder` er påberopelsen som er trukket, avslått eller nevnt. */
export interface Oppgitt { dag: Dag; trekk: boolean; gjelder: string; avslaget?: Svar }
/** Den siste påberopelsen, eller flere fra samme dag. */
const paaberopelsene = (s: Utsagn[]) => siste(slag(s, 'påberoper'));
const omForholdet = (s: Utsagn[]) => slag(s, 'svarer').filter((u) => 'forholdet' in u.om);
export function oppgitt(s: Utsagn[]): Oppgitt[] {
  const versjoner = slag(s, 'påberoper'), til = (u: Svar) => (u.om as { forholdet: string }).forholdet, dagen = (u: Svar) => versjoner.find((v) => v.versjon === til(u))!.dag;
  return [
    ...slag(s, 'trekker').flatMap((u) => (versjoner.some((v) => v.versjon === u.versjon) ? [{ dag: u.dag, trekk: true, gjelder: u.versjon }] : [])),
    ...slag(s, 'godtar').flatMap((g) => {
      if (!('forholdet' in g.om)) return [];
      // Det siste avslaget, også når påberopelsen er utfylt etterpå (KA-U92).
      const da = omForholdet(s).filter((x) => x.dag <= g.dag), nyeste = Math.max(...da.map(dagen)), svar = da.filter((x) => dagen(x) === nyeste);
      const x = godtar(g, svar).find((y) => y.svar === 'nei' && gjelder(g.om, y.om) && staarVed(y, svar));
      return x ? [{ dag: g.dag, trekk: false, avslaget: x, gjelder: g.oppgir ?? til(x) }] : [];
    }),
  ];
}
/** Om påberopelsen er med i det som er gitt opp: den brevet gjelder, og alle som var sendt før den dagen. */
export const gittOpp = (v: Paaberopelse, o: Oppgitt) => v.versjon === o.gjelder || v.dag < o.dag;

export function forholdet(s: Utsagn[]): Sak['forholdet'] {
  const sist = paaberopelsene(s), opp = oppgitt(s), staar = sist.filter((v) => !opp.some((o) => gittOpp(v, o)));
  if (!sist.length) return 'ikke påberopt';
  if (!staar.length && opp.some((o) => o.trekk && sist.some((v) => gittOpp(v, o)))) return 'trukket';
  // Et godtatt avslag tar ikke bort påberopelsen, så byggherren kan fortsatt svare på den (OV-U146 punkt 2).
  if (!staar.length && opp.some((o) => o.avslaget && sist.some((v) => gittOpp(v, o)) && staarVed(o.avslaget, omForholdet(s)))) return 'enige om avslaget';
  if (staar.length > 1) return UAVKLART;
  const sagt = naa(staar.length ? svarene(s, { forholdet: staar[0].versjon }) : omForholdet(s));
  return sagt.length > 1 ? UAVKLART : sagt.length ? ({ ja: 'godkjent', nei: 'avslått', frafaller: 'frafalt' } as const)[sagt[0] as 'ja'] : 'venter på svar';
}

/**
 * Hvor lenge det som er sagt om et krav, er strøket. Kravet er strøket til og med dagen forholdet ble gitt opp, unntatt når forholdet er påberopt på nytt samme dag som kravet er sendt.
 * `Infinity` når påberopelsen er trukket: Et svar på noe som er trukket, gjelder ikke (OV-U146 punkt 2).
 */
const stroeketTil = (s: Utsagn[], u: { dag: Dag }): Dag =>
  Math.max(-Infinity, ...oppgitt(s).filter((o) => u.dag < o.dag || (u.dag === o.dag && !slag(s, 'påberoper').some((v) => v.dag === o.dag && !gittOpp(v, o)))).map((o) => (o.trekk ? Infinity : o.dag)));
/**
 * Avkallet, den eneste koblingen mellom forholdet og kravene, og et filter foran resten av modellen: Gir totalentreprenøren opp forholdet, er kravene og svarene på dem
 * strøket til og med den dagen. En godtakelse faller bort med svaret den gjelder. Det som er sagt om varslene, står.
 */
export function stryk(s: Utsagn[]): Utsagn[] {
  const trukket = new Set(slag(s, 'trekker').map((u) => u.versjon));
  const til = new Map(slag(s, 'krever').map((k) => [k.versjon, trukket.has(k.versjon) ? Infinity : stroeketTil(s, k)]));
  const igjen = medSvaret(s.filter((u) => !(u.hva === 'svarer' && 'versjon' in u.om && u.dag <= til.get(u.om.versjon)!) && !(u.hva === 'varsler' && u.dag <= stroeketTil(s, u))));
  const godtatt = (versjon: string, post: string) => slag(igjen, 'godtar').some((g) => 'versjon' in g.om && g.om.versjon === versjon && g.om.post === post);
  return igjen.flatMap((u): Utsagn[] => {
    if (u.hva !== 'krever' || u.dag > til.get(u.versjon)!) return [u];
    const poster = u.poster.filter((p) => godtatt(u.versjon, p.id)).map((p) => ({ ...p, krevd: null }));
    // Et trukket krav er fortsatt den siste versjonen, så den forrige ikke kommer tilbake. Et krav fra før avkallet er borte.
    return poster.length || til.get(u.versjon) === Infinity ? [{ ...u, poster }] : [];
  });
}

/**
 * Om forholdet gir rett til noe. Alt partene er enige om i kravene, forutsetter det. `ja`: Byggherren har godkjent forholdet eller frafalt pålegget. `nei`: Partene er enige om det, eller
 * påberopelsen er trukket. `tapt`: Innsigelsen mot varselet etter 32.2 er godtatt. Et frafall gjelder pålegget, og derfor også en ny påberopelse til byggherren svarer på den (GR-U34 punkt 12).
 */
export function girRett(s: Utsagn[]): 'ja' | 'nei' | 'tapt' | Uavklart {
  const f = forholdet(s), innsigelser = [...new Set(paaberopelsene(s).flatMap((v) => v.varsler ?? []))].map((varsel) => ({ varsel })).filter((q) => naa(svarene(s, q)).includes('nei'));
  if (['ikke påberopt', 'trukket', 'enige om avslaget'].includes(f)) return 'nei';
  if (innsigelser.some((q) => naa(svarene(s, q)).length === 1 && godtatt(s, q))) return 'tapt';
  const sist = naa(omForholdet(s)), frafalt = f === 'venter på svar' && sist.length === 1 && sist[0] === 'frafaller';
  return (['godkjent', 'frafalt'].includes(f) || frafalt) && !innsigelser.length ? 'ja' : UAVKLART;
}

/** Kravet som står i sporet: den siste versjonen, når den ikke er trukket. */
export function kravet(s: Utsagn[], spor: Spor): Av<'krever'> | null | Uavklart {
  const staar = siste(slag(s, 'krever').filter((k) => k.spor === spor)).filter((k) => k.poster.length);
  return staar.length > 1 ? UAVKLART : (staar[0] ?? null);
}

export function sak(alle: Utsagn[]): Sak {
  const s = stryk(gyldige(alle));
  // En endringsordre som omfatter saken, er det som gjelder for den. Alt annet er dokumentasjon, også det som ble sagt før (punkt 31.3, OV-U144 punkt 1).
  const ordren = siste(slag(s, 'gir endringsordre'))[0];
  if (ordren) return { forholdet: 'avgjort i endringsordren', girRett: null, vederlag: null, frist: null, aapen: false, endringsordre: { vederlag: ordren.vederlag ?? null, frist: ordren.frist ?? null } };
  const f = forholdet(s), rett = girRett(s);
  const spor = (x: Spor): KravSvar => {
    const k = kravet(s, x);
    if (k === UAVKLART) return 'ikke avklart hvilken versjon';
    if (!k) return null;
    const p = k.poster.map((y) => { const z = posten(s, k.versjon, y); return rett === 'tapt' ? { ...z, tapt: true, avklart: 0 } : z; });
    const ett = (x: Verdi[]) => (x.length === 1 ? x[0] : null), id = (hvilke: (y: PostNaa) => boolean) => k.poster.filter((_, i) => hvilke(p[i])).map((y) => y.id);
    // Bare faste summer og dager er med i summene. Det andre står for seg.
    const sum = (x: (Verdi | null)[]) => x.reduce<number>((a, b) => a + (typeof b === 'number' ? b : 0), 0);
    const enige = sum(p.map((y) => y.avklart)), svar = p.map((y) => ett(y.oppgitt)), uenige = id((y) => y.avklart === null), avklart = rett === 'ja';
    return {
      versjon: k.versjon, krevd: Object.fromEntries(k.poster.map((y) => [y.id, y.krevd])), svar: svar.includes(null) ? null : sum(svar),
      enige: uenige.length ? null : enige, avklart: !uenige.length && (avklart || p.every((y) => y.tapt)) ? enige : null, sum: avklart ? enige : 0,
      // Dager partene er enige om, regnes med i fristen også før forholdet er avklart (GR-U39), men ikke når de er enige om at det ikke gir rett til noe (GR-U34 punkt 12).
      ...(x === 'frist' ? { iFristen: rett === 'nei' ? 0 : enige } : {}),
      utenBeloep: id((y) => typeof y.avklart === 'string'), uenige,
    };
  };
  const vederlag = spor('vederlag'), frist = spor('frist');
  // Åpen når noe er krevd, varslet eller påberopt (OV-U147). Et godtatt svar på et strøket krav er ikke et krav.
  const krevd = (k: KravSvar) => k !== null && (typeof k === 'string' || Object.values(k.krevd).some((y) => y !== null));
  return { forholdet: f, girRett: rett, vederlag, frist, aapen: krevd(vederlag) || krevd(frist) || slag(s, 'varsler').length > 0 || !['ikke påberopt', 'trukket', 'enige om avslaget'].includes(f), endringsordre: null };
}

/** Varslene løsningen spør om: uten svar, med to ulike svar samme dag, eller der totalentreprenøren har endret noe etter svaret (punkt 7). */
export function spoer(s: Utsagn[], k: Av<'krever'>, p: Post): Varsel[] {
  const versjoner = slag(s, 'krever').filter((x) => x.spor === k.spor).flatMap((x) => { const q = x.poster.find((y) => y.id === p.id); return q ? [{ dag: x.dag, varsler: q.varsler }] : []; });
  const dager = [...new Set(versjoner.map((x) => x.dag))].sort((a, b) => a - b);
  return p.varsler.filter((v) => {
    const svar = svarene(s, { varsel: v, post: p.id });
    const nytt = dager.filter((d, i) => i > 0 && versjoner.some((x) => x.dag === d && x.varsler.includes(v)) && versjoner.some((x) => x.dag === dager[i - 1] && !x.varsler.includes(v)));
    const endret = [...nytt, ...slag(s, 'retter datoen').filter((u) => u.varselbrev === v.split(':')[1]).map((u) => u.dag), ...slag(s, 'påberoper').filter((v) => oppgitt(s).some((o) => !gittOpp(v, o))).map((v) => v.dag)];
    return !svar.length || naa(svar).length > 1 || endret.some((d) => d > sisteDag(svar));
  }).sort();
}
