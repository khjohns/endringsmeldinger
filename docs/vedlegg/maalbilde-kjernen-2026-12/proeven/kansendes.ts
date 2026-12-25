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

/**
 * 58: en forespørsel etter 33.6.2 om ett varsel etter 33.4, med det første svaret og dagene for hver frist som bygger på
 * varselet. En begrunnelse har ingen dager.
 */
export type Forespoersel = {
  nr: number;
  spurt: number;
  varsel: Varsel;
  svar: { sted: Sted; dato: number; dager: { navn: number; dager: number }[] } | null;
  /** V24: varslene det er byttet til for en frist, i et kort brev. */
  byttet: { navn: number; varsel: Varsel }[];
};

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
  /** P17: varslene hvert krav og hver påberopelse har bygd på, med dagen kravet eller påberopelsen ble sendt. */
  bygdPaa: { varsel: Varsel; dato: number }[];
  varslet: Varsel[];
  innsagt: Varsel[];
  sendt: Map<number, number>;
  /** P10: brevene fra den avsluttede saken. */
  andreBrev: Map<number, number>;
};
export const TOM_SAK: Sak = {
  stillingen: NY_SAK,
  begynt: false,
  paaberoptDato: 0,
  kravdato: { vederlaget: 0, fristen: 0 },
  forespoersler: [],
  fristkrav: 0,
  sagt: { vederlaget: [], fristen: [] },
  bygdPaa: [],
  varslet: [],
  innsagt: [],
  sendt: new Map(),
  andreBrev: new Map(),
};

/** 59 B: det som følger varslene til en ny sak, slik modellen skriver det. */
export type Arv = {
  forespoersler: Forespoersel[];
  bygdPaa: { varsel: Varsel; dato: number }[];
  brevene: { nr: number; dato: number }[];
};
export const INGEN_ARV: Arv = { forespoersler: [], bygdPaa: [], brevene: [] };
export const nySak = (a: Arv): Sak => ({
  ...TOM_SAK,
  forespoersler: a.forespoersler,
  bygdPaa: a.bygdPaa,
  andreBrev: new Map(a.brevene.map((b) => [b.nr, b.dato])),
});
const fraNySak = (x: Sted): Sted => ('brev' in x ? { annenSak: x.brev } : x);
const flyttet = (v: Varsel): Varsel => ({ ...v, sted: fraNySak(v.sted) });
/** Kravene og de andre svarene følger ikke med. */
export const arven = (s: Sak): Arv => ({
  forespoersler: s.forespoersler.map((f) => ({
    ...f,
    varsel: flyttet(f.varsel),
    svar: f.svar && { ...f.svar, sted: fraNySak(f.svar.sted) },
    byttet: f.byttet.map((x) => ({ ...x, varsel: flyttet(x.varsel) })),
  })),
  bygdPaa: s.bygdPaa.map((x) => ({ ...x, varsel: flyttet(x.varsel) })),
  brevene: [...s.andreBrev, ...s.sendt].map(([nr, dato]) => ({ nr, dato })),
});

const erEndring = (g: Grunn) => g !== 'sviktEllerAnnet';
const sakenErEndring = (s: Stillingen) =>
  !!s.forhold.paaberopt && erEndring(s.forhold.paaberopt.grunn);
const samme = (v: Varsel, w: Varsel) =>
  v.punkt === w.punkt && v.gjelder === w.gjelder && er(v.sted, w.sted);
const bygger = (p: Kravpost, v: Varsel) => p.varsler.some((w) => samme(v, w));
const inneholder = (vs: Varsel[], v: Varsel) => vs.some((w) => er(w, v));
const unike = <T>(xs: T[]): T[] => xs.filter((x, i) => xs.findIndex((y) => er(x, y)) === i);
const erSum = (o: Oppgjoer) => typeof o === 'number' || (typeof o === 'object' && 'deler' in o);
const varsler334 = (p: Kravpost) => p.varsler.filter((v) => v.punkt === 'p33_4');
const kravet = (h: Handling | null): Kravpost[] | null =>
  h && typeof h === 'object' && 'krever' in h ? h.krever : null;
const forSent = (i: Innsigelse) => (typeof i === 'object' ? i : null);

// ---- Forespørselen etter 33.6.2 (58 og V24) ----

const svarsvarsel = (f: Forespoersel): Varsel[] =>
  f.svar ? [{ punkt: 'p33_6_2', sted: f.svar.sted, dato: f.svar.dato, gjelder: f.nr }] : [];
/** Varselet byggherren spurte om, eller et det er byttet til for fristen (V24). */
const treffer = (f: Forespoersel, navn: number, w: Varsel) =>
  samme(f.varsel, w) || f.byttet.some((x) => x.navn === navn && samme(x.varsel, w));
const gjelder = (f: Forespoersel, p: Kravpost) => p.varsler.some((w) => treffer(f, p.navn, w));

/** Innsigelsen etter 33.6.2: Fristen bygger på varselet, eller har gjort det (V24). Ellers er det ingen dager den kan ramme. */
const kanMangle = (s: Sak, p: Kravpost, f: Forespoersel) =>
  gjelder(f, p) || s.sagt.fristen.some(([n, v]) => n === p.navn && samme(f.varsel, v));
/** 67 B: det løsningen viser for hver frist som bygger på et varsel byggherren har spurt om. Ingen regel leser det. */
export const opplysningen = (s: Sak) =>
  (s.stillingen.fristen.krav ?? []).flatMap((p) => {
    const forespoersler = s.forespoersler
      .filter((f) => gjelder(f, p))
      .map((f) => ({
        spurt: f.spurt,
        varsel: f.varsel,
        svart: f.svar && { dato: f.svar.dato, dager: f.svar.dager },
      }));
    return forespoersler.length ? [{ navn: p.navn, forespoersler }] : [];
  });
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
  const passer: Record<Exclude<Punkt, 'p33_6_2'>, boolean> = {
    p32_2: false,
    p34_4: false,
    p33_4: slag === 'fristen',
    p33_6_1: slag === 'fristen',
    p34_1_2: slag === 'vederlaget' && !sakenErEndring(s.stillingen),
    p34_1_3: slag === 'vederlaget' && p.saerskilt,
    p34_3_3: slag === 'vederlaget' && p.oppgjoer === 'justerteEnhetspriser',
  };
  return passer[q] && bare.every((v) => v.punkt === q && inneholder(p.varsler, v));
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
/** 58 og V23: Innsigelsen etter 33.6.2 tar ikke dagene for et annet varsel, og sier hva som står for dem. */
function delerStaar(s: Sak, p: Kravpost, i: Innsigelse, a: Oppgjoer, neste: Oppgjoer): boolean {
  const d = delene(a);
  if (d && !p.varsler.every((v) => !rammer(s, p, i, v) || delen(d, v) === 0)) return false;
  if (typeof i === 'string' || i.forSent !== 'p33_6_2') return true;
  if (gir0(s, p, i) || !p.varsler.some((v) => rammer(s, p, i, v))) return true;
  if (!d) return false;
  const e = delene(neste);
  return e ? andre(s, p, i).every((v) => delen(e, v) <= delen(d, v)) : tall(neste) === 0;
}
/** 68 A: Byggherren sier hvor mange dager de godkjenner for hvert varsel, eller ingen dager. */
const fordelt = (p: Kravpost, o: Oppgjoer) =>
  tall(o) === 0 || varsler334(p).every((v) => delene(o)?.some((x) => er(x.varsel, v)));
const gjelderNoen = (s: Sak, p: Kravpost, i: Innsigelse) =>
  forSent(i)?.forSent === 'p33_6_2' && !gir0(s, p, i) && p.varsler.some((v) => rammer(s, p, i, v));
const ikkeMer = (a: Oppgjoer, b: Oppgjoer) =>
  !erSum(a) || !erSum(b) || tall(a) <= tall(b);
const begrens = (o: Oppgjoer, q: Punkt): Oppgjoer =>
  typeof o === 'string'
    ? { begrenset: o, etter: [q] }
    : typeof o === 'object' && 'begrenset' in o
      ? { ...o, etter: [q, ...o.etter] }
      : o;

function leddetKanSendes(s: Sak, slag: Slag, p: Kravpost, t: Tilfeller<Oppgjoer>): boolean {
  const ledd = t.hvis.every(({ innsigelse: i, svar: a }, n) => {
    const nei = { hvis: t.hvis.slice(n + 1), ellers: t.ellers };
    const neste = foerst(nei);
    const q = forSent(i)?.forSent;
    return (
      kanGjoeres(s, slag, p, i) &&
      nei.hvis.every((h) => plass(i) < plass(h.innsigelse)) &&
      alle(nei).every((b) => ikkeMer(a, b)) &&
      (!gir0(s, p, i) || samlet(a) === 0) &&
      ((q !== 'p34_1_3' && q !== 'p34_3_3') ||
        (erSum(neste) ? erSum(a) : er(a, begrens(neste, q)))) &&
      (i !== 'annenForm' || (typeof a === 'string' && a !== p.oppgjoer)) &&
      (q !== 'p34_3_3' || erSum(neste) || er(neste, p.oppgjoer)) &&
      delerStaar(s, p, i, a, neste) &&
      (!gjelderNoen(s, p, i) || [a, ...alle(nei)].every((b) => fordelt(p, b)))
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

/** P11: et bytte av varsel, eller en rettet dato for et dokument. */
const byttetKanStemme = (b: Bytte) =>
  !er(b.foer.sted, b.naa.sted) || b.foer.dato === b.naa.dato || 'dokument' in b.naa.sted;

function handlingenKanSendes(s: Sak, x: Stillingen, slag: Slag, h: Handling): boolean {
  const { krav, svar, godtatt } = x[slag];
  if (h === 'trekker') return !!krav;
  if (h === 'godtar') return !godtatt && !!krav && !!svar && !fulltSamsvar(x[slag]);
  const stemmer = (p: Kravpost) =>
    varsleneKanStemme(PUNKTER[slag], maaVelge(x, slag, p), p.varsler);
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
        byttetKanStemme(b) &&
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
        byttetKanStemme(b) &&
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

/** 58: én gang om hvert varsel etter 33.4, også et i et dokument, og ikke når dager er krevd på det, heller ikke i den avsluttede saken (VS-U151). */
const kanSpoerres = (s: Sak, v: Varsel): boolean =>
  staar(s.stillingen.forhold) &&
  v.punkt === 'p33_4' &&
  (!('brev' in v.sted) || inneholder(s.varslet, v)) &&
  !s.forespoersler.some((f) => samme(f.varsel, v)) &&
  !s.bygdPaa.some((x) => samme(x.varsel, v));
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
          s.sendt.get(v.sted.brev) === v.dato) &&
        (!('annenSak' in v.sted) ||
          (s.andreBrev.get(v.sted.annenSak) ?? v.dato) === v.dato) &&
        (!('dokument' in v.sted) ||
          s.bygdPaa.every((x) => !er(x.varsel.sted, v.sted) || v.dato <= x.dato))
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

export function sakenEtter(s: Sak, b: Brev): Sak {
  const stillingen = etter(s.stillingen, b);
  if (b.fra === 'BH')
    return {
      ...s,
      stillingen,
      forespoersler: b.spoer
        ? [...s.forespoersler, { nr: b.nr, spurt: b.dato, varsel: b.spoer, svar: null, byttet: [] }]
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
              ...mot(t, p.varsler, s),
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
      const dager = ps.map((p) => ({ navn: p.navn, dager: tall(p.oppgjoer) }));
      return { ...f, svar: { sted: { brev: fristkrav }, dato: kravdatoen, dager } };
    }
    return b.begrunner.some((v) => samme(f.varsel, v))
      ? { ...f, svar: { sted: { brev: b.nr }, dato: b.dato, dager: [] } }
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
  /** Varslene kravene og påberopelsen bygger på etter brevet, med dagen hver av dem ble sendt. */
  const bygdPaa = [
    ...(paaberopt?.varsler ?? []).map((varsel) => ({ varsel, dato: b.dato })),
    ...(o && typeof o === 'object' && 'viserTil' in o
      ? o.viserTil.map((x) => ({ varsel: x.naa, dato: s.paaberoptDato }))
      : []),
    ...SLAG.flatMap((slag) => {
      const h = b[slag];
      if (!h || typeof h !== 'object') return [];
      return 'krever' in h
        ? h.krever.flatMap((p) => p.varsler.map((varsel) => ({ varsel, dato: b.dato })))
        : h.viserTil.map((x) => ({ varsel: x.naa, dato: s.kravdato[slag] }));
    }),
  ];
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
    bygdPaa: unike([...s.bygdPaa, ...bygdPaa]),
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
