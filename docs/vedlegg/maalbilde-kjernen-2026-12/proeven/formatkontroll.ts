/**
 * Kontrollerer at hvert forløp og hver rad på vedtaksgrenen finnes i dataene, at henvisningene i dem treffer, og at
 * utfallet, frafallet og vernet kan regnes rett av formatet. Kjør: node formatkontroll.ts
 */
import { execFileSync } from 'node:child_process';
import type {
  Brev, Fristkrav, Hendelse, Hjemmel, ID, Innsigelse, Krav, OmDagene, OmVederlaget, Postsvar, Sted, Svar, Utsagn, Varsel, Vederlagskrav,
} from './formatet.ts';
import { FORLOEP } from './formatforloepene.ts';
import { GP, RS, SU, type Rad } from './formatradene.ts';

const GREN = 'b7a275f'; // claude/vedtak-varslene-3462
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
  if ('deler' in g) return (g.deler as ({ beloep: number } | { dager: number })[]).reduce((sum, x) => sum + ('beloep' in x ? x.beloep : x.dager), 0);
  if ('beloep' in g) return g.beloep;
  return 'dager' in g ? g.dager : null;
}
function navnet(g: Svarverdi): string {
  if ('ingenting' in g) return 'tapt';
  if ('oppgjoersform' in g)
    return [g.oppgjoersform, 'justert' in g && g.justert ? 'justert' : '', g.begrenset_av ? `begrenset av ${g.begrenset_av.join(' og ')}` : ''].filter(Boolean).join(', ');
  return String(tall(g));
}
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
      if (!k.erstatter) frafalt = false;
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
      const naa = svarene.flatMap((x) => (x.ledd ?? []).flatMap((l) => (l.hvis === 'varselet' ? l.innsigelser.map((i) => ({ varsel: 'varsel' in i ? i.varsel : i.foresporsel, post: x.post, spor: s.spor })) : [])));
      const besvart = (x: (typeof staar)[number]) => x.spor === s.spor || (!x.spor && mine.includes(x.varsel));
      if (s.id === id) return staar.filter((x) => besvart(x) && !naa.some((n) => n.varsel === x.varsel && (!x.post || n.post === x.post))).map(tekst);
      ta(besvart);
      staar.push(...naa);
    }
  }
  return [];
}

/**
 * V4 og V3: Dagene for posten som er vernet mot innsigelsen etter 33.6.1, regnet av varslene posten viser til. Er varselet
 * byttet i et kort brev, står vernet. `bareSammeGrunn` er A i spørsmål 60 (#3462). Uten den gjelder VS-U147 hele fristen.
 */
function vernet(hh: Hendelse[], k: Fristkrav, post: ID, bareSammeGrunn = false): number {
  const spurt = new Map(brevene(hh).flatMap((b) => (b.utsagn ?? []).flatMap((u) => (u.art === 'foresporsel' ? [[u.id, { ...u, dato: b.dato }] as const] : []))));
  const datoer = new Map<ID, string>();
  const byttet = new Map<ID, ID[]>();
  const versjoner = brevene(hh).flatMap((b) => {
    for (const u of b.utsagn ?? []) if (u.art === 'varselbytte' && u.poster.includes(post)) byttet.set(u.fra, u.til.map((v) => v.id));
    for (const u of b.utsagn ?? []) if (u.art === 'varselbytte') for (const v of u.til) if (v.id === u.fra) datoer.set(v.id, v.sted.dato);
    return (b.krav ?? []).flatMap((x) => (x.spor === 'frist' ? [{ k: x, b }] : []));
  });
  const x = k.poster.find((y) => y.id === post)!;
  let sum = 0;
  for (const v of k.varsler ?? []) {
    if (v.hjemmel !== '33.6.2' || !x.varsler?.includes(v.id)) continue;
    const f = v.svarer_paa.map((s) => spurt.get(s.element ?? '')).find(Boolean);
    const svaret = versjoner.find((y) => y.b.id === v.sted.hendelse)?.k.poster.find((y) => y.id === post);
    if (!f || !svaret ) continue;
    const varslet = [f.varsel.id, ...(byttet.get(f.varsel.id) ?? [])];
    if (!x.varsler.some((w) => varslet.includes(w))) continue;
    const krevdFoer = versjoner.some(({ k: y }) => (y.varsler ?? []).some((w) => w.hjemmel === '33.6.1' &&
      y.poster.some((z) => {
        const grunner = w.bygger_paa ?? (y.varsler ?? []).filter((g) => g.hjemmel === '33.4' && z.varsler?.includes(g.id)).map((g) => g.id);
        return z.id === post && z.varsler?.includes(w.id) && (!bareSammeGrunn || grunner.some((g) => varslet.includes(g)));
      }) && (datoer.get(w.id) ?? w.sted.dato) < f.dato));
    if (!krevdFoer) sum += svaret.svarte_dager?.find((y) => y.varsel === f.varsel.id)?.dager ?? 0;
  }
  // Hindringene kan overlappe, så delene kan bli flere enn dagene i kravet.
  return Math.min(sum, x.dager);
}

// ── Henvisningene og svaret ──
const REKKE: (Hjemmel | string)[] = ['32.2', '33.4', '33.6.2', 'ikke_hindret', '33.6.1', '34.1.2', '34.1.3', 'annen_oppgjoersform', '34.3.3'];
function kontroller(navn: string, hh: Hendelse[], andre: Record<ID, Hendelse[]>): string[] {
  const ut: string[] = [];
  const nei = (ok: boolean, t: string) => { if (!ok) ut.push(`${navn}: ${t}`); };
  const sett = new Map<ID, Hendelse>();
  const kjente = new Map<ID, Varsel>();
  const krav = new Map<ID, Krav>();
  const elementer = new Set<ID>();
  const spurt = new Map<ID, ID>();
  const besvart = new Set<ID>();
  const stedet = (s: Sted, h: Hendelse) => {
    const fra = s.sak ? andre[s.sak.id]?.find((x) => x.id === s.hendelse) : s.hendelse === h.id ? h : sett.get(s.hendelse);
    // En sak vist fra den andre siden har bare denne saken å slå opp i.
    if (!fra) return nei(Boolean(s.sak && !andre[s.sak.id]), `${s.hendelse} finnes ikke før ${h.id}`);
    if (fra.type === 'brev') nei(s.dato === fra.dato, `datoen for ${s.hendelse} i ${h.id} er ikke brevets`);
    if (s.element) nei(elementer.has(s.element), `${s.element} finnes ikke i ${s.hendelse}`);
  };
  const varselet = (v: Varsel, h: Hendelse) => {
    stedet(v.sted, h);
    nei(v.sted.dato <= h.dato, `varselet ${v.id} er senere enn ${h.id}`);
    if (v.hjemmel === '33.6.2') v.svarer_paa.forEach((s) => { stedet(s, h); if (s.element) besvart.add(s.element); });
    const foer = kjente.get(v.id);
    nei(!foer || (foer.hjemmel === v.hjemmel && foer.sted.hendelse === v.sted.hendelse), `${v.id} er to varsler`);
    kjente.set(v.id, v);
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
  for (const h of hh) {
    if (h.type === 'dokument' && 'retter' in h && h.retter) nei(sett.has(h.retter), `${h.id} retter noe som ikke finnes`);
    if (h.type === 'dokument' && 'innhold' in h) h.innhold.forEach((i) => i.svarer_paa && stedet(i.svarer_paa, h));
    if (h.type === 'brev') {
      for (const u of h.utsagn ?? []) {
        elementer.add(u.id);
        if (u.art === 'varsel') varselet(u, h);
        if (u.art === 'foresporsel') { varselet(u.varsel, h); nei(![...spurt.values()].includes(u.varsel.id), `${u.id} er den andre forespørselen om det samme varselet`); spurt.set(u.id, u.varsel.id); nei(u.varsel.hjemmel === '33.4', `${u.id} gjelder ikke et varsel etter 33.4`); }
        if (u.art === 'varselbytte') { nei(kjente.has(u.fra), `${u.id} bytter et ukjent varsel`); u.til.forEach((v) => varselet(v, h)); bytt(u); }
        if (u.art === 'svar_paa_varsel' || u.art === 'kunnskapsdato') nei(kjente.has(u.varsel), `${u.id} viser til et ukjent varsel`);
        if ('foerst_gitt' in u) foerst(u, h);
      }
      for (const k of h.krav ?? []) {
        elementer.add(k.id);
        krav.set(k.id, k);
        if (k.erstatter) nei(krav.has(k.erstatter), `${k.id} erstatter noe ukjent`);
        k.varsler?.forEach((v) => varselet(v, h));
        foerst(k, h);
        if (!krevd(k)) continue;
        const mine = new Set((k.varsler ?? []).map((v) => v.id));
        const brukt = new Set((k.poster ?? []).flatMap((x) => x.varsler ?? []));
        nei([...brukt].every((v) => mine.has(v)) && [...mine].every((v) => brukt.has(v)), `${k.id}: varslene i kravet og postene er ulike`);
        (k.poster ?? []).forEach((x) => { elementer.add(x.id); foerst(x, h); });
        if (k.spor !== 'frist') continue;
        for (const x of k.poster) {
          // Kravet er selv svaret på forespørselen: Hver frist sier hvor mange dager som bygger på varselet det ble spurt om.
          const spurtOm = (k.varsler ?? []).flatMap((v) => (v.hjemmel === '33.6.2' && v.sted.hendelse === h.id && x.varsler?.includes(v.id)
            ? v.svarer_paa.flatMap((y) => spurt.get(y.element ?? '') ?? []) : [])).filter((v) => x.varsler?.includes(v));
          nei(spurtOm.join() === (x.svarte_dager ?? []).map((y) => y.varsel).join(), `${k.id}: ${x.id} sier ikke hvor mange dager som bygger på varselet det ble spurt om`);
          const da = (k.varsler ?? []).flatMap((v) => (v.hjemmel === '33.6.2' && v.sted.hendelse === h.id ? v.svarer_paa.filter((y) => spurt.has(y.element ?? '')).map((y) => y.dato) : [])).sort().at(-1);
          for (const v of k.varsler ?? []) if (v.hjemmel === '33.6.1' && x.varsler?.includes(v.id))
            nei(Boolean(da && spurtOm.length && v.sted.dato < da) === Boolean(v.bygger_paa), `${k.id}: ${v.id} skal si hva dagene bygde på når kravet svarer på en senere forespørsel, og ellers ikke`);
          nei((x.svarte_dager ?? []).every((y) => y.dager <= x.dager), `${k.id}: flere dager for varselet enn for fristen`);
        }
      }
      for (const s of h.svar ?? []) {
        elementer.add(s.id);
        const k = krav.get(s.gjelder);
        if (!k) { nei(false, `${s.id} svarer på et ukjent krav`); continue; }
        const varsler = new Map((k.varsler ?? []).map((v) => [v.id, v]));
        if (s.spor === 'forhold') { foerst(s.ellers, h); (s.ledd ?? []).forEach((l) => l.hvis === 'varselet' && l.innsigelser.forEach((i) => nei('varsel' in i && varsler.has(i.varsel), `${s.id}: ukjent varsel`))); continue; }
        if (!krevd(k)) { nei(false, `${s.id} er i feil spor`); continue; }
        nei(postene(s).map((x) => x.post).join() === (k.poster ?? []).map((x) => x.id).join(), `${s.id} svarer ikke på hver post`);
        for (const x of postene(s)) {
          const q = k.poster?.find((y) => y.id === x.post);
          if (!q) continue;
          const sine = new Set(q.varsler ?? []);
          const plass = (x.ledd ?? []).map((l) => {
            if (l.hvis !== 'varselet') { foerst(l, h); return REKKE.indexOf(l.hvis); }
            // Innsigelsen etter 33.6.2 kan gjøres også når kravet ikke nevner svaret, eller når det ikke er noe svar.
            const hjemmelen = (i: Innsigelse) => ('foresporsel' in i ? '33.6.2' : (kjente.get(i.varsel)?.hjemmel ?? ''));
            l.innsigelser.forEach((i) => {
              if ('foresporsel' in i) nei(spurt.has(i.foresporsel) && !besvart.has(i.foresporsel), `${s.id}: ${i.foresporsel} er besvart eller ukjent`);
              else nei(sine.has(i.varsel) || hjemmelen(i) === '33.6.2', `${s.id}: posten ${x.post} bygger ikke på ${i.varsel}`);
              foerst(i, h);
            });
            const hjemler = new Set(l.innsigelser.map(hjemmelen));
            nei(hjemler.size === 1, `${s.id}: et ledd har innsigelser etter flere bestemmelser`);
            return REKKE.indexOf([...hjemler][0]!);
          });
          nei(plass.every((n, i) => n >= 0 && (i === 0 || n > plass[i - 1]!)), `${s.id}: leddene for ${x.post} står i feil rekkefølge`);
          const gg = [...(x.ledd ?? []).map((l) => l.godkjenner), x.ellers] as Svarverdi[];
          for (const g of gg) {
            foerst(g, h);
            if ('deler' in g) g.deler.forEach((y) => nei(sine.has(y.varsel), `${s.id}: en del bygger på et annet varsel`));
            if ('begrenset_av' in g) g.begrenset_av?.forEach((v) => nei(sine.has(v), `${s.id}: begrensningen gjelder et annet varsel`));
          }
          const n = gg.map(tall).filter((t): t is number => t !== null);
          const K = 'dager' in q ? q.dager : q.oppgjoersform === 'tilbud' ? q.beloep : Infinity;
          nei([...n, K].every((t, i, l) => i === 0 || l[i - 1]! <= t), `${s.id}: et tall er bedre enn det neste eller kravet`);
          x.merknader?.forEach((m) => { nei(sine.has(m.varsel), `${s.id}: merknaden gjelder et annet varsel`); foerst(m, h); });
          if (k.spor === 'frist') {
            // Innsigelsen etter 33.6.2 rammer bare dagene som bygger på varselet forespørselen gjaldt.
            for (const l of x.ledd ?? []) if (l.hvis === 'varselet' && 'deler' in l.godkjenner) for (const i of l.innsigelser) {
              if (!('varsel' in i)) continue;
              const v = varsler.get(i.varsel);
              if (v?.hjemmel !== '33.6.2') continue;
              const om = v.svarer_paa.map((y) => spurt.get(y.element ?? ''));
              l.godkjenner.deler.forEach((y) => nei(!om.includes(y.varsel) || ('dager' in y && y.dager === 0), `${s.id}: dagene det ble spurt om, er ikke 0`));
            }
            const v3 = x.ledd?.find((l) => l.hvis === 'varselet' && l.innsigelser.some((i) => 'varsel' in i && varsler.get(i.varsel)?.hjemmel === '33.6.1'));
            if (v3) nei(tall(v3.godkjenner as Svarverdi)! >= Math.min(vernet(hh.slice(0, hh.indexOf(h)), k, x.post), tall(x.ellers) ?? 0), `${s.id}: innsigelsen etter 33.6.1 gjelder vernede dager`);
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
mangler('tabeller.md', iFila(les('tabeller.md'), /^\| ((?:SU|RS|GP)-\d+[a-z]?) \|/gm), [...SU, ...RS, ...GP].map((r) => r.id));

for (const f of FORLOEP) {
  feil.push(...kontroller(f.id, f.hendelser, f.andreSaker ?? {}));
  for (const [sak, hh] of Object.entries(f.andreSaker ?? {})) feil.push(...kontroller(`${f.id} ${sak}`, hh, { [f.id]: f.hendelser }));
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
console.log(`utfallet regnet av formatet: ${regnet} rader`);

/** Frafallet og vernet fra fasiten. */
const forloepet = (id: string) => (FORLOEP.find((f) => f.id === id) ?? [...SU, ...GP].find((r) => r.id === id))!.hendelser;
const FRAFALT: [string, ID, string][] = [
  ['C6', 's2', 'v1 P2'], ['C6', 's3', ''], ['N5', 's3', 'v1 P1'], ['N17', 's1', 'v1'], ['N31', 's2', 'v1 P1'], ['N31', 's3', ''],
  ['N13', 's2', 'v1 P1'], ['N30', 's1', ''], ['N16', 's2', ''], ['N29', 's1', ''], ['C8', 'u2', ''],
  ['GP-03', 'u3', 'v1'], ['SU-19', 's2', 'v1 P1'], ['N19', 's3', ''], ['N6', 's2', ''],
];
for (const [f, s, fasit] of FRAFALT) sjekk(frafalt(forloepet(f), s).join() === fasit, `${f} ${s}: frafalt «${frafalt(forloepet(f), s).join()}», og ikke «${fasit}»`);
const VERN: [string, ID, ID, number][] = [
  ['C4', 'k2', 'T1', 6], ['F35', 'k1', 'T1', 10], ['F35', 'k2', 'T1', 10], ['N41', 'k2', 'T1', 10], ['N33', 'k1', 'T1', 0], ['N23', 'k1', 'T1', 0],
  ['N10', 'k1', 'T1', 0], ['C3', 'k1', 'T1', 12], ['NY-1', 'k1', 'T1', 6], ['NY-4', 'k1', 'T1', 14], ['NY-3', 'k1', 'T1', 4], ['NY-3', 'k2', 'T1', 0], ['NY-5', 'k1', 'T1', 6], ['NY-5', 'k2', 'T1', 6], ['NY-6', 'k3', 'T1', 0], ['NY-7', 'k1', 'T1', 0],
];
for (const [f, kravet, x, fasit] of VERN) {
  const k = brevene(forloepet(f)).flatMap((b) => b.krav ?? []).find((y) => y.id === kravet) as Fristkrav;
  sjekk(vernet(forloepet(f), k, x) === fasit, `${f} ${kravet}: ${vernet(forloepet(f), k, x)} vernede dager, og ikke ${fasit}`);
}
// N46: Vernet kommer først når datoen er rettet.
const n46 = forloepet('N46');
const k46 = brevene(n46).flatMap((b) => b.krav ?? []).at(-1) as Fristkrav;
sjekk(vernet(n46.slice(0, -1), k46, 'T1') === 0 && vernet(n46, k46, 'T1') === 10, 'N46: rettingen av datoen gir ikke vernet tilbake');
// NY-7: Svar A på spørsmål 60 gir vernet for stein, og VS-U147 som i dag gir det ikke.
const k7 = brevene(forloepet('NY-7')).flatMap((b) => b.krav ?? [])[0] as Fristkrav;
sjekk(vernet(forloepet('NY-7'), k7, 'T1', true) === 6, 'NY-7: feltet bygger_paa skiller ikke grunnene');
sjekk(vernet(n46.slice(0, -1), k46, 'T1', true) === 0, 'N46: den samme grunnen gir vern også når dagene var krevd før');
console.log(`frafallet: ${FRAFALT.length} svar, vernet: ${VERN.length + 2} krav`);

console.log(feil.length ? `\n${feil.length} feil\n${feil.join('\n')}` : '\n0 feil');
process.exitCode = feil.length ? 1 : 0;
