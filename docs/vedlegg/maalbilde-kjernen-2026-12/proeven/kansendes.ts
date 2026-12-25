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
  type Datert,
  type Grunn,
  type Handling,
  type Innsigelse,
  type Kravpost,
  type Ledd,
  type OmForholdet,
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

/** Brevet, datoen og dagene for hver frist som bygger på varselet. En begrunnelse har ingen dager. */
type SvarPaaForespoersel = Datert & { dager: { navn: number; dager: number }[] };
/** 58: en forespørsel etter 33.6.2 om ett varsel etter 33.4, i et brev, med det første svaret. */
export type Forespoersel = {
  nr: number;
  spurt: number;
  varsel: Varsel;
  svar: SvarPaaForespoersel | null;
};
/** VS-U156: et dokument totalentreprenøren sier at byggherren ba om dagene i, og det første kravet som viste til det. Ingen regel leser det. */
type SpurtIDokument = { dokument: number; varsel: Varsel; svar: SvarPaaForespoersel };

export type Sak = {
  stillingen: Stillingen;
  begynt: boolean;
  paaberoptDato: number;
  kravdato: Record<Slag, number>;
  forespoersler: Forespoersel[];
  spurtIDokument: SpurtIDokument[];
  /** P17: varslene hvert krav og hver påberopelse har bygd på, med dagen kravet eller påberopelsen ble sendt. */
  bygdPaa: { varsel: Varsel; dato: number }[];
  varslet: Varsel[];
  /** Varslene i de avsluttede sakene. */
  andreVarsler: Varsel[];
  innsagt: Varsel[];
  /** Brevene totalentreprenøren har sendt, også i de avsluttede sakene (P10). */
  sendt: Datert[];
  /** Datoene for dokumentene, der den nyeste står først. Den gjelder (P11). */
  datoer: Datert[];
};
export const TOM_SAK: Sak = {
  stillingen: NY_SAK,
  begynt: false,
  paaberoptDato: 0,
  kravdato: { vederlaget: 0, fristen: 0 },
  forespoersler: [],
  spurtIDokument: [],
  bygdPaa: [],
  varslet: [],
  andreVarsler: [],
  innsagt: [],
  sendt: [],
  datoer: [],
};

/** 59 B: det som følger varslene til en ny sak, slik modellen skriver det. Kravene og de andre svarene følger ikke med. */
export type Arv = {
  forespoersler: Forespoersel[];
  spurtIDokument: SpurtIDokument[];
  bygdPaa: { varsel: Varsel; dato: number }[];
  varsler: Varsel[];
  brevene: Datert[];
  datoer: Datert[];
};
export const INGEN_ARV: Arv = {
  forespoersler: [],
  spurtIDokument: [],
  bygdPaa: [],
  varsler: [],
  brevene: [],
  datoer: [],
};
export const nySak = ({ varsler, brevene, ...a }: Arv): Sak => ({
  ...TOM_SAK,
  ...a,
  andreVarsler: varsler,
  sendt: brevene,
});
export const arven = (s: Sak): Arv => ({
  forespoersler: s.forespoersler,
  spurtIDokument: s.spurtIDokument,
  bygdPaa: s.bygdPaa,
  varsler: unike([...s.andreVarsler, ...s.varslet]),
  brevene: s.sendt,
  datoer: s.datoer,
});

const erEndring = (g: Grunn) => g !== 'sviktEllerAnnet';
const sakenErEndring = (s: Stillingen) =>
  !!s.forhold.paaberopt && erEndring(s.forhold.paaberopt.grunn);
const bygger = (p: Kravpost, v: Varsel) => inneholder(p.varsler, v);
const inneholder = (vs: Varsel[], v: Varsel) => vs.some((w) => er(w, v));
const unike = <T>(xs: T[]): T[] => xs.filter((x, i) => xs.findIndex((y) => er(x, y)) === i);
const erSum = (o: Oppgjoer) => typeof o === 'number' || (typeof o === 'object' && 'deler' in o);
const kravet = (h: Handling | null): Kravpost[] | null =>
  h && typeof h === 'object' && 'krever' in h ? h.krever : null;
const forSent = (i: Innsigelse) => (typeof i === 'object' ? i : null);

// ---- Forespørselen etter 33.6.2 (58, 67 B og 71 B) ----

const svarsvarsel = (f: Forespoersel): Varsel[] =>
  f.svar ? [{ punkt: 'p33_6_2', sted: { brev: f.svar.nr }, gjelder: f.nr }] : [];
/** Et brev har dagen det ble sendt, og et dokument den totalentreprenøren sist oppga. */
const datoen = (s: Pick<Sak, 'sendt' | 'datoer'>, sted: Sted): number | null =>
  ('brev' in sted
    ? s.sendt.find((x) => x.nr === sted.brev)
    : s.datoer.find((x) => x.nr === sted.dokument)
  )?.dato ?? null;
/** Det løsningen viser partene om hver forespørsel, med fristene som bygger på varselet nå. Ingen regel leser det. */
export const opplysningene = (s: Sak) => {
  const fristene = (v: Varsel) =>
    (s.stillingen.fristen.krav ?? []).filter((p) => bygger(p, v)).map((p) => p.navn);
  return [
    ...s.forespoersler.map((f) => ({
      sted: { brev: f.nr } as Sted,
      spurt: f.spurt as number | null,
      varsel: f.varsel,
      svar: f.svar,
      fristene: fristene(f.varsel),
    })),
    ...s.spurtIDokument.map((x) => ({
      sted: { dokument: x.dokument },
      spurt: datoen(s, { dokument: x.dokument }),
      varsel: x.varsel,
      svar: x.svar,
      fristene: fristene(x.varsel),
    })),
  ];
};
/** 71 B: varslene hver frist bygger på nå, med datoen. */
export const varsleneVises = (s: Sak) =>
  (s.stillingen.fristen.krav ?? []).map((p) => ({
    navn: p.navn,
    varsler: p.varsler.map((varsel) => ({ varsel, dato: datoen(s, varsel.sted) })),
  }));

// ---- Svaret på en kravpost (punkt 15) ----

const PLASS: Record<Punkt, number> = {
  p32_2: 0,
  p33_4: 0,
  p34_1_2: 0,
  p33_6_2: 1,
  p34_1_3: 2,
  p33_6_1: 4,
  p34_3_3: 4,
  p34_4: 4,
};
/** VS-U158: Avslaget av justeringen står etter innsigelsen etter 34.1.2, og foran dem etter 34.1.3 og 34.3.3. */
const plass = (i: Innsigelse) =>
  typeof i === 'object' ? PLASS[i.forSent] : { ingenJustering: 1, ikkeHindret: 2, annenForm: 3 }[i];

function kanGjoeres(s: Sak, slag: Slag, p: Kravpost, i: Innsigelse): boolean {
  if (i === 'ikkeHindret') return slag === 'fristen';
  if (typeof i === 'string')
    return slag === 'vederlaget' && p.oppgjoer === 'justerteEnhetspriser';
  const q = i.forSent;
  const bare = i.bareMot ?? [];
  // 71 B: Det er nok at byggherren har bedt om dagene i et brev. Hva kravet bygger på, betyr ikke noe.
  if (q === 'p33_6_2')
    return (
      slag === 'fristen' &&
      bare.length > 0 &&
      unike(bare).length === bare.length &&
      bare.every((v) => v.punkt === 'p33_4' && s.forespoersler.some((f) => er(f.varsel, v)))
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
function rammer(i: Innsigelse, v: Varsel): boolean {
  if (typeof i === 'string') return false;
  const bare = i.bareMot ?? [];
  if (i.forSent === 'p33_6_2') return inneholder(bare, v);
  return (
    (i.forSent === 'p33_4' || i.forSent === 'p34_1_2') &&
    v.punkt === i.forSent &&
    (!bare.length || inneholder(bare, v))
  );
}
/** Varslene etter den samme bestemmelsen som innsigelsen ikke rammer. */
const andre = (p: Kravpost, i: Innsigelse): Varsel[] => {
  const q = typeof i === 'string' || i.forSent === 'p33_6_2' ? 'p33_4' : i.forSent;
  return p.varsler.filter((v) => v.punkt === q && !rammer(i, v));
};
/** Følgen er at kravet er tapt, eller at fremdriften ikke ble hindret. */
function gir0(p: Kravpost, i: Innsigelse): boolean {
  if (typeof i === 'string') return i === 'ikkeHindret';
  return ['p33_4', 'p33_6_2', 'p34_1_2'].includes(i.forSent) && !andre(p, i).length;
}

const delene = (o: Oppgjoer) => (typeof o === 'object' && 'deler' in o ? o.deler : null);
const delen = (d: { varsel: Varsel; tall: number }[], v: Varsel) =>
  d.find((x) => er(x.varsel, v))?.tall ?? 0;
/** Varslene byggherren spurte om i innsigelsen etter 33.6.2 i svaret. */
const spurtOm = (t: Tilfeller<Oppgjoer>): Varsel[] =>
  t.hvis.flatMap((h) =>
    forSent(h.innsigelse)?.forSent === 'p33_6_2' ? (forSent(h.innsigelse)!.bareMot ?? []) : []
  );
/** Delene er for ulike varsler etter den samme bestemmelsen, også dem byggherren spurte om (71 B). Dagene deles etter varslene etter 33.4. */
function delerKanStemme(slag: Slag, p: Kravpost, spurt: Varsel[], o: Oppgjoer): boolean {
  const d = delene(o);
  return (
    !d ||
    (d.length > 0 &&
      unike(d.map((x) => x.varsel)).length === d.length &&
      d.every(
        ({ varsel: v }) =>
          inneholder([...p.varsler, ...spurt], v) &&
          (slag !== 'fristen' || v.punkt === 'p33_4') &&
          v.punkt === d[0].varsel.punkt
      ))
  );
}
/** 58: Innsigelsen etter 33.6.2 tar ikke dagene for et annet varsel. */
function delerStaar(p: Kravpost, i: Innsigelse, a: Oppgjoer, neste: Oppgjoer): boolean {
  const del = (o: Oppgjoer, v: Varsel) => delen(delene(o) ?? [], v);
  return (
    (delene(a) ?? []).every((x) => !rammer(i, x.varsel) || x.tall === 0) &&
    (forSent(i)?.forSent !== 'p33_6_2' || andre(p, i).every((v) => del(neste, v) <= del(a, v)))
  );
}
/** 68 A og 71 B: Bygger fristen også på andre varsler enn dem byggherren spurte om, er hvert tall fordelt på alle varslene, eller 0. */
function fordelingenSies(p: Kravpost, t: Tilfeller<Oppgjoer>): boolean {
  const spurt = spurtOm(t);
  const resten = p.varsler.filter((v) => v.punkt === 'p33_4' && !inneholder(spurt, v));
  return (
    !spurt.length ||
    !resten.length ||
    alle(t).every(
      (o) => o === 0 || [...spurt, ...resten].every((v) => delene(o)?.some((x) => er(x.varsel, v)))
    )
  );
}
/** VS-U158: Det siste er usagt når byggherren avslår justeringen og har en innsigelse som begrenser den, og bare da. */
function restenStemmer(p: Kravpost, t: Ledd): boolean {
  const har = (q: Punkt) => t.hvis.some((h) => forSent(h.innsigelse)?.forSent === q);
  const sier = (i: Innsigelse) => t.hvis.some((h) => h.innsigelse === i);
  const begrenses = har('p34_1_3') || har('p34_3_3');
  if (t.hvis.some((h) => h.svar === 'ikkeSagt')) return false;
  if ((t.ellers === 'ikkeSagt') !== sier('ingenJustering')) return false;
  if (sier('ingenJustering')) return begrenses && !sier('annenForm');
  return (
    p.oppgjoer !== 'justerteEnhetspriser' ||
    !!t.berOmTilbud ||
    !begrenses ||
    (samlet(t.ellers) !== 0 && (!har('p34_3_3') || t.ellers === p.oppgjoer))
  );
}
const ikkeMer = (a: Oppgjoer, b: Oppgjoer) =>
  !erSum(a) || !erSum(b) || tall(a) <= tall(b);
const begrens = (o: Oppgjoer, q: Punkt): Oppgjoer =>
  typeof o === 'string' && o !== 'ikkeSagt'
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
      (!gir0(p, i) || samlet(a) === 0) &&
      ((q !== 'p34_1_3' && q !== 'p34_3_3') ||
        (erSum(neste)
          ? erSum(a)
          : er(a, begrens(neste === 'ikkeSagt' ? p.oppgjoer : neste, q)))) &&
      (i !== 'annenForm' || (typeof a === 'string' && a !== p.oppgjoer)) &&
      (i !== 'ingenJustering' || a === 0) &&
      delerStaar(p, i, a, neste)
    );
  });
  const harSum = erSum(p.oppgjoer);
  return (
    ledd &&
    alle(t).every(
      (a) =>
        (slag !== 'fristen' || erSum(a)) &&
        ikkeMer(a, p.oppgjoer) &&
        delerKanStemme(slag, p, spurtOm(t), a) &&
        (harSum || !erSum(a) || samlet(a) === 0)
    ) &&
    (typeof t.ellers !== 'object' || 'deler' in t.ellers) &&
    fordelingenSies(p, t)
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
        leddetKanSendes(s, slag, p, svar[i]) &&
        restenStemmer(p, svar[i]) &&
        tilbudOgMerknadKanSendes(slag, p, svar[i])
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

function handlingenKanSendes(x: Stillingen, slag: Slag, h: Handling): boolean {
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
          p.oppgjoer !== 0 &&
          p.oppgjoer !== 'ikkeSagt' &&
          typeof p.oppgjoer !== 'object' &&
          (slag !== 'fristen' || typeof p.oppgjoer === 'number')
      )
    );
  }
  return (
    h.viserTil.length > 0 &&
    h.viserTil.every(
      (b) =>
        krav?.some((p) => p.navn === b.navn && inneholder(p.varsler, b.foer)) &&
        // Et bytte sier noe annet enn før (P11).
        h.viserTil.some((x) => x.navn === b.navn && er(x.foer, b.foer) && !er(x.naa, b.foer))
    ) &&
    (krav ?? []).every((p) => stemmer(medByttet(h.viserTil, p)))
  );
}

function omForholdetKanSendes(s: Sak, o: OmForholdet): boolean {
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
    staar(f) &&
    o.viserTil.length > 0 &&
    o.viserTil.every(
      (b) =>
        inneholder(varsler, b.foer) &&
        o.viserTil.some((x) => er(x.foer, b.foer) && !er(x.naa, b.foer))
    ) &&
    varsleneKanStemme(['p32_2'], [], byttet(o.viserTil, varsler))
  );
}

/** Punkt 16. */
function varseletKanBesvares(s: Sak, v: Varsel, innsigelse: boolean): boolean {
  const x = s.stillingen;
  const iBruk =
    (staar(x.forhold) && inneholder(x.forhold.paaberopt!.varsler, v)) ||
    s.forespoersler.some(
      (f) =>
        inneholder(svarsvarsel(f), v) && x.fristen.krav?.some((p) => bygger(p, f.varsel))
    ) ||
    SLAG.some((slag) => x[slag].krav?.some((p) => bygger(p, v)));
  return (
    inneholder(s.varslet, v) &&
    !iBruk &&
    !(v.punkt === 'p34_1_2' && sakenErEndring(x)) &&
    (innsigelse || inneholder(s.innsagt, v) || v.punkt === 'p34_3_3')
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

/** 58: én gang om hvert varsel etter 33.4 i saken, i en avsluttet sak eller i et dokument, og ikke når dager er krevd på det, heller ikke i den avsluttede saken (VS-U151). */
const kanSpoerres = (s: Sak, v: Varsel): boolean =>
  staar(s.stillingen.forhold) &&
  v.punkt === 'p33_4' &&
  (!('brev' in v.sted) || inneholder([...s.varslet, ...s.andreVarsler], v)) &&
  !s.forespoersler.some((f) => er(f.varsel, v)) &&
  !s.bygdPaa.some((x) => er(x.varsel, v));
/** `krav` er fristkravet som står etter brevet. */
const kanBegrunnes = (s: Sak, krav: Kravpost[] | null, v: Varsel): boolean =>
  s.forespoersler.some((f) => !f.svar && er(f.varsel, v)) && !krav?.some((p) => bygger(p, v));

/** MM-U59 punkt 10: brevet som korrigerer dagen pålegget ble mottatt, sier ikke noe annet. */
const korrigererForSeg = (b: BrevFraTe): boolean =>
  !b.forholdet ||
  typeof b.forholdet === 'string' ||
  !('korrigererDatoen' in b.forholdet) ||
  (!b.vederlaget &&
    !b.fristen &&
    !b.varsler.length &&
    !b.begrunner.length &&
    !b.datoer.length &&
    !b.spurtI.length);

/** 59 B og OV-U150 punkt 7: en stengt sak tar bare imot rettinger av datoer. */
const retterBareDatoer = (b: Brev): boolean =>
  b.fra === 'TE' &&
  !b.vederlaget &&
  !b.fristen &&
  !b.varsler.length &&
  !b.begrunner.length &&
  !b.spurtI.length &&
  (b.forholdet
    ? typeof b.forholdet === 'object' && 'korrigererDatoen' in b.forholdet
    : b.datoer.length > 0);

const paaberopelsen = (o: OmForholdet | null) =>
  o && typeof o === 'object' && 'paaberoper' in o ? o.paaberoper : null;

/** Varslene kravene og påberopelsen bygger på etter brevet, med dagen kravet eller påberopelsen ble sendt. */
function byggerEtter(s: Sak, b: BrevFraTe): { varsel: Varsel; dato: number }[] {
  const o = b.forholdet;
  return [
    ...(paaberopelsen(o)?.varsler ?? []).map((varsel) => ({ varsel, dato: b.dato })),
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
}

/**
 * P10, P11 og P17: Brevene totalentreprenøren viser til, er sendt, og dokumentene har en dato. Intet varsel er senere enn et krav eller en påberopelse
 * som bygger på det. Datoen for et dokument oppgis første gang de viser til det, og rettes i et kort brev.
 */
function datoeneKanStemme(s: Sak, b: BrevFraTe): boolean {
  const naa = {
    sendt: [{ nr: b.nr, dato: b.dato }, ...s.sendt],
    datoer: [...b.datoer, ...s.datoer],
  };
  const steder: Sted[] = [
    ...varsleneI(b).map((v) => v.sted),
    ...b.spurtI.map((x) => ({ dokument: x.dokument })),
  ];
  const kort = !paaberopelsen(b.forholdet) && !kravet(b.vederlaget) && !kravet(b.fristen);
  return (
    b.datoer.every((x) => x.dato <= b.dato) &&
    new Set(b.datoer.map((x) => x.nr)).size === b.datoer.length &&
    b.datoer.every((x) => {
      const foer = datoen(s, { dokument: x.nr });
      return foer === null
        ? steder.some((y) => er<Sted>(y, { dokument: x.nr }))
        : kort && foer !== x.dato;
    }) &&
    steder.every((x) => datoen(naa, x) !== null) &&
    [...s.bygdPaa, ...byggerEtter(s, b)].every(
      ({ varsel, dato }) => (datoen(naa, varsel.sted) ?? 0) <= dato
    )
  );
}

export function kanSendes(s: Sak, b: Brev): boolean {
  if (stengt(s.stillingen, s.begynt) && !retterBareDatoer(b)) return false;
  if (b.foerstGitt.some((x) => x.dato > b.dato)) return false;
  if (b.fra === 'TE') {
    const x = etterOmForholdet(s.stillingen, b.forholdet);
    const o = b.forholdet;
    const krevd = kravet(b.fristen);
    return (
      (s.begynt || !!paaberopelsen(o)) &&
      (!o || omForholdetKanSendes(s, o)) &&
      SLAG.every((slag) => !b[slag] || handlingenKanSendes(x, slag, b[slag]!)) &&
      b.begrunner.every((v) => kanBegrunnes(s, etter(s.stillingen, b).fristen.krav, v)) &&
      // VS-U126 og VS-U127: Er kravet selv varselet, er det ikke et eget varsel i tillegg.
      b.varsler.every(
        (v) =>
          (harGrunn(v.punkt) || v.gjelder === 0) &&
          !inneholder(varsleneI(b), { punkt: v.punkt, sted: { brev: b.nr }, gjelder: v.gjelder })
      ) &&
      (x.forhold.paaberopt?.dato ?? 0) <= b.dato &&
      datoeneKanStemme(s, b) &&
      // VS-U156: Dokumentene gjelder et varsel det nye fristkravet bygger på.
      unike(b.spurtI).length === b.spurtI.length &&
      b.spurtI.every(
        (y) => y.varsel.punkt === 'p33_4' && !!krevd?.some((p) => bygger(p, y.varsel))
      ) &&
      korrigererForSeg(b)
    );
  }
  return (
    s.begynt &&
    !b.datoer.length &&
    !b.spurtI.length &&
    (!b.forholdet || svaretOmForholdetKanSendes(s, b.forholdet)) &&
    SLAG.every((slag) => !b[slag] || svaretKanSendes(s, slag, b[slag]!)) &&
    b.omVarsler.every((v) => varseletKanBesvares(s, v.varsel, v.innsigelse)) &&
    (!b.spoer || kanSpoerres(s, b.spoer))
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
        ? s.forespoersler.filter((f) => inneholder(i.bareMot ?? [], f.varsel)).flatMap(svarsvarsel)
        : (i.bareMot ?? varsler.filter((v) => v.punkt === i.forSent))
  );

export function sakenEtter(s: Sak, b: Brev): Sak {
  const stillingen = etter(s.stillingen, b);
  if (b.fra === 'BH')
    return {
      ...s,
      stillingen,
      forespoersler: b.spoer
        ? [...s.forespoersler, { nr: b.nr, spurt: b.dato, varsel: b.spoer, svar: null }]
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
  const krav = stillingen.fristen.krav ?? [];
  const svaret = (v: Varsel): SvarPaaForespoersel => ({
    nr: b.nr,
    dato: b.dato,
    dager: krav.filter((p) => bygger(p, v)).map((p) => ({ navn: p.navn, dager: tall(p.oppgjoer) })),
  });
  // Det første svaret er brevet som gjør at en frist bygger på varselet, og ellers begrunnelsen. Et senere krav er ikke et nytt svar.
  const forespoersler = s.forespoersler.map((f) =>
    !f.svar && (krav.some((p) => bygger(p, f.varsel)) || inneholder(b.begrunner, f.varsel))
      ? { ...f, svar: svaret(f.varsel) }
      : f
  );
  return {
    ...s,
    stillingen,
    begynt: true,
    paaberoptDato: paaberopelsen(b.forholdet) ? b.dato : s.paaberoptDato,
    kravdato: {
      vederlaget: kravet(b.vederlaget) ? b.dato : s.kravdato.vederlaget,
      fristen: kravet(b.fristen) ? b.dato : s.kravdato.fristen,
    },
    forespoersler,
    spurtIDokument: [
      ...s.spurtIDokument,
      ...b.spurtI
        .filter((x) => !s.spurtIDokument.some((y) => y.dokument === x.dokument && er(y.varsel, x.varsel)))
        .map((x) => ({ ...x, svar: svaret(x.varsel) })),
    ],
    bygdPaa: unike([...s.bygdPaa, ...byggerEtter(s, b)]),
    varslet: unike([
      ...s.varslet,
      ...varsleneI(b),
      ...b.varsler.map((v) => ({ punkt: v.punkt, sted: { brev: b.nr }, gjelder: v.gjelder })),
      ...forespoersler.flatMap(svarsvarsel),
    ]),
    sendt: [{ nr: b.nr, dato: b.dato }, ...s.sendt],
    datoer: [...b.datoer, ...s.datoer],
  };
}

export const sakenEtterOrdren = (s: Sak, o: Ordre): Sak => ({
  ...s,
  stillingen: etterOrdren(s.stillingen, o),
});
