/**
 * Kontrollen før sending, og det den må huske utover utfallet. I kjernen er dette kommandoene, med egne feilkoder. Her er den bare med for å
 * kjøre alle forløpene fra modellen. Prøvekode, ikke produksjon.
 */
import {
  alle, er, foerst, SLAG, tallet,
  type Brev, type BrevFraBh, type BrevFraTe, type Datert, type Grunn, type Handling, type Kravpost, type Ledd, type OmForholdet, type Ordre,
  type Paaberopelse, type Punkt, type Slag, type Standpunkt, type Sted, type Stillingen, type Tilfeller, type Varsel,
} from './typer.ts';
import { avsluttet, byttet, etter, etterOmForholdet, etterOrdren, fulltSamsvar, heltAvslag, medByttet, NY_SAK, staar, stengt } from './utfall.ts';
import { regnUt, type Betyr, type Utfylling, type Utfylt } from './utfyllingen.ts';

/** Et brev der svaret er slik byggherren fylte det ut. */
export type UtfyltBrev = BrevFraTe | (Omit<BrevFraBh, Slag> & Record<Slag, Utfylling | null>);

/** Et brev fra totalentreprenøren etter forespørselen. `svarer` er at de sier at det er et svar (76 D punkt 4). */
type Etterpaa = Datert & { dager: { navn: number; dager: number }[]; svarer: boolean };
/** En forespørsel etter 33.6.2 i et brev, eller i et dokument en av partene viser til. `datoFraBh` er datoen byggherren oppgir for dokumentet, og endrer ikke den totalentreprenøren har oppgitt. */
export type Forespoersel = { sted: Sted; spurt: number | null; datoFraBh: number | null; krevdFoer: boolean; annenSak: boolean; etter: Etterpaa[] };
type Bygd = { sted: Sted; dato: number };
type Avslutning = Datert & { godtok: boolean };

export type Sak = {
  stillingen: Stillingen;
  begynt: boolean;
  paaberoptDato: number;
  kravdato: Record<Slag, number>;
  /** Varslene kravet viser til for hele kravet: etter 33.4 og 33.6.2, og etter 34.1.2 (76 D punkt 2 og 77 D). Ingen regel om utfallet leser dem. */
  kravetsVarsler: Record<Slag, Varsel[]>;
  forespoersler: Forespoersel[];
  /** P17: brevene og dokumentene det er vist til, med dagen brevet som viste til dem, ble sendt. */
  bygdPaa: Bygd[];
  varslet: Varsel[];
  innsagt: Varsel[];
  /** Brevene totalentreprenøren har sendt, også i de avsluttede sakene (P10). */
  sendt: Datert[];
  /** Datoene for dokumentene, der den nyeste står først. Den gjelder (P11). */
  datoer: Datert[];
  avslutning: Avslutning | null;
};
/** 59 B: det den nye saken vet om de andre. Kravene og svarene følger ikke med. */
export type Arv = { avsluttet: Avslutning | null; forespoersler: Forespoersel[]; bygdPaa: Bygd[]; brevene: Datert[]; datoer: Datert[] };
export const INGEN_ARV: Arv = { avsluttet: null, forespoersler: [], bygdPaa: [], brevene: [], datoer: [] };
export const nySak = ({ forespoersler, bygdPaa, brevene, datoer }: Arv): Sak => ({
  stillingen: NY_SAK, begynt: false, paaberoptDato: 0, kravdato: { vederlaget: 0, fristen: 0 }, kravetsVarsler: { vederlaget: [], fristen: [] },
  forespoersler, bygdPaa, varslet: [], innsagt: [], sendt: brevene, datoer, avslutning: null,
});
export const TOM_SAK: Sak = nySak(INGEN_ARV);
export const arven = (s: Sak): Arv => ({
  avsluttet: avsluttet(s.stillingen, s.begynt) ? s.avslutning : null, forespoersler: opplysningene(s).map((f) => ({ ...f, annenSak: true })),
  bygdPaa: s.bygdPaa, brevene: s.sendt, datoer: s.datoer,
});

const inneholder = <T>(xs: T[], x: T) => xs.some((y) => er(x, y));
const unike = <T>(xs: T[]): T[] => xs.filter((x, i) => xs.findIndex((y) => er(x, y)) === i);
const erUnike = <T>(xs: T[]) => unike(xs).length === xs.length;
const erEndring = (g: Grunn) => g !== 'sviktEllerAnnet';
const sakenErEndring = (s: Stillingen) => !!s.forhold.paaberopt && erEndring(s.forhold.paaberopt.grunn);
const kravet = (h: Handling | null) => (h && typeof h === 'object' && 'krever' in h ? h : null);
const paaberopelsen = (o: OmForholdet | null): Paaberopelse | null => (o && typeof o === 'object' && 'paaberoper' in o ? o.paaberoper : null);
const HOVEDVARSELET = { vederlaget: 'p34_1_2', fristen: 'p33_4' } as const;
/** Et brev har dagen det ble sendt, og et dokument den totalentreprenøren sist oppga. */
const datoen = (s: Pick<Sak, 'sendt' | 'datoer'>, sted: Sted): number | null =>
  ('brev' in sted ? s.sendt.find((x) => x.nr === sted.brev) : s.datoer.find((x) => x.nr === sted.dokument))?.dato ?? null;

// ── Det løsningen viser. Ingen regel leser det ──
export const opplysningene = (s: Sak): Forespoersel[] => s.forespoersler.map((f) => ({ ...f, spurt: 'dokument' in f.sted ? datoen(s, f.sted) : f.spurt }));
export const kravetViserTil = (s: Sak) => {
  const om = (slag: Slag) => s.kravetsVarsler[slag].map((varsel) => ({ varsel, dato: datoen(s, varsel.sted) }));
  return { vederlaget: om('vederlaget'), fristen: om('fristen') };
};

// ── Svaret ──
const harVarslene = (p: Kravpost, q: Punkt, vs: Varsel[]) => erUnike(vs) && vs.every((v) => v.punkt === q && inneholder(p.varsler, v));

function postenKanSendes(slag: Slag, u: Utfylling, p: Kravpost, x: Utfylt, l: Ledd): boolean {
  const tallene = [...alle(l), p.oppgjoer].filter((o) => typeof o === 'number');
  const [harBeloep, justert] = [typeof p.oppgjoer === 'number', p.oppgjoer === 'justerteEnhetspriser'];
  if (!tallene.every((t, i) => i === 0 || tallene[i - 1]! <= t)) return false;
  // Et tall når byggherren godkjenner et tall, og ord når de godkjenner en oppgjørsform (OV-U115 punkt 24).
  const sagt = (har: boolean, y: Betyr) => y === null || (har && (y === 'gjelderIkke' || (typeof y === 'number') === (typeof x.godkjenner === 'number')));
  if (!sagt(u.forSent, x.hvisForSent) || !sagt(u.svaretForSent.length > 0, x.hvisSvaretForSent)) return false;
  // VS-U167: Innsigelsen etter 34.1.3 kan alltid legges til. Den etter 34.3.3 gjelder bare enhetspriser, og merknaden etter 34.4 bare regningsarbeid.
  if (x.merknad344 && !(p.oppgjoer === 'regning' && harVarslene(p, 'p34_4', x.merknad344))) return false;
  if ('hvis33_6_1' in x) return slag === 'fristen' && !x.berOmTilbud;
  if (slag !== 'vederlaget' || !harVarslene(p, 'p34_1_3', x.mot34_1_3 ?? [])) return false;
  if ('hvis34_1_3' in x) return harBeloep && !x.berOmTilbud && (x.hvis34_1_3 === null) === (x.mot34_1_3 === null);
  return (
    harVarslene(p, 'p34_3_3', x.mot34_3_3 ?? []) && (!x.mot34_3_3 || justert || p.oppgjoer === 'enhetspriser') &&
    // OV-U115 punkt 24: Godtar byggherren ikke en fast sum, sier de hvilken oppgjørsform de mener gjelder.
    (!harBeloep || x.godkjenner !== 'formenAvslaatt') &&
    // OV-U115 punkt 23: Er justerte enhetspriser krevd, og mener byggherren at en annen oppgjørsform gjelder, sier de også hva som gjelder for enhetsprisene når varselet etter 34.3.3 kom for sent.
    (!x.mot34_3_3 || !justert || x.hvisKravetsForm !== null || x.godkjenner === 'enhetspriser' || x.godkjenner === 'justerteEnhetspriser') &&
    (x.hvisKravetsForm === null || (justert && x.godkjenner !== 'justerteEnhetspriser' && x.hvisKravetsForm !== 'regning')) &&
    // OV-U115 punkt 5a: Krever byggherren et tilbud, godkjenner de ikke kravets oppgjørsform. Det gjelder ikke det de sier for det tilfellet at den likevel gjelder (svar 81 A).
    (!x.berOmTilbud || (!harBeloep && x.godkjenner !== p.oppgjoer))
  );
}

function svaretKanSendes(s: Sak, slag: Slag, u: Utfylling): boolean {
  const krav = s.stillingen[slag].krav;
  if (!krav || krav.length !== u.poster.length) return false;
  const ledd = regnUt(slag, krav, u);
  const gjelder = (hva: 'hvisForSent' | 'hvisSvaretForSent') => u.poster.some((x) => x[hva] !== 'gjelderIkke');
  return (
    krav.every((p, i) => postenKanSendes(slag, u, p, u.poster[i]!, ledd[i]!)) &&
    (!u.forSent || gjelder('hvisForSent')) &&
    // 76 D punkt 5 og 83 A: Byggherren har spurt i brevet, også i en annen sak, eller viser til et dokument. Partene avgjør om dokumentet er nok (VS-U156).
    (!u.svaretForSent.length || (slag === 'fristen' && gjelder('hvisSvaretForSent') && erUnike(u.svaretForSent) && u.svaretForSent.every((y) => 'dokument' in y || harSpurt(s, y.brev)))) &&
    (!u.ikkeHindret || slag === 'fristen')
  );
}
const harSpurt = (s: Sak, nr: number) => s.forespoersler.some((f) => er<Sted>(f.sted, { brev: nr }));

function svaretOmForholdetKanSendes(s: Sak, t: Tilfeller<Standpunkt>): boolean {
  const p = s.stillingen.forhold.paaberopt;
  if (!p) return false;
  return (
    t.hvis.length <= 1 &&
    // Svar 80 A og 83 A: Innsigelsen er ett standpunkt til alle varslene, også når totalentreprenøren ikke påberoper en endring. Fører den fram, er retten tapt.
    t.hvis.every(({ innsigelse: i, svar }) => er<unknown>(i, { forSent: 'p32_2' }) && svar === 'avslaatt') &&
    // Et subsidiært frafall står etter innsigelsen (svar 82 B).
    (t.ellers !== 'frafalt' || p.grunn === 'paaleggFraByggherren' || p.grunn === 'samordning')
  );
}

// ── Kravet og varslene det bygger på (punkt 8, 9, 11 og 17) ──
const PUNKTER: Record<Slag, Punkt[]> = { vederlaget: ['p34_1_3', 'p34_3_3', 'p34_4'], fristen: ['p33_6_1'] };
const harGrunn = (p: Punkt) => ['p34_1_3', 'p34_3_3', 'p34_4'].includes(p);
const maaVelge = (slag: Slag, p: Kravpost): Punkt[] => (slag === 'fristen' ? ['p33_6_1'] : [
  ...(p.saerskilt ? ['p34_1_3' as const] : []), ...(p.oppgjoer === 'justerteEnhetspriser' ? ['p34_3_3' as const] : []), ...(p.oppgjoer === 'regning' ? ['p34_4' as const] : []),
]);
const varsleneKanStemme = (tillatt: Punkt[], maa: Punkt[], vs: Varsel[]) =>
  vs.every((v) => tillatt.includes(v.punkt) && (harGrunn(v.punkt) || v.gjelder === 0)) && erUnike(vs) && maa.every((q) => vs.some((v) => v.punkt === q));
/** Varsler om årsaken i et dokument eller i en annen sak (76 D punkt 2). */
const omAarsaken = (slag: Slag, vs: Varsel[]) => erUnike(vs) && vs.every((v) => v.punkt === HOVEDVARSELET[slag] && v.gjelder === 0);

/** `x` er stillingen etter det totalentreprenøren sier om forholdet i det samme brevet. */
function handlingenKanSendes(s: Sak, x: Stillingen, slag: Slag, h: Handling): boolean {
  const { krav, svar, godtatt } = x[slag];
  if (h === 'trekker') return !!krav;
  if (h === 'godtar') return !godtatt && !!krav && !!svar && !fulltSamsvar(x[slag]);
  const stemmer = (p: Kravpost) => varsleneKanStemme(PUNKTER[slag], maaVelge(slag, p), p.varsler);
  if ('krever' in h) {
    const navn = h.krever.map((p) => p.navn);
    const foer = (krav ?? []).map((p) => p.navn);
    return (
      staar(x.forhold) && navn.length > 0 && erUnike(navn) && omAarsaken(slag, h.viserTil) &&
      foer.every((n) => h.trekkerKravposter.includes(n) || navn.includes(n)) &&
      h.trekkerKravposter.every((n) => !navn.includes(n) && foer.includes(n)) &&
      h.krever.every((p) => stemmer(p) && (typeof p.oppgjoer === 'number' ? p.oppgjoer > 0 : slag !== 'fristen' && ['enhetspriser', 'justerteEnhetspriser', 'regning'].includes(p.oppgjoer as string)))
    );
  }
  return (
    !!krav && h.bytter.length + h.viserTil.length > 0 &&
    // Et bytte sier noe annet enn før (P11).
    h.bytter.every((b) => krav.some((p) => p.navn === b.navn && inneholder(p.varsler, b.foer)) && h.bytter.some((y) => y.navn === b.navn && er(y.foer, b.foer) && !er(y.naa, b.foer))) &&
    krav.every((p) => stemmer(medByttet(h.bytter, p))) &&
    omAarsaken(slag, h.viserTil) && h.viserTil.every((v) => !inneholder(s.kravetsVarsler[slag], v))
  );
}

function omForholdetKanSendes(s: Sak, o: OmForholdet): boolean {
  const f = s.stillingen.forhold;
  if (o === 'trekker') return !!f.paaberopt;
  if (o === 'godtarAvslaget') return staar(f) && !!f.svar && foerst(f.svar) === 'avslaatt' && (f.besvart || heltAvslag(f.svar));
  if ('korrigererDatoen' in o) return !!f.paaberopt;
  if ('paaberoper' in o) {
    const { grunn, dato, varsler } = o.paaberoper;
    // En ny versjon endrer verken grunnen eller datoen.
    return varsleneKanStemme(['p32_2'], erEndring(grunn) ? ['p32_2'] : [], varsler) && (!f.paaberopt || (f.paaberopt.grunn === grunn && f.paaberopt.dato === dato));
  }
  const varsler = f.paaberopt?.varsler ?? [];
  return staar(f) && o.viserTil.length > 0 && o.viserTil.every((b) => inneholder(varsler, b.foer) && o.viserTil.some((x) => er(x.foer, b.foer) && !er(x.naa, b.foer))) &&
    varsleneKanStemme(['p32_2'], [], byttet(o.viserTil, varsler));
}

/** Punkt 16 og 76 D punkt 2: til et krav viser til varselet. */
function varseletKanBesvares(s: Sak, v: Varsel, innsigelse: boolean): boolean {
  const x = s.stillingen;
  const iBruk = (staar(x.forhold) && inneholder(x.forhold.paaberopt!.varsler, v)) || SLAG.some((slag) => x[slag].krav && (inneholder(s.kravetsVarsler[slag], v) || x[slag].krav.some((p) => inneholder(p.varsler, v))));
  return inneholder(s.varslet, v) && !iBruk && (innsigelse || inneholder(s.innsagt, v) || v.punkt === 'p34_3_3');
}

// ── Datoene ──
/** Varslene brevet viser til, med dagen de ikke kan være senere enn: dagen kravet eller påberopelsen ble sendt. */
function byggerPaa(s: Sak, b: BrevFraTe): { varsel: Varsel; dato: number }[] {
  const o = b.forholdet;
  return [
    ...(paaberopelsen(o)?.varsler ?? []).map((varsel) => ({ varsel, dato: b.dato })),
    ...(o && typeof o === 'object' && 'viserTil' in o ? o.viserTil.map((x) => ({ varsel: x.naa, dato: s.paaberoptDato })) : []),
    ...SLAG.flatMap((slag) => {
      const h = b[slag];
      if (!h || typeof h !== 'object') return [];
      const dato = 'krever' in h ? b.dato : s.kravdato[slag];
      return [...('krever' in h ? h.krever.flatMap((p) => p.varsler) : h.bytter.map((x) => x.naa)), ...h.viserTil].map((varsel) => ({ varsel, dato }));
    }),
  ];
}
const bygdPaa = (s: Sak, b: BrevFraTe): Bygd[] => [...byggerPaa(s, b).map(({ varsel, dato }) => ({ sted: varsel.sted, dato })), ...b.svarerPaa.filter((x) => 'dokument' in x).map((sted) => ({ sted, dato: b.dato }))];
const erKort = (b: BrevFraTe) => !paaberopelsen(b.forholdet) && !kravet(b.vederlaget) && !kravet(b.fristen);

/**
 * P10, P11 og P17: Brevene totalentreprenøren viser til, er sendt, og dokumentene har en dato. Ingenting er senere enn kravet, påberopelsen eller svaret som
 * bygger på det. Datoen for et dokument oppgis første gang de viser til det, og rettes i et kort brev.
 */
function datoeneKanStemme(s: Sak, b: BrevFraTe): boolean {
  const naa = { sendt: [{ nr: b.nr, dato: b.dato }, ...s.sendt], datoer: [...b.datoer, ...s.datoer] };
  const steder = bygdPaa(s, b);
  return (
    b.datoer.every((x) => x.dato <= b.dato) && erUnike(b.datoer.map((x) => x.nr)) &&
    b.datoer.every((x) => {
      const foer = datoen(s, { dokument: x.nr });
      return foer === null ? steder.some((y) => er<Sted>(y.sted, { dokument: x.nr })) : erKort(b) && foer !== x.dato;
    }) &&
    steder.every((x) => datoen(naa, x.sted) !== null) &&
    [...s.bygdPaa.filter((x) => 'dokument' in x.sted), ...steder].every((x) => (datoen(naa, x.sted) ?? 0) <= x.dato)
  );
}

/** 59 B og OV-U150 punkt 7: En stengt sak tar bare imot rettinger av datoer. */
const retterBareDatoer = (b: BrevFraTe): boolean =>
  !b.vederlaget && !b.fristen && !b.varsler.length && !b.svarerPaa.length &&
  (b.forholdet ? typeof b.forholdet === 'object' && 'korrigererDatoen' in b.forholdet : b.datoer.length > 0);

/** Byggherren oppgir én dato for hvert dokument med en forespørsel de viser til, og ikke for noe annet (83 A). */
function datoeneFraBhKanStemme(b: Extract<UtfyltBrev, { fra: 'BH' }>): boolean {
  const dokumentene = (b.fristen?.svaretForSent ?? []).flatMap((x) => ('dokument' in x ? [x.dokument] : []));
  return erUnike(b.datoer.map((x) => x.nr)) && b.datoer.every((x) => dokumentene.includes(x.nr) && x.dato <= b.dato) && dokumentene.every((n) => b.datoer.some((x) => x.nr === n));
}

export function kanSendes(s: Sak, b: UtfyltBrev): boolean {
  if (stengt(s.stillingen, s.begynt) && !(b.fra === 'TE' && retterBareDatoer(b))) return false;
  if (b.fra === 'BH')
    return (
      s.begynt && datoeneFraBhKanStemme(b) && !!(b.forholdet || b.vederlaget || b.fristen || b.omVarsler.length || b.spoer) &&
      (!b.forholdet || svaretOmForholdetKanSendes(s, b.forholdet)) &&
      SLAG.every((slag) => !b[slag] || svaretKanSendes(s, slag, b[slag]!)) &&
      b.omVarsler.every((v) => varseletKanBesvares(s, v.varsel, v.innsigelse)) && erUnike(b.omVarsler.map((v) => v.varsel))
    );
  const o = b.forholdet;
  const x = etterOmForholdet(s.stillingen, o);
  const korrigerer = !!o && typeof o === 'object' && 'korrigererDatoen' in o;
  return (
    !!(o || b.vederlaget || b.fristen || b.varsler.length || b.svarerPaa.length || b.datoer.length) &&
    (s.begynt || !!paaberopelsen(o)) && (!o || omForholdetKanSendes(s, o)) &&
    SLAG.every((slag) => !b[slag] || handlingenKanSendes(s, x, slag, b[slag]!)) &&
    // 76 D punkt 4: Forespørselen er sendt i et brev, også i en annen sak, eller står i et dokument.
    erUnike(b.svarerPaa) && b.svarerPaa.every((y) => 'dokument' in y || harSpurt(s, y.brev)) &&
    // VS-U126 og VS-U127: Er kravet selv varselet, er det ikke et eget varsel i tillegg.
    b.varsler.every((v) => v.punkt !== 'p33_6_2' && (harGrunn(v.punkt) || v.gjelder === 0) &&
      !byggerPaa(s, b).some((y) => er(y.varsel, { punkt: v.punkt, sted: { brev: b.nr }, gjelder: v.gjelder })) &&
      !SLAG.some((slag) => kravet(b[slag])?.selvVarsel && v.punkt === HOVEDVARSELET[slag])) &&
    (x.forhold.paaberopt?.dato ?? 0) <= b.dato && datoeneKanStemme(s, b) &&
    // MM-U59 punkt 10: Brevet som korrigerer datoen for forholdet, sier ikke noe annet.
    (!korrigerer || (retterBareDatoer(b) && !b.datoer.length))
  );
}

export const ordrenKanGis = (s: Sak, o: Ordre): boolean => s.begynt && !stengt(s.stillingen, s.begynt) && erUnike(o.fristen.map((f) => f.navn));

// ── Det saken husker etter brevet ──
/** Varslene innsigelsene i leddene gjelder. */
const mot = (t: Tilfeller<unknown>, samlede: Varsel[], egne: Varsel[]): Varsel[] => t.hvis.flatMap(({ innsigelse: i }) =>
  typeof i === 'string' ? [] : 'mot' in i && i.mot ? i.mot : [...samlede, ...(i.forSent === 'p33_6_2' ? [] : egne)].filter((v) => v.punkt === i.forSent));

/** 76 D punkt 2 og 77 D: varslene kravet viser til. Kravet er selv et varsel når det ikke viser til et annet, eller når totalentreprenøren sier det (79 A). */
function kravetsVarsler(s: Sak, slag: Slag, sendt: Varsel[], endring: boolean, b: BrevFraTe): Varsel[] {
  const h = b[slag];
  const falt = b.forholdet === 'trekker' || b.forholdet === 'godtarAvslaget';
  const foer = falt ? [] : s.kravetsVarsler[slag];
  if (h === 'trekker') return [];
  if (!h || typeof h !== 'object') return foer;
  if (!('krever' in h)) return unike([...foer, ...h.viserTil]);
  const hoved = HOVEDVARSELET[slag];
  const andre = [...sendt.filter((v) => v.punkt === hoved || (slag === 'fristen' && v.punkt === 'p33_6_2')), ...h.viserTil];
  const selv = h.selvVarsel || (!(slag === 'vederlaget' && endring) && !andre.some((v) => v.punkt === hoved));
  return unike([...andre, ...(selv ? [{ punkt: hoved, sted: { brev: b.nr }, gjelder: 0 }] : [])]);
}

/** Brevet med leddene, slik utfallsdelen tar det. */
const medLeddene = (s: Sak, b: UtfyltBrev): Brev => {
  if (b.fra === 'TE') return b;
  const svar = (slag: Slag) => (b[slag] ? regnUt(slag, s.stillingen[slag].krav!, b[slag]) : null);
  return { ...b, vederlaget: svar('vederlaget'), fristen: svar('fristen') };
};

export function sakenEtter(s: Sak, utfylt: UtfyltBrev): Sak {
  const b = medLeddene(s, utfylt);
  const stillingen = etter(s.stillingen, b);
  if (b.fra === 'BH')
    return {
      ...s, stillingen,
      forespoersler: [
        ...s.forespoersler.map((f) => ({ ...f, datoFraBh: b.datoer.find((x) => er<Sted>(f.sted, { dokument: x.nr }))?.dato ?? f.datoFraBh })),
        ...b.datoer.filter((x) => !s.forespoersler.some((f) => er<Sted>(f.sted, { dokument: x.nr }))).map((x): Forespoersel => ({ sted: { dokument: x.nr }, spurt: null, datoFraBh: x.dato, krevdFoer: false, annenSak: false, etter: [] })),
        ...(b.spoer ? [{ sted: { brev: b.nr }, spurt: b.dato, datoFraBh: null, krevdFoer: !!s.stillingen.fristen.krav, annenSak: false, etter: [] }] : []),
      ],
      innsagt: unike([
        ...s.innsagt, ...(b.forholdet ? mot(b.forholdet, s.stillingen.forhold.paaberopt?.varsler ?? [], []) : []),
        ...SLAG.flatMap((slag) => (b[slag] ?? []).flatMap((t, i) => [...mot(t, s.kravetsVarsler[slag], s.stillingen[slag].krav![i]!.varsler), ...(t.merknad344 ?? [])])),
        ...b.omVarsler.filter((v) => v.innsigelse).map((v) => v.varsel),
      ]),
    };
  const sendt: Varsel[] = [...s.varslet, ...b.varsler.map((v) => ({ punkt: v.punkt, sted: { brev: b.nr }, gjelder: v.gjelder })), ...(b.svarerPaa.length ? [{ punkt: 'p33_6_2' as const, sted: { brev: b.nr }, gjelder: 0 }] : [])];
  const endring = sakenErEndring(stillingen);
  const viserTil = { vederlaget: kravetsVarsler(s, 'vederlaget', sendt, endring, b), fristen: kravetsVarsler(s, 'fristen', sendt, endring, b) };
  const dager = kravet(b.fristen)?.krever.map((p) => ({ navn: p.navn, dager: tallet(p.oppgjoer) }));
  const nye = b.svarerPaa.filter((x) => !s.forespoersler.some((f) => er(f.sted, x))).map((sted): Forespoersel => ({ sted, spurt: null, datoFraBh: null, krevdFoer: false, annenSak: false, etter: [] }));
  const falt = b.forholdet === 'trekker' || b.forholdet === 'godtarAvslaget';
  return {
    ...s, stillingen, begynt: true,
    paaberoptDato: paaberopelsen(b.forholdet) ? b.dato : s.paaberoptDato,
    kravdato: { vederlaget: kravet(b.vederlaget) ? b.dato : s.kravdato.vederlaget, fristen: kravet(b.fristen) ? b.dato : s.kravdato.fristen },
    kravetsVarsler: viserTil,
    // 76 D punkt 4: brevet som sier at det svarer, og et krav om dager der de ikke sier det. Kravet i den nye saken vises også for en forespørsel fra en annen sak.
    forespoersler: [...s.forespoersler, ...nye].map((f) => {
      const svarer = inneholder(b.svarerPaa, f.sted);
      return svarer || dager ? { ...f, etter: [...f.etter, { nr: b.nr, dato: b.dato, dager: dager ?? [], svarer }] } : f;
    }),
    bygdPaa: unike([...s.bygdPaa, ...bygdPaa(s, b)]),
    varslet: unike([...sendt, ...byggerPaa(s, b).map((x) => x.varsel), ...viserTil.vederlaget, ...viserTil.fristen]),
    sendt: [{ nr: b.nr, dato: b.dato }, ...s.sendt],
    datoer: [...b.datoer, ...s.datoer],
    avslutning: falt ? { nr: b.nr, dato: b.dato, godtok: b.forholdet === 'godtarAvslaget' } : s.avslutning,
  };
}

export const sakenEtterOrdren = (s: Sak, o: Ordre): Sak => ({ ...s, stillingen: etterOrdren(s.stillingen, o) });
