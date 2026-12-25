/**
 * Kontrollerer at hvert forløp og hver rad på vedtaksgrenen finnes i dataene, at henvisningene i dem treffer, og at
 * utfallet og frafallet kan regnes rett av formatet. Kjør: node formatkontroll.ts
 */
import { execFileSync } from 'node:child_process';
import type {
  Brev, Fristkrav, Hendelse, Hjemmel, ID, Annensak, Forespurt, Innsigelse, Krav, OmDagene, OmVederlaget, Postsvar, Postutfall, Sted, Svar, Utfall, Utsagn, Varsel, Vederlagskrav,
} from './formatet.ts';
import { FORLOEP } from './formatforloepene.ts';
import { GP, RS, SU, VF, type Rad } from './formatradene.ts';

const GREN = '0002b1c'; // main, #3501
const MAPPE = 'docs/vedtaksregister/varslene-2026-12-25';
const les = (fil: string) => execFileSync('git', ['show', `${GREN}:${MAPPE}/${fil}`], { encoding: 'utf8' });
const feil: string[] = [];
const sjekk = (ok: boolean, tekst: string) => { if (!ok) feil.push(tekst); };

type Kravpost = Vederlagskrav | Fristkrav;
const krevd = (k: Krav): k is Kravpost => k.spor !== 'forhold';
const erBrev = (h: Hendelse): h is Brev => h.type === 'brev';
const brevene = (hh: Hendelse[]) => hh.filter(erBrev);
type Ledetpost = Postsvar<OmVederlaget> | Postsvar<OmDagene>;
type Svarverdi = Ledetpost['ellers'];
const postene = (s: Svar): Ledetpost[] => (s.spor === 'forhold' ? [] : s.poster);

// ── Tallene ──
function tall(g: Svarverdi): number | null {
  if ('ingenting' in g) return 0;
  if ('ikke_sagt' in g) return null;
  if ('deler' in g) return (g.deler as ({ beloep: number } | { dager: number })[]).reduce((sum, x) => sum + ('beloep' in x ? x.beloep : x.dager), 0);
  if ('beloep' in g) return g.beloep;
  return 'dager' in g ? g.dager : null;
}
function navnet(g: Svarverdi): string {
  if ('ingenting' in g) return 'tapt';
  if ('ikke_sagt' in g) return 'ikke sagt';
  if ('oppgjoersform' in g)
    return [g.oppgjoersform, 'justert' in g && g.justert ? 'justert' : '', g.begrenset_av ? `begrenset av ${g.begrenset_av.join(' og ')}` : ''].filter(Boolean).join(', ');
  return String(tall(g));
}
/** Varselet innsigelsen gjelder, eller forespørselen etter 33.6.2. */
const gjelder = (i: Innsigelse): ID => ('varsel' in i ? i.varsel : i.foresporsel.element);
const foerste = (x: Ledetpost): Svarverdi => x.ledd?.[0].godkjenner ?? x.ellers;

/** P12: Svaret stemmer med posten uten et ledd. Merknadene leses ikke. */
function stemmer(k: Kravpost, x: Ledetpost): boolean {
  const q = k.poster?.find((y) => y.id === x.post);
  if (!q || x.ledd || ('krever_tilbud' in x && x.krever_tilbud)) return false;
  if ('dager' in q || q.oppgjoersform === 'tilbud') return tall(x.ellers) === ('dager' in q ? q.dager : q.beloep);
  return navnet(x.ellers) === [q.oppgjoersform, 'justert' in q ? 'justert' : ''].filter(Boolean).join(', ');
}

/** Utfallet regnet rett av formatet, uten oversettelse. */
function utfallet(hh: Hendelse[], spor: NonNullable<Rad['spor']>): string {
  let krav: Krav | null = null;
  let svar: Svar | null = null;
  let [godtatt, harGodtatt, trukket, avsluttet, tapt, frafalt] = [false, false, false, false, false, false];
  let sisteAvslag: ID | null = null;
  for (const b of brevene(hh)) {
    for (const k of b.krav ?? []) if (k.spor === spor) {
      if (!(frafalt && k.erstatter)) svar = null;
      [krav, godtatt, harGodtatt, trukket, avsluttet, tapt] = [k, false, false, false, false, false];
    }
    for (const s of b.svar ?? []) if (s.spor === spor) {
      [svar, godtatt] = [s, false];
      if (s.spor === 'forhold') {
        const r = 'resultat' in s.ellers ? s.ellers.resultat : null;
        frafalt = r === 'frafalt';
        if (r === 'avslaatt') sisteAvslag = s.id;
        else avsluttet = false;
        tapt = false;
      }
    }
    for (const u of b.utsagn ?? []) {
      if (u.art === 'trekk' && u.gjelder === krav?.id) [trukket, frafalt] = [true, false];
      if (u.art !== 'aksept') continue;
      if (spor === 'forhold' && u.gjelder === sisteAvslag) avsluttet = true;
      else if (u.gjelder === svar?.id) [godtatt, harGodtatt, tapt] = [true, true, spor === 'forhold'];
    }
  }
  if (spor === 'forhold') {
    if (trukket) return 'trukket';
    if (avsluttet) return 'avsluttet';
    if (tapt) return 'tapt';
    if (!svar || svar.spor !== 'forhold') return 'ubesvart';
    const r = 'resultat' in svar.ellers ? svar.ellers.resultat : 'avslaatt';
    return svar.ledd || r === 'avslaatt' ? 'ikke avklart' : r;
  }
  if (!krav || trukket) return 'ikke noe krav';
  if (!svar) return 'ubesvart';
  const k = krav as Kravpost;
  const alt = postene(svar).every((x) => stemmer(k, x));
  return godtatt || (alt && !harGodtatt) ? `sammenfall: ${postene(svar).map((x) => navnet(foerste(x))).join(' + ')}` : 'ikke sammenfall';
}

/** Verdien uten det som bare sier når den først ble gitt. */
const verdi = (g: Postutfall['godtatt']) => JSON.stringify(Object.entries(g).filter(([n]) => n !== 'foerst_gitt').sort());
function detKrevde(q: NonNullable<Kravpost['poster']>[number]): Postutfall['krevd'] {
  if ('dager' in q) return { dager: q.dager };
  if (q.oppgjoersform === 'tilbud') return { beloep: q.beloep };
  if (q.oppgjoersform === 'regningsarbeid') return { oppgjoersform: 'regningsarbeid' };
  return { oppgjoersform: 'enhetspriser', ...('justert' in q ? { justert: true as const } : {}) };
}
/** Hva den siste hendelsen, en godtakelse eller et trekk, fører til. Regnet uten å lese `utfall` i den eller et tidligere brev. */
function virkningen(foer: Hendelse[], u: Extract<Utsagn, { art: 'aksept' | 'trekk' }>): Utfall {
  const krav = brevene(foer).flatMap((b) => b.krav ?? []);
  const svarene = brevene(foer).flatMap((b) => b.svar ?? []);
  const staar = (['vederlag', 'frist'] as const).flatMap((spor) => (utfallet(foer, spor) === 'ikke noe krav' ? [] : krav.filter((k) => k.spor === spor).slice(-1).map((k) => k.id)));
  const bort = staar.length ? { faller_bort: staar as [ID, ...ID[]] } : {};
  if (u.art === 'trekk') {
    const k = krav.find((x) => x.id === u.gjelder);
    return k && krevd(k) ? { faller_bort: [k.id] } : { ...bort, saken: 'avsluttet' };
  }
  const s = svarene.find((x) => x.id === u.gjelder)!;
  if (s.spor === 'forhold') return 'resultat' in s.ellers && s.ellers.resultat === 'avslaatt' ? { ...bort, saken: 'avsluttet' } : bort;
  const k = krav.find((x) => x.id === s.gjelder) as Kravpost;
  const poster = postene(s).map((x): Postutfall => {
    const ledd = x.ledd?.[0];
    return {
      post: x.post,
      krevd: detKrevde(k.poster!.find((q) => q.id === x.post)!),
      godtatt: 'krever_tilbud' in x && x.krever_tilbud ? { venter_paa: 'tilbud' } : foerste(x),
      ...(ledd?.hvis === 'varselet' ? { innsigelser: ledd.innsigelser.map(gjelder) as [ID, ...ID[]] } : {}),
    };
  });
  const forholdet = krav.some((x) => x.spor === 'forhold') ? utfallet(foer, 'forhold') : 'godkjent';
  return { poster: poster as [Postutfall, ...Postutfall[]], ...(forholdet === 'godkjent' || forholdet === 'frafalt' ? {} : { betinget: true }) };
}
const somTekst = (u: Utfall) => JSON.stringify([
  u.poster?.map((x) => [x.post, verdi(x.krevd), verdi(x.godtatt), x.innsigelser ?? []]) ?? [], u.betinget ?? false, u.faller_bort ?? [], u.saken ?? '']);
let utfallene = 0;

/**
 * P12 og P13: Innsigelsene et svar frafaller, som «varsel post», funnet av ID-ene. Formatet har ikke noe felt for det.
 * Et svar bare på varselet gjelder alle postene som siden bygger på det, og har derfor ingen post.
 */
function frafalt(hh: Hendelse[], id: ID): string[] {
  const staar: { varsel: ID; post: ID; spor?: Svar['spor'] }[] = [];
  const tekst = (x: { varsel: ID; post: ID }) => `${x.varsel} ${x.post}`.trim();
  const ta = (bort: (x: (typeof staar)[number]) => boolean) => { for (let i = staar.length; i--; ) if (bort(staar[i]!)) staar.splice(i, 1); };
  for (const b of brevene(hh)) {
    // Bygger posten på et annet varsel, er innsigelsen mot det gamle ikke frafalt. Rettes bare datoen, er varselet det samme.
    for (const u of b.utsagn ?? []) if (u.art === 'varselbytte' && !u.til.some((v) => v.id === u.fra)) ta((x) => x.varsel === u.fra && u.poster.includes(x.post));
    for (const u of b.utsagn ?? []) if (u.art === 'svar_paa_varsel') {
      const foer = staar.filter((x) => x.varsel === u.varsel);
      if (u.id === id) return u.mener ? [] : foer.map(tekst);
      ta((x) => x.varsel === u.varsel);
      if (u.mener) staar.push({ varsel: u.varsel, post: '' });
    }
    for (const s of b.svar ?? []) {
      const svarene = s.spor === 'forhold' ? [{ ledd: s.ledd, post: '' }] : postene(s);
      const krav = brevene(hh).flatMap((x) => x.krav ?? []).find((k) => k.id === s.gjelder);
      const mine = (krav?.varsler ?? []).map((v) => v.id);
      const naa = svarene.flatMap((x) => (x.ledd ?? []).flatMap((l) => (l.hvis === 'varselet' ? l.innsigelser.map((i) => ({ varsel: gjelder(i), post: x.post, spor: s.spor })) : [])));
      const besvart = (x: (typeof staar)[number]) => x.spor === s.spor || (!x.spor && mine.includes(x.varsel));
      if (s.id === id) return staar.filter((x) => besvart(x) && !naa.some((n) => n.varsel === x.varsel && (!x.post || n.post === x.post))).map(tekst);
      ta(besvart);
      staar.push(...naa);
    }
  }
  return [];
}

// ── Den avsluttede saken ──
const elementene = (hh: Hendelse[]) => new Map(brevene(hh).flatMap((b) => [
  ...(b.utsagn ?? []).map((u) => [u.id, b.id] as const), ...(b.svar ?? []).map((s) => [s.id, b.id] as const),
  ...(b.krav ?? []).flatMap((k) => [[k.id, b.id] as const, ...(krevd(k) ? (k.poster ?? []).map((x) => [x.id, b.id] as const) : [])]),
]));
/** Utsagnet som avsluttet saken: trekket av påberopelsen eller godtakelsen av avslaget (P20). */
function avslutningen(hh: Hendelse[]): { b: Brev; id: ID; ved: 'trekk' | 'godtatt_avslag' } | null {
  for (const [i, b] of hh.entries()) if (erBrev(b)) for (const u of b.utsagn ?? [])
    if ((u.art === 'aksept' || u.art === 'trekk') && avslutter(hh.slice(0, i), u)) return { b, id: u.id, ved: u.art === 'trekk' ? 'trekk' : 'godtatt_avslag' };
  return null;
}
function avslutter(foer: Hendelse[], u: Extract<Utsagn, { art: 'aksept' | 'trekk' }>): boolean {
  if (u.art === 'trekk') return brevene(foer).flatMap((b) => b.krav ?? []).some((k) => k.id === u.gjelder && k.spor === 'forhold');
  const s = brevene(foer).flatMap((b) => b.svar ?? []).find((x) => x.id === u.gjelder);
  return s?.spor === 'forhold' && 'resultat' in s.ellers && s.ellers.resultat === 'avslaatt';
}
/** Forespørselen om varselet i den gamle saken og svaret på den, slik serveren skal hente dem: brev, dato, svar og dager. */
function forespoerselenI(hh: Hendelse[], varsel: ID): string | null {
  for (const b of brevene(hh)) for (const u of b.utsagn ?? []) {
    if (u.art !== 'foresporsel' || u.varsel.id !== varsel) continue;
    for (const c of brevene(hh)) {
      const alle: Varsel[] = [...(c.utsagn ?? []).flatMap((x) => (x.art === 'varsel' ? [x] : [])), ...(c.krav ?? []).flatMap((k) => k.varsler ?? [])];
      const v = alle.find((x) => x.hjemmel === '33.6.2' && x.svarer_paa.some((s) => s.element === u.id));
      if (!v) continue;
      const dager = (c.krav ?? []).flatMap((k) => (k.spor === 'frist' ? k.poster : [])).filter((x) => x.varsler?.includes(varsel)).map((x) => [x.id, x.dager]);
      return JSON.stringify([u.id, b.id, b.dato, v.id, c.id, c.dato, dager]);
    }
    return JSON.stringify([u.id, b.id, b.dato]);
  }
  return null;
}
const forespurtSomTekst = (f: Forespurt) => JSON.stringify([f.sted.element, f.sted.hendelse, f.sted.dato,
  ...(f.svar ? [f.svar.id, f.svar.sted.hendelse, f.svar.sted.dato, (f.svar.dager ?? []).map((y) => [y.post, y.dager])] : [])]);

/** Det en sak sier om varslene, til og med `dato`: forespørslene, og kravene som bygger på hvert varsel. */
function omVarslene(saker: Hendelse[][], dato: string) {
  const brev = saker.flatMap(brevene).filter((b) => b.dato <= dato);
  return {
    spurt: new Map(brev.flatMap((b) => (b.utsagn ?? []).flatMap((u) => (u.art === 'foresporsel' ? [[u.id, { varsel: u.varsel.id, brev: b.id }] as const] : [])))),
    krav: brev.flatMap((b) => (b.krav ?? []).map((k) => ({ k, b }))),
  };
}

// ── Henvisningene og svaret ──
const REKKE: (Hjemmel | string)[] = ['32.2', '33.4', '33.6.2', 'ikke_hindret', '33.6.1', '34.1.2', '34.1.3', 'annen_oppgjoersform', 'ingen_justering', '34.3.3'];
function kontroller(navn: string, hh: Hendelse[], andre: Record<ID, Hendelse[]>): string[] {
  const ut: string[] = [];
  const nei = (ok: boolean, t: string) => { if (!ok) ut.push(`${navn}: ${t}`); };
  const sett = new Map<ID, Hendelse>();
  const kjente = new Map<ID, Varsel>();
  const krav = new Map<ID, Krav>();
  const elementer = new Set<ID>();
  const datoene = new Map<ID, string>();
  const besvart = new Set<ID>();
  const stedet = (s: Sted, h: Hendelse) => {
    const fra = s.sak ? andre[s.sak.id]?.find((x) => x.id === s.hendelse) : s.hendelse === h.id ? h : sett.get(s.hendelse);
    // En sak vist fra den andre siden har bare denne saken å slå opp i.
    if (!fra) return nei(Boolean(s.sak && !andre[s.sak.id]), `${s.hendelse} finnes ikke før ${h.id}`);
    if (fra.type === 'brev') nei(s.dato === fra.dato, `datoen for ${s.hendelse} i ${h.id} er ikke brevets`);
    if (s.element && !s.sak) nei(elementer.has(s.element), `${s.element} finnes ikke i ${s.hendelse}`);
    if (s.element && s.sak && andre[s.sak.id]) nei(elementene(andre[s.sak.id]!).has(s.element), `${s.element} finnes ikke i ${s.sak.id}`);
  };
  const varselet = (v: Varsel, h: Hendelse, rettes = false) => {
    stedet(v.sted, h);
    nei(v.sted.dato <= h.dato, `varselet ${v.id} er senere enn ${h.id}`);
    if (v.hjemmel === '33.6.2') v.svarer_paa.forEach((s) => { stedet(s, h); if (s.element) besvart.add(s.element); });
    nei(rettes || (datoene.get(v.id) ?? v.sted.dato) === v.sted.dato, `${v.id} har fått en annen dato uten et varselbytte`);
    datoene.set(v.id, v.sted.dato);
    // Punkt 17, også for krav i andre saker, og for et krav som er trukket.
    for (const x of omVarslene([hh, ...Object.values(andre)], h.dato).krav) if (x.k.varsler?.some((w) => w.id === v.id)) nei(v.sted.dato <= x.b.dato, `${v.id} er senere enn ${x.b.id}, som bygger på det`);
    // Forespørselen følger varselet til hver sak der det brukes (V4).
    const gammel = v.sted.sak && andre[v.sted.sak.id];
    if (gammel && v.hjemmel === '33.4') {
      const skal = forespoerselenI(gammel.filter((x) => x.dato <= h.dato), v.id);
      nei((v.forespurt ? forespurtSomTekst(v.forespurt) : null) === skal, `${v.id} i ${h.id} har ikke forespørselen fra ${v.sted.sak!.id}: ${skal}`);
    } else if (!v.sted.sak) nei(!('forespurt' in v), `${v.id} har en forespørsel uten en annen sak`);
    const foer = kjente.get(v.id);
    nei(!foer || (foer.hjemmel === v.hjemmel && foer.sted.hendelse === v.sted.hendelse), `${v.id} er to varsler`);
    kjente.set(v.id, v);
  };
  /** V4: Én for hvert varsel, og bare før totalentreprenøren har krevd dager som bygger på det, også i en annen sak. */
  const forespoerselen = (u: Extract<Utsagn, { art: 'foresporsel' }>, h: Brev) => {
    const om = omVarslene([hh, ...Object.values(andre)], h.dato);
    nei([...om.spurt].every(([id, x]) => id === u.id || x.varsel !== u.varsel.id), `${u.id} er den andre forespørselen om det samme varselet`);
    nei(!om.krav.some(({ k, b }) => b.id !== h.id && k.spor === 'frist' && k.varsler?.some((v) => v.id === u.varsel.id)), `${u.id} kommer etter at dagene er krevd`);
  };
  /** Etter byttet bygger postene på de nye varslene, og svaret etterpå gjelder dem (P11). */
  const bytt = (u: Extract<Utsagn, { art: 'varselbytte' }>) => {
    const nye = u.til.map((v) => v.id);
    for (const [id, k] of krav) {
      if (!krevd(k) || !k.varsler?.some((v) => v.id === u.fra)) continue;
      const poster = k.poster?.map((q) => (u.poster.includes(q.id) ? { ...q, varsler: q.varsler?.flatMap((v) => (v === u.fra ? nye : [v])) } : q));
      krav.set(id, { ...k, varsler: [...k.varsler, ...u.til], poster } as Kravpost);
    }
  };
  const foerst = (x: { foerst_gitt?: { sted: Sted; gjaldt?: Varsel; svarte_paa?: Sted } }, h: Hendelse) => {
    if (!x.foerst_gitt) return;
    stedet(x.foerst_gitt.sted, h);
    if (x.foerst_gitt.svarte_paa) stedet(x.foerst_gitt.svarte_paa, h);
  };
  /** Det en ny sak tar opp igjen, finnes i den avsluttede saken. */
  const tattOpp = (s: Annensak, h: Hendelse, hva: 'saken' | 'posten') => {
    const gammel = andre[s.sak.id];
    nei(Boolean(gammel), `${h.id} tar opp en ukjent sak`);
    if (!gammel) return;
    const slutt = avslutningen(gammel);
    nei(slutt !== null, `${h.id} tar opp en sak som ikke er avsluttet`);
    stedet(s, h);
    nei(elementene(gammel).get(s.element) !== undefined, `${s.element} finnes ikke i ${s.sak.id}`);
    if (hva === 'saken' && slutt) nei(s.hendelse === slutt.b.id && s.element === slutt.id && 'ved' in s && s.ved === slutt.ved, `${h.id} sier ikke hva som avsluttet ${s.sak.id}`);
  };
  const godtattFoer = new Set<ID>();
  let avsluttet: ID | null = null;
  for (const [nr, h] of hh.entries()) {
    if (avsluttet && h.type === 'brev') {
      const retter = (u: Utsagn) => u.art === 'innlegg' || u.art === 'korrigering' || u.art === 'kunnskapsdato' || (u.art === 'varselbytte' && u.til.every((v) => v.id === u.fra));
      nei(!h.krav && !h.svar && (h.utsagn ?? []).every(retter), `${h.id} sendes i saken etter at ${avsluttet} avsluttet den`);
    }
    if (h.type === 'brev') for (const u of h.utsagn ?? []) if (u.art === 'aksept' || u.art === 'trekk') {
      const foer = hh.slice(0, nr);
      const kjent = brevene(foer).some((b) => [...(b.svar ?? []), ...(b.krav ?? [])].some((x) => x.id === u.gjelder));
      // Forløp som begynner midt i saken, har ikke det brevet svarer på.
      if (kjent) {
        utfallene++;
        const skal = somTekst(virkningen(foer, u));
        nei(somTekst(u.utfall) === skal, `utfallet i ${u.id} er ${somTekst(u.utfall)}, og ikke ${skal}`);
      }
      if (u.art === 'aksept') {
        const s = brevene(foer).flatMap((b) => b.svar ?? []).find((x) => x.id === u.gjelder);
        if (s) godtattFoer.add(s.gjelder);
      }
      if (avslutter(foer, u) || u.utfall.saken) avsluttet = h.id;
    }
    if (h.type === 'dokument' && 'retter' in h && h.retter) nei(sett.has(h.retter), `${h.id} retter noe som ikke finnes`);
    if (h.type === 'dokument' && 'innhold' in h) h.innhold.forEach((i) => { elementer.add(i.id); if (i.svarer_paa) stedet(i.svarer_paa, h); });
    if (h.type === 'brev') {
      for (const u of h.utsagn ?? []) {
        elementer.add(u.id);
        if (u.art === 'varsel') varselet(u, h);
        if (u.art === 'foresporsel') { varselet(u.varsel, h); forespoerselen(u, h); nei(u.varsel.hjemmel === '33.4', `${u.id} gjelder ikke et varsel etter 33.4`); }
        if (u.art === 'varselbytte') { nei(kjente.has(u.fra), `${u.id} bytter et ukjent varsel`); u.til.forEach((v) => varselet(v, h, v.id === u.fra)); bytt(u); }
        if (u.art === 'svar_paa_varsel' || u.art === 'kunnskapsdato') nei(kjente.has(u.varsel), `${u.id} viser til et ukjent varsel`);
        if ('foerst_gitt' in u) foerst(u, h);
      }
      for (const k of h.krav ?? []) {
        elementer.add(k.id);
        krav.set(k.id, k);
        if (k.erstatter) nei(krav.has(k.erstatter), `${k.id} erstatter noe ukjent`);
        k.varsler?.forEach((v) => varselet(v, h));
        foerst(k, h);
        if (k.spor === 'forhold' && k.tar_opp) tattOpp(k.tar_opp, h, 'saken');
        if (k.spor === 'forhold') nei(Boolean(k.erstatter) === [...krav.values()].some((x) => x.spor === 'forhold' && x.id !== k.id), `${k.id} er en ny påberopelse i den samme saken`);
        if (!krevd(k)) continue;
        const mine = new Set((k.varsler ?? []).map((v) => v.id));
        const brukt = new Set((k.poster ?? []).flatMap((x) => x.varsler ?? []));
        nei([...brukt].every((v) => mine.has(v)) && [...mine].every((v) => brukt.has(v)), `${k.id}: varslene i kravet og postene er ulike`);
        (k.poster ?? []).forEach((x) => { elementer.add(x.id); foerst(x, h); if (x.tar_opp) tattOpp(x.tar_opp, h, 'posten'); });
        if (k.spor !== 'frist') continue;
        // V2 og V3 trengs for alle krav om fristforlengelse, også når kravet svarer på en forespørsel.
        for (const x of k.poster) for (const hjemmel of ['33.4', '33.6.1'])
          nei(!k.varsler || k.varsler.some((v) => v.hjemmel === hjemmel && x.varsler?.includes(v.id)), `${k.id}: ${x.id} har ikke noe varsel etter ${hjemmel}`);
      }
      for (const s of h.svar ?? []) {
        elementer.add(s.id);
        const k = krav.get(s.gjelder);
        if (!k) { nei(false, `${s.id} svarer på et ukjent krav`); continue; }
        const varsler = new Map((k.varsler ?? []).map((v) => [v.id, v]));
        const { spurt } = omVarslene([hh, ...Object.values(andre)], h.dato);
        if (s.spor === 'forhold') { foerst(s.ellers, h); (s.ledd ?? []).forEach((l) => l.hvis === 'varselet' && l.innsigelser.forEach((i) => nei('varsel' in i && varsler.has(i.varsel), `${s.id}: ukjent varsel`))); continue; }
        if (!krevd(k)) { nei(false, `${s.id} er i feil spor`); continue; }
        const maa = godtattFoer.has(k.id) && !k.poster?.some((q) => !stemmer(k, postene(s).find((x) => x.post === q.id)!));
        nei(Boolean('maa_godtas' in s && s.maa_godtas) === maa, `${s.id} sier ${maa ? 'ikke' : 'feil'} at det må godtas (P12)`);
        nei(postene(s).map((x) => x.post).join() === (k.poster ?? []).map((x) => x.id).join(), `${s.id} svarer ikke på hver post`);
        for (const x of postene(s)) {
          const q = k.poster?.find((y) => y.id === x.post);
          if (!q) continue;
          const sine = new Set(q.varsler ?? []);
          const plass = (x.ledd ?? []).map((l) => {
            if (l.hvis !== 'varselet') { foerst(l, h); return REKKE.indexOf(l.hvis); }
            const hjemmelen = (i: Innsigelse) => ('foresporsel' in i ? '33.6.2' : (kjente.get(i.varsel)?.hjemmel ?? ''));
            l.innsigelser.forEach((i) => {
              if ('foresporsel' in i) nei(spurt.get(i.foresporsel.element)?.brev === i.foresporsel.hendelse, `${s.id}: ${i.foresporsel.element} er ikke en forespørsel i et brev`);
              else {
                nei(sine.has(i.varsel), `${s.id}: posten ${x.post} bygger ikke på ${i.varsel}`);
                nei(hjemmelen(i) !== '33.6.2', `${s.id}: innsigelsen etter 33.6.2 viser ikke til forespørselen`);
              }
              foerst(i, h);
            });
            const hjemler = new Set(l.innsigelser.map(hjemmelen));
            nei(hjemler.size === 1, `${s.id}: et ledd har innsigelser etter flere bestemmelser`);
            return REKKE.indexOf([...hjemler][0]!);
          });
          nei(plass.every((n, i) => n >= 0 && (i === 0 || n > plass[i - 1]!)), `${s.id}: leddene for ${x.post} står i feil rekkefølge`);
          const gg = [...(x.ledd ?? []).map((l) => l.godkjenner), x.ellers] as Svarverdi[];
          for (const g of gg) {
            if (!('ikke_sagt' in g)) foerst(g, h);
            if ('deler' in g) g.deler.forEach((y) => nei(sine.has(y.varsel) || [...spurt.values()].some((q) => q.varsel === y.varsel), `${s.id}: en del bygger på et annet varsel`));
            if ('begrenset_av' in g) g.begrenset_av?.forEach((v) => nei(sine.has(v), `${s.id}: begrensningen gjelder et annet varsel`));
          }
          nei(!('ikke_sagt' in x.ellers) || (x.ledd?.at(-2)?.hvis === 'ingen_justering' && plass.at(-1) === REKKE.indexOf('34.3.3')), `${s.id}: bare et avslag på justeringen med innsigelsen etter 34.3.3 kan la resten stå usagt`);
          const n = gg.map(tall).filter((t): t is number => t !== null);
          const K = 'dager' in q ? q.dager : q.oppgjoersform === 'tilbud' ? q.beloep : Infinity;
          nei([...n, K].every((t, i, l) => i === 0 || l[i - 1]! <= t), `${s.id}: et tall er bedre enn det neste eller kravet`);
          x.merknader?.forEach((m) => { nei(sine.has(m.varsel), `${s.id}: merknaden gjelder et annet varsel`); foerst(m, h); });
          if (k.spor === 'frist') {
            // Innsigelsen etter 33.6.2 rammer bare dagene byggherren sier bygger på varselet de spurte om. Bygger fristen på
            // flere varsler, eller på et annet, har alle tallene en del for hvert varsel, unntatt 0 (68 A og 71 B).
            const spurtOm = (x.ledd ?? []).flatMap((l) => (l.hvis === 'varselet' ? l.innsigelser.flatMap((i) => ('foresporsel' in i ? spurt.get(i.foresporsel.element)?.varsel ?? [] : [])) : []));
            const alle = new Set([...spurtOm, ...(k.varsler ?? []).filter((v) => v.hjemmel === '33.4' && sine.has(v.id)).map((v) => v.id)]);
            if (spurtOm.length && alle.size > new Set(spurtOm).size) for (const g of gg)
              nei(tall(g) === 0 || ('deler' in g && [...alle].every((v) => g.deler.some((y) => y.varsel === v))), `${s.id}: dagene for ${x.post} er ikke fordelt på varslene`);
            for (const l of x.ledd ?? []) if (l.hvis === 'varselet' && l.innsigelser.some((i) => 'foresporsel' in i)) {
              const g = l.godkjenner as Svarverdi;
              nei(tall(g) === 0 || ('deler' in g && g.deler.every((y) => !spurtOm.includes(y.varsel) || ('dager' in y && y.dager === 0))), `${s.id}: dagene det ble spurt om, er ikke 0`);
            }
          }
        }
      }
    }
    sett.set(h.id, h);
  }
  return ut;
}

/** Om den siste hendelsen kan sendes, av det utfallet avgjør: godtakelsen og trekket. */
function kanIkkeGodtas(hh: Hendelse[], spor: NonNullable<Rad['spor']>): boolean {
  const u: Utsagn | undefined = brevene(hh.slice(-1))[0]?.utsagn?.[0];
  if (u?.art === 'trekk') return hh.some((h) => brevene([h])[0]?.utsagn?.some((x) => x.art === 'endringsordre'));
  if (u?.art !== 'aksept') return false;
  const foer = hh.slice(0, -1);
  const siste = brevene(foer).flatMap((b) => b.svar ?? []).filter((s) => s.spor === spor).at(-1);
  return siste?.id !== u.gjelder || utfallet(foer, spor).startsWith('sammenfall') || utfallet(foer, spor) === 'ubesvart';
}

// ── Kjøringen ──
const iFila = (tekst: string, re: RegExp) => new Set([...tekst.matchAll(re)].map((m) => m[1]!));
const mangler = (hva: string, fasit: Set<string>, har: string[]) => {
  const uten = [...fasit].filter((x) => !har.includes(x));
  sjekk(!uten.length, `${hva}: ikke uttrykt: ${uten.join(', ')}`);
  console.log(`${hva}: ${fasit.size - uten.length} av ${fasit.size}`);
};
mangler('forloep.md', iFila(les('forloep.md'), /^- \*\*([NF]\d+)\./gm), FORLOEP.map((f) => f.id));
mangler('forloep-codex.md', iFila(les('forloep-codex.md'), /^### (C\d+)/gm), FORLOEP.map((f) => f.id));
mangler('tabeller.md', iFila(les('tabeller.md'), /^\| ((?:SU|RS|GP|VF)-\d+[a-z]?) \|/gm), [...SU, ...RS, ...GP, ...VF].map((r) => r.id));

for (const f of FORLOEP) {
  const brudd = kontroller(f.id, f.hendelser, f.andreSaker ?? {});
  if (f.avvises) sjekk(brudd.length === 1 && brudd[0]!.includes(f.avvises), `${f.id} skulle vært avvist med «${f.avvises}»: ${brudd.join('; ')}`);
  else feil.push(...brudd);
  for (const [sak, hh] of Object.entries(f.andreSaker ?? {})) feil.push(...kontroller(`${f.id} ${sak}`, hh, { 'sak-1': f.hendelser, 'sak-A': f.hendelser }));
}
let regnet = 0;
for (const r of [...SU, ...RS, ...GP]) {
  const brudd = kontroller(r.id, r.hendelser, {});
  const stopp = brudd.length > 0 || (r.spor !== undefined && kanIkkeGodtas(r.hendelser, r.spor));
  if (r.avvises) sjekk(stopp, `${r.id} skulle vært avvist`);
  else feil.push(...brudd);
  if (!r.utfallet || !r.spor) continue;
  regnet++;
  // I RS er utfallet sammenfallet hvis svaret godtas.
  const s = brevene(r.hendelser).flatMap((b) => b.svar ?? []).at(-1);
  const u = r.id.startsWith('RS') && r.spor !== 'forhold' ? postene(s!).map((x) => navnet(foerste(x))).join(' + ')
    : utfallet(r.avvises ? r.hendelser.slice(0, -1) : r.hendelser, r.spor);
  sjekk(u === r.utfallet, `${r.id}: ${u}, og ikke ${r.utfallet}`);
}
/** FO-U10 punkt 1, FO-U11 og FO-U12: Dagene totalentreprenøren kan velge forsering for. */
function forseringsdagene(hh: Hendelse[]): number {
  const krevde = brevene(hh).flatMap((b) => b.krav ?? []).find((k) => k.spor === 'frist')!.poster[0].dager;
  const svaret = brevene(hh).flatMap((b) => b.svar ?? []).filter((s) => s.spor === 'frist').at(-1)!.poster[0];
  if (avslutningen(hh)) return 0;
  const godtatt = brevene(hh).some((b) => b.utsagn?.some((u) => u.art === 'aksept' && u.gjelder === 's1'));
  const forholdet = utfallet(hh, 'forhold');
  const godkjent = tall(foerste(svaret))!;
  if (forholdet === 'godkjent') return godtatt ? 0 : krevde - godkjent;
  return godtatt ? godkjent : krevde;
}
for (const r of VF) {
  feil.push(...kontroller(r.id, r.hendelser, {}));
  sjekk(String(forseringsdagene(r.hendelser)) === r.utfallet, `${r.id}: ${forseringsdagene(r.hendelser)} dager, og ikke ${r.utfallet}`);
}
console.log(`utfallet regnet av formatet: ${regnet + VF.length} rader`);

/** Frafallet fra fasiten. */
const forloepet = (id: string) => (FORLOEP.find((f) => f.id === id) ?? [...SU, ...GP].find((r) => r.id === id))!.hendelser;
const FRAFALT: [string, ID, string][] = [
  ['C6', 's2', 'v1 P2'], ['C6', 's3', ''], ['N5', 's3', 'v1 P1'], ['N17', 's1', 'v1'], ['N31', 's2', 'v1 P1'], ['N31', 's3', ''],
  ['N13', 's2', 'v1 P1'], ['N30', 's1', ''], ['N16', 's2', ''], ['N29', 's1', ''], ['C8', 'u2', ''],
  ['GP-03', 'u3', 'v1'], ['SU-19', 's2', 'v1 P1'], ['N19', 's3', ''], ['N6', 's2', ''],
];
for (const [f, s, fasit] of FRAFALT) sjekk(frafalt(forloepet(f), s).join() === fasit, `${f} ${s}: frafalt «${frafalt(forloepet(f), s).join()}», og ikke «${fasit}»`);
console.log(`frafallet: ${FRAFALT.length} svar, utfallet i godtakelsen og trekket: ${utfallene}`);

console.log(feil.length ? `\n${feil.length} feil\n${feil.join('\n')}` : '\n0 feil');
process.exitCode = feil.length ? 1 : 0;
