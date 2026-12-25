/**
 * Kontrollen før sending, etter modellen, og det den må huske utover utfallet. I kjernen er dette kommandoene, med
 * egne feilkoder. Her er den bare med for å kjøre alle forløpene fra modellen. Prøvekode, ikke produksjon.
 */
import {
  alle,
  er,
  foerst,
  samlet,
  samletTall as tall,
  SLAG,
  type Brev,
  type BrevFraTe,
  type Bytte,
  type Grunn,
  type Handling,
  type Innsigelse,
  type Kravpost,
  type Ledd,
  type Oppgjoer,
  type Ordre,
  type Punkt,
  type Slag,
  type Standpunkt,
  type Sted,
  type Stillingen,
  type Svar,
  type Tilfeller,
  type Varsel,
} from './typer.ts';
import {
  byttet,
  etter,
  etterOmForholdet,
  etterOrdren,
  fulltSamsvar,
  heltAvslag,
  medByttet,
  NY_SAK,
  staar,
  stengt,
  avsluttet,
} from './utfall.ts';

/** 58: en forespørsel etter 33.6.2 om ett varsel etter 33.4, med det første svaret. `dager` er `null` for en begrunnelse. */
type Forespoersel = {
  nr: number;
  spurt: number;
  varsel: Varsel;
  svar: { sted: Sted; dato: number; dager: Svarsdager[] | null } | null;
  /** V24: varslene det er byttet til for en frist, i et kort brev. */
  byttet: { navn: number; varsel: Varsel }[];
  /** 59 B: den fulgte varselet fra en avsluttet sak. */
  arvet: boolean;
};
/** Dagene i svaret som bygger på varselet, og alle dagene for fristen i det samme brevet. */
type Svarsdager = { navn: number; paaVarselet: number; alle: number };
/** 60 A: fristen, varselet etter 33.6.1, og varselet etter 33.4 dagene i det bygde på. */
type Bygde = [number, Varsel, Varsel];

export type Sak = {
  stillingen: Stillingen;
  begynt: boolean;
  paaberoptDato: number;
  kravdato: Record<Slag, number>;
  forespoersler: Forespoersel[];
  /** Brevet med det siste fristkravet. */
  fristkrav: number;
  /** Varslene totalentreprenøren har sagt at hver kravpost og frist bygger på, med datoen slik den er rettet. */
  sagt: Record<Slag, [number, Varsel][]>;
  bygde: Bygde[];
  varslet: Varsel[];
  innsagt: Varsel[];
  sendt: Map<number, number>;
};
export const TOM_SAK: Sak = {
  stillingen: NY_SAK,
  begynt: false,
  paaberoptDato: 0,
  kravdato: { vederlaget: 0, fristen: 0 },
  forespoersler: [],
  fristkrav: 0,
  sagt: { vederlaget: [], fristen: [] },
  bygde: [],
  varslet: [],
  innsagt: [],
  sendt: new Map(),
};

/** 59 B: det som følger varslene til en ny sak, slik modellen skriver det. */
export type Arv = {
  forespoersler: Omit<Forespoersel, 'arvet'>[];
  krevdFoer: { navn: number; varsel: Varsel; gjaldt: Varsel[] }[];
};
export const nySak = (a: Arv): Sak => ({
  ...TOM_SAK,
  forespoersler: a.forespoersler.map((f) => ({ ...f, arvet: true })),
  sagt: { vederlaget: [], fristen: a.krevdFoer.map((x) => [x.navn, x.varsel]) },
  bygde: a.krevdFoer.flatMap((x) => x.gjaldt.map((g): Bygde => [x.navn, x.varsel, g])),
});
const fraNySak = (x: Sted): Sted => ('brev' in x ? { annenSak: x.brev } : x);
const flyttet = (v: Varsel): Varsel => ({ ...v, sted: fraNySak(v.sted) });
/** Kravene og de andre svarene følger ikke med. */
export function arven(s: Sak): Arv {
  const bygde = s.bygde.map(([n, v, g]): Bygde => [n, flyttet(v), flyttet(g)]);
  return {
    forespoersler: s.forespoersler.map(({ arvet: _, ...f }) => ({
      ...f,
      varsel: flyttet(f.varsel),
      svar: f.svar && { ...f.svar, sted: fraNySak(f.svar.sted) },
      byttet: f.byttet.map((x) => ({ ...x, varsel: flyttet(x.varsel) })),
    })),
    krevdFoer: s.sagt.fristen
      .filter(([, v]) => v.punkt === 'p33_6_1')
      .map(([navn, v]) => ({
        navn,
        varsel: flyttet(v),
        gjaldt: bygde.filter(([n, w]) => n === navn && samme(w, flyttet(v))).map(([, , g]) => g),
      })),
  };
}

const erEndring = (g: Grunn) => g !== 'sviktEllerAnnet';
const sakenErEndring = (s: Stillingen) =>
  !!s.forhold.paaberopt && erEndring(s.forhold.paaberopt.grunn);
const samme = (v: Varsel, w: Varsel) =>
  v.punkt === w.punkt && v.gjelder === w.gjelder && er(v.sted, w.sted);
const bygger = (p: Kravpost, v: Varsel) => p.varsler.some((w) => samme(v, w));
const inneholder = (vs: Varsel[], v: Varsel) => vs.some((w) => er(w, v));
const unike = <T>(xs: T[]): T[] => xs.filter((x, i) => xs.findIndex((y) => er(x, y)) === i);
const erSum = (o: Oppgjoer) => typeof o === 'number' || (typeof o === 'object' && 'deler' in o);
const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0);
const varsler334 = (p: Kravpost) => p.varsler.filter((v) => v.punkt === 'p33_4');
const kravet = (h: Handling | null): Kravpost[] | null =>
  h && typeof h === 'object' && 'krever' in h ? h.krever : null;
const forSent = (i: Innsigelse) => (typeof i === 'object' ? i : null);

// ---- Vernet for dagene i svaret på forespørselen («V4 og V3», 60 A) ----

const svarsvarsel = (f: Forespoersel): Varsel[] =>
  f.svar ? [{ punkt: 'p33_6_2', sted: f.svar.sted, dato: f.svar.dato, gjelder: f.nr }] : [];
/** Varselet byggherren spurte om, eller et det er byttet til for fristen (V24). */
const treffer = (f: Forespoersel, navn: number, w: Varsel) =>
  samme(f.varsel, w) || f.byttet.some((x) => x.navn === navn && samme(x.varsel, w));
const gjelder = (f: Forespoersel, p: Kravpost) => p.varsler.some((w) => treffer(f, p.navn, w));

/** 60 A: Dagene som bygger på varselet byggherren spurte om, ble krevd før de spurte. */
const krevdFoer = (s: Sak, navn: number, f: Forespoersel) =>
  s.sagt.fristen.some(
    ([n, v]) =>
      n === navn &&
      v.punkt === 'p33_6_1' &&
      v.dato < f.spurt &&
      s.bygde.some(([m, w, g]) => m === navn && samme(w, v) && samme(f.varsel, g))
  );
const svartI = (s: Sak, navn: number, f: Forespoersel): Svarsdager[] =>
  krevdFoer(s, navn, f) ? [] : (f.svar?.dager ?? []).filter((d) => d.navn === navn).slice(0, 1);
/** Svarene som verner dager i kravposten: Kravet er selv svaret, eller viser til det. */
const verner = (s: Sak, p: Kravpost) =>
  s.forespoersler.filter(
    (f) =>
      gjelder(f, p) &&
      !!f.svar &&
      (er(f.svar.sted, { brev: s.fristkrav }) ||
        p.varsler.some(
          (v) => (v.punkt === 'p33_6_1' || v.punkt === 'p33_6_2') && er(v.sted, f.svar!.sted)
        ))
  );
/** Summen av de vernede dagene, og aldri mer enn kravet. */
const vernet = (s: Sak, p: Kravpost): number =>
  Math.min(
    tall(p.oppgjoer),
    sum(verner(s, p).flatMap((f) => svartI(s, p.navn, f).map((d) => d.paaVarselet)))
  );
/** Alle dagene for fristen i brevet er vernede svar. */
const alleErSvar = (s: Sak, navn: number, fs: Forespoersel[], sted: Sted) => {
  const dager = fs
    .filter((f) => f.svar && er(f.svar.sted, sted))
    .flatMap((f) => svartI(s, navn, f));
  return dager.length > 0 && dager.every((d) => d.alle <= sum(dager.map((x) => x.paaVarselet)));
};
const erVernet = (s: Sak, p: Kravpost, v: Varsel) =>
  v.punkt === 'p33_6_1' && alleErSvar(s, p.navn, verner(s, p), v.sted);
/** Dagene i varselet er vernet for alle fristene som bygger på det. */
const svaretErVernet = (s: Sak, v: Varsel) => {
  const paa = s.sagt.fristen.filter(([, w]) => samme(v, w));
  return (
    v.punkt === 'p33_6_1' &&
    paa.length > 0 &&
    paa.every(([n]) => alleErSvar(s, n, s.forespoersler, v.sted))
  );
};
/** Innsigelsen etter 33.6.2: Fristen bygger på varselet, har gjort det (V24), eller forespørselen er ikke besvart med dager. */
const kanMangle = (s: Sak, p: Kravpost, f: Forespoersel) =>
  gjelder(f, p) ||
  s.sagt.fristen.some(([n, v]) => n === p.navn && samme(f.varsel, v)) ||
  (!f.svar?.dager && (!f.arvet || s.varslet.some((v) => samme(f.varsel, v))));
const spurtOm = (s: Sak, om: Varsel[]) =>
  s.forespoersler.filter((f) => om.some((v) => samme(f.varsel, v)));

// ---- Svaret på en kravpost (punkt 15) ----

const PLASS: Record<Punkt, number> = {
  p32_2: 0,
  p33_4: 0,
  p34_1_2: 0,
  p33_6_2: 1,
  p34_1_3: 1,
  p33_6_1: 3,
  p34_3_3: 3,
  p34_4: 3,
};
const plass = (i: Innsigelse) => (typeof i === 'object' ? PLASS[i.forSent] : 2);

function kanGjoeres(s: Sak, slag: Slag, p: Kravpost, i: Innsigelse): boolean {
  if (i === 'ikkeHindret') return slag === 'fristen';
  if (i === 'annenForm') return slag === 'vederlaget' && p.oppgjoer === 'justerteEnhetspriser';
  const q = i.forSent;
  const bare = i.bareMot ?? [];
  if (q === 'p33_6_2')
    return (
      slag === 'fristen' &&
      bare.length > 0 &&
      unike(bare).length === bare.length &&
      bare.every((v) => s.forespoersler.some((f) => samme(f.varsel, v) && kanMangle(s, p, f)))
    );
  const vern = vernet(s, p);
  const passer: Record<Exclude<Punkt, 'p33_6_2'>, boolean> = {
    p32_2: false,
    p34_4: false,
    p33_4: slag === 'fristen',
    p33_6_1: slag === 'fristen' && (vern === 0 || vern < tall(p.oppgjoer)),
    p34_1_2: slag === 'vederlaget' && !sakenErEndring(s.stillingen),
    p34_1_3: slag === 'vederlaget' && p.saerskilt,
    p34_3_3: slag === 'vederlaget' && p.oppgjoer === 'justerteEnhetspriser',
  };
  return (
    passer[q] &&
    bare.every((v) => v.punkt === q && inneholder(p.varsler, v) && !erVernet(s, p, v))
  );
}

/** Varselet er blant dem innsigelsen gjelder, og kravet som bygger på det, er da tapt. */
function rammer(s: Sak, p: Kravpost, i: Innsigelse, v: Varsel): boolean {
  if (typeof i === 'string') return false;
  const bare = i.bareMot ?? [];
  if (i.forSent === 'p33_6_2')
    return (
      v.punkt === 'p33_4' &&
      spurtOm(s, bare).some((f) =>
        bygger(p, f.varsel) ? samme(f.varsel, v) : treffer(f, p.navn, v)
      )
    );
  return (
    (i.forSent === 'p33_4' || i.forSent === 'p34_1_2') &&
    v.punkt === i.forSent &&
    (!bare.length || inneholder(bare, v))
  );
}
/** Varslene etter den samme bestemmelsen som innsigelsen ikke rammer. */
const andre = (s: Sak, p: Kravpost, i: Innsigelse): Varsel[] => {
  const q = typeof i === 'string' || i.forSent === 'p33_6_2' ? 'p33_4' : i.forSent;
  return p.varsler.filter((v) => v.punkt === q && !rammer(s, p, i, v));
};
/** Følgen er at kravet er tapt, eller at fremdriften ikke ble hindret. */
function gir0(s: Sak, p: Kravpost, i: Innsigelse): boolean {
  if (typeof i === 'string') return i === 'ikkeHindret';
  return ['p33_4', 'p33_6_2', 'p34_1_2'].includes(i.forSent) && !andre(s, p, i).length;
}

const delene = (o: Oppgjoer) => (typeof o === 'object' && 'deler' in o ? o.deler : null);
const delen = (d: { varsel: Varsel; tall: number }[], v: Varsel) =>
  d.find((x) => er(x.varsel, v))?.tall ?? 0;
/** Delene er for ulike varsler etter den samme bestemmelsen. Dagene deles etter varslene etter 33.4. */
function delerKanStemme(slag: Slag, p: Kravpost, o: Oppgjoer): boolean {
  const d = delene(o);
  return (
    !d ||
    (d.length > 0 &&
      unike(d.map((x) => x.varsel)).length === d.length &&
      d.every(
        ({ varsel: v }) =>
          inneholder(p.varsler, v) &&
          (slag !== 'fristen' || v.punkt === 'p33_4') &&
          v.punkt === d[0].varsel.punkt
      ))
  );
}
/** Dagene totalentreprenøren har sagt bygger på varslene, når kravet som står, er svaret. */
function tapteDager(s: Sak, p: Kravpost, om: Varsel[]): number | null {
  const dager = spurtOm(s, om).map((f) =>
    f.svar && er(f.svar.sted, { brev: s.fristkrav })
      ? f.svar.dager?.find((d) => d.navn === p.navn)?.paaVarselet
      : undefined
  );
  return dager.every((d) => d !== undefined) ? sum(dager as number[]) : null;
}
/** 58 og V23: Innsigelsen etter 33.6.2 tar ikke dagene for et annet varsel, og sier hva som står for dem. */
function delerStaar(s: Sak, p: Kravpost, i: Innsigelse, a: Oppgjoer, neste: Oppgjoer): boolean {
  const d = delene(a);
  if (d && !p.varsler.every((v) => !rammer(s, p, i, v) || delen(d, v) === 0)) return false;
  if (typeof i === 'string' || i.forSent !== 'p33_6_2') return true;
  if (gir0(s, p, i) || !p.varsler.some((v) => rammer(s, p, i, v))) return true;
  if (!d) return false;
  const e = delene(neste);
  if (e) return andre(s, p, i).every((v) => delen(e, v) <= delen(d, v));
  const tapt = tapteDager(s, p, i.bareMot ?? []);
  return tall(neste) === 0 || (tapt !== null && tall(neste) <= tall(a) + tapt);
}
const ikkeMer = (a: Oppgjoer, b: Oppgjoer) =>
  !erSum(a) || !erSum(b) || tall(a) <= tall(b);
const begrens = (o: Oppgjoer, q: Punkt): Oppgjoer =>
  typeof o === 'string'
    ? { begrenset: o, etter: [q] }
    : typeof o === 'object' && 'begrenset' in o
      ? { ...o, etter: [q, ...o.etter] }
      : o;

function leddetKanSendes(s: Sak, slag: Slag, p: Kravpost, t: Tilfeller<Oppgjoer>): boolean {
  const vern = vernet(s, p);
  const ledd = t.hvis.every(({ innsigelse: i, svar: a }, n) => {
    const nei = { hvis: t.hvis.slice(n + 1), ellers: t.ellers };
    const neste = foerst(nei);
    const q = forSent(i)?.forSent;
    return (
      kanGjoeres(s, slag, p, i) &&
      nei.hvis.every((h) => plass(i) < plass(h.innsigelse)) &&
      alle(nei).every((b) => ikkeMer(a, b)) &&
      (!gir0(s, p, i) || samlet(a) === 0) &&
      (q !== 'p33_6_1' || Math.min(vern, tall(t.ellers)) <= tall(a)) &&
      ((q !== 'p34_1_3' && q !== 'p34_3_3') ||
        (erSum(neste) ? erSum(a) : er(a, begrens(neste, q)))) &&
      (i !== 'annenForm' || (typeof a === 'string' && a !== p.oppgjoer)) &&
      (q !== 'p34_3_3' || erSum(neste) || er(neste, p.oppgjoer)) &&
      delerStaar(s, p, i, a, neste)
    );
  });
  const harSum = erSum(p.oppgjoer);
  return (
    ledd &&
    alle(t).every(
      (a) =>
        (slag !== 'fristen' || erSum(a)) &&
        ikkeMer(a, p.oppgjoer) &&
        delerKanStemme(slag, p, a) &&
        (harSum || !erSum(a) || samlet(a) === 0)
    ) &&
    (typeof t.ellers !== 'object' || 'deler' in t.ellers || er(t.ellers, p.oppgjoer))
  );
}

/** Tilbud: OV-U115 punkt 5a og KA-U71. Formen godtas heller ikke begrenset, eller for det tilfellet at den gjelder. */
function tilbudOgMerknadKanSendes(slag: Slag, p: Kravpost, t: Ledd): boolean {
  const godtarFormen = alle(t).some(
    (a) => !erSum(a) && (typeof a === 'object' && 'begrenset' in a ? a.begrenset : a) === p.oppgjoer
  );
  return (
    (!t.berOmTilbud ||
      (slag === 'vederlaget' && typeof p.oppgjoer === 'string' && !godtarFormen)) &&
    (!t.merknad344 ||
      (slag === 'vederlaget' &&
        p.oppgjoer === 'regning' &&
        t.merknad344.every((v) => v.punkt === 'p34_4' && inneholder(p.varsler, v))))
  );
}

function svaretKanSendes(s: Sak, slag: Slag, svar: Svar): boolean {
  const krav = s.stillingen[slag].krav;
  const hindret = svar.map((t) => t.hvis.some((h) => h.innsigelse === 'ikkeHindret'));
  return (
    !!krav &&
    krav.length === svar.length &&
    krav.every(
      (p, i) =>
        leddetKanSendes(s, slag, p, svar[i]) && tilbudOgMerknadKanSendes(slag, p, svar[i])
    ) &&
    (hindret.every(Boolean) || !hindret.some(Boolean))
  );
}

function svaretOmForholdetKanSendes(s: Sak, t: Tilfeller<Standpunkt>): boolean {
  const p = s.stillingen.forhold.paaberopt;
  if (!p) return false;
  const kanFrafalles = p.grunn === 'paaleggFraByggherren' || p.grunn === 'samordning';
  return (
    t.hvis.length <= 1 &&
    t.hvis.every(
      (h) =>
        forSent(h.innsigelse)?.forSent === 'p32_2' &&
        !forSent(h.innsigelse)?.bareMot &&
        erEndring(p.grunn) &&
        h.svar === 'avslaatt'
    ) &&
    (!alle(t).includes('frafalt') || (!t.hvis.length && kanFrafalles))
  );
}

// ---- Kravet og varslene det bygger på (punkt 8, 9, 11 og 17) ----

const PUNKTER: Record<Slag, Punkt[]> = {
  vederlaget: ['p34_1_2', 'p34_1_3', 'p34_3_3', 'p34_4'],
  fristen: ['p33_4', 'p33_6_1', 'p33_6_2'],
};
const harGrunn = (p: Punkt) => ['p33_4', 'p33_6_2', 'p34_1_3', 'p34_3_3', 'p34_4'].includes(p);
function maaVelge(s: Stillingen, slag: Slag, p: Kravpost): Punkt[] {
  if (slag === 'fristen') return ['p33_4', 'p33_6_1'];
  const ut: Punkt[] = sakenErEndring(s) ? [] : ['p34_1_2'];
  if (p.saerskilt) ut.push('p34_1_3');
  if (p.oppgjoer === 'justerteEnhetspriser') ut.push('p34_3_3');
  if (p.oppgjoer === 'regning') ut.push('p34_4');
  return ut;
}
const varsleneKanStemme = (tillatt: Punkt[], maa: Punkt[], vs: Varsel[]) =>
  vs.every((v) => tillatt.includes(v.punkt) && (harGrunn(v.punkt) || v.gjelder === 0)) &&
  unike(vs).length === vs.length &&
  maa.every((q) => vs.some((v) => v.punkt === q));

/** Dagene som bygger på varselet: alle når fristen ikke bygger på et annet etter 33.4, og ellers det kravet sier. */
const delenFor = (p: Kravpost, v: Varsel): number | null =>
  varsler334(p).every((w) => samme(v, w))
    ? tall(p.oppgjoer)
    : (p.svarte.find((x) => samme(v, x.varsel))?.tall ?? null);
const ubesvarte = (s: Sak, p: Kravpost) =>
  s.forespoersler.filter((f) => !f.svar && bygger(p, f.varsel));
/** 58: Svarer fristen på en forespørsel, er det sagt hvor mange av dagene som bygger på varselet. */
const sierDagene = (s: Sak, slag: Slag, p: Kravpost) =>
  slag !== 'fristen' || ubesvarte(s, p).every((f) => delenFor(p, f.varsel) !== null);
/** 60 A: og hvilket varsel etter 33.4 dagene krevd før forespørselen bygde på, når fristen bygger på flere. */
const sierGrunnen = (s: Sak, slag: Slag, p: Kravpost) =>
  slag !== 'fristen' ||
  varsler334(p).length <= 1 ||
  ubesvarte(s, p).every((f) =>
    p.varsler.every(
      (v) =>
        v.punkt !== 'p33_6_1' ||
        v.dato >= f.spurt ||
        p.bygdePaa.some((x) => samme(x.varsel, v))
    )
  );
/** Kravet sier det bare der, og ikke om varsler fristen ikke bygger på. */
const detDeSierStemmer = (s: Sak, p: Kravpost) =>
  unike(p.svarte.map((x) => x.varsel)).length === p.svarte.length &&
  p.svarte.every(
    ({ varsel, tall: n }) =>
      ubesvarte(s, p).some((f) => samme(f.varsel, varsel)) &&
      (varsler334(p).every((w) => samme(varsel, w))
        ? n === tall(p.oppgjoer)
        : n <= tall(p.oppgjoer))
  ) &&
  unike(p.bygdePaa).length === p.bygdePaa.length &&
  p.bygdePaa.every(
    ({ varsel, gjaldt }) =>
      varsel.punkt === 'p33_6_1' &&
      gjaldt.punkt === 'p33_4' &&
      inneholder(p.varsler, varsel) &&
      inneholder(p.varsler, gjaldt) &&
      ubesvarte(s, p).some((f) => varsel.dato < f.spurt)
  );

function handlingenKanSendes(s: Sak, x: Stillingen, slag: Slag, h: Handling): boolean {
  const { krav, svar, godtatt } = x[slag];
  if (h === 'trekker') return !!krav;
  if (h === 'godtar') return !godtatt && !!krav && !!svar && !fulltSamsvar(x[slag]);
  const stemmer = (p: Kravpost) =>
    varsleneKanStemme(PUNKTER[slag], maaVelge(x, slag, p), p.varsler) && sierDagene(s, slag, p);
  if ('krever' in h) {
    const navn = h.krever.map((p) => p.navn);
    return (
      staar(x.forhold) &&
      navn.length > 0 &&
      new Set(navn).size === navn.length &&
      (krav ?? []).every((p) => h.trekkerKravposter.includes(p.navn) || navn.includes(p.navn)) &&
      !h.trekkerKravposter.some((n) => navn.includes(n)) &&
      h.krever.every(
        (p) =>
          stemmer(p) &&
          sierGrunnen(s, slag, p) &&
          detDeSierStemmer(s, p) &&
          !delene(p.oppgjoer) &&
          (slag === 'fristen' ? typeof p.oppgjoer === 'number' : p.oppgjoer !== 0)
      )
    );
  }
  return (
    h.viserTil.length > 0 &&
    h.viserTil.every(
      (b) =>
        (krav?.some((p) => p.navn === b.navn && inneholder(p.varsler, b.foer)) ||
          // Datoen kan rettes også når kravet er trukket.
          (s.sagt[slag].some(([n, v]) => n === b.navn && er(v, b.foer)) && samme(b.foer, b.naa))) &&
        b.naa.dato <= s.kravdato[slag]
    ) &&
    (krav ?? []).every((p) => stemmer(medByttet(h.viserTil, p)))
  );
}

function omForholdetKanSendes(s: Sak, o: NonNullable<BrevFraTe['forholdet']>): boolean {
  const f = s.stillingen.forhold;
  if (o === 'trekker') return !!f.paaberopt;
  if (o === 'godtarAvslaget')
    return (
      staar(f) &&
      !!f.svar &&
      foerst(f.svar) === 'avslaatt' &&
      (f.besvart || heltAvslag(f.svar))
    );
  if ('korrigererDatoen' in o) return !!f.paaberopt;
  if ('paaberoper' in o) {
    const { grunn, dato, varsler } = o.paaberoper;
    return (
      varsleneKanStemme(['p32_2'], erEndring(grunn) ? ['p32_2'] : [], varsler) &&
      // En ny versjon endrer verken grunnen eller datoen.
      (!f.paaberopt || (f.paaberopt.grunn === grunn && f.paaberopt.dato === dato))
    );
  }
  const varsler = f.paaberopt?.varsler ?? [];
  return (
    o.viserTil.length > 0 &&
    o.viserTil.every(
      (b) =>
        ((staar(f) && inneholder(varsler, b.foer)) ||
          (b.foer.punkt === 'p32_2' && inneholder(s.varslet, b.foer) && samme(b.foer, b.naa))) &&
        b.naa.dato <= s.paaberoptDato
    ) &&
    varsleneKanStemme(['p32_2'], [], byttet(o.viserTil, varsler))
  );
}

/** Punkt 16. */
function varseletKanBesvares(s: Sak, v: Varsel, innsigelse: boolean): boolean {
  const x = s.stillingen;
  const iBruk =
    (staar(x.forhold) && x.forhold.paaberopt!.varsler.some((w) => samme(v, w))) ||
    s.forespoersler.some(
      (f) =>
        svarsvarsel(f).some((w) => samme(v, w)) &&
        x.fristen.krav?.some((p) => gjelder(f, p))
    ) ||
    SLAG.some((slag) => x[slag].krav?.some((p) => p.varsler.some((w) => samme(v, w))));
  return (
    inneholder(s.varslet, v) &&
    !iBruk &&
    !(v.punkt === 'p34_1_2' && sakenErEndring(x)) &&
    !(innsigelse && svaretErVernet(s, v)) &&
    (innsigelse || s.innsagt.some((w) => samme(v, w)) || v.punkt === 'p34_3_3')
  );
}

/** Varslene brevet viser til. */
function varsleneI(b: BrevFraTe): Varsel[] {
  const o = b.forholdet;
  const iForholdet =
    o && typeof o === 'object'
      ? 'paaberoper' in o
        ? o.paaberoper.varsler
        : 'viserTil' in o
          ? o.viserTil.map((x) => x.naa)
          : []
      : [];
  return [
    ...iForholdet,
    ...SLAG.flatMap((slag) => {
      const h = b[slag];
      if (!h || typeof h === 'string') return [];
      return 'krever' in h ? h.krever.flatMap((p) => p.varsler) : h.viserTil.map((x) => x.naa);
    }),
  ];
}

/** 58: én gang om hvert varsel etter 33.4, også et i et dokument, og ikke når dager er krevd på det. */
const kanSpoerres = (s: Sak, v: Varsel): boolean =>
  staar(s.stillingen.forhold) &&
  v.punkt === 'p33_4' &&
  (!('brev' in v.sted) || inneholder(s.varslet, v)) &&
  !s.forespoersler.some((f) => samme(f.varsel, v)) &&
  !s.sagt.fristen.some(([, w]) => samme(w, v));
const kanBegrunnes = (s: Sak, b: BrevFraTe, v: Varsel): boolean =>
  s.forespoersler.some((f) => !f.svar && samme(f.varsel, v)) &&
  !(kravet(b.fristen) ?? []).some((p) => bygger(p, v));

/** MM-U59 punkt 10: brevet som korrigerer dagen pålegget ble mottatt, sier ikke noe annet. */
const korrigererForSeg = (b: BrevFraTe): boolean =>
  !b.forholdet ||
  typeof b.forholdet === 'string' ||
  !('korrigererDatoen' in b.forholdet) ||
  (!b.vederlaget && !b.fristen && !b.varsler.length && !b.begrunner.length);

/** 59 B og OV-U150 punkt 7: en stengt sak tar bare imot rettinger av datoer. */
function retterBareDatoer(b: Brev): boolean {
  if (b.fra === 'BH' || b.varsler.length || b.begrunner.length) return false;
  const utsagn = [b.forholdet, b.vederlaget, b.fristen].filter((x) => x !== null);
  return (
    utsagn.length > 0 &&
    utsagn.every(
      (x) =>
        typeof x === 'object' &&
        ('korrigererDatoen' in x ||
          ('viserTil' in x && x.viserTil.every((y: Bytte) => samme(y.foer, y.naa))))
    )
  );
}

export function kanSendes(s: Sak, b: Brev): boolean {
  if (stengt(s.stillingen, s.begynt) && !retterBareDatoer(b)) return false;
  const datoene = (vs: Varsel[]) =>
    b.foerstGitt.every((x) => x.dato <= b.dato) &&
    vs.every(
      (v) =>
        v.dato <= b.dato &&
        (!('brev' in v.sted) ||
          (v.sted.brev === b.nr && v.dato === b.dato) ||
          s.sendt.get(v.sted.brev) === v.dato)
    );
  if (b.fra === 'TE') {
    const x = etterOmForholdet(s.stillingen, b.forholdet);
    const o = b.forholdet;
    return (
      (s.begynt || (typeof o === 'object' && o !== null && 'paaberoper' in o)) &&
      (!o || omForholdetKanSendes(s, o)) &&
      SLAG.every((slag) => !b[slag] || handlingenKanSendes(s, x, slag, b[slag]!)) &&
      b.begrunner.every((v) => kanBegrunnes(s, b, v)) &&
      b.varsler.every((v) => harGrunn(v.punkt) || v.gjelder === 0) &&
      (x.forhold.paaberopt?.dato ?? 0) <= b.dato &&
      datoene(varsleneI(b)) &&
      korrigererForSeg(b)
    );
  }
  return (
    s.begynt &&
    (!b.forholdet || svaretOmForholdetKanSendes(s, b.forholdet)) &&
    SLAG.every((slag) => !b[slag] || svaretKanSendes(s, slag, b[slag]!)) &&
    b.omVarsler.every((v) => varseletKanBesvares(s, v.varsel, v.innsigelse)) &&
    (!b.spoer || kanSpoerres(s, b.spoer)) &&
    datoene(b.spoer ? [b.spoer] : [])
  );
}

export const ordrenKanGis = (s: Sak, o: Ordre): boolean =>
  s.begynt &&
  !avsluttet(s.stillingen, s.begynt) &&
  !s.stillingen.ordre &&
  new Set(o.fristen.map((f) => f.navn)).size === o.fristen.length;

// ---- Det saken husker etter brevet ----

const mot = (t: Tilfeller<unknown>, varsler: Varsel[], s: Sak): Varsel[] =>
  t.hvis.flatMap(({ innsigelse: i }) =>
    typeof i === 'string'
      ? []
      : i.forSent === 'p33_6_2'
        ? spurtOm(s, i.bareMot ?? []).flatMap(svarsvarsel)
        : (i.bareMot ?? varsler.filter((v) => v.punkt === i.forSent))
  );

/** Varselet etter 33.4, og det byggherren spurte om når det er byttet med dette for fristen (V24). */
const ogDetSpurteOm = (s: Sak, navn: number, g: Varsel): Varsel[] => [
  g,
  ...s.forespoersler
    .filter((f) => f.byttet.some((x) => x.navn === navn && samme(x.varsel, g)))
    .map((f) => f.varsel),
];
/** 60 A: hva dagene i hvert varsel etter 33.6.1 bygde på. Det som er sagt, står. */
function bygdeEtter(s: Sak, h: Handling | null): Bygde[] {
  if (!h || typeof h === 'string') return s.bygde;
  if ('krever' in h)
    return unike([
      ...s.bygde,
      ...h.krever.flatMap((p) =>
        p.varsler
          .filter((v) => v.punkt === 'p33_6_1')
          .flatMap((v) => {
            const oppgitt = p.bygdePaa.filter((x) => samme(x.varsel, v)).map((x) => x.gjaldt);
            const kjent = s.bygde.some(([n, w]) => n === p.navn && samme(w, v));
            // V29: Er det ikke sagt, og ikke kjent fra før, er det alle varslene fristen bygger på.
            const alt = kjent && varsler334(p).length > 1 ? [] : varsler334(p);
            return (oppgitt.length ? oppgitt : alt)
              .flatMap((g) => ogDetSpurteOm(s, p.navn, g))
              .map((g): Bygde => [p.navn, v, g]);
          })
      ),
    ]);
  const byttesMed = (navn: number, v: Varsel) =>
    h.viserTil
      .filter(
        (y) =>
          y.navn === navn &&
          samme(y.foer, v) &&
          !samme(y.foer, y.naa) &&
          !s.forespoersler.some((f) => samme(f.varsel, y.naa) && treffer(f, navn, y.foer))
      )
      .map((y) => y.naa);
  return unike([
    ...s.bygde,
    ...s.bygde.flatMap(([n, v, g]) =>
      [v, ...byttesMed(n, v)].flatMap((w) =>
        [g, ...byttesMed(n, g)].map((x): Bygde => [n, w, x])
      )
    ),
  ]);
}

export function sakenEtter(s: Sak, b: Brev): Sak {
  const stillingen = etter(s.stillingen, b);
  if (b.fra === 'BH')
    return {
      ...s,
      stillingen,
      forespoersler: b.spoer
        ? [...s.forespoersler, { nr: b.nr, spurt: b.dato, varsel: b.spoer, svar: null, byttet: [], arvet: false }]
        : s.forespoersler,
      innsagt: unike([
        ...s.innsagt,
        ...(b.forholdet ? mot(b.forholdet, s.stillingen.forhold.paaberopt?.varsler ?? [], s) : []),
        ...SLAG.flatMap((slag) =>
          (b[slag] ?? []).flatMap((t, i) => {
            const p = s.stillingen[slag].krav![i];
            const merknad = t.merknad344?.length
              ? t.merknad344
              : p.varsler.filter((v) => t.merknad344 && v.punkt === 'p34_4');
            return [
              ...mot(
                t,
                p.varsler.filter((v) => !erVernet(s, p, v)),
                s
              ),
              ...merknad,
            ];
          })
        ),
        ...b.omVarsler.filter((v) => v.innsigelse).map((v) => v.varsel),
      ]),
    };
  const o = b.forholdet;
  const paaberopt = o && typeof o === 'object' && 'paaberoper' in o ? o.paaberoper : null;
  const krevd = kravet(b.fristen);
  const fristkrav = krevd ? b.nr : s.fristkrav;
  const kravdatoen = krevd ? b.dato : s.kravdato.fristen;
  // Det første svaret er kravet når det bygger på varselet, og ellers begrunnelsen.
  const forespoersler = s.forespoersler.map((f0): Forespoersel => {
    const h = b.fristen;
    const bytter = h && typeof h === 'object' && 'viserTil' in h ? h.viserTil : [];
    const f = {
      ...f0,
      byttet: [
        ...f0.byttet,
        ...bytter
          .filter((y) => treffer(f0, y.navn, y.foer))
          .map((y) => ({ navn: y.navn, varsel: y.naa })),
      ],
    };
    if (f.svar) return f;
    const ps = (stillingen.fristen.krav ?? []).filter((p) => bygger(p, f.varsel));
    if (ps.length) {
      const dager = ps.map((p) => ({
        navn: p.navn,
        paaVarselet: delenFor(p, f.varsel) ?? 0,
        alle: tall(p.oppgjoer),
      }));
      return { ...f, svar: { sted: { brev: fristkrav }, dato: kravdatoen, dager } };
    }
    return b.begrunner.some((v) => samme(f.varsel, v))
      ? { ...f, svar: { sted: { brev: b.nr }, dato: b.dato, dager: null } }
      : f;
  });
  const egne = (punkt: Punkt, gjelder: number): Varsel => ({
    punkt,
    sted: { brev: b.nr },
    dato: b.dato,
    gjelder,
  });
  const sagt = (slag: Slag): [number, Varsel][] => {
    const h = b[slag];
    const bytter = h && typeof h === 'object' && 'viserTil' in h ? h.viserTil : [];
    return unike<[number, Varsel]>([
      ...s.sagt[slag].map(([n, v]): [number, Varsel] => {
        const x = bytter.find((y) => y.navn === n && er(y.foer, v) && samme(y.foer, y.naa));
        return [n, x?.naa ?? v];
      }),
      ...(kravet(h) ?? []).flatMap((p) => p.varsler.map((v): [number, Varsel] => [p.navn, v])),
      ...bytter.map((x): [number, Varsel] => [x.navn, x.naa]),
    ]);
  };
  return {
    ...s,
    stillingen,
    begynt: true,
    paaberoptDato: paaberopt ? b.dato : s.paaberoptDato,
    kravdato: {
      vederlaget: kravet(b.vederlaget) ? b.dato : s.kravdato.vederlaget,
      fristen: kravdatoen,
    },
    forespoersler,
    fristkrav,
    sagt: { vederlaget: sagt('vederlaget'), fristen: sagt('fristen') },
    bygde: bygdeEtter(s, b.fristen),
    varslet: unike([
      ...s.varslet,
      ...varsleneI(b),
      ...b.varsler.map((v) => egne(v.punkt, v.gjelder)),
      ...forespoersler.flatMap(svarsvarsel),
    ]),
    sendt: new Map([...s.sendt, [b.nr, b.dato]]),
  };
}

export const sakenEtterOrdren = (s: Sak, o: Ordre): Sak => ({
  ...s,
  stillingen: etterOrdren(s.stillingen, o),
});
