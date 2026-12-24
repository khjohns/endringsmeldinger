/**
 * Uavhengig lesning av `vedtaket.md` (utkast 9) som kode. «Modellen n» er punktet i «Modellen»,
 * «tabellen n» er raden i «Tabellen», og «formatet» er `format.ts`.
 */
import { U, UAVKLART } from './format.ts';
import type { Dag, Forloep, Kravpost, Leser, PostSvar, Svar, Ukjent, Uavklart, Utsagn, Varsel } from './format.ts';

type Si<H extends Utsagn['hva']> = Extract<Utsagn, { hva: H }> & { dag: Dag; brevId: string };

interface Versjon {
  id: string;
  dag: Dag;
  poster: Kravpost[];
}

interface Utsagnene {
  versjoner: Versjon[];
  trekkAvKrav: Si<'trekker kravet'>[];
  godtarBeloep: Si<'godtar beløpet'>[];
  godtarInnsigelse: Si<'godtar innsigelsen'>[];
  rettinger: Si<'retter datoen'>[];
  trekkAvPaaberopelse: Dag[];
  paaNytt: Dag[];
  godtarAvslag: Dag[];
  omVarsel: Si<'om varselet'>[];
  beloepssvar: Si<'svarer på beløpet'>[];
  avslag: Dag[];
  endringsordre: boolean;
}

function samle(forloep: Forloep): Utsagnene {
  const s: Utsagnene = {
    versjoner: [], trekkAvKrav: [], godtarBeloep: [], godtarInnsigelse: [], rettinger: [], trekkAvPaaberopelse: [],
    paaNytt: [], godtarAvslag: [], omVarsel: [], beloepssvar: [], avslag: [], endringsordre: false,
  };
  // Modellen 1 og 6: Dagen er den avsenderen oppgir. `lagtTil` og `iLoesningen` betyr ikke noe.
  for (const brev of forloep.brev) {
    const dag = brev.dag;
    const brevId = brev.id;
    for (const u of brev.utsagn) {
      switch (u.hva) {
        case 'krever': s.versjoner.push({ id: u.versjon, dag, poster: u.poster }); break;
        case 'trekker kravet': s.trekkAvKrav.push({ ...u, dag, brevId }); break;
        case 'godtar beløpet': s.godtarBeloep.push({ ...u, dag, brevId }); break;
        case 'godtar innsigelsen': s.godtarInnsigelse.push({ ...u, dag, brevId }); break;
        case 'retter datoen': s.rettinger.push({ ...u, dag, brevId }); break;
        case 'trekker påberopelsen': s.trekkAvPaaberopelse.push(dag); break;
        case 'påberoper på nytt': s.paaNytt.push(dag); break;
        case 'godtar avslaget på forholdet': s.godtarAvslag.push(dag); break;
        // Modellen 8: At innsigelsen selv kom for sent, vises, men endrer ikke svarene.
        case 'innsigelsen kom for sent': break;
        case 'om varselet': s.omVarsel.push({ ...u, dag, brevId }); break;
        case 'svarer på beløpet': s.beloepssvar.push({ ...u, dag, brevId }); break;
        case 'avslår forholdet': s.avslag.push(dag); break;
        // Tabellen 32.2: En endringsordre som er gitt, står uansett hva partene ellers sier.
        case 'gir endringsordre': s.endringsordre = true; break;
      }
    }
  }
  return s;
}

// ---------------------------------------------------------------------------------------------------------
// Versjonen av kravet som gjelder

type Trekkstatus = 'står' | 'trukket' | 'står eller trukket' | 'samme dag';

function trekkstatus(v: Versjon, s: Utsagnene): Trekkstatus {
  let status: Trekkstatus = 'står';
  for (const t of s.trekkAvKrav) {
    if (t.versjon !== v.id) continue;
    // Modellen 3: Er den siste versjonen trukket, er det ikke noe krav.
    if (t.dag > v.dag) return 'trukket';
    // Modellen 3 mot modellen 4 («Samme dato»): Se `hull`.
    if (t.dag === v.dag) status = 'samme dag';
  }
  for (const dag of s.trekkAvPaaberopelse) {
    // Formatet: Kravene i saken er da også trukket.
    if (dag > v.dag) return 'trukket';
    // Formatet: Er forholdet påberopt på nytt samme dag, hører kravet til den nye påberopelsen.
    if (dag === v.dag && !s.paaNytt.includes(dag)) status = 'samme dag';
  }
  for (const dag of s.godtarAvslag) {
    // Modellen 4: En godtakelse regnes som gitt sist, så et krav fra samme dag er også trukket.
    if (dag < v.dag) continue;
    // Modellen 4: Å godta noe er å godta det den andre hadde sagt da. Uten et avslag: Se `hull`.
    if (s.avslag.some((a) => a <= dag)) return 'trukket';
    if (status === 'står') status = 'står eller trukket';
  }
  return status;
}

function sammeInnhold(a: Versjon, b: Versjon): boolean {
  if (a.poster.length !== b.poster.length) return false;
  for (const p of a.poster) {
    const q = b.poster.find((x) => x.id === p.id);
    if (!q || q.beloep !== p.beloep || q.punkt !== p.punkt) return false;
    const pv = [...new Set(p.varsler ?? [])].sort().join();
    const qv = [...new Set(q.varsler ?? [])].sort().join();
    if (pv !== qv) return false;
  }
  return true;
}

/** Svarene teksten kan gi på hvilken versjon som gjelder. Er det flere, er feltet `U`. */
function kravkandidater(s: Utsagnene): (Versjon | null | Uavklart)[] {
  if (s.versjoner.length === 0) return [null];
  // Modellen 3 og 4: Den siste versjonen gjelder.
  let siste = s.versjoner[0].dag;
  for (const v of s.versjoner) if (v.dag > siste) siste = v.dag;
  const sisteVersjoner = s.versjoner.filter((v) => v.dag === siste);
  if (sisteVersjoner.length === 1) {
    const v = sisteVersjoner[0];
    switch (trekkstatus(v, s)) {
      case 'står': return [v];
      case 'trukket': return [null];
      case 'står eller trukket': return [v, null];
      case 'samme dag': return [null, UAVKLART];
    }
  }
  const statuser = sisteVersjoner.map((v) => trekkstatus(v, s));
  if (statuser.every((t) => t === 'trukket')) return [null];
  if (statuser.every((t) => t === 'står')) {
    // Modellen 4, «Samme dato»: To ulike ting samme dag er ikke avklart.
    if (sisteVersjoner.some((v) => !sammeInnhold(v, sisteVersjoner[0]))) return [UAVKLART];
    // To like versjoner er ikke «to ulike ting»: Se `hull`.
    return [...sisteVersjoner, UAVKLART];
  }
  // En av versjonene fra samme dag er trukket: Se `hull`.
  return [...sisteVersjoner.filter((_, i) => statuser[i] !== 'trukket'), null, UAVKLART];
}

// ---------------------------------------------------------------------------------------------------------
// Varslene en kravpost bygger på

function punktet(w: string): string {
  return w.slice(0, w.indexOf(':'));
}

function brevet(w: string): string {
  return w.slice(w.indexOf(':') + 1);
}

function byggerPaa(v: Versjon, p: Kravpost): Varsel[] {
  // Modellen 2: Totalentreprenøren sier i hver versjon hvilke varsler kravposten bygger på.
  const ut: Varsel[] = [];
  let harPunktet = false;
  for (const w of p.varsler ?? []) {
    if (!ut.includes(w)) ut.push(w);
    if (punktet(w) === p.punkt) harPunktet = true;
  }
  // Modellen 2: Uten et varsel etter bestemmelsen som krever det, er denne versjonen selv varselet.
  if (!harPunktet) ut.push(`${p.punkt}:${v.id}`);
  // Tabellen 33.6.1: Hver versjon av et krav på dager er et nytt varsel, uten at noen viser til det.
  if (p.punkt.startsWith('33.')) {
    const dager: Varsel = `33.6.1:${v.id}`;
    if (!ut.includes(dager)) ut.push(dager);
  }
  return ut;
}

// ---------------------------------------------------------------------------------------------------------
// Det siste en part har sagt om et spørsmål

interface Sagt<T> {
  dag: Dag;
  verdi: T;
}

type Siste<T> = { dag: Dag; verdi: T; ulike: boolean } | null;

/** Modellen 4: Det siste som er sagt, gjelder. `ulike`: To ulike ting er sagt den siste dagen. */
function siste<T>(sagt: Sagt<T>[], til = Infinity): Siste<T> {
  let ut: Siste<T> = null;
  for (const x of sagt) {
    if (x.dag > til) continue;
    if (ut === null || x.dag > ut.dag) ut = { dag: x.dag, verdi: x.verdi, ulike: false };
    else if (x.dag === ut.dag && x.verdi !== ut.verdi) ut.ulike = true;
  }
  return ut;
}

/**
 * Modellen 4: Å godta noe er å godta det den andre hadde sagt da, også samme dag. Endrer den andre svaret, må det
 * godtas på nytt. En gjentakelse er ikke en endring.
 */
function godtattOgUendret<T>(sagt: Sagt<T>[], godtattDag: Dag, verdi: T): boolean {
  const da = siste(sagt, godtattDag);
  if (da === null || da.ulike || da.verdi !== verdi) return false;
  for (const x of sagt) if (x.dag > godtattDag && x.verdi !== verdi) return false;
  return true;
}

// ---------------------------------------------------------------------------------------------------------
// Spørsmål 1: Kom varselet i tide?

type Varselstilstand = 'uten svar' | 'i tide' | 'åpen' | 'godtatt' | 'ulike svar';

interface Varselsvar {
  varsel: Varsel;
  tilstand: Varselstilstand;
  svardag: Dag | null;
  datoer: Dag[];
}

function varselsvar(w: Varsel, post: string, s: Utsagnene): Varselsvar {
  const sagt: Sagt<boolean>[] = [];
  const datoer: Dag[] = [];
  for (const u of s.omVarsel) {
    if (u.varsel !== w) continue;
    // Modellen 4: Uten kravposter gjelder svaret alle som bygger på varselet, også nye.
    if (u.poster && u.poster.length > 0 && !u.poster.includes(post)) continue;
    // Modellen 3: «For sent» og «ikke varslet» er det samme svaret, en innsigelse.
    const innsigelse = u.sier !== 'i tide';
    sagt.push({ dag: u.dag, verdi: innsigelse });
    // Modellen 8: Alle datoene en innsigelse er sagt, vises.
    if (innsigelse && !datoer.includes(u.dag)) datoer.push(u.dag);
  }
  datoer.sort((a, b) => a - b);
  const sist = siste(sagt);
  if (sist === null) return { varsel: w, tilstand: 'uten svar', svardag: null, datoer };
  // Modellen 4, «Samme dato»: Svaret er ikke avklart. En godtakelse endrer ikke det byggherren har sagt.
  if (sist.ulike) return { varsel: w, tilstand: 'ulike svar', svardag: sist.dag, datoer };
  if (!sist.verdi) return { varsel: w, tilstand: 'i tide', svardag: sist.dag, datoer };
  // Modellen 5, første strek: Åpen til totalentreprenøren sier at de godtar innsigelsen.
  const godtatt = s.godtarInnsigelse.some((g) => g.varsel === w && godtattOgUendret(sagt, g.dag, true));
  return { varsel: w, tilstand: godtatt ? 'godtatt' : 'åpen', svardag: sist.dag, datoer };
}

/** Modellen 7: Har totalentreprenøren etter svaret lagt varselet til en kravpost fra før? */
function lagtTilEtter(svardag: Dag, w: Varsel, post: string, v: Versjon, s: Utsagnene): boolean | Ukjent {
  let uklart = false;
  for (const x of s.versjoner) {
    if (x.dag <= svardag || x.dag > v.dag) continue;
    const p = x.poster.find((q) => q.id === post);
    if (!p || !byggerPaa(x, p).includes(w)) continue;
    let forrigeDag = -Infinity;
    for (const y of s.versjoner) if (y.dag < x.dag && y.dag > forrigeDag) forrigeDag = y.dag;
    let med = 0;
    let uten = 0;
    let borte = 0;
    let tidligere = false;
    for (const y of s.versjoner) {
      if (y.dag >= x.dag) continue;
      const q = y.poster.find((z) => z.id === post);
      if (y.dag < forrigeDag) {
        if (q) tidligere = true;
      } else if (!q) borte += 1;
      else if (byggerPaa(y, q).includes(w)) med += 1;
      else uten += 1;
    }
    if (uten > 0 && med === 0 && borte === 0) return true;
    // Kravposten har vært ute av kravet, eller det var to versjoner samme dag: Se `hull`.
    if (borte > 0 && med === 0 && uten === 0) uklart ||= tidligere;
    else if (uten > 0 || borte > 0) uklart = true;
  }
  return uklart ? U : false;
}

function spoerOm(a: Varselsvar, post: string, v: Versjon, s: Utsagnene): boolean | Ukjent {
  // Modellen 7: Svaret mangler eller er ikke avklart.
  if (a.svardag === null || a.tilstand === 'ulike svar') return true;
  const svardag = a.svardag;
  // Modellen 7: Forholdet er påberopt på nytt etter svaret.
  if (s.paaNytt.some((d) => d > svardag)) return true;
  // Modellen 7: Datoen for varselet er rettet etter svaret.
  const brev = brevet(a.varsel);
  if (s.rettinger.some((r) => r.brev === brev && r.dag > svardag)) return true;
  return lagtTilEtter(svardag, a.varsel, post, v, s);
}

// ---------------------------------------------------------------------------------------------------------
// Spørsmål 2 og 3: Beløpene

/** Beløpet partene er enige om, `null` når de ikke er enige, og `UAVKLART` når byggherren har sagt to beløp samme dag. */
function enighet(v: Versjon, p: Kravpost, felt: 'beloep' | 'hvisForSent', s: Utsagnene): number | null | Uavklart {
  const sagt: (Sagt<number> & { brevId: string })[] = [];
  for (const u of s.beloepssvar) {
    // Modellen 3: En ny versjon må besvares på nytt.
    if (u.versjon !== v.id) continue;
    // Modellen 4: Et brev som ikke nevner spørsmålet, endrer det ikke.
    const verdi = u[felt]?.[p.id];
    if (verdi !== undefined) sagt.push({ dag: u.dag, verdi, brevId: u.brevId });
  }
  const sist = siste(sagt);
  if (sist === null) return null;
  // Modellen 4, «Samme dato».
  if (sist.ulike) return UAVKLART;
  // Modellen 5, tredje strek: Svaret er det som er krevd.
  if (sist.verdi === p.beloep) return sist.verdi;
  // Modellen 5, tredje strek: Totalentreprenøren har godtatt byggherrens siste svar.
  for (const g of s.godtarBeloep) {
    if (g.poster && !g.poster.includes(p.id)) continue;
    if (!sagt.some((x) => x.brevId === g.svar && x.dag <= g.dag && x.verdi === sist.verdi)) continue;
    if (godtattOgUendret(sagt, g.dag, sist.verdi)) return sist.verdi;
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------------
// Er kravposten avklart?

/** Tabellen 33.4, 33.6.2 og 34.1.2: Kravet er tapt. */
const TAPT = ['33.4', '33.6.2', '34.1.2'];

/** Svarene teksten kan gi på hva kravposten er avklart til. Er det flere, er feltet `U`. */
function avklartkandidater(
  svar: Varselsvar[], iTide: number | null | Uavklart, forSent: number | null | Uavklart, endringsordre: boolean,
): (number | null)[] {
  let ulikMerknad = false;
  const godtatt: string[] = [];
  const ikkeGodtatt: string[] = [];
  for (const a of svar) {
    const punkt = punktet(a.varsel);
    if (punkt === '34.4') {
      // Tabellen 34.4: En merknad er ikke en innsigelse.
      if (a.tilstand === 'ulike svar') ulikMerknad = true;
      continue;
    }
    // Modellen 5: Ingen innsigelse kan være åpen. Modellen 4, «Samme dato»: Kravposten er heller ikke avklart.
    if (a.tilstand === 'åpen' || a.tilstand === 'ulike svar') return [null];
    (a.tilstand === 'godtatt' ? godtatt : ikkeGodtatt).push(punkt);
  }
  const beloepITide = iTide === UAVKLART ? null : iTide;
  const beloepForSent = forSent === UAVKLART ? null : forSent;
  const ut: (number | null)[] = [];
  // Modellen 5, fjerde strek: Tapt først når innsigelsen mot alle varslene etter bestemmelsen er godtatt.
  const alle = (punkt: string) => godtatt.includes(punkt) && !ikkeGodtatt.includes(punkt);
  if (godtatt.length === 0) {
    // Modellen 5, andre strek: Uten en innsigelse gjelder beløpet hvis varselet kom i tide.
    ut.push(beloepITide);
  } else if (TAPT.some(alle)) {
    // Modellen 3 og 5: Beløpet er null når hele kravposten er tapt etter tabellen.
    ut.push(0);
  } else if (alle('32.2')) {
    // Tabellen 32.2: Retten til å påberope pålegget som en endring er tapt.
    ut.push(0);
    // Med en endringsordre eller et varsel etter en annen bestemmelse er det uklart om hele kravposten er tapt: Se `hull`.
    const annen = godtatt.some((x) => x !== '32.2');
    if (endringsordre || annen || ikkeGodtatt.length > 0) {
      ut.push(beloepForSent);
      if (!annen) ut.push(beloepITide);
    }
  } else {
    // Modellen 3 og 5: Kravposten er begrenset, og beløpet er det byggherren oppgir.
    ut.push(beloepForSent);
  }
  // Modellen 4 («verken svaret eller kravposten er avklart») mot modellen 5, når det ulike ikke betyr noe for beløpet
  // som gjelder: Se `hull`.
  if (ulikMerknad || iTide === UAVKLART || forSent === UAVKLART) ut.push(null);
  return [...new Set(ut)];
}

interface Postresultat {
  svar: PostSvar;
  avklart: (number | null)[];
}

function lesPost(v: Versjon, p: Kravpost, s: Utsagnene): Postresultat {
  const innsigelser: Exclude<PostSvar['innsigelser'], string> = {};
  const spoersmaal: Varsel[] = [];
  let spoersmaalUklart = false;
  const svar: Varselsvar[] = [];
  for (const w of byggerPaa(v, p)) {
    const a = varselsvar(w, p.id, s);
    svar.push(a);
    const spoer = spoerOm(a, p.id, v, s);
    if (spoer === U) spoersmaalUklart = true;
    else if (spoer) spoersmaal.push(w);
    // Tabellen 34.4: En merknad er ikke en innsigelse.
    if (punktet(w) === '34.4') continue;
    if (a.tilstand === 'ulike svar') innsigelser[w] = { status: UAVKLART, datoer: UAVKLART };
    else if (a.tilstand === 'åpen' || a.tilstand === 'godtatt') innsigelser[w] = { status: a.tilstand, datoer: a.datoer };
  }
  const iTide = enighet(v, p, 'beloep', s);
  const forSent = enighet(v, p, 'hvisForSent', s);
  const avklart = avklartkandidater(svar, iTide, forSent, s.endringsordre);
  return {
    svar: {
      innsigelser,
      spoersmaal: spoersmaalUklart ? U : spoersmaal.sort(),
      // Modellen 6: Enigheten om beløpet vises også når en innsigelse er åpen.
      enigeHvisITide: iTide,
      avklart: avklart.length === 1 ? avklart[0] : U,
    },
    avklart,
  };
}

/** Modellen 6: Bare det som er avklart, regnes med. Gir alle lesningene samme tillegg, er summen ikke uklar. */
function summer(poster: Postresultat[]): number | Ukjent {
  let sum = 0;
  for (const p of poster) {
    const foerste = p.avklart[0] ?? 0;
    for (const k of p.avklart) if ((k ?? 0) !== foerste) return U;
    sum += foerste;
  }
  return sum;
}

export function les(forloep: Forloep): Svar {
  const s = samle(forloep);
  const kandidater = kravkandidater(s);
  if (kandidater.length === 1) {
    const krav = kandidater[0];
    if (krav === null || krav === UAVKLART) return { krav, poster: {}, sum: 0, endringsordre: s.endringsordre };
    const poster: Record<string, PostSvar> = {};
    const resultater: Postresultat[] = [];
    for (const p of krav.poster) {
      const r = lesPost(krav, p, s);
      resultater.push(r);
      poster[p.id] = r.svar;
    }
    return { krav: krav.id, poster, sum: summer(resultater), endringsordre: s.endringsordre };
  }
  let sum: number | Ukjent | undefined;
  for (const k of kandidater) {
    const denne = k === null || k === UAVKLART ? 0 : summer(k.poster.map((p) => lesPost(k, p, s)));
    if (sum === undefined) sum = denne;
    else if (sum !== denne) sum = U;
  }
  return { krav: U, poster: {}, sum: sum ?? 0, endringsordre: s.endringsordre };
}

export const hull: Leser['hull'] = [
  // Steder med `U`
  {
    setning: 'U: «Er den siste versjonen trukket, er det ikke noe krav» (3) mot «Har en part sagt to ulike ting om det samme spørsmålet, vises begge» (4).',
    forloep: 'Dag 1: TE krever K1 (100) og trekker K1. Det samme gjelder når TE krever K1 og trekker påberopelsen dag 1, uten å påberope på nytt den dagen.',
    lesninger: ['Trekket viser til versjonen og kommer etter den: ikke noe krav.', 'Trekk er ikke nevnt i rekkefølgen for samme dato: det er ikke avklart om det er et krav.'],
  },
  {
    setning: 'U: «Er den siste versjonen trukket, er det ikke noe krav» (3), når det er to siste versjoner.',
    forloep: 'Dag 1: TE krever K1 (100) og K2 (120). Dag 3: TE trekker K2.',
    lesninger: ['K1 står igjen og gjelder.', 'En siste versjon er trukket: ikke noe krav.', 'De to versjonene er fortsatt sagt samme dag: ikke avklart.'],
  },
  {
    setning: 'U: «Har en part sagt to ulike ting om det samme spørsmålet» (4), når de to versjonene er like.',
    forloep: 'Dag 1: TE krever K1 (post 1: 100, varsel A) og K2 med det samme innholdet. Dag 3: BH svarer 100 på K1.',
    lesninger: ['Ikke ulike ting: ett av kravene gjelder, men teksten sier ikke hvilket, og svaret på K1 gjelder kanskje ikke K2.', 'To versjoner samme dag er ikke avklart.'],
  },
  {
    setning: 'U: «Å godta noe er å godta det den andre hadde sagt da» (4), når det ikke er noe å godta.',
    forloep: 'Dag 1: TE krever K1 (100). Dag 3: TE godtar avslaget på forholdet. BH har ikke avslått det, eller avslår det først dag 5.',
    lesninger: ['Godtakelsen gjelder ingenting: K1 står.', 'Kravene er trukket fordi TE har sagt det.'],
  },
  {
    setning: 'U: «Det er null når hele kravposten er tapt etter tabellen» (3) mot «Retten til å påberope pålegget som en endring er tapt. En endringsordre som er gitt, står uansett» (32.2).',
    forloep: 'Dag 0: varsel A. Dag 1: TE krever K1 (100, 32.2:A). Dag 2: BH sier at 32.2:A kom for sent, svarer 80 (30 hvis for sent) og gir endringsordre. Dag 3: TE godtar innsigelsen og beløpet. Det samme gjelder uten endringsordre når kravposten også bygger på 34.1.2:A, som ingen har innvendt noe mot.',
    lesninger: ['Kravposten er tapt: 0.', 'Den er bare begrenset, og BH oppgir beløpet: 30.', 'Endringsordren eller det andre varselet bærer kravet: 80.'],
  },
  {
    setning: 'U: «verken svaret eller kravposten er avklart» (4) mot «At varselet mangler eller kom for sent, er da en merknad og ikke en innsigelse» (34.4) og «En kravpost er avklart når …» (5).',
    forloep: 'Dag 0: varsel A. Dag 1: TE krever K1 (100, 34.4:A). Dag 2: BH sier både «i tide» og «for sent» om 34.4:A, og svarer 100.',
    lesninger: ['To ulike ting er sagt om varselet: kravposten er ikke avklart.', 'Ingen innsigelse er åpen, og partene er enige: avklart til 100.'],
  },
  {
    setning: 'U: «verken svaret eller kravposten er avklart» (4) mot «gjelder det beløpet hvis …» (5), når de to beløpene gjelder tilfellet som ikke er aktuelt.',
    forloep: 'Dag 0: varsel A. Dag 1: TE krever K1 (100, 34.1.2:A). Dag 2: BH sier at varselet kom for sent, og svarer både 70 og 80. Dag 3: TE godtar innsigelsen. Omvendt: to beløp «hvis for sent» samme dag, uten en innsigelse, og enighet om beløpet hvis i tide.',
    lesninger: ['Kravposten er ikke avklart, fordi BH har sagt to ulike ting om et av spørsmålene.', 'Beløpet som gjelder etter punkt 5, er avklart (0 her), og de to andre beløpene betyr ikke noe.'],
  },
  {
    setning: 'U: «lagt varselet til en kravpost fra før» (7).',
    forloep: 'Dag 0: varsel A og B. Dag 1: K1 har post 1 (34.1.2:A). Dag 2: BH sier «i tide» om 34.1.2:B, uten poster. Dag 3: K2 er uten post 1. Dag 4: K3 har post 1 (34.1.2:B). Det samme gjelder når den forrige versjonen er to versjoner fra samme dag, og bare den ene har varselet på posten.',
    lesninger: ['Post 1 er fra før: løsningen spør om 34.1.2:B.', 'Post 1 er en ny post i K3, og svaret gjelder også nye: løsningen spør ikke.'],
  },
  // Steder der en lesning er valgt
  {
    setning: 'Valgt: «Viser de ikke til et varsel etter en bestemmelse som krever det, er den versjonen av kravet selv varselet» (2).',
    forloep: 'Dag 0: varsel A. Dag 1: K1 har en post etter 34.1.3 som bare viser til 34.1.2:A.',
    lesninger: ['Valgt: K1 er også varselet etter 34.1.3, og posten bygger på 34.1.2:A og 34.1.3:K1.', 'Posten viser til et varsel, så K1 er ikke et varsel.'],
  },
  {
    setning: 'Valgt: «Hver versjon er et nytt varsel, uten at noen viser til det» (33.6.1) og «Byggherren kan da ikke gjøre gjeldende at dagene kom for sent etter 33.6.1. Løsningen viser regelen, men sperrer ikke» (33.6.2).',
    forloep: 'Dag 0: varsel A. Dag 1: K1 har 20 dager (33.4:A og 33.6.2:A). Dag 2: BH sier at 33.6.1:K1 kom for sent.',
    lesninger: ['Valgt: Løsningen spør om 33.6.1:K1, og innsigelsen er åpen.', 'Løsningen spør ikke, eller innsigelsen teller ikke, fordi BH ikke kan gjøre den gjeldende.'],
  },
  {
    setning: 'Valgt: «Retten til å påberope pålegget som en endring er tapt» (32.2), uten en endringsordre og uten andre varsler.',
    forloep: 'Dag 0: varsel A. Dag 1: K1 (100, 32.2:A). Dag 2: BH sier for sent. Dag 3: TE godtar innsigelsen.',
    lesninger: ['Valgt: Hele kravposten er tapt: avklart til 0.', 'Tabellen sier ikke at kravposten er tapt, så BH må oppgi et beløp: ikke avklart.'],
  },
  {
    setning: 'Valgt: «Partene er enige når totalentreprenøren har godtatt byggherrens siste svar» (5) og «Endrer den andre svaret, må det godtas på nytt» (4).',
    forloep: 'Dag 1: K1 (100). Dag 2: BH svarer 80. Dag 3: TE godtar. Dag 4: BH svarer 80 igjen.',
    lesninger: ['Valgt: Svaret er ikke endret: enige om 80.', 'Det siste svaret er brevet fra dag 4, og det er ikke godtatt.'],
  },
  {
    setning: 'Valgt: «Partene er enige når totalentreprenøren har godtatt byggherrens siste svar» (5), når TE godtar et eldre brev med samme beløp.',
    forloep: 'Dag 1: K1 (100). Dag 2: BH svarer 80 (S1). Dag 3: 90 (S2). Dag 4: 80 (S3). Dag 5: TE godtar S1.',
    lesninger: ['Valgt: Beløpet TE godtar, er det BH sier da: enige om 80.', 'S1 er ikke det siste svaret: ikke enige.'],
  },
  {
    setning: 'Valgt: «Endrer den andre svaret, må det godtas på nytt» (4), når BH har sagt to ulike ting imellom.',
    forloep: 'Dag 2: BH sier at 34.1.2:A kom for sent. Dag 3: TE godtar innsigelsen. Dag 4: BH sier både «i tide» og «for sent». Dag 5: BH sier for sent.',
    lesninger: ['Valgt: Svaret ble endret dag 4: innsigelsen er åpen.', 'Innsigelsen er gjentatt hver gang: den er fortsatt godtatt.'],
  },
  {
    setning: 'Valgt: «Har en part sagt to ulike ting om det samme spørsmålet, … verken svaret eller kravposten er avklart» (4), når TE godtar det ene.',
    forloep: 'Dag 1: K1 (100). Dag 2: BH svarer 70 (S1) og 80 (S2). Dag 3: TE godtar S2.',
    lesninger: ['Valgt: Fortsatt ikke avklart, for TE kan ikke endre det BH har sagt.', 'Partene er enige om 80.'],
  },
  {
    setning: 'Valgt: «Alle datoene en innsigelse er sagt, vises» (8).',
    forloep: 'Dag 2: BH sier for sent. Dag 4: i tide. Dag 6: for sent.',
    lesninger: ['Valgt: 2 og 6.', 'Bare 6, fordi innsigelsen fra dag 2 er gitt opp.'],
  },
  {
    setning: 'Valgt: «Når svaret er det som er krevd» (5), for beløpet hvis varselet kom for sent.',
    forloep: 'Dag 0: varsel A. Dag 1: K1 (100, 34.1.3:A). Dag 2: BH sier for sent, og svarer 100 og 100 hvis for sent. Dag 3: TE godtar innsigelsen.',
    lesninger: ['Valgt: Avklart til 100 uten at TE godtar beløpet.', 'Regelen gjelder bare beløpet hvis varselet kom i tide.'],
  },
  {
    setning: 'Valgt: «Det er null når hele kravposten er tapt etter tabellen» (3), når BH likevel oppgir et beløp.',
    forloep: 'Dag 0: varsel A. Dag 1: K1 (100, 34.1.2:A). Dag 2: BH sier for sent, og svarer 80 og 30 hvis for sent. Dag 3: TE godtar innsigelsen og beløpet.',
    lesninger: ['Valgt: 0.', '30, fordi partene er enige om det.'],
  },
  {
    setning: 'Valgt: «etter svaret» (7), når begge deler skjer samme dag.',
    forloep: 'Dag 2: BH sier i tide om 34.1.2:A, og TE retter datoen for A, påberoper på nytt eller legger A til en post fra før.',
    lesninger: ['Valgt: Ikke etter svaret: løsningen spør ikke.', 'Svaret gjelder bare varselet, ikke det TE gjorde den dagen: løsningen spør.'],
  },
  {
    setning: 'Valgt: «lagt varselet til en kravpost fra før» (7), når koblingen har vært der før, eller kravet har vært trukket imellom.',
    forloep: 'Dag 1: K1 har post 1 med A. Dag 2: BH sier i tide om A. Dag 3: K2 har post 1 med B. Dag 4: K3 har post 1 med A.',
    lesninger: ['Valgt: A er lagt til i K3: løsningen spør.', 'BH har alt svart om A for post 1: løsningen spør ikke.'],
  },
  {
    setning: 'Valgt: «En kravpost er avklart når ingen innsigelse … er åpen» (5) mot «Løsningen spør … når svaret mangler» (7).',
    forloep: 'Dag 0: varsel A. Dag 1: K1 (100, 34.1.2:A). Dag 2: BH svarer 100, uten å si noe om varselet.',
    lesninger: ['Valgt: Avklart til 100, og løsningen spør om varselet.', 'Ikke avklart før BH har svart om varselet.'],
  },
  {
    setning: 'Valgt: «Det siste en part selv har sagt om et spørsmål, gjelder» (4), for et krav etter at påberopelsen er trukket.',
    forloep: 'Dag 1: K1. Dag 2: TE trekker påberopelsen. Dag 3: K2, uten å påberope på nytt.',
    lesninger: ['Valgt: K2 gjelder.', 'Uten en ny påberopelse er det ikke noe krav.'],
  },
  {
    setning: 'Valgt: «En endringsordre som er gitt, står uansett hva partene ellers sier» (32.2) mot «Samme dato» (4).',
    forloep: 'Dag 2: BH avslår forholdet og gir endringsordre.',
    lesninger: ['Valgt: Endringsordren står.', 'BH har sagt to ulike ting: ikke avklart.'],
  },
];
