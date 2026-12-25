/**
 * Kontrollen før sending, etter modellen, og det den må huske utover utfallet. I kjernen er dette kommandoene, med
 * egne feilkoder. Her er den bare med for å kjøre alle forløpene fra modellen. Prøvekode, ikke produksjon.
 */
import {
  alle,
  er,
  foerst,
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
  type Stillingen,
  type Svar,
  type Tilfeller,
  type Varsel,
} from './typer.ts';
import {
  aapent,
  byttet,
  etter,
  etterOmForholdet,
  etterOrdren,
  fulltSamsvar,
  heltAvslag,
  medByttet,
  NY_SAK,
  staar,
} from './utfall.ts';

type SvarMedDager = { spurt: number; nr: number; dager: Map<number, number> };
/** Den og svaret står når påberopelsen trekkes. Når byggherren kan spørre på nytt, skal endres etter svaret på 58. */
type Forespoersel = {
  kanSendes: boolean;
  spurt: number | null;
  besvart: boolean;
  svarene: SvarMedDager[];
  sisteKrav: number;
};

export type Sak = {
  stillingen: Stillingen;
  begynt: boolean;
  grunn: Grunn | null;
  paaberoptDato: number;
  kravdato: Record<Slag, number>;
  forespoersel: Forespoersel;
  /** Varslene totalentreprenøren har sagt at hver kravpost og frist bygger på, med datoen slik den er rettet. */
  sagt: Record<Slag, [number, Varsel][]>;
  varslet: Varsel[];
  innsagt: Varsel[];
  sendt: Map<number, number>;
  varsletSiden: boolean;
};
export const TOM_SAK: Sak = {
  stillingen: NY_SAK,
  begynt: false,
  grunn: null,
  paaberoptDato: 0,
  kravdato: { vederlaget: 0, fristen: 0 },
  forespoersel: { kanSendes: true, spurt: null, besvart: false, svarene: [], sisteKrav: 0 },
  sagt: { vederlaget: [], fristen: [] },
  varslet: [],
  innsagt: [],
  sendt: new Map(),
  varsletSiden: false,
};

const erEndring = (g: Grunn) => g !== 'sviktEllerAnnet';
const sakenErEndring = (s: Stillingen) =>
  !!s.forhold.paaberopt && erEndring(s.forhold.paaberopt.grunn);
const samme = (v: Varsel, w: Varsel) =>
  v.punkt === w.punkt && v.gjelder === w.gjelder && er(v.sted, w.sted);
const iBrevet = (v: Varsel, nr: number) => 'brev' in v.sted && v.sted.brev === nr;
const inneholder = (vs: Varsel[], v: Varsel) => vs.some((w) => er(w, v));
const unike = <T>(xs: T[]): T[] => xs.filter((x, i) => xs.findIndex((y) => er(x, y)) === i);
const tall = (o: Oppgjoer) => (typeof o === 'number' ? o : 0);
const kravet = (h: Handling | null): Kravpost[] | null =>
  h && typeof h === 'object' && 'krever' in h ? h.krever : null;
const forSent = (i: Innsigelse) => (typeof i === 'object' ? i : null);

// ---- Vernet for dagene i svaret på forespørselen («V4 og V3», VS-U147) ----

function vernetI(s: Sak, navn: number, varsler: Varsel[], sv: SvarMedDager): number | null {
  if (krevdFoer(s, navn, sv.spurt)) return null;
  const viser = varsler.some(
    (v) => (v.punkt === 'p33_6_1' || v.punkt === 'p33_6_2') && iBrevet(v, sv.nr)
  );
  return sv.nr === s.forespoersel.sisteKrav || viser ? (sv.dager.get(navn) ?? null) : null;
}
/** 0 når ingen dager er vernet. */
const vernet = (s: Sak, navn: number, varsler: Varsel[]): number =>
  Math.max(0, ...s.forespoersel.svarene.map((sv) => vernetI(s, navn, varsler, sv) ?? 0));
const krevdFoer = (s: Sak, navn: number, spurt: number) =>
  s.sagt.fristen.some(([n, v]) => n === navn && v.punkt === 'p33_6_1' && v.dato < spurt);
const erVernet = (s: Sak, p: Kravpost, v: Varsel) =>
  v.punkt === 'p33_6_1' &&
  s.forespoersel.svarene.some(
    (sv) => iBrevet(v, sv.nr) && vernetI(s, p.navn, p.varsler, sv) !== null
  );
const svaretErVernet = (s: Sak, v: Varsel) =>
  v.punkt === 'p33_6_1' &&
  s.forespoersel.svarene.some(
    (sv) => iBrevet(v, sv.nr) && [...sv.dager.keys()].every((n) => !krevdFoer(s, n, sv.spurt))
  );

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
  const vern = vernet(s, p.navn, p.varsler);
  const passer: Record<Punkt, boolean> = {
    p32_2: false,
    p34_4: false,
    p33_4: slag === 'fristen',
    p33_6_1: slag === 'fristen' && (vern === 0 || vern < tall(p.oppgjoer)),
    p33_6_2: slag === 'fristen' && s.forespoersel.besvart,
    p34_1_2: slag === 'vederlaget' && !sakenErEndring(s.stillingen),
    p34_1_3: slag === 'vederlaget' && p.saerskilt,
    p34_3_3: slag === 'vederlaget' && p.oppgjoer === 'justerteEnhetspriser',
  };
  return (
    passer[q] &&
    (i.bareMot ?? []).every((v) => v.punkt === q && inneholder(p.varsler, v) && !erVernet(s, p, v))
  );
}

/** Følgen er at kravet er tapt, eller at fremdriften ikke ble hindret. */
function gir0(p: Kravpost, i: Innsigelse): boolean {
  if (typeof i === 'string') return i === 'ikkeHindret';
  if (!['p33_4', 'p33_6_2', 'p34_1_2'].includes(i.forSent)) return false;
  const bare = i.bareMot ?? [];
  return !bare.length || p.varsler.every((v) => v.punkt !== i.forSent || inneholder(bare, v));
}
const ikkeMer = (a: Oppgjoer, b: Oppgjoer) =>
  typeof a !== 'number' || typeof b !== 'number' || a <= b;
const begrens = (o: Oppgjoer, q: Punkt): Oppgjoer =>
  typeof o === 'number'
    ? o
    : typeof o === 'string'
      ? { begrenset: o, etter: [q] }
      : { ...o, etter: [q, ...o.etter] };

function leddetKanSendes(s: Sak, slag: Slag, p: Kravpost, t: Tilfeller<Oppgjoer>): boolean {
  const vern = vernet(s, p.navn, p.varsler);
  const ledd = t.hvis.every(({ innsigelse: i, svar: a }, n) => {
    const nei = { hvis: t.hvis.slice(n + 1), ellers: t.ellers };
    const neste = foerst(nei);
    const q = forSent(i)?.forSent;
    return (
      kanGjoeres(s, slag, p, i) &&
      nei.hvis.every((h) => plass(i) < plass(h.innsigelse)) &&
      alle(nei).every((b) => ikkeMer(a, b)) &&
      (!gir0(p, i) || a === 0) &&
      (q !== 'p33_6_1' || Math.min(vern, tall(t.ellers)) <= tall(a)) &&
      ((q !== 'p34_1_3' && q !== 'p34_3_3') ||
        (typeof neste === 'number' ? typeof a === 'number' : er(a, begrens(neste, q)))) &&
      (i !== 'annenForm' || (typeof a === 'string' && a !== p.oppgjoer)) &&
      (q !== 'p34_3_3' || typeof neste === 'number' || er(neste, p.oppgjoer))
    );
  });
  const harSum = typeof p.oppgjoer === 'number';
  return (
    ledd &&
    alle(t).every(
      (a) =>
        (slag !== 'fristen' || typeof a === 'number') &&
        ikkeMer(a, p.oppgjoer) &&
        (harSum || typeof a !== 'number' || a === 0)
    ) &&
    (typeof t.ellers !== 'object' || er(t.ellers, p.oppgjoer))
  );
}

/** Tilbud: OV-U115 punkt 5a og KA-U71. Formen godtas heller ikke begrenset, eller for det tilfellet at den gjelder. */
function tilbudOgMerknadKanSendes(slag: Slag, p: Kravpost, t: Ledd): boolean {
  const godtarFormen = alle(t).some(
    (a) => typeof a !== 'number' && (typeof a === 'string' ? a : a.begrenset) === p.oppgjoer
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
const harGrunn = (p: Punkt) => ['p34_1_3', 'p34_3_3', 'p34_4'].includes(p);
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
          stemmer(p) && (slag === 'fristen' ? typeof p.oppgjoer === 'number' : p.oppgjoer !== 0)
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
      (s.grunn === null || s.grunn === grunn) &&
      // En ny versjon endrer ikke datoen.
      (!staar(f) || f.paaberopt!.dato === dato)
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
    (v.punkt === 'p33_6_2' && !!x.fristen.krav) ||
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

/** MM-U59 punkt 10: brevet som korrigerer dagen pålegget ble mottatt, sier ikke noe annet. */
const korrigererForSeg = (b: BrevFraTe): boolean =>
  !b.forholdet ||
  typeof b.forholdet === 'string' ||
  !('korrigererDatoen' in b.forholdet) ||
  (!b.vederlaget && !b.fristen && !b.varsler.length && !b.begrunner);

/** OV-U150 punkt 7: en stengt sak tar bare imot rettinger av datoer. */
function retterBareDatoer(b: Brev): boolean {
  if (b.fra === 'BH' || b.varsler.length || b.begrunner) return false;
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
  if (s.stillingen.ordre && !retterBareDatoer(b)) return false;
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
      (!b.begrunner || (s.forespoersel.spurt !== null && !kravet(b.fristen))) &&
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
    (!b.spoer || (staar(s.stillingen.forhold) && s.forespoersel.kanSendes)) &&
    datoene([])
  );
}

export const ordrenKanGis = (s: Sak, o: Ordre): boolean =>
  s.begynt &&
  (aapent(s.stillingen.forhold) || s.varsletSiden) &&
  !s.stillingen.ordre &&
  new Set(o.fristen.map((f) => f.navn)).size === o.fristen.length;

// ---- Det saken husker etter brevet ----

const mot = (t: Tilfeller<unknown>, varsler: Varsel[]): Varsel[] =>
  t.hvis.flatMap(({ innsigelse: i }) =>
    typeof i === 'string' ? [] : (i.bareMot ?? varsler.filter((v) => v.punkt === i.forSent))
  );

export function sakenEtter(s: Sak, b: Brev): Sak {
  const stillingen = etter(s.stillingen, b);
  if (b.fra === 'BH')
    return {
      ...s,
      stillingen,
      forespoersel: b.spoer
        ? { ...s.forespoersel, kanSendes: false, spurt: s.forespoersel.spurt ?? b.dato }
        : s.forespoersel,
      innsagt: unike([
        ...s.innsagt,
        ...(b.forholdet ? mot(b.forholdet, s.stillingen.forhold.paaberopt?.varsler ?? []) : []),
        ...SLAG.flatMap((slag) =>
          (b[slag] ?? []).flatMap((t, i) => {
            const p = s.stillingen[slag].krav![i];
            const svarene = s.varslet.filter((v) => v.punkt === 'p33_6_2');
            const merknad = t.merknad344?.length
              ? t.merknad344
              : p.varsler.filter((v) => t.merknad344 && v.punkt === 'p34_4');
            return [
              ...mot(
                t,
                [...p.varsler, ...svarene].filter((v) => !erVernet(s, p, v))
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
  const f = s.forespoersel;
  let forespoersel: Forespoersel = {
    ...f,
    kanSendes: f.kanSendes || (!!paaberopt && !staar(s.stillingen.forhold)),
  };
  if (krevd)
    forespoersel = {
      kanSendes: false,
      spurt: null,
      besvart: f.besvart || f.spurt !== null,
      sisteKrav: b.nr,
      svarene:
        f.spurt === null
          ? f.svarene
          : [
              ...f.svarene,
              {
                spurt: f.spurt,
                nr: b.nr,
                dager: new Map(krevd.map((p) => [p.navn, tall(p.oppgjoer)])),
              },
            ],
    };
  else if (b.begrunner) forespoersel = { ...forespoersel, spurt: null, besvart: true };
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
  const nyttOmForholdet = !!o && (typeof o === 'string' || 'paaberoper' in o);
  return {
    ...s,
    stillingen,
    begynt: true,
    grunn: s.grunn ?? paaberopt?.grunn ?? null,
    paaberoptDato: paaberopt ? b.dato : s.paaberoptDato,
    kravdato: {
      vederlaget: kravet(b.vederlaget) ? b.dato : s.kravdato.vederlaget,
      fristen: krevd ? b.dato : s.kravdato.fristen,
    },
    forespoersel,
    sagt: { vederlaget: sagt('vederlaget'), fristen: sagt('fristen') },
    varslet: unike([
      ...s.varslet,
      ...varsleneI(b),
      ...b.varsler.map((v) => egne(v.punkt, v.gjelder)),
      ...(f.spurt !== null && (b.begrunner || krevd) ? [egne('p33_6_2', 0)] : []),
    ]),
    sendt: new Map([...s.sendt, [b.nr, b.dato]]),
    varsletSiden: (!nyttOmForholdet && s.varsletSiden) || b.varsler.length > 0,
  };
}

export const sakenEtterOrdren = (s: Sak, o: Ordre): Sak => ({
  ...s,
  stillingen: etterOrdren(s.stillingen, o),
});
