/** Leser A: reglene i `vedtaket.md` (utkast 9) skrevet som kode, og stedene der teksten ikke gir ett svar. */
import { U, UAVKLART } from './format.ts';
import type { Dag, Forloep, Kravpost, Leser, PostSvar, Punkt, Svar, Utsagn, Varsel } from './format.ts';

type Si<H extends Utsagn['hva']> = Extract<Utsagn, { hva: H }>;
type Datert<H extends Utsagn['hva']> = Si<H> & { dag: Dag; brev: string };

/** Det som er sagt om ett spørsmål på én dag. Flere verdier er «to ulike ting om det samme spørsmålet». */
interface Dagsvar<T> {
  dag: Dag;
  verdier: T[];
}

interface Saken {
  kravene: Datert<'krever'>[];
  trekk: Datert<'trekker kravet'>[];
  godtarBeloep: Datert<'godtar beløpet'>[];
  godtarInnsigelse: Datert<'godtar innsigelsen'>[];
  rettet: { brev: string; dag: Dag }[];
  trukketPaaberopelse: Dag[];
  paaNytt: Dag[];
  godtattAvslag: Dag[];
  motInnsigelsen: Datert<'innsigelsen kom for sent'>[];
  omVarsel: Datert<'om varselet'>[];
  svar: Datert<'svarer på beløpet'>[];
  avslag: Dag[];
  ordre: Dag[];
}

/** Punkt 4: Det siste en part har sagt, avgjøres av datoen. Når brevet ble lagt til, leses ikke (punkt 6). */
function samle(forloep: Forloep): Saken {
  const s: Saken = {
    kravene: [], trekk: [], godtarBeloep: [], godtarInnsigelse: [], rettet: [], trukketPaaberopelse: [], paaNytt: [],
    godtattAvslag: [], motInnsigelsen: [], omVarsel: [], svar: [], avslag: [], ordre: [],
  };
  for (const b of forloep.brev) {
    const dag = b.dag;
    const brev = b.id;
    for (const u of b.utsagn) {
      // Punkt 1 og 4: Bare avsenderen selv kan si det, så et utsagn fra feil part leses ikke.
      if (b.fra === 'TE') {
        switch (u.hva) {
          case 'krever': s.kravene.push({ ...u, dag, brev }); break;
          case 'trekker kravet': s.trekk.push({ ...u, dag, brev }); break;
          case 'godtar beløpet': s.godtarBeloep.push({ ...u, dag, brev }); break;
          case 'godtar innsigelsen': s.godtarInnsigelse.push({ ...u, dag, brev }); break;
          case 'retter datoen': s.rettet.push({ brev: u.brev, dag }); break;
          case 'trekker påberopelsen': s.trukketPaaberopelse.push(dag); break;
          case 'påberoper på nytt': s.paaNytt.push(dag); break;
          case 'godtar avslaget på forholdet': s.godtattAvslag.push(dag); break;
          case 'innsigelsen kom for sent': s.motInnsigelsen.push({ ...u, dag, brev }); break;
        }
      } else {
        switch (u.hva) {
          case 'om varselet': s.omVarsel.push({ ...u, dag, brev }); break;
          case 'svarer på beløpet': s.svar.push({ ...u, dag, brev }); break;
          case 'avslår forholdet': s.avslag.push(dag); break;
          case 'gir endringsordre': s.ordre.push(dag); break;
        }
      }
    }
  }
  return s;
}

function leggTil<T>(rekke: Dagsvar<T>[], dag: Dag, verdi: T): void {
  let i = rekke.length;
  while (i > 0 && rekke[i - 1].dag > dag) i--;
  if (i > 0 && rekke[i - 1].dag === dag) {
    if (!rekke[i - 1].verdier.includes(verdi)) rekke[i - 1].verdier.push(verdi);
  } else rekke.splice(i, 0, { dag, verdier: [verdi] });
}

const punktI = (v: Varsel): Punkt => v.slice(0, v.indexOf(':')) as Punkt;
const brevI = (v: Varsel): string => v.slice(v.indexOf(':') + 1);

/** Varslene kravposten bygger på i en versjon. */
function varslene(post: Kravpost, versjon: string): Varsel[] {
  const ut: Varsel[] = [];
  let harPunktet = false;
  // Punkt 2: Totalentreprenøren sier i hver versjon hvilke varsler kravposten bygger på.
  if (post.varsler) {
    for (const v of post.varsler) {
      if (!ut.includes(v)) ut.push(v);
      if (punktI(v) === post.punkt) harPunktet = true;
    }
  }
  // Punkt 2: Uten et varsel etter bestemmelsen som krever det, er versjonen selv varselet.
  if (!harPunktet) ut.push(`${post.punkt}:${versjon}`);
  // Raden 33.6.1: Hver versjon av et krav på dager er et nytt varsel, uten at noen viser til det.
  if (post.punkt === '33.4' || post.punkt === '33.6.1' || post.punkt === '33.6.2') {
    const v: Varsel = `33.6.1:${versjon}`;
    if (!ut.includes(v)) ut.push(v);
  }
  return ut;
}

/** Punkt 3: Er den versjonen av kravet trukket? */
function erTrukket(s: Saken, krav: Datert<'krever'>): boolean {
  for (const t of s.trekk) if (t.versjon === krav.versjon && t.dag >= krav.dag) return true;
  // Formatet: Kravene er trukket med påberopelsen. Er forholdet påberopt på nytt samme dag, kom trekket først.
  for (const d of s.trukketPaaberopelse) if (d > krav.dag || (d === krav.dag && !s.paaNytt.includes(d))) return true;
  // Formatet: Kravene er trukket når avslaget er godtatt. Punkt 4, samme dato: En godtakelse er gitt sist.
  for (const d of s.godtattAvslag) if (d >= krav.dag) return true;
  return false;
}

function likeKrav(a: Kravpost[], b: Kravpost[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((p) => {
    const q = b.find((x) => x.id === p.id);
    if (!q || q.beloep !== p.beloep || q.punkt !== p.punkt) return false;
    const pv = p.varsler ?? [];
    const qv = q.varsler ?? [];
    return pv.length === qv.length && pv.every((v) => qv.includes(v));
  });
}

type Sier = Si<'om varselet'>['sier'];

/** `kanskje`: Godtatt etter én lesning, og ikke etter en annen. */
type Status = 'ingen' | 'åpen' | 'godtatt' | 'uavklart' | 'kanskje';

/** Punkt 4: Svarene om ett varsel for én kravpost. Uten kravposter gjelder svaret alle som bygger på varselet. */
function svareneOm(s: Saken, varsel: Varsel, post: string): Dagsvar<Sier>[] {
  const ut: Dagsvar<Sier>[] = [];
  for (const o of s.omVarsel) {
    if (o.varsel === varsel && (!o.poster || o.poster.includes(post))) leggTil(ut, o.dag, o.sier);
  }
  return ut;
}

/** Punkt 4: Godtar en part det den andre hadde sagt den dagen, og er det ikke endret siden? */
function godtakelse<T>(rekke: Dagsvar<T>[], verdi: T, dag: Dag): 'ja' | 'kanskje' | 'nei' {
  let da: Dagsvar<T> | undefined;
  let senere = false;
  for (const r of rekke) {
    if (r.dag <= dag) da = r;
    else {
      senere = true;
      if (r.verdier.length !== 1 || r.verdier[0] !== verdi) return 'nei';
    }
  }
  if (!da || !da.verdier.includes(verdi)) return 'nei';
  if (da.verdier.length === 1) return 'ja';
  return senere ? 'kanskje' : 'nei';
}

function statusEtter(s: Saken, varsel: Varsel, rekke: Dagsvar<Sier>[]): Status {
  if (rekke.length === 0) return 'ingen';
  const siste = rekke[rekke.length - 1];
  // Punkt 4, samme dato: To ulike svar samme dag gjør at svaret ikke er avklart.
  if (siste.verdier.length > 1) return 'uavklart';
  // Punkt 5: Innsigelsen er åpen til byggherren sier at varselet kom i tide …
  if (siste.verdier[0] === 'i tide') return 'ingen';
  // … eller totalentreprenøren sier at de godtar innsigelsen.
  let sikker = -Infinity;
  let kanskje = false;
  for (const g of s.godtarInnsigelse) {
    if (g.varsel !== varsel) continue;
    const svar = godtakelse(rekke, siste.verdier[0], g.dag);
    if (svar === 'ja') sikker = Math.max(sikker, g.dag);
    else if (svar === 'kanskje') kanskje = true;
  }
  if (sikker === -Infinity) return kanskje ? 'kanskje' : 'åpen';
  // Punkt 8 mot punkt 4 og 5: At innsigelsen kom for sent, er sagt etter at den ble godtatt (HULL).
  for (const m of s.motInnsigelsen) if (m.varsel === varsel && m.dag > sikker) return 'kanskje';
  return 'godtatt';
}

/** Er «for sent» og «ikke varslet» samme svar? Teksten sier det ikke, så begge lesningene regnes ut (HULL). */
function status(s: Saken, varsel: Varsel, rekke: Dagsvar<Sier>[]): { vis: Status | typeof U; avgjoer: Status } {
  const ulike = statusEtter(s, varsel, rekke);
  let harMangler = false;
  let harForSent = false;
  for (const r of rekke) {
    if (r.verdier.includes('ikke varslet')) harMangler = true;
    if (r.verdier.includes('for sent')) harForSent = true;
  }
  if (!harMangler || !harForSent) return { vis: ulike, avgjoer: ulike };
  const slaatt: Dagsvar<Sier>[] = [];
  for (const r of rekke) for (const v of r.verdier) leggTil(slaatt, r.dag, v === 'ikke varslet' ? 'for sent' : v);
  const like = statusEtter(s, varsel, slaatt);
  if (like === ulike) return { vis: like, avgjoer: like };
  const kanVaereGodtatt = like === 'godtatt' || like === 'kanskje' || ulike === 'godtatt' || ulike === 'kanskje';
  return { vis: U, avgjoer: kanVaereGodtatt ? 'kanskje' : 'åpen' };
}

/** Punkt 7: Er varselet lagt til kravposten etter svaret, i en senere versjon enn den første med kravposten? */
function lagtTilEtter(s: Saken, varsel: Varsel, post: string, svarDag: Dag): 'ja' | 'nei' | 'kanskje' {
  const rekke: Dagsvar<boolean>[] = [];
  for (const k of s.kravene) {
    for (const p of k.poster) if (p.id === post) leggTil(rekke, k.dag, varslene(p, k.versjon).includes(varsel));
  }
  let ut: 'nei' | 'kanskje' = 'nei';
  for (let i = 1; i < rekke.length; i++) {
    if (rekke[i].dag <= svarDag) continue; // Punkt 4, samme dato: Svaret er gitt etter det det svarer på.
    const foer = rekke[i - 1].verdier;
    const naa = rekke[i].verdier;
    if (!foer.includes(true) && !naa.includes(false)) return 'ja';
    if (foer.includes(false) && naa.includes(true)) ut = 'kanskje';
  }
  return ut;
}

/** Punkt 7: Spør løsningen byggherren om varselet for kravposten? */
function spoer(s: Saken, varsel: Varsel, post: string, rekke: Dagsvar<Sier>[]): 'ja' | 'nei' | 'kanskje' {
  if (rekke.length === 0) return 'ja'; // Svaret mangler for kravposten.
  const siste = rekke[rekke.length - 1];
  for (const d of s.paaNytt) if (d > siste.dag) return 'ja'; // Påberopt forholdet på nytt etter svaret.
  const brev = brevI(varsel);
  for (const r of s.rettet) if (r.brev === brev && r.dag > siste.dag) return 'ja'; // Rettet datoen etter svaret.
  const lagt = lagtTilEtter(s, varsel, post, siste.dag);
  if (lagt !== 'nei') return lagt;
  // To ulike svar samme dag: Teksten sier ikke om svaret da «mangler» (HULL).
  return siste.verdier.length > 1 ? 'kanskje' : 'nei';
}

/** `null`: Partene er ikke enige. */
type Enighet = { beloep: number; sikker: boolean } | null | typeof UAVKLART;

/** Punkt 5: Er partene enige om svaret på et av de to spørsmålene om beløpet? */
function enige(s: Saken, versjon: string, post: Kravpost, felt: 'beloep' | 'hvisForSent'): Enighet {
  // Punkt 3: Svaret gjelder den siste versjonen, og en ny versjon må besvares på nytt.
  // Punkt 4: Et brev som ikke nevner spørsmålet, endrer ikke svaret.
  const rekke: Dagsvar<number>[] = [];
  for (const b of s.svar) {
    const v = b.versjon === versjon ? b[felt]?.[post.id] : undefined;
    if (v !== undefined) leggTil(rekke, b.dag, v);
  }
  if (rekke.length === 0) return null;
  const siste = rekke[rekke.length - 1];
  if (siste.verdier.length > 1) return UAVKLART; // Punkt 4, samme dato.
  const beloep = siste.verdier[0];
  if (beloep === post.beloep) return { beloep, sikker: true }; // Svaret er det som er krevd.
  let kanskje = false;
  for (const g of s.godtarBeloep) {
    if (g.poster && !g.poster.includes(post.id)) continue;
    for (const b of s.svar) {
      if (b.brev !== g.svar || b.versjon !== versjon || b.dag > g.dag || b[felt]?.[post.id] !== beloep) continue;
      const svar = godtakelse(rekke, beloep, g.dag);
      if (svar === 'ja') return { beloep, sikker: true };
      if (svar === 'kanskje') kanskje = true;
    }
  }
  return kanskje ? { beloep, sikker: false } : null;
}

/** Tabellen, siste kolonne: Følgen er at hele kravet er tapt. I de andre radene er det begrenset, eller uten følge (34.4). */
const taptEtter = (p: Punkt): boolean => p === '32.2' || p === '33.4' || p === '33.6.2' || p === '34.1.2';

/** `sum`: Det kravposten legger til summen. Er det bare uklart om 0 er avklart, er summen 0 uansett. */
interface Regnet {
  svar: PostSvar;
  sum: number | typeof U;
}

function regnPost(s: Saken, versjon: string, post: Kravpost, ordre: Svar['endringsordre']): Regnet {
  const varsler = varslene(post, versjon);
  const innsigelser: Exclude<PostSvar['innsigelser'], string> = {};
  const spoersmaal: Varsel[] = [];
  let spoersmaalUklart = false;
  let blokkert = false;
  let tvil = false;
  const godtatt: Varsel[] = [];

  for (const v of varsler) {
    const rekke = svareneOm(s, v, post.id);
    const sp = spoer(s, v, post.id, rekke);
    if (sp === 'ja') spoersmaal.push(v);
    else if (sp === 'kanskje') spoersmaalUklart = true;
    if (rekke.length === 0) continue;

    // Raden 34.4: Et for sent eller manglende varsel er en merknad og ikke en innsigelse.
    if (punktI(v) === '34.4') {
      // Punkt 4, samme dato, mot raden 34.4: Hindrer to ulike merknader at kravposten er avklart? (HULL)
      if (rekke[rekke.length - 1].verdier.length > 1) tvil = true;
      continue;
    }

    const { vis, avgjoer } = status(s, v, rekke);
    if (vis === 'ingen') continue;
    if (vis === 'uavklart') innsigelser[v] = { status: UAVKLART, datoer: UAVKLART };
    else {
      // Punkt 8: Alle datoene en innsigelse er sagt, vises.
      const datoer: Dag[] = [];
      for (const r of rekke) if (r.verdier.some((x) => x !== 'i tide')) datoer.push(r.dag);
      innsigelser[v] = { status: vis === 'kanskje' ? U : vis, datoer };
    }
    if (avgjoer === 'godtatt') godtatt.push(v);
    else if (avgjoer === 'kanskje') {
      godtatt.push(v);
      tvil = true;
    } else blokkert = true;
  }

  const iTide = enige(s, versjon, post, 'beloep');
  const forSent = enige(s, versjon, post, 'hvisForSent');

  // Punkt 5: Avklart når ingen innsigelse er åpen og partene er enige om beløpet som gjelder.
  let beloep: number | null = null;
  let ukjentBeloep = false;
  if (!blokkert) {
    let gjelder: Enighet;
    if (godtatt.length === 0) {
      gjelder = iTide; // Uten en innsigelse gjelder beløpet hvis varselet kom i tide.
      if (forSent === UAVKLART) tvil = true; // Punkt 4, samme dato, om et beløp som ikke gjelder (HULL).
    } else {
      // Punkt 5: Med flere varsler etter samme bestemmelse er kravposten tapt når innsigelsen mot alle er godtatt.
      let tapt = false;
      let tapt322 = false;
      for (const g of godtatt) {
        const p = punktI(g);
        if (!taptEtter(p) || !varsler.every((v) => punktI(v) !== p || godtatt.includes(v))) continue;
        if (p === '32.2' && ordre !== false) tapt322 = true;
        else tapt = true;
      }
      if (tapt) gjelder = { beloep: 0, sikker: true }; // Punkt 3 og 5: Null etter tabellen.
      else if (tapt322) {
        // Raden 32.2: Endringsordren står. Teksten sier ikke om kravposten da er tapt (HULL).
        gjelder = null;
        ukjentBeloep = true;
      } else gjelder = forSent; // Punkt 3: Bare begrenset. Da oppgir byggherren beløpet.
      if (iTide === UAVKLART) tvil = true;
    }
    if (gjelder !== null && gjelder !== UAVKLART) {
      beloep = gjelder.beloep;
      if (!gjelder.sikker) tvil = true;
    }
  }

  let avklart: PostSvar['avklart'] = beloep;
  let sum: number | typeof U = beloep ?? 0;
  if (ukjentBeloep) {
    avklart = U;
    sum = U;
  } else if (beloep !== null && tvil) {
    avklart = U;
    if (beloep !== 0) sum = U;
  }

  return {
    svar: {
      innsigelser,
      spoersmaal: spoersmaalUklart ? U : spoersmaal.sort(),
      enigeHvisITide: iTide === null || iTide === UAVKLART ? iTide : iTide.sikker ? iTide.beloep : U,
      avklart,
    },
    sum,
  };
}

function regnKrav(s: Saken, krav: Datert<'krever'>, ordre: Svar['endringsordre']): Pick<Svar, 'poster' | 'sum'> {
  const poster: Svar['poster'] = {};
  let sum: Svar['sum'] = 0;
  for (const p of krav.poster) {
    const r = regnPost(s, krav.versjon, p, ordre);
    poster[p.id] = r.svar;
    // Punkt 6: Bare kravposter som er avklart, regnes med i summen.
    sum = sum === U || r.sum === U ? U : sum + r.sum;
  }
  return { poster, sum };
}

/** Raden 32.2: En endringsordre som er gitt, står uansett hva som blir sagt senere. */
function endringsordre(s: Saken): Svar['endringsordre'] {
  if (s.ordre.length === 0) return false;
  // Avslag og endringsordre samme dag: Punkt 4 sier «ikke avklart», og raden 32.2 at ordren står (HULL).
  return s.ordre.some((d) => !s.avslag.includes(d)) ? true : U;
}

export function les(forloep: Forloep): Svar {
  const s = samle(forloep);
  const ordre = endringsordre(s);
  let sisteDag = -Infinity;
  for (const k of s.kravene) if (k.dag > sisteDag) sisteDag = k.dag;
  const siste = s.kravene.filter((k) => k.dag === sisteDag);
  // Punkt 3: Er den siste versjonen trukket, er det ikke noe krav.
  const staar = siste.filter((k) => !erTrukket(s, k));
  if (staar.length === 0) return { krav: null, poster: {}, sum: 0, endringsordre: ordre };
  if (siste.length === 1) return { krav: siste[0].versjon, ...regnKrav(s, siste[0], ordre), endringsordre: ordre };

  // Punkt 4, samme dato: To ulike versjoner samme dag. Da er det ikke avklart hvilken som gjelder.
  if (staar.length === siste.length && siste.some((k) => !likeKrav(k.poster, siste[0].poster))) {
    return { krav: UAVKLART, poster: {}, sum: 0, endringsordre: ordre };
  }
  // To like versjoner samme dag, eller to der bare den ene er trukket (HULL).
  const nullUansett = staar.every((k) => regnKrav(s, k, ordre).sum === 0);
  return { krav: U, poster: {}, sum: nullUansett ? 0 : U, endringsordre: ordre };
}

export const hull: Leser['hull'] = [
  // Der `les` skriver `U`.
  {
    setning: 'Har en part sagt to ulike ting om det samme spørsmålet, vises begge (punkt 4). Sier byggherren at varselet mangler eller kom for sent, er det en innsigelse (punkt 3).',
    forloep: 'Varsel A dag 1, K1 med P1 på 100 etter 34.1.2:A dag 2. Byggherren sier dag 5 både «for sent» og «ikke varslet» om 34.1.2:A.',
    lesninger: ['Begge sier nei på «kom varselet i tide?», så det er én åpen innsigelse.', 'Det er to ulike ting om det samme spørsmålet, så svaret er ikke avklart, heller ikke etter en godtakelse.'],
  },
  {
    setning: 'Endrer den andre svaret, må det godtas på nytt (punkt 4).',
    forloep: 'Byggherren sier «for sent» om 34.1.2:A dag 3, totalentreprenøren godtar innsigelsen dag 4, og byggherren sier «ikke varslet» dag 5.',
    lesninger: ['Svaret er endret, så innsigelsen er åpen igjen.', 'Innsigelsen er den samme, så den er fortsatt godtatt.'],
  },
  {
    setning: 'Totalentreprenøren kan si at svaret eller innsigelsen selv kom for sent. Det vises, og innsigelsen er fortsatt åpen (punkt 8).',
    forloep: 'Byggherren sier «for sent» dag 3, totalentreprenøren godtar innsigelsen dag 4 og sier dag 5 at innsigelsen kom for sent.',
    lesninger: ['Det siste totalentreprenøren har sagt gjelder, så innsigelsen er åpen igjen.', 'Innsigelsen ble lukket da den ble godtatt, og det som er sagt etterpå, vises bare.'],
  },
  {
    setning: 'Løsningen spør byggherren om et varsel når svaret mangler for en kravpost (punkt 7), mot «verken svaret eller kravposten er avklart» (punkt 4).',
    forloep: 'Byggherren sier dag 5 både «for sent» og «i tide» om 34.1.2:A.',
    lesninger: ['Svaret er gitt, om enn dobbelt, så løsningen spør ikke.', 'Et svar som ikke er avklart, mangler, så løsningen spør.'],
  },
  {
    setning: 'Har en part sagt to ulike ting om det samme spørsmålet, … er verken svaret eller kravposten avklart (punkt 4), mot når en kravpost er avklart (punkt 5).',
    forloep: 'K1 med P1 på 100 etter 34.1.2:A. Byggherren godtar 100 og oppgir dag 5 både 20 og 30 for det tilfellet at varselet kom for sent. Det er ingen innsigelse. Eller: Beløpet hvis varselet kom i tide er sagt som 50 og 60 samme dag, og innsigelsen er godtatt, så kravposten er tapt.',
    lesninger: ['Kravposten er ikke avklart, fordi ett av svarene om den ikke er det.', 'Kravposten er avklart, fordi de ulike beløpene gjelder et spørsmål som ikke har betydning nå.'],
  },
  {
    setning: 'At varselet mangler eller kom for sent, er da en merknad og ikke en innsigelse (34.4), mot regelen om samme dato i punkt 4.',
    forloep: 'P1 på 100 etter 34.4:A. Byggherren godtar 100 og sier dag 5 både «for sent» og «i tide» om 34.4:A.',
    lesninger: ['Kravposten er avklart til 100, fordi merknaden ikke har noen følge.', 'Kravposten er ikke avklart, fordi byggherren har sagt to ulike ting om varselet.'],
  },
  {
    setning: 'Å godta noe er å godta det den andre hadde sagt da. Endrer den andre svaret, må det godtas på nytt (punkt 4).',
    forloep: 'K1 med P1 på 100. Byggherren svarer dag 3 både 50 (S1) og 60 (S2), totalentreprenøren godtar S1 dag 4, og byggherren svarer 50 dag 5. Det samme gjelder «for sent» og «i tide» samme dag, en godtakelse av innsigelsen og så «for sent» alene.',
    lesninger: ['Svaret er endret fra uavklart til 50, så det må godtas på nytt.', 'Totalentreprenøren har godtatt 50, og byggherren står ved det, så partene er enige.'],
  },
  {
    setning: 'Retten til å påberope pålegget som en endring er tapt. En endringsordre som er gitt, står uansett hva som blir sagt senere (32.2).',
    forloep: 'P1 på 100 etter 32.2:A. Byggherren sier «for sent» dag 3, totalentreprenøren godtar innsigelsen dag 4, og byggherren gir endringsordre dag 5. Byggherren har svart 80, og det er godtatt.',
    lesninger: ['Kravposten er tapt, og beløpet er 0.', 'Endringen står med ordren, så kravposten er ikke tapt, og beløpet er 80 eller det byggherren oppgir hvis varselet kom for sent.'],
  },
  {
    setning: 'En endringsordre som er gitt, står uansett hva som blir sagt senere (32.2), mot regelen om samme dato i punkt 4.',
    forloep: 'Byggherren avslår forholdet og gir endringsordre samme dag, i to brev.',
    lesninger: ['Ordren står, fordi den gjør det uansett hvilket brev som kom først.', 'Byggherren har sagt to ulike ting om det samme, så det er ikke avklart.'],
  },
  {
    setning: 'Er den siste versjonen trukket, er det ikke noe krav (punkt 3), når to versjoner har samme dato.',
    forloep: 'K1 på 100 dag 5, K2 på 80 dag 5, og K2 trukket dag 6.',
    lesninger: ['K2 var den siste, så det er ikke noe krav.', 'K1 er det eneste som ikke er trukket, så K1 gjelder.', 'Det er ikke avklart hvilken versjon som var den siste.'],
  },
  {
    setning: 'Har en part sagt to ulike ting om det samme spørsmålet, vises begge (punkt 4), når tingene er like.',
    forloep: 'K1 og K2 dag 5, begge med P1 på 100 etter 34.1.2:A.',
    lesninger: ['Kravene er like, så ett av dem gjelder, men teksten sier ikke hvilket byggherren skal svare på.', 'Det er to versjoner, så det er ikke avklart hvilken som gjelder.'],
  },
  {
    setning: 'Den spør også når totalentreprenøren etter svaret har lagt varselet til en kravpost fra før (punkt 7), når to versjoner har samme dato.',
    forloep: 'Byggherren sier «i tide» om 34.1.2:B dag 2. K1 (P1 bygger på A og B) og K2 (P1 bygger på A) dag 3, og K3 (P1 bygger på A og B) dag 4.',
    lesninger: ['K2 var den siste før K3, så varselet er lagt til, og løsningen spør.', 'K1 var den siste før K3, så varselet er ikke lagt til, og løsningen spør ikke.'],
  },
  // Der `les` har valgt en lesning.
  {
    setning: 'Alle datoene en innsigelse er sagt, vises (punkt 8).',
    forloep: 'Byggherren sier «for sent» dag 3, «i tide» dag 4 og «for sent» dag 5 om det samme varselet.',
    lesninger: ['Valgt: Dag 3 og 5, fordi innsigelsen mot varselet er sagt begge dagene.', 'Bare dag 5, fordi innsigelsen fra dag 3 er gitt opp.'],
  },
  {
    setning: 'Et svar regnes som gitt etter det det svarer på (punkt 4), mot «etter svaret» i punkt 7.',
    forloep: 'Byggherren sier «for sent» om 34.1.2:A dag 5. Totalentreprenøren retter datoen for A dag 5, eller påberoper forholdet på nytt eller legger A til en kravpost fra før samme dag.',
    lesninger: ['Valgt: Svaret er gitt sist, så løsningen spør ikke.', 'Svaret gjaldt varselet og ikke rettingen, så rekkefølgen er ukjent.'],
  },
  {
    setning: 'Løsningen spør byggherren om et varsel når svaret mangler for en kravpost (punkt 7), for raden 34.4.',
    forloep: 'K1 med P1 på 100 etter 34.4:A dag 2. Byggherren har ikke svart.',
    lesninger: ['Valgt: Løsningen spør, fordi 34.4 er et varsel i tabellen.', 'Løsningen spør ikke, fordi det ikke er noen innsigelse å tape.'],
  },
  {
    setning: 'Byggherren kan da ikke gjøre gjeldende at dagene kom for sent etter 33.6.1. Løsningen viser regelen, men sperrer ikke (33.6.2).',
    forloep: 'K1 med F1 på 10 dager etter 33.4:A og 33.6.2:B. Byggherren sier «for sent» om 33.6.1:K1.',
    lesninger: ['Valgt: Løsningen spør om 33.6.1:K1, og innsigelsen er åpen og hindrer at kravposten er avklart.', 'Løsningen spør ikke om 33.6.1:K1, og innsigelsen har ingen virkning.'],
  },
  {
    setning: 'En kravpost er avklart når ingen innsigelse mot varslene den bygger på, er åpen (punkt 5).',
    forloep: 'F1 på 10 dager etter 33.4:A. Byggherren sier «for sent» om 33.4:A og 33.6.1:K1, og totalentreprenøren godtar bare innsigelsen mot 33.4:A.',
    lesninger: ['Valgt: Ikke avklart, fordi innsigelsen etter 33.6.1 er åpen.', 'Avklart til 0, fordi kravet er tapt etter 33.4 uansett hva som skjer med den andre innsigelsen.'],
  },
  {
    setning: 'Viser de ikke til et varsel etter en bestemmelse som krever det, er den versjonen av kravet selv varselet (punkt 2), mot «svaret følger varselet til nye versjoner» (punkt 3).',
    forloep: 'K1 dag 1 og K2 dag 4 med P1 på 100 etter 34.1.2, begge uten å vise til et varsel. Byggherren sier «for sent» om 34.1.2:K1 dag 3.',
    lesninger: ['Valgt: K2 er et nytt varsel. Innsigelsen mot K1 gjelder ikke P1 lenger, og løsningen spør om 34.1.2:K2.', 'K1 er fortsatt varselet for P1, så innsigelsen følger med.'],
  },
  {
    setning: 'Å godta noe er å godta det den andre hadde sagt da (punkt 4), mot «også nye» i samme punkt.',
    forloep: 'Byggherren sier «for sent» om 34.1.2:A dag 3 uten å nevne kravposter, og totalentreprenøren godtar innsigelsen dag 4. K2 dag 5 har en ny kravpost P2 som bygger på A.',
    lesninger: ['Valgt: Innsigelsen er godtatt også for P2, fordi svaret gjaldt nye kravposter da det ble godtatt.', 'Innsigelsen er åpen for P2, fordi kravposten ikke fantes da.'],
  },
  {
    setning: 'Den spør også når totalentreprenøren etter svaret har … rettet datoen for varselet (punkt 7).',
    forloep: 'Byggherren sier «for sent» dag 3, totalentreprenøren godtar innsigelsen dag 4 og retter datoen for varselet dag 5.',
    lesninger: ['Valgt: Løsningen spør, og innsigelsen er fortsatt godtatt.', 'Rettingen endrer det totalentreprenøren har godtatt, så innsigelsen er åpen igjen.', 'Innsigelsen er godtatt, så løsningen spør ikke.'],
  },
  {
    setning: 'Partene er enige når totalentreprenøren har godtatt byggherrens siste svar (punkt 5), mot «endrer den andre svaret, må det godtas på nytt» (punkt 4).',
    forloep: 'K1 med P1 på 100. Byggherren svarer 50 i S1 dag 3, totalentreprenøren godtar S1 dag 4, og byggherren gjentar 50 i S2 dag 5.',
    lesninger: ['Valgt: Partene er enige om 50, fordi svaret ikke er endret.', 'Partene er ikke enige, fordi S2 er det siste svaret og ikke er godtatt.'],
  },
  {
    setning: 'Den spør også når totalentreprenøren etter svaret har lagt varselet til en kravpost fra før (punkt 7), etter et trekk.',
    forloep: 'K1 dag 1 med P1 etter 34.1.2:A, trukket dag 2. Byggherren sier «i tide» om 34.1.2:B dag 3. K2 dag 4 har P1 etter 34.1.2:B.',
    lesninger: ['Valgt: P1 er en kravpost fra før, så løsningen spør.', 'K1 er trukket, så P1 er ny, og løsningen spør ikke.'],
  },
  {
    setning: 'Har en part sagt to ulike ting om det samme spørsmålet, vises begge (punkt 4), når et krav og et trekk har samme dato.',
    forloep: 'K1 på 100 dag 5, og K1 eller påberopelsen trukket dag 5.',
    lesninger: ['Valgt: Trekket forutsetter kravet og kom etter det, så det er ikke noe krav.', 'Det er ikke avklart om kravet gjelder.'],
  },
  {
    setning: 'En godtakelse regnes som gitt sist (punkt 4), når avslaget er godtatt og forholdet påberopt på nytt samme dag.',
    forloep: 'Avslag dag 2. Dag 5 godtar totalentreprenøren avslaget, påberoper forholdet på nytt og krever 100 i K2.',
    lesninger: ['Valgt: Godtakelsen er gitt sist, så K2 er trukket.', 'K2 hører til den nye påberopelsen, som etter et trekk, så K2 gjelder.'],
  },
];
