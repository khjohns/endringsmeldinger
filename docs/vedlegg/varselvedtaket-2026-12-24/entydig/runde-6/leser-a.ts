/** Leser A, runde 6: reglene i `vedtaket.md` skrevet som kode. Der to lesninger er mulige, kjøres saken med begge, og feltene som blir ulike, får `U`. */
import { U, UAVKLART } from './format.ts';
import type { Dag, KravSvar, Kravpost, Leser, Oppgjoer, PostSvar, Svar, Utsagn, Varsel } from './format.ts';

type Med<H> = Extract<Utsagn, { hva: H }>;
type Paaberopelse = Med<'påberoper'>;
type Krav = Med<'krever'>;
interface Avtale { versjon: string; post: string; forutsetter?: string }
interface OppgjoerSvar { versjon: string; post: string; forutsetter: string; verdi: Oppgjoer; dag: Dag; brev: string }
interface OppgjoerGodtatt extends Avtale { dag: Dag; svaret?: string }
interface VarselSvar { varsel: Varsel; post?: string; svar: 'ja' | 'nei'; dag: Dag; brev: string }
interface VarselGodtatt { varsel: Varsel; post?: string; dag: Dag; svaret?: string }
interface ForholdSvar { id: string; svar: string; dag: Dag; brev: string }
/** Punkt 5: dagen kravene er strøket til og med, og påberopelsene brevet gjelder. */
interface Strykning { dag: Dag; gjelder: string[]; avslag?: ForholdSvar }

type Tvil = 'framtidig' | 'felles forhold' | 'godkjent samme dag' | 'svar samme dag' | 'uten forutsetning' | 'innsigelse uten kravpost'
  | 'ny versjon etter punkt 5' | 'forrige versjon' | 'to strøkne versjoner' | 'dager når trukket' | 'dager når 32.2 er godtatt';

const noekkel = (v: Varsel[]) => [...new Set(v)].sort().join('|');
const bestemmelse = (v: Varsel) => v.slice(0, v.indexOf(':'));
const brevet = (v: Varsel) => v.slice(v.indexOf(':') + 1);
/** Tabellen: følgen er at hele kravet er tapt. */
const TAPT = new Set(['33.4', '33.6.2', '34.1.2']);

function sisteDag<T extends { dag: Dag }>(liste: T[]): T[] {
  let dag = -Infinity;
  for (const s of liste) if (s.dag > dag) dag = s.dag;
  return liste.filter((s) => s.dag === dag);
}

function tolk(alle: Utsagn[], valgt: Tvil | null, brukt: Set<Tvil>): Svar {
  /** `false` er hovedlesningen, `true` den andre. */
  const annen = (t: Tvil) => { brukt.add(t); return valgt === t; };

  // Punkt 6
  if (alle.some((u) => u.hva === 'gir endringsordre')) return { endringsordre: true, forholdet: null, vederlag: null, frist: null };

  const dagFor = new Map<string, Dag>();
  for (const u of alle) if (u.hva === 'påberoper' || u.hva === 'krever') dagFor.set(u.versjon, u.dag);
  const paa: Paaberopelse[] = [], krav: Krav[] = [], trekk: Med<'trekker'>[] = [], rettet: Med<'retter datoen'>[] = [];
  const forholdSvar: ForholdSvar[] = [], forholdGodtatt: Med<'godtar'>[] = [];
  const varselSvar: VarselSvar[] = [], varselGodtatt: VarselGodtatt[] = [];
  const oppgjoerSvar: OppgjoerSvar[] = [], oppgjoerGodtatt: OppgjoerGodtatt[] = [];
  for (const u of alle) {
    // Punkt 1: et utsagn om en versjon som er sendt en senere dag
    let id: string | undefined;
    if (u.hva === 'trekker') id = u.versjon;
    else if (u.hva === 'svarer' || u.hva === 'godtar') id = 'forholdet' in u.om ? u.om.forholdet : 'versjon' in u.om ? u.om.versjon : brevet(u.om.varsel);
    if (id !== undefined && (dagFor.get(id) ?? -Infinity) > u.dag && !annen('framtidig')) continue;
    if (u.hva === 'påberoper') paa.push(u);
    else if (u.hva === 'krever') krav.push(u);
    else if (u.hva === 'trekker') trekk.push(u);
    else if (u.hva === 'retter datoen') rettet.push(u);
    else if (u.hva === 'svarer') {
      const { om, dag, brev } = u;
      if ('forholdet' in om) forholdSvar.push({ id: om.forholdet, svar: String(u.svar), dag, brev });
      else if ('versjon' in om) oppgjoerSvar.push({ versjon: om.versjon, post: om.post, forutsetter: noekkel(om.forutsetter ?? []), verdi: u.svar as Oppgjoer, dag, brev });
      else varselSvar.push({ varsel: om.varsel, post: om.post, svar: u.svar as 'ja' | 'nei', dag, brev });
    } else if (u.hva === 'godtar') {
      const { om, dag, svaret } = u;
      if ('forholdet' in om) forholdGodtatt.push(u);
      else if ('versjon' in om) oppgjoerGodtatt.push({ versjon: om.versjon, post: om.post, forutsetter: om.forutsetter && noekkel(om.forutsetter), dag, svaret });
      else varselGodtatt.push({ varsel: om.varsel, post: om.post, dag, svaret });
    }
  }

  // Punkt 5: strykningene, med «Hvilken påberopelse»
  const dekker = (s: Strykning, p: Paaberopelse) => s.gjelder.includes(p.versjon) || p.dag < s.dag;
  const trukne: Strykning[] = trekk.filter((t) => paa.some((p) => p.versjon === t.versjon)).map((t) => ({ dag: t.dag, gjelder: [t.versjon] }));
  const enigheter: Strykning[] = [];
  for (const g of forholdGodtatt) {
    const id = (g.om as { forholdet: string }).forholdet;
    const p = paa.find((x) => x.versjon === id);
    // Punkt 4: et svar på noe som er trukket, gjelder ikke
    if (p && trukne.some((t) => t.dag <= g.dag && dekker(t, p))) continue;
    // Punkt 3: ett bestemt svar, samme dag eller før, ellers det siste
    let svar = forholdSvar.filter((s) => s.id === id && s.dag <= g.dag && (g.svaret === undefined || s.brev === g.svaret));
    if (g.svaret === undefined) svar = sisteDag(svar);
    const avslag = svar.find((s) => s.svar === 'nei');
    if (!avslag) continue;
    // Punkt 3: byggherren har ikke sagt noe annet samme dag eller senere enn svaret
    const brutt = forholdSvar.some((s) => {
      if (s.svar === 'nei' || s.dag < avslag.dag || s.dag > g.dag) return false;
      if (s.id !== id && annen('felles forhold')) return false;
      if (g.svaret !== undefined && s.dag === g.dag && avslag.dag < g.dag && annen('godkjent samme dag')) return false;
      return true;
    });
    if (brutt) continue;
    enigheter.push({ dag: g.dag, gjelder: g.oppgir === undefined ? [id] : [id, g.oppgir], avslag });
  }
  const strykninger = [...trukne, ...enigheter];
  const paaNyttSammeDag = (s: Strykning) => paa.some((p) => p.dag === s.dag && !dekker(s, p));
  const kravStroeket = (dag: Dag) => strykninger.some((s) => dag < s.dag || (dag === s.dag && !paaNyttSammeDag(s)));
  const svarStroeket = (dag: Dag) => strykninger.some((s) => dag < s.dag || (dag === s.dag && (!paaNyttSammeDag(s) || annen('svar samme dag'))));

  // Forholdet: punkt 2, 4 og 5
  const statusFor = (p: Paaberopelse): Svar['forholdet'] => {
    // Punkt 5: enige om avslaget for dem alle til byggherren svarer noe annet
    const enige = enigheter.some((e) => dekker(e, p) && !forholdSvar.some((s) => {
      if (s.svar === 'nei' || s.dag < e.avslag!.dag) return false;
      if (s.id === p.versjon && (s.dag > e.dag || s.id === e.avslag!.id)) return true;
      const q = paa.find((x) => x.versjon === s.id);
      if (!q || !dekker(e, q)) return false;
      return s.id === e.avslag!.id && s.dag <= e.dag ? true : !annen('felles forhold');
    }));
    if (enige) return 'enige om avslaget';
    const siste = sisteDag(forholdSvar.filter((s) => s.id === p.versjon));
    if (!siste.length) return 'venter på svar';
    // Punkt 2: to ulike svar samme dag
    if (siste.some((s) => s.svar !== siste[0].svar)) return UAVKLART;
    return siste[0].svar === 'ja' ? 'godkjent' : siste[0].svar === 'nei' ? 'avslått' : 'frafalt';
  };
  let forholdet: Svar['forholdet'];
  let gjeldende: Paaberopelse | null = null;
  if (!paa.length) forholdet = 'ikke påberopt';
  else {
    // Punkt 4: den siste versjonen, og to versjoner fra samme dag
    const staar = sisteDag(paa).filter((p) => !trukne.some((t) => dekker(t, p)));
    if (!staar.length) forholdet = 'trukket';
    else if (staar.length === 1) { gjeldende = staar[0]; forholdet = statusFor(gjeldende); }
    else forholdet = staar.every((p) => statusFor(p) === 'enige om avslaget') ? 'enige om avslaget' : UAVKLART;
  }

  // Punkt 9: svaret på et varsel for en kravpost. Nevnes ingen kravpost, gjelder det alle.
  const omVarsel = (v: Varsel, post: string) => varselSvar.filter((s) => s.varsel === v && (s.post === undefined || s.post === post));
  // Punkt 3 og 10: er innsigelsen godtatt?
  const innsigelseGodtatt = (v: Varsel, post: string): boolean => {
    const om = omVarsel(v, post);
    const gyldig = (t: VarselSvar) => t.svar === 'nei' && (t.post === undefined || t.post === post) && !om.some((s) => s.svar !== 'nei' && s.dag >= t.dag);
    return varselGodtatt.some((g) => {
      if (g.varsel !== v) return false;
      const foer = varselSvar.filter((s) => s.varsel === v && s.dag <= g.dag && (g.svaret === undefined || s.brev === g.svaret));
      if (g.post !== undefined) {
        const svar = foer.filter((s) => s.post === undefined || s.post === g.post);
        return (g.svaret === undefined ? sisteDag(svar) : svar).some(gyldig);
      }
      if (g.svaret !== undefined) return foer.some(gyldig);
      const forPosten = sisteDag(foer.filter((s) => s.post === undefined || s.post === post)).some(gyldig);
      const detSiste = sisteDag(foer).some(gyldig);
      return forPosten !== detSiste && annen('innsigelse uten kravpost') ? detSiste : forPosten;
    });
  };
  const innsigelse = (v: Varsel, post: string): null | 'åpen' | 'godtatt' | typeof UAVKLART => {
    // Tabellen, 34.4: en merknad og ikke en innsigelse
    if (bestemmelse(v) === '34.4') return null;
    const siste = sisteDag(omVarsel(v, post));
    // Punkt 12: et varsel uten svar er ikke en innsigelse
    if (!siste.length) return null;
    // Punkt 2
    if (siste.some((s) => s.svar !== siste[0].svar)) return UAVKLART;
    if (siste[0].svar === 'ja') return null;
    return innsigelseGodtatt(v, post) ? 'godtatt' : 'åpen';
  };

  const varsler322 = gjeldende ? (gjeldende.varsler?.length ? gjeldende.varsler : [`32.2:${gjeldende.versjon}`]) : [];

  // Tabellen, 33.6.1: hver versjon er et nytt varsel, uten at noen viser til det
  const varslene = (k: Krav, p: Kravpost) => [...new Set(k.spor === 'frist' ? [...p.varsler, `33.6.1:${k.versjon}`] : p.varsler)].sort();

  // Punkt 5 og 12: påberopt på nytt etter punkt 5, en senere dag enn svaret
  const paaberoptPaaNytt = (etter: Dag) => paa.some((p) => p.dag > etter && strykninger.some((s) => {
    if (dekker(s, p) || p.dag < s.dag) return false;
    return !paa.some((q) => q !== p && !dekker(s, q) && q.dag >= s.dag && q.dag < p.dag) || annen('ny versjon etter punkt 5');
  }));
  // Punkt 12: et varsel kravposten ikke bygde på sist den var med
  const nyttVarsel = (spor: string, post: string, v: Varsel, etter: Dag) => {
    const med = krav.filter((k) => k.spor === spor && k.poster.some((p) => p.id === post));
    const bygger = (k: Krav) => varslene(k, k.poster.find((p) => p.id === post)!).includes(v);
    return med.some((k) => {
      if (k.dag <= etter || !bygger(k)) return false;
      const forrige = sisteDag(med.filter((x) => x.dag < k.dag));
      const sammeDag = med.filter((x) => x !== k && x.dag === k.dag);
      const ny = forrige.length > 0 && !forrige.some(bygger);
      const nyAnnen = sammeDag.length ? sammeDag.some((x) => !bygger(x)) : forrige.some((x) => !bygger(x));
      return ny !== nyAnnen && annen('forrige versjon') ? nyAnnen : ny;
    });
  };

  const kravSvar = (spor: 'vederlag' | 'frist'): KravSvar => {
    // Punkt 4: den siste versjonen. Er den trukket, er det ikke noe krav.
    const staar = sisteDag(krav.filter((k) => k.spor === spor)).filter((k) => !trekk.some((t) => t.versjon === k.versjon));
    if (!staar.length) return null;
    // Punkt 5
    const krevd = !kravStroeket(staar[0].dag);
    if (krevd) return staar.length > 1 ? UAVKLART : regnUt(staar[0], true);
    const medPoster = staar.map((k) => regnUt(k, false)).filter((k) => k !== null);
    if (!medPoster.length) return null;
    if (staar.length > 1 && !annen('to strøkne versjoner')) return UAVKLART;
    return medPoster[0];
  };

  const regnUt = (k: Krav, krevd: boolean): KravSvar => {
    const poster: Record<string, PostSvar> = {};
    let sum = 0, iFristen = 0, antall = 0;
    for (const p of k.poster) {
      // Punkt 5: svarene til og med dagen er strøket
      const svar = oppgjoerSvar.filter((s) => s.versjon === k.versjon && s.post === p.id && !svarStroeket(s.dag));
      // Punkt 9: et beløp gjelder bare med nøyaktig de innsigelsene det forutsetter, en oppgjørsform uansett
      const gjelderVed = (s: OppgjoerSvar, situasjon: string) => typeof s.verdi !== 'number' || s.forutsetter === situasjon;
      // Punkt 3
      const godtatte: OppgjoerSvar[] = [];
      for (const g of oppgjoerGodtatt) {
        if (g.versjon !== k.versjon || g.post !== p.id) continue;
        let maal = svar.filter((s) => s.dag <= g.dag && (g.svaret === undefined || s.brev === g.svaret) && (g.forutsetter === undefined || gjelderVed(s, g.forutsetter)));
        if (g.svaret === undefined) maal = sisteDag(maal);
        if (g.forutsetter === undefined) {
          const former = maal.filter((s) => typeof s.verdi !== 'number');
          if (former.length) maal = former;
          else if (new Set(maal.map((s) => s.forutsetter)).size > 1 && !annen('uten forutsetning')) maal = [];
        }
        godtatte.push(...maal);
      }
      const erGodtatt = (situasjon: string) => godtatte.find((t) => gjelderVed(t, situasjon) && !svar.some((s) => gjelderVed(s, situasjon) && s.verdi !== t.verdi && s.dag >= t.dag));
      // Punkt 10, «Oppgjøret»
      const enige = (situasjon: string): Oppgjoer | null | typeof UAVKLART => {
        const siste = sisteDag(svar.filter((s) => gjelderVed(s, situasjon)));
        if (!siste.length) return null;
        if (siste.some((s) => s.verdi !== siste[0].verdi)) return UAVKLART; // Punkt 2
        if (krevd && siste[0].verdi === p.krevd) return p.krevd;
        return erGodtatt(situasjon)?.verdi ?? null;
      };

      const varsler = varslene(k, p);
      const innsigelser: Record<Varsel, 'åpen' | 'godtatt' | typeof UAVKLART> = {};
      const staaende: Varsel[] = [];
      let aapen = false;
      for (const v of varsler) {
        const i = innsigelse(v, p.id);
        if (i === null) continue;
        innsigelser[v] = i;
        staaende.push(v);
        if (i !== 'godtatt') aapen = true;
      }
      const situasjon = noekkel(staaende);

      // Punkt 5: en strøket kravpost står bare når et svar gitt etter dagen er godtatt
      if (!krevd && !godtatte.some((t) => erGodtatt(t.forutsetter) || erGodtatt('') || erGodtatt(situasjon))) continue;

      // Punkt 10, «Tapt»: innsigelsen mot alle varslene etter samme bestemmelse er godtatt
      const tapt = varsler.some((v) => TAPT.has(bestemmelse(v)) && varsler.every((w) => bestemmelse(w) !== bestemmelse(v) || innsigelser[w] === 'godtatt'));

      const enigeHvisITide = enige('');
      const medInnsigelsene = aapen ? null : enige(situasjon);
      const enigeHvisForholdet = tapt ? 0 : medInnsigelsene === UAVKLART ? null : medInnsigelsene;

      // Punkt 10, «Forholdet»
      const innsigelser322 = varsler322.map((v) => innsigelse(v, p.id));
      const forholdetAvklart = (forholdet === 'godkjent' || forholdet === 'frafalt') && innsigelser322.every((i) => i === null);
      const avklart = tapt ? 0 : forholdetAvklart ? enigeHvisForholdet : null;

      // Punkt 12
      const spoer = varsler.filter((v) => {
        const siste = sisteDag(omVarsel(v, p.id));
        if (!siste.length || siste.some((s) => s.svar !== siste[0].svar)) return true;
        const dag = siste[0].dag;
        return rettet.some((r) => r.varselbrev === brevet(v) && r.dag > dag) || paaberoptPaaNytt(dag) || nyttVarsel(spor(k), p.id, v, dag);
      });

      poster[p.id] = { krevd, innsigelser, spoer, enigeHvisITide, enigeHvisForholdet, avklart };
      antall++;
      // Punkt 11
      if (typeof avklart === 'number') sum += avklart;
      if (typeof enigeHvisForholdet === 'number' && enigeHvisForholdet !== 0) {
        const regnesMed = forholdet === 'enige om avslaget' ? false
          : forholdet === 'trukket' ? !annen('dager når trukket')
          : innsigelser322.includes('godtatt') ? !annen('dager når 32.2 er godtatt')
          : true;
        if (regnesMed) iFristen += enigeHvisForholdet;
      }
    }
    if (!krevd && !antall) return null;
    return k.spor === 'frist' ? { versjon: k.versjon, poster, sum, iFristen } : { versjon: k.versjon, poster, sum };
  };
  const spor = (k: Krav) => k.spor;

  return { endringsordre: false, forholdet, vederlag: kravSvar('vederlag'), frist: kravSvar('frist') };
}

// Feltene som blir ulike i to lesninger, får `U`.
const like = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false;
  const x = a as Record<string, unknown>, y = b as Record<string, unknown>;
  const n = Object.keys(x);
  return n.length === Object.keys(y).length && n.every((k) => k in y && like(x[k], y[k]));
};
const ett = <T>(a: T, b: T): T | typeof U => (like(a, b) ? a : U);
function slaaSammen(a: KravSvar, b: KravSvar): KravSvar {
  if (like(a, b)) return a;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || a.versjon !== b.versjon) return U;
  const poster: Record<string, PostSvar | typeof U> = {};
  for (const id of new Set([...Object.keys(a.poster), ...Object.keys(b.poster)])) {
    const p = a.poster[id], q = b.poster[id];
    if (!p || !q || p === U || q === U) { poster[id] = U; continue; }
    let innsigelser = p.innsigelser;
    if (innsigelser === U || q.innsigelser === U) innsigelser = U;
    else if (!like(innsigelser, q.innsigelser)) {
      const samlet: Exclude<PostSvar['innsigelser'], typeof U> = {};
      for (const v of new Set([...Object.keys(innsigelser), ...Object.keys(q.innsigelser)])) samlet[v] = innsigelser[v] === q.innsigelser[v] ? innsigelser[v] : U;
      innsigelser = samlet;
    }
    poster[id] = {
      krevd: ett(p.krevd, q.krevd), innsigelser, spoer: ett(p.spoer, q.spoer), enigeHvisITide: ett(p.enigeHvisITide, q.enigeHvisITide),
      enigeHvisForholdet: ett(p.enigeHvisForholdet, q.enigeHvisForholdet), avklart: ett(p.avklart, q.avklart),
    };
  }
  const ut: Exclude<KravSvar, null | string> = { versjon: a.versjon, poster, sum: ett(a.sum, b.sum) };
  if (a.iFristen !== undefined && b.iFristen !== undefined) ut.iFristen = ett(a.iFristen, b.iFristen);
  return ut;
}

export const les: Leser['les'] = (utsagn) => {
  const brukt = new Set<Tvil>();
  let svar = tolk(utsagn, null, brukt);
  for (const t of [...brukt]) {
    const annet = tolk(utsagn, t, new Set());
    svar = {
      endringsordre: svar.endringsordre, forholdet: ett(svar.forholdet, annet.forholdet),
      vederlag: slaaSammen(svar.vederlag, annet.vederlag), frist: slaaSammen(svar.frist, annet.frist),
    };
  }
  return svar;
};

export const hull: Leser['hull'] = [
  // Steder der `U` skrives
  { setning: 'Punkt 1: «Et utsagn gjelder fra datoen det ble sagt.»', forloep: 'K1 sendes dag 10. Et brev fra dag 5 trekker eller besvarer K1.', lesninger: ['Brevet kan ikke gjelde en versjon som ikke var sendt', 'Brevet gjelder versjonen det nevner'] },
  { setning: 'Punkt 3 og 5: «så lenge byggherren ikke har sagt noe annet» og «til byggherren svarer noe annet»', forloep: 'P1 dag 1, avslått dag 5. P2 dag 8, godkjent dag 9. Totalentreprenøren godtar avslaget på P1 dag 10. Eller: avslaget på P1 godtas dag 10, og byggherren godkjenner P1 (ikke P2) dag 15.', lesninger: ['Et annet svar på en hvilken som helst av påberopelsene opphever godtakelsen', 'Bare et annet svar på den påberopelsen det gjelder, opphever den'] },
  { setning: 'Punkt 5: «godtar byggherrens siste avslag på forholdet», når byggherren godkjenner samme dag', forloep: 'Avslag i B1 dag 10. Totalentreprenøren godtar B1 dag 12. Byggherren godkjenner dag 12. Krav på 100 000 kr fra dag 2.', lesninger: ['Godtakelsen gjaldt aldri, og kravet står', 'Avslaget var godtatt, og kravet er strøket'] },
  { setning: 'Punkt 5: «Påberopes forholdet på nytt samme dag, står den nye påberopelsen og kravene fra den dagen.»', forloep: 'P1 trekkes dag 10. P2 og K2 på 100 000 kr sendes dag 10. Byggherren svarer 100 000 kr på K2 dag 10.', lesninger: ['Svaret på K2 står sammen med K2', 'Svaret er strøket, fordi svarene er strøket til og med den dagen, og bare påberopelsen og kravene er unntatt'] },
  { setning: 'Punkt 3: «Sier brevet ikke hvilket, er det det siste byggherren hadde sagt da.»', forloep: 'Byggherren svarer dag 10: 100 000 kr hvis varselet kom i tide, 30 000 kr hvis innsigelsen står. Totalentreprenøren godtar oppgjøret dag 12 uten å si hvilket beløp.', lesninger: ['Ingen av svarene er godtatt', 'Begge er godtatt'] },
  { setning: 'Punkt 3: «det siste byggherren hadde sagt da», når godtakelsen av en innsigelse ikke nevner en kravpost', forloep: 'Byggherren sier at varsel A kom for sent for P1 dag 5 og for P2 dag 8. Totalentreprenøren godtar innsigelsen mot A dag 10.', lesninger: ['Det siste svaret for hver kravpost er godtatt', 'Bare svaret dag 8 er godtatt'] },
  { setning: 'Punkt 12: «påberopt forholdet på nytt etter punkt 5»', forloep: 'P1 trekkes dag 3. P2 dag 5. Byggherren svarer på varselet dag 6. P3 dag 8.', lesninger: ['Bare P2 er på nytt etter punkt 5, og P3 er en ny versjon', 'Også P3 gjør at løsningen spør'] },
  { setning: 'Punkt 12: «et varsel den ikke bygde på sist den var med»', forloep: 'K1 (dag 1) bygger P1 på A. K2 (P1 på A) og K3 (P1 på A og B) sendes dag 8, og K2 trekkes. Byggherren svarte på B dag 5.', lesninger: ['Sist er en tidligere dag', 'Sist kan være den andre versjonen fra samme dag'] },
  { setning: 'Punkt 4: «Står to versjoner fra samme dag», når begge er strøket etter punkt 5', forloep: 'K1 og K2 dag 3. Avslaget på forholdet godtas dag 5. Byggherren svarer 50 000 kr på K1 dag 7, og det godtas dag 8.', lesninger: ['Det er ikke avklart hvilken som gjelder', 'K1 står med kravposten som er godtatt'] },
  { setning: 'Punkt 11: «men ikke når de er enige om at forholdet ikke gir rett til noe», når påberopelsen er trukket', forloep: 'P1 trekkes dag 5. Krav på 10 dager dag 6. Byggherren svarer 10 dager dag 7.', lesninger: ['Dagene regnes med, fordi partene ikke er enige om et avslag', 'Dagene regnes ikke med, fordi totalentreprenøren har gitt opp forholdet'] },
  { setning: 'Punkt 11: «men ikke når de er enige om at forholdet ikke gir rett til noe», når innsigelsen etter 32.2 er godtatt', forloep: 'Innsigelsen mot 32.2:A er godtatt dag 6. Partene er enige om 10 dager dag 8.', lesninger: ['Dagene regnes med', 'Dagene regnes ikke med, fordi retten til å påberope pålegget som en endring er tapt'] },
  // Steder der en lesning er valgt
  { setning: 'Punkt 5: «Påberopes forholdet på nytt samme dag»', forloep: 'P1 og P2 sendes dag 5, og P2 trekkes dag 5.', lesninger: ['Valgt: P1 og kravene fra dag 5 står, fordi brevet ikke gjelder P1', 'P1 er ikke «på nytt», og alt til og med dag 5 er strøket'] },
  { setning: 'Punkt 5: «godtar byggherrens siste avslag»', forloep: 'Avslag i B1 dag 10 og B2 dag 12. Totalentreprenøren godtar B1 dag 14.', lesninger: ['Valgt: B2 sier det samme, og kravene er strøket', 'B1 er ikke det siste avslaget, og kravene står'] },
  { setning: 'Punkt 4: «Står to versjoner fra samme dag, er det ikke avklart hvilken som gjelder.»', forloep: 'P1 og P2 dag 3. Avslaget på P1 godtas dag 6.', lesninger: ['Valgt: enige om avslaget, som gjelder «dem alle»', 'Ikke avklart'] },
  { setning: 'Punkt 4: «En ny versjon må besvares på nytt.»', forloep: 'K1 100 000 kr dag 1, svar 80 000 kr dag 5, K2 90 000 kr dag 8. Totalentreprenøren godtar svaret på K1 dag 10. Tilsvarende når K1 er strøket etter punkt 5.', lesninger: ['Valgt: K2 venter på svar', 'De 80 000 kr er avtalt'] },
  { setning: 'Punkt 3: «Godtakelsen gjelder det samme som svaret»', forloep: 'Byggherren sier at varsel A kom for sent, uten kravpost. Totalentreprenøren godtar det for P1.', lesninger: ['Valgt: godtatt for alle kravpostene som bygger på A', 'Godtatt bare for P1'] },
  { setning: 'Punkt 2 og 9: «Nevner byggherren ingen kravpost, gjelder det alle»', forloep: 'Samme dag: A kom for sent, og A kom i tide for P1.', lesninger: ['Valgt: ikke avklart for P1', 'Svaret om P1 går foran'] },
  { setning: 'Punkt 9: «En oppgjørsform gjelder uansett.»', forloep: 'Regningsarbeid godtas dag 10. Dag 12 svarer byggherren 30 000 kr hvis innsigelsen mot A står.', lesninger: ['Valgt: regningsarbeid er fortsatt godtatt hvis varslene kom i tide', 'Godtakelsen er falt bort i begge tilfellene'] },
  { setning: 'Punkt 9: «nøyaktig de innsigelsene som står»', forloep: '30 000 kr forutsetter 34.4:A, som bare er en merknad.', lesninger: ['Valgt: beløpet gjelder aldri', 'Merknaden regnes ikke med i forutsetningen'] },
  { setning: 'Punkt 12: «et varsel den ikke bygde på sist den var med»', forloep: 'Byggherren svarer på A dag 5 uten kravpost. K2 dag 8 har en ny kravpost P2 på A.', lesninger: ['Valgt: løsningen spør ikke, fordi svaret gjelder også nye', 'Løsningen spør, fordi P2 ikke bygde på A før'] },
];
