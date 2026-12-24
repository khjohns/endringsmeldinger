import { U, UAVKLART } from './format.ts';
import type { Dag, KravSvar, Leser, Oppgjoer, PostSvar, Svar, Uavklart, Ukjent, Utsagn, Varsel } from './format.ts';

type Paaberopelse = Extract<Utsagn, { hva: 'påberoper' }>;
type Krav = Extract<Utsagn, { hva: 'krever' }>;
type Godtakelse = Extract<Utsagn, { hva: 'godtar' }>;
type BhSvar = Extract<Utsagn, { hva: 'svarer' }>;
/** Påberopelsen er gitt opp fra og med `dag` (punkt 5). */
interface Oppgitt { dag: Dag; id: string; trukket: boolean }
/** Hvilken påberopelse et krav hører til. `ingen` og `alle` er de to lesningene når ingen var sendt. */
type Tilhoerer = Paaberopelse | 'ingen' | 'alle';
type Holder = 'ja' | 'nei' | Ukjent;
type Varselstilstand = 'mangler' | 'i tide' | 'åpen' | 'godtatt' | Uavklart | Ukjent;

/** Tabellen: radene der hele kravet er tapt. */
const HELT_TAPT = ['33.4', '33.6.2', '34.1.2'];

const bestemmelse = (v: Varsel) => v.slice(0, v.indexOf(':'));
const varselbrev = (v: Varsel) => v.slice(v.indexOf(':') + 1);
const noekkel = (v: Varsel[]) => [...new Set(v)].sort().join('|');
const erForm = (s: BhSvar['svar']) => typeof s === 'string';
const sisteDag = (l: { dag: Dag }[]) => l.reduce((m, x) => Math.max(m, x.dag), -Infinity);
const siste = <T extends { dag: Dag }>(l: T[]): T[] => { const d = sisteDag(l); return l.filter((x) => x.dag === d); };
const verdier = (l: BhSvar[]) => [...new Set(l.map((x) => x.svar))];

/** Punkt 3: svaret godtakelsen gjelder. Flere bare når byggherren sa ulike ting samme dag. */
const godtattSvar = (svar: BhSvar[], g: Godtakelse) =>
  siste(svar.filter((s) => s.dag <= g.dag && (g.svaret === undefined || s.brev === g.svaret)));

/** Punkt 3: godtakelsen gjelder så lenge byggherren ikke har sagt noe annet etter svaret. */
function holder(svar: BhSvar[], g: Godtakelse): Holder {
  const a = godtattSvar(svar, g);
  if (a.length === 0) return 'nei';
  const v = verdier(a);
  const senere = verdier(svar.filter((s) => s.dag > a[0].dag));
  if (v.length === 1) return senere.every((s) => s === v[0]) ? 'ja' : 'nei';
  if (senere.length === 0) return U;
  return senere.length === 1 && v.includes(senere[0]) ? U : 'nei';
}
const beste = (h: Holder[]): Holder => (h.includes('ja') ? 'ja' : h.includes(U) ? U : 'nei');

function kombinasjoner<T>(valg: T[][]): T[][] {
  return valg.reduce<T[][]>((acc, v) => acc.flatMap((a) => v.map((x) => [...a, x])), [[]]);
}

function flett(a: any, b: any): any {
  if (JSON.stringify(a) === JSON.stringify(b)) return a;
  const objekt = (x: any) => x !== null && typeof x === 'object' && !Array.isArray(x);
  if (!objekt(a) || !objekt(b)) return U;
  const na = Object.keys(a), nb = Object.keys(b);
  if (na.length !== nb.length || na.some((k) => !(k in b))) {
    if (!('versjon' in a) && !('krevd' in a)) {
      const ut: any = {};
      for (const k of new Set([...na, ...nb])) ut[k] = k in a && k in b ? flett(a[k], b[k]) : U;
      return ut;
    }
    return U;
  }
  return Object.fromEntries(na.map((k) => [k, flett(a[k], b[k])]));
}

export function les(utsagn: Utsagn[]): Svar {
  // Punkt 6: endringsordren er det som gjelder, uansett dato.
  if (utsagn.some((u) => u.hva === 'gir endringsordre')) return { endringsordre: true, forholdet: null, vederlag: null, frist: null };

  const paaberopelser = utsagn.filter((u) => u.hva === 'påberoper');
  const krav = utsagn.filter((u) => u.hva === 'krever');
  const godtakelser = utsagn.filter((u) => u.hva === 'godtar');
  const svar = utsagn.filter((u) => u.hva === 'svarer');
  const rettelser = utsagn.filter((u) => u.hva === 'retter datoen');
  const trekk = utsagn.filter((u) => u.hva === 'trekker');
  const trukket = new Set(trekk.map((t) => t.versjon));
  const paaberopt = new Map(paaberopelser.map((p) => [p.versjon, p]));

  const svarOmForholdet = (id: string) => svar.filter((s) => 'forholdet' in s.om && s.om.forholdet === id);

  // Punkt 4: den siste påberopelsen gjelder.
  const gjeldende = siste(paaberopelser);

  function forholdet(): Svar['forholdet'] {
    if (gjeldende.length === 0) return 'ikke påberopt';
    if (gjeldende.every((p) => trukket.has(p.versjon))) return 'trukket';
    if (gjeldende.length > 1) return UAVKLART; // punkt 4: to versjoner samme dag
    const id = gjeldende[0].versjon;
    const alle = svarOmForholdet(id);
    const naa = verdier(siste(alle)); // punkt 2
    if (naa.length === 0) return 'venter på svar';
    if (naa.length > 1) return UAVKLART; // punkt 2: to ulike ting samme dag
    if (naa[0] === 'ja') return 'godkjent';
    if (naa[0] === 'frafaller') return 'frafalt';
    const h = beste(godtakelser.filter((g) => 'forholdet' in g.om && g.om.forholdet === id).map((g) => holder(alle, g))); // punkt 3
    return h === 'ja' ? 'enige om avslaget' : h === U ? U : 'avslått';
  }

  // Punkt 5: når påberopelsen er gitt opp. Hvert innslag har de mulige lesningene.
  const oppgittValg: (Oppgitt | null)[][] = [];
  let tekstenSierDetIkke = false;
  for (const t of trekk) if (paaberopt.has(t.versjon)) oppgittValg.push([{ dag: t.dag, id: t.versjon, trukket: true }]);
  for (const g of godtakelser) {
    if (!('forholdet' in g.om)) continue;
    const alle = svarOmForholdet(g.om.forholdet);
    const a = godtattSvar(alle, g);
    const v = verdier(a);
    if (!v.includes('nei')) continue;
    // Punkt 3: hadde byggherren alt sagt noe annet, er avslaget ikke godtatt.
    if (alle.some((s) => s.dag > a[0].dag && s.dag <= g.dag && s.svar !== 'nei')) continue;
    // Punkt 5, «Hvilken påberopelse»: den brevet nevner, ellers den siste sendt før den dagen.
    let ider = g.oppgir !== undefined ? [g.oppgir] : siste(paaberopelser.filter((p) => p.dag < g.dag)).map((p) => p.versjon);
    const valg: (Oppgitt | null)[] = [];
    if (ider.length === 0) { tekstenSierDetIkke = true; valg.push(null); ider = [g.om.forholdet]; }
    for (const id of ider) if (paaberopt.has(id)) valg.push({ dag: g.dag, id, trukket: false });
    if (v.length > 1) valg.push(null); // punkt 2: avslag og godkjenning samme dag
    if (valg.length > 0) oppgittValg.push(valg);
  }
  const oppgittLesninger = kombinasjoner(oppgittValg).map((l) => l.filter((x) => x !== null));

  // Punkt 5: den oppgitte påberopelsen og alle før den.
  const rammer = (o: Oppgitt, p: Paaberopelse) => o.id === p.versjon || p.dag < paaberopt.get(o.id)!.dag;

  /** Punkt 12: påberopt på nytt etter punkt 5, etter dagen for svaret. */
  const paaberoptPaaNytt = (etter: Dag, oppgitt: Oppgitt[]) => paaberopelser.some((p) =>
    p.dag > etter && siste(paaberopelser.filter((q) => q.dag < p.dag)).some((q) => oppgitt.some((o) => o.dag <= p.dag && rammer(o, q))));

  /** Dagene påberopelsen var trukket og ikke påberopt på nytt. */
  function iOpphold(dag: Dag, oppgitt: Oppgitt[]): boolean {
    return oppgitt.some((o) => {
      if (!o.trukket || dag <= o.dag) return false;
      return siste(paaberopelser.filter((p) => p.dag <= dag)).every((p) => p.dag <= o.dag && rammer(o, p));
    });
  }

  function svarOmVarsel(post: string, v: Varsel): BhSvar[] {
    // Punkt 9: nevner byggherren ingen kravpost, gjelder det alle.
    return svar.filter((s) => 'varsel' in s.om && s.om.varsel === v && (s.om.post === undefined || s.om.post === post));
  }

  function varselstilstand(post: string, v: Varsel, strøket: Dag): { t: Varselstilstand; dag: Dag; godtattEtter: boolean } {
    const alle = svarOmVarsel(post, v);
    const naa = siste(alle);
    const dag = sisteDag(alle);
    const nv = verdier(naa);
    if (nv.length === 0) return { t: 'mangler', dag, godtattEtter: false };
    if (nv.length > 1) return { t: UAVKLART, dag, godtattEtter: false }; // punkt 2
    if (nv[0] !== 'nei') return { t: 'i tide', dag, godtattEtter: false }; // punkt 10: gitt opp
    const generelle = alle.filter((s) => (s.om as { post?: string }).post === undefined);
    let samlet: Holder = 'nei';
    let godtattEtter = false;
    for (const g of godtakelser) {
      if (!('varsel' in g.om) || g.om.varsel !== v) continue;
      if (g.om.post !== undefined && g.om.post !== post) continue;
      let h = holder(alle, g);
      if (g.om.post === undefined) {
        // Godtakelsen nevner ingen kravpost: gjelder den bare svaret uten kravpost, eller også svaret om denne?
        const a = godtattSvar(generelle, g);
        const h2: Holder = a.length === 0 ? 'nei'
          : verdier(a).length > 1 ? U
          : alle.some((s) => s.dag > a[0].dag && s.svar !== a[0].svar) ? 'nei' : 'ja';
        if (h !== h2) h = U;
      }
      if (h !== 'nei' && sisteDag(godtattSvar(alle, g)) > strøket) godtattEtter = true;
      samlet = beste([samlet, h]);
    }
    return { t: samlet === 'ja' ? 'godtatt' : samlet === U ? U : 'åpen', dag, godtattEtter };
  }

  /** Punkt 12: lot totalentreprenøren kravposten bygge på et varsel den ikke bygde på sist, etter svaret? */
  function nyttForKravposten(k: Krav, post: string, v: Varsel, etter: Dag): Holder {
    const versjoner = krav.filter((x) => x.spor === k.spor);
    const bygger = (x: Krav) => x.poster.some((p) => p.id === post && p.varsler.includes(v));
    const har = (x: Krav) => x.poster.some((p) => p.id === post);
    return beste(versjoner.filter((x) => x.dag > etter && bygger(x)).map((x): Holder => {
      const tidligere = versjoner.filter((y) => y.dag < x.dag);
      const forrige = siste(tidligere);
      if (forrige.length > 0 && forrige.every(har)) return forrige.every(bygger) ? 'nei' : forrige.some(bygger) ? U : 'ja';
      const sistMedPosten = siste(tidligere.filter(har));
      return sistMedPosten.length > 0 && !sistMedPosten.some(bygger) ? 'ja' : U;
    }));
  }

  function lesKrav(k: Krav, hoerer: Tilhoerer, oppgitt: Oppgitt[], utenOpphold: boolean): KravSvar {
    // Punkt 5: kravet og svarene på det er strøket til og med den dagen.
    const strøket = sisteDag(oppgitt.filter((o) => k.dag <= o.dag && hoerer !== 'ingen' && (hoerer === 'alle' || rammer(o, hoerer))));
    const krevd = strøket === -Infinity;
    const poster: Record<string, PostSvar | Ukjent> = {};
    let summer = new Set<number>([0]);
    let sikre = 0;

    for (const post of k.poster) {
      const svarene = svar.filter((s) => 'versjon' in s.om && s.om.versjon === k.versjon && s.om.post === post.id
        && s.dag > strøket && !(utenOpphold && iOpphold(s.dag, oppgitt)));
      const mine = godtakelser.filter((g) => 'versjon' in g.om && g.om.versjon === k.versjon && g.om.post === post.id);

      /** Punkt 9 og 10: oppgjøret når nøyaktig disse innsigelsene står. En oppgjørsform gjelder uansett. */
      const om = (sett: string) => svarene.filter((s) => erForm(s.svar) || noekkel((s.om as { forutsetter?: Varsel[] }).forutsetter ?? []) === sett);
      const enige = (sett: string): { v: Oppgjoer | null | Uavklart | Ukjent; godtatt: Holder } => {
        const alle = om(sett);
        const naa = verdier(siste(alle));
        if (naa.length === 0) return { v: null, godtatt: 'nei' };
        const godtatt = beste(mine.map((g): Holder => {
          const f = (g.om as { forutsetter?: Varsel[] }).forutsetter;
          const kandidater = f === undefined ? svarene.filter((s) => erForm(s.svar)) : om(noekkel(f));
          const a = godtattSvar(kandidater, g).filter((s) => alle.includes(s));
          if (a.length === 0) return 'nei';
          const v = verdier(a);
          const senere = verdier(alle.filter((s) => s.dag > a[0].dag));
          if (v.length > 1) return senere.length === 0 || (senere.length === 1 && v.includes(senere[0])) ? U : 'nei';
          return senere.every((s) => s === v[0]) ? 'ja' : 'nei';
        }));
        if (naa.length > 1) return { v: UAVKLART, godtatt }; // punkt 2
        const s = naa[0] as Oppgjoer;
        if ((krevd && s === post.krevd) || godtatt === 'ja') return { v: s, godtatt }; // punkt 10, andre strekpunkt
        return { v: godtatt === U ? U : null, godtatt };
      };

      const varsler = [...new Set(post.varsler)].sort();
      const tilstand = varsler.map((v) => ({ v, ...varselstilstand(post.id, v, strøket) }));

      // Punkt 5: et strøket krav står bare for kravpostene der et senere svar er godtatt.
      let staar: Holder = 'ja';
      if (!krevd) {
        const settene = new Set(['', ...svarene.map((s) => noekkel((s.om as { forutsetter?: Varsel[] }).forutsetter ?? []))]);
        staar = beste([...settene].map((s) => enige(s).godtatt));
        if (staar === 'nei' && tilstand.some((t) => t.godtattEtter)) staar = U;
        if (staar === 'nei') continue;
      }

      // Tabellen, 34.4: en merknad og ikke en innsigelse.
      const innsigelser: Record<Varsel, 'åpen' | 'godtatt' | Uavklart | Ukjent> = {};
      for (const { v, t } of tilstand) if (bestemmelse(v) !== '34.4' && t !== 'mangler' && t !== 'i tide') innsigelser[v] = t;

      // Punkt 12.
      let spoer: Varsel[] | Ukjent = [];
      let usikker = false;
      for (const { v, t, dag } of tilstand) {
        const nytt = t === 'mangler' ? 'ja' : nyttForKravposten(k, post.id, v, dag);
        if (t === 'mangler' || t === UAVKLART || nytt === 'ja'
          || rettelser.some((r) => r.varselbrev === varselbrev(v) && r.dag > dag)
          || paaberoptPaaNytt(dag, oppgitt)) spoer.push(v);
        else if (nytt === U) usikker = true;
      }
      if (usikker) spoer = U;

      // Punkt 10. Flere verdier betyr at teksten ikke gir svaret.
      const mulige = new Set<Oppgjoer | null>();
      const navn = Object.keys(innsigelser);
      for (const valg of kombinasjoner(navn.map((v) => (innsigelser[v] === U ? ['åpen', 'godtatt'] : [innsigelser[v] as string])))) {
        const godtatt = navn.filter((_, i) => valg[i] === 'godtatt');
        const alleGodtatt = (b: string) => { const l = varsler.filter((v) => bestemmelse(v) === b); return l.length > 0 && l.every((v) => godtatt.includes(v)); };
        const oppgjoer = new Set<Oppgjoer | null>();
        if (godtatt.length === navn.length) { // første strekpunkt: ingen er åpen
          const e = enige(noekkel(godtatt)).v;
          if (e === U) { oppgjoer.add(null); for (const s of verdier(siste(om(noekkel(godtatt))))) oppgjoer.add(s as Oppgjoer); }
          else oppgjoer.add(e === UAVKLART ? null : e);
        } else oppgjoer.add(null);
        if (HELT_TAPT.some(alleGodtatt)) { oppgjoer.delete(null); oppgjoer.add(0); } // tredje strekpunkt
        else if (alleGodtatt('32.2')) oppgjoer.add(0); // tabellen sier ikke om hele kravposten er tapt
        for (const o of oppgjoer) mulige.add(o);
      }
      const bidrag = new Set([...mulige].map((m) => (typeof m === 'number' ? m : 0)));
      if (staar === U) bidrag.add(0); else sikre++;
      summer = new Set([...summer].flatMap((s) => [...bidrag].map((b) => s + b)));

      poster[post.id] = staar === U ? U : {
        krevd, innsigelser, spoer,
        enigeHvisITide: enige('').v,
        avklart: mulige.size === 1 ? [...mulige][0] : U,
      };
    }
    if (!krevd && sikre === 0) return Object.keys(poster).length === 0 ? null : U;
    return { versjon: k.versjon, poster, sum: summer.size === 1 ? [...summer][0] : U }; // punkt 11
  }

  function spor(navn: 'vederlag' | 'frist'): KravSvar {
    const sisteKrav = siste(krav.filter((k) => k.spor === navn)); // punkt 4
    if (sisteKrav.length === 0 || sisteKrav.every((k) => trukket.has(k.versjon))) return null; // punkt 4
    // Punkt 5: er påberopelsen trukket, er det ikke noe å svare på.
    if (gjeldende.length > 0 && gjeldende.every((p) => trukket.has(p.versjon))) return null;

    const resultater = sisteKrav.map((k): KravSvar => {
      if (trukket.has(k.versjon)) return null;
      // Punkt 5: kravet hører til den siste påberopelsen som var sendt da, eller den brevet nevner.
      const nevnt = k.under === undefined ? undefined : paaberopt.get(k.under);
      const da = nevnt ? [nevnt] : siste(paaberopelser.filter((p) => p.dag <= k.dag));
      const hoerer: Tilhoerer[] = da.length > 0 ? da : ['ingen', 'alle'];
      const opphold = oppgittLesninger.some((o) => svar.some((s) => 'versjon' in s.om && s.om.versjon === k.versjon && iOpphold(s.dag, o)));
      const alle = hoerer.flatMap((h) => oppgittLesninger.flatMap((o) => (opphold ? [false, true] : [false]).map((u) => lesKrav(k, h, o, u))));
      if (alle.length === 1) return alle[0];
      const flettet = alle.reduce((a, b) => flett(a, b));
      const ulike = alle.some((x) => JSON.stringify(x) !== JSON.stringify(alle[0]));
      return !ulike || opphold || da.length === 0 || tekstenSierDetIkke ? flettet : UAVKLART;
    });
    if (resultater.length === 1) {
      const delvisTrukket = gjeldende.length > 1 && gjeldende.some((p) => trukket.has(p.versjon));
      return delvisTrukket && resultater[0] !== null ? UAVKLART : resultater[0];
    }
    return resultater.every((r) => r === null) ? null : UAVKLART; // punkt 4: to versjoner samme dag
  }

  return { endringsordre: false, forholdet: forholdet(), vederlag: spor('vederlag'), frist: spor('frist') };
}

export const hull: Leser['hull'] = [
  { setning: 'Punkt 10: «Er hele kravposten tapt etter tabellen, er den avklart til null når innsigelsen er godtatt.»',
    forloep: 'K1 100 000 (34.1.2:A). BH dag 10: for sent, og 30 000 hvis innsigelsen står. TE godtar begge dag 12.',
    lesninger: ['Avklart til 0 (tredje strekpunkt).', 'Avklart til 30 000 (første og andre strekpunkt). Det samme gjelder en avtalt oppgjørsform, som «gjelder uansett».', 'Skrevet: U.'] },
  { setning: 'Punkt 10 og tabellen, 32.2: «Retten til å påberope pålegget som en endring er tapt.»',
    forloep: 'K1 100 000 (32.2:A). BH dag 10: for sent. TE godtar innsigelsen dag 12.',
    lesninger: ['Hele kravposten er tapt og avklart til 0.', 'Bare endringsgrunnlaget er tapt, og kravposten er ikke avklart.', 'Skrevet: U.'] },
  { setning: 'Punkt 12: «latt kravposten bygge på et varsel den ikke bygde på sist»',
    forloep: 'BH dag 10: 34.1.2:A kom i tide. K1 dag 15 er det første kravet, eller K2 dag 15 har en ny kravpost P2, og den bygger på 34.1.2:A.',
    lesninger: ['Kravposten bygde ikke på varselet sist, så løsningen spør.', 'Det finnes ikke noe «sist» for en ny kravpost, og svaret gjelder «også nye» (punkt 9), så løsningen spør ikke.', 'Skrevet: U.'] },
  { setning: 'Punkt 12: «den ikke bygde på sist»',
    forloep: 'K1 dag 1 har P1 (34.1.2:A), BH svarer dag 5, K2 dag 8 har ikke P1, K3 dag 12 har P1 (34.1.2:A).',
    lesninger: ['«Sist» er forrige versjon: spør.', '«Sist» er sist kravposten fantes: spør ikke.', 'Skrevet: U.'] },
  { setning: 'Punkt 5: «for de kravpostene der de godtar et svar byggherren har gitt etter den dagen»',
    forloep: 'K1 dag 1, avslaget godtatt dag 20. BH dag 25: 34.1.2:A kom for sent. TE godtar innsigelsen dag 26, og ingen har godtatt et oppgjør.',
    lesninger: ['Svaret på varselet er et svar om kravposten (punkt 9), og kravposten står.', 'Bare et svar på kravet teller, og det er ikke noe krav.', 'Skrevet: U.'] },
  { setning: 'Punkt 5: «Nevner det ingen, er det den siste som var sendt før den dagen.»',
    forloep: 'P1, K1 og avslaget er sendt dag 5. TE godtar avslaget dag 5 uten å nevne påberopelsen.',
    lesninger: ['Ingen påberopelse var sendt før dag 5, og K1 står.', 'P1 er gitt opp, og K1 er strøket.', 'Skrevet: U.'] },
  { setning: 'Punkt 5: «Et krav hører til den siste påberopelsen som var sendt da, og strykes sammen med den.»',
    forloep: 'K1 dag 1, P1 dag 5, P1 er gitt opp dag 10 (avslaget godtatt), eller P1 er trukket dag 10 og P2 sendt dag 12.',
    lesninger: ['K1 hører ikke til noen påberopelse og står.', 'Alle krav til og med dag 10 er strøket.', 'Skrevet: U.'] },
  { setning: 'Punkt 5: «Er påberopelsen trukket, er det ikke noe å svare på før forholdet er påberopt på nytt.»',
    forloep: 'P1 dag 1, K1 dag 2, P1 trukket dag 10. BH svarer 50 000 på K1 dag 12, TE godtar dag 13, P2 dag 15.',
    lesninger: ['Svaret er gitt etter den dagen og godtatt, og kravposten står fra dag 15.', 'Svaret ble gitt da det ikke var noe å svare på, og teller ikke.', 'Skrevet: U.'] },
  { setning: 'Punkt 3: «Totalentreprenøren godtar ett bestemt svar.»',
    forloep: 'BH dag 10: 34.1.2:A kom for sent for P1. TE dag 12 godtar at 34.1.2:A kom for sent, uten å nevne en kravpost.',
    lesninger: ['Innsigelsen for P1 er godtatt.', 'Godtakelsen gjelder et svar uten kravpost, og det finnes ikke. Innsigelsen er åpen.', 'Skrevet: U.'] },
  { setning: 'Punkt 2 og 3: «er det det siste byggherren hadde sagt da»',
    forloep: 'BH sier 60 000 og 80 000 dag 10. TE godtar dag 12 uten å si hvilket. BH gjentar 80 000 dag 14.',
    lesninger: ['80 000 er godtatt.', 'Ikke noe bestemt svar er godtatt.', 'Skrevet: U.'] },
  { setning: 'Punkt 5: «til og med den dagen» og «før forholdet er påberopt på nytt»',
    forloep: 'P1 trukket dag 10, K2 sendt dag 12, P2 sendt dag 15.',
    lesninger: ['Valgt: ikke noe krav til dag 15, og K2 står fra da.', 'K2 hører til P1 og må sendes på nytt etter P2.'] },
  { setning: 'Punkt 5: «den siste påberopelsen som var sendt da»',
    forloep: 'P1 dag 1. P2 og K1 dag 10, og kravet nevner ingen påberopelse. P1 trekkes dag 10.',
    lesninger: ['Valgt: samme dag er med, og K1 hører til P2.', 'K1 hører til P1 og er strøket.'] },
  { setning: 'Punkt 3 og 5: «Når totalentreprenøren … godtar avslaget på forholdet»',
    forloep: 'BH avslår dag 10 (brev B1) og godkjenner dag 15. TE godtar B1 dag 20.',
    lesninger: ['Valgt: godtakelsen har aldri virket, og kravene står.', 'Avslaget er godtatt, og kravene er strøket til og med dag 20.'] },
  { setning: 'Punkt 5 og 9: «svarene på dem» og «også når kravet eller påberopelsen er trukket»',
    forloep: 'BH dag 10: 34.1.2:A kom for sent. TE godtar avslaget dag 20 og sender K2 (34.1.2:A) dag 25.',
    lesninger: ['Valgt: innsigelsen er et svar på varselet og følger med.', 'Innsigelsen er strøket. Punkt 9 nevner bare trekk, ikke at avslaget er godtatt.'] },
  { setning: 'Punkt 2 og 9: «Nevner byggherren ingen kravpost, gjelder det alle»',
    forloep: 'BH dag 10: 34.1.2:A kom for sent, og for P1 kom det i tide.',
    lesninger: ['Valgt: to ulike ting om P1 samme dag, ikke avklart.', 'Svaret som nevner P1, er et unntak og gjelder for P1.'] },
  { setning: 'Punkt 10: «En kravpost er avklart når ingen innsigelse er åpen»',
    forloep: 'P1 (34.1.2:A og 34.1.3:B). Innsigelsen mot 34.1.2:A er godtatt, og den mot 34.1.3:B er åpen.',
    lesninger: ['Valgt: hele kravposten er tapt og avklart til 0.', 'Ikke avklart så lenge en innsigelse er åpen.'] },
  { setning: 'Punkt 10 og 12: «Løsningen spør byggherren om et varsel når svaret mangler»',
    forloep: 'K1 100 000 (34.1.2:A). BH svarer 100 000 dag 10 og sier ikke noe om varselet.',
    lesninger: ['Valgt: ingen innsigelse er åpen, så kravposten er avklart til 100 000, og løsningen spør likevel.', 'Ikke avklart før svaret på varselet er gitt.'] },
  { setning: 'Punkt 4 og 5: «for de kravpostene der de godtar et svar»',
    forloep: 'K1 dag 1, K2 dag 5, avslaget godtatt dag 20. BH svarer på K1 dag 25, og TE godtar dag 26.',
    lesninger: ['Valgt: K2 er siste versjon, og det er ikke noe krav.', 'Kravposten i K1 står fordi svaret er godtatt.'] },
];
