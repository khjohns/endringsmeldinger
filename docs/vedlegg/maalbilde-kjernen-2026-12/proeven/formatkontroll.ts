/**
 * Kontrollerer at hvert forløp og hver rad på vedtaksgrenen finnes i dataene, at henvisningene i dem treffer, og at
 * utfallet, tallene i svaret og frafallet kan regnes rett av formatet. Kjør: node formatkontroll.ts
 */
import { execFileSync } from 'node:child_process';
import type {
  Beloep, Brev, Dager, Del, Dokument, ForespoerselOmDagene, Fristkrav, Fristutfall, FoerstGitt, Hendelse, Henvisning, HenvisningTilAnnenSak, Hjemmel, ID, Innsigelse, Krav, OmVarselet, Part, Svar,
  Utfall, Utsagn, Varsel, Vederlagskrav, Vederlagsutfall,
} from './formatet.ts';
import { d } from './formatbyggere.ts';
import { FORLOEP } from './formatforloepene.ts';
import { BEGRENSER, detFoerste, etter, harTall, leddene, leddeneOmForholdet, rammer, type Gir, type Hjemler, type Krevdpost, type Leddene, type Postsvaret } from './ledd.ts';
import { GP, RS, SU, VF, type Rad } from './formatradene.ts';

const GREN = '189f72c'; // main, #3515
const MAPPE = 'docs/vedtaksregister/varslene-2026-12-25';
const les = (fil: string) => execFileSync('git', ['show', `${GREN}:${MAPPE}/${fil}`], { encoding: 'utf8' });
const feil: string[] = [];
const sjekk = (ok: boolean, tekst: string) => { if (!ok) feil.push(tekst); };

type Kravpost = Vederlagskrav | Fristkrav;
const krevd = (k: Krav): k is Kravpost => k.spor !== 'forhold';
const erBrev = (h: Hendelse): h is Brev => h.type === 'brev';
const brevene = (hh: Hendelse[]) => hh.filter(erBrev);
const postene = (s: Svar): Postsvaret[] => (s.spor === 'forhold' ? [] : s.poster);
const kravene = (hh: Hendelse[], part: Part) => brevene(hh).filter((b) => b.part === part).flatMap((b) => b.krav ?? []);
const varslerI = (b: Brev): Varsel[] => [
  ...(b.utsagn ?? []).flatMap((x) => (x.art === 'varsel' ? [x] : x.art === 'bytte_av_varsel' ? x.til : [])), ...(b.krav ?? []).flatMap((k) => k.varsler ?? []),
];

// ── Rekkefølgen på tvers av sakene ──
/** Alle hendelsene i den ordenen de ble sendt. To fra samme dag står i ordenen `rekke` sier, og ellers som i sakene. */
function ordnet(saker: Hendelse[][], rekke: ID[]): Hendelse[] {
  const plass = (h: Hendelse) => rekke.indexOf(h.id);
  return saker.flat().sort((a, b) => a.dato.localeCompare(b.dato) || (plass(a) >= 0 && plass(b) >= 0 ? plass(a) - plass(b) : 0));
}
/** Dagene totalentreprenøren har krevd på hvert varsel, i kravet, eller i et brev som bytter til varselet. */
interface KrevdeDager { varsel: ID; brev: Brev; dager: { post: ID; dager: number }[] }
function dagenePaaVarslene(sak: Hendelse[]): KrevdeDager[] {
  const poster = new Map<ID, { varsler: ID[]; dager: number }>();
  return brevene(sak).flatMap((brev) => {
    const krevd = new Map<ID, KrevdeDager>();
    const bygger = (post: ID, varsler: ID[]) => varsler.forEach((varsel) => {
      const x = krevd.get(varsel) ?? { varsel, brev, dager: [] };
      x.dager.push({ post, dager: poster.get(post)!.dager });
      krevd.set(varsel, x);
    });
    for (const k of brev.krav ?? []) if (k.spor === 'frist') for (const x of k.poster) { poster.set(x.id, x); bygger(x.id, x.varsler); }
    for (const u of brev.utsagn ?? []) if (u.art === 'bytte_av_varsel') for (const id of u.poster) {
      const x = poster.get(id);
      if (!x?.varsler.includes(u.fra)) continue;
      const nye = u.til.map((v) => v.id);
      poster.set(id, { ...x, varsler: x.varsler.flatMap((v) => (v === u.fra ? nye : [v])) });
      bygger(id, nye);
    }
    return [...krevd.values()];
  });
}

// ── Tallene ──
/** Beløpet eller dagene. Et krav som er tapt uten å ha et beløp, og en oppgjørsform, har ikke noe tall. */
const tall = (g: Gir): number | null => ('beloep' in g ? g.beloep : 'dager' in g ? g.dager : null);
function navnet(g: Gir): string {
  if ('kravet_tapt' in g) return 'tapt';
  if ('ikke_sagt' in g) return 'ikke sagt';
  if ('resultat' in g) return g.resultat;
  if ('oppgjoersform_avslaatt' in g) return 'oppgjørsformen avslått';
  if ('oppgjoersform' in g)
    return [g.oppgjoersform, g.justert ? 'justert' : '', 'begrenset_av' in g && g.begrenset_av ? `begrenset av ${g.begrenset_av.join(' og ')}` : ''].filter(Boolean).join(', ');
  return String(tall(g));
}
/** Varselet innsigelsen gjelder, eller forespørselen etter 33.6.2. */
const gjelder = (i: Innsigelse): ID => (i.foresporsel ? i.foresporsel.element : i.varsel);
const innsigelsene = (x: { innsigelser?: Innsigelse[] }): Innsigelse[] => x.innsigelser ?? [];
/** Beløpet eller dagene i kravet, eller null når det er en oppgjørsform uten et beløp. */
const krevdTall = (q: Krevdpost): number | null => ('dager' in q ? q.dager : 'beloep' in q ? q.beloep : null);
const formen = (q: Krevdpost) => ('oppgjoersform' in q ? [q.oppgjoersform, 'justert' in q && q.justert ? 'justert' : ''].filter(Boolean).join(', ') : '');
const tallI = (g: Beloep | Dager): number => ('dager' in g ? g.dager : g.beloep);
const delene = (x: Postsvaret) => x.deler as Del<Beloep | Dager>[] | undefined;

/** Kravet etter at postene er byttet til andre varsler (P11). */
function byttet<K extends Krav>(k: K, u: Extract<Utsagn, { art: 'bytte_av_varsel' }>): K {
  if (!k.varsler?.some((v) => v.id === u.fra)) return k;
  const varsler = [...k.varsler, ...u.til];
  if (!krevd(k)) return u.poster.includes(k.id) ? { ...k, varsler } : k;
  const poster = (k.poster as Krevdpost[]).map((q) => (u.poster.includes(q.id) ? { ...q, varsler: q.varsler?.flatMap((v) => (v === u.fra ? u.til.map((t) => t.id) : [v])) } : q));
  return { ...k, varsler, poster };
}
/** Leddene i svaret på hver post, regnet av kravet slik det var da svaret ble sendt. */
function leddeneI(hh: Hendelse[], s: Svar): (Leddene & { x: Postsvaret })[] {
  const til = brevene(hh).findIndex((b) => b.svar?.some((y) => y.id === s.id));
  const foer = brevene(hh).slice(0, til + 1);
  const k = foer.flatMap((b) => b.utsagn ?? []).reduce((acc, u) => (u.art === 'bytte_av_varsel' ? byttet(acc, u) : acc), foer.flatMap((b) => b.krav ?? []).find((y) => y.id === s.gjelder) as Kravpost);
  const etterHva = new Map(foer.flatMap(varslerI).map((v) => [v.id, v.hjemmel]));
  return postene(s).map((x) => ({ x, ...leddene((k.poster as Krevdpost[]).find((q) => q.id === x.post)!, x, (id) => etterHva.get(id)) }));
}

/** P12: Svaret stemmer med posten uten et ledd. Merknadene leses ikke. */
function stemmer(k: Kravpost, l: Leddene & { x: Postsvaret }): boolean {
  const q = (k.poster as Krevdpost[]).find((y) => y.id === l.x.post);
  if (!q || l.ledd.length || ('krever_tilbud' in l.x && l.x.krever_tilbud)) return false;
  return krevdTall(q) === null ? navnet(l.ellers) === formen(q) : tall(l.ellers) === krevdTall(q);
}

/** Utfallet for kravet til `part`, regnet rett av formatet, uten oversettelse. */
function utfallet(hh: Hendelse[], spor: NonNullable<Rad['spor']>, part: Part = 'TE'): string {
  const mine = new Set(kravene(hh, part).map((k) => k.id));
  let krav: Krav | null = null;
  let svar: Svar | null = null;
  let [godtatt, harGodtatt, trukket, avsluttet, tapt, frafalt] = [false, false, false, false, false, false];
  let sisteAvslag: ID | null = null;
  for (const b of brevene(hh)) {
    for (const k of b.krav ?? []) if (k.spor === spor && mine.has(k.id)) {
      if (!(frafalt && k.erstatter)) svar = null;
      [krav, godtatt, harGodtatt, trukket, avsluttet, tapt] = [k, false, false, false, false, false];
    }
    for (const s of b.svar ?? []) if (s.spor === spor && mine.has(s.gjelder)) {
      [svar, godtatt] = [s, false];
      if (s.spor === 'forhold') {
        const r = s.godkjenner.resultat;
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
    const l = leddeneOmForholdet(svar);
    return l.ledd.length || navnet(l.ellers) === 'avslaatt' ? 'ikke avklart' : navnet(l.ellers);
  }
  if (!krav || trukket) return 'ikke noe krav';
  if (!svar) return 'ubesvart';
  const k = krav as Kravpost;
  const ledd = leddeneI(hh, svar);
  if (!godtatt && (!ledd.every((x) => stemmer(k, x)) || harGodtatt)) return 'ikke sammenfall';
  return sammenfallet(ledd.map(detGodtatte));
}
/**
 * Det totalentreprenøren godtar for posten. Det første leddet bestemmer det. Krever byggherren et tilbud, er det ikke noe
 * sammenfall om posten (OV-U115 punkt 5a og 25).
 */
const detGodtatte = (l: Leddene & { x: Postsvaret }) => ('krever_tilbud' in l.x && l.x.krever_tilbud ? { venter_paa: 'tilbud' as const } : detFoerste(l));
function sammenfallet(poster: (Gir | { venter_paa: 'tilbud' })[]): string {
  const ord = poster.map((g) => ('venter_paa' in g ? 'venter på tilbud' : navnet(g))).join(' + ');
  return poster.every((g) => 'venter_paa' in g) ? `godtatt: ${ord}` : `sammenfall: ${ord}`;
}

/** Verdien uten det som bare sier når den først ble gitt. */
const verdi = (g: object) => JSON.stringify(Object.entries(g).filter(([n]) => n !== 'foerst_gitt').sort());
type Postutfallet = Vederlagsutfall | Fristutfall;
function detKrevde(q: Krevdpost): Postutfallet['krevd'] {
  if ('dager' in q) return { dager: q.dager };
  if ('beloep' in q) return { beloep: q.beloep };
  if (q.oppgjoersform === 'regningsarbeid') return { oppgjoersform: 'regningsarbeid' };
  return { oppgjoersform: 'enhetspriser', ...(q.justert ? { justert: true as const } : {}) };
}
/** Hva den siste hendelsen, en godtakelse eller et trekk, fører til. Regnet uten å lese `utfall` i den eller et tidligere brev. */
function virkningen(foer: Hendelse[], u: Extract<Utsagn, { art: 'aksept' | 'trekk' }>): Utfall {
  const alle = kravene(foer, 'TE');
  const staar = (['vederlag', 'frist'] as const).flatMap((spor) => (utfallet(foer, spor) === 'ikke noe krav' ? [] : alle.filter((k) => k.spor === spor).slice(-1).map((k) => k.id)));
  const bort = staar.length ? { faller_bort: staar as [ID, ...ID[]] } : {};
  if (u.art === 'trekk') {
    const k = alle.find((x) => x.id === u.gjelder);
    return k && krevd(k) ? { faller_bort: [k.id] } : { ...bort, saken: 'avsluttet' };
  }
  const s = brevene(foer).flatMap((b) => b.svar ?? []).find((x) => x.id === u.gjelder)!;
  if (s.spor === 'forhold') return s.godkjenner.resultat === 'avslaatt' ? { ...bort, saken: 'avsluttet' } : { ...bort, forholdet: 'tapt' };
  const k = alle.find((x) => x.id === s.gjelder) as Kravpost;
  // Alle innsigelsene i svaret på posten er godtatt (P12).
  const poster = leddeneI(foer, s).map((l) => ({
    post: l.x.post,
    krevd: detKrevde((k.poster as Krevdpost[]).find((q) => q.id === l.x.post)!),
    godtatt: detGodtatte(l),
    ...(innsigelsene(l.x).length ? { innsigelser: innsigelsene(l.x).map(gjelder) as [ID, ...ID[]] } : {}),
  })) as [Vederlagsutfall];
  const forholdet = alle.some((x) => x.spor === 'forhold') ? utfallet(foer, 'forhold') : 'godkjent';
  return forholdet === 'godkjent' || forholdet === 'frafalt' ? { poster } : { poster, betinget: true };
}
const somTekst = (u: Utfall) => JSON.stringify([
  (u.poster as Postutfallet[] | undefined)?.map((x) => [x.post, verdi(x.krevd), verdi(x.godtatt), x.innsigelser ?? []]) ?? [],
  'betinget' in u && u.betinget === true, u.forholdet ?? '', u.faller_bort ?? [], u.saken ?? '']);
let utfallene = 0;

/**
 * P12 og P13: Innsigelsene et svar frafaller, som «varsel post», funnet av ID-ene. Formatet har ikke noe felt for det.
 * Et svar bare på varselet gjelder hver post som siden bygger på det. Når byggherren svarer på kravet, deles det på postene.
 */
function frafalt(hh: Hendelse[], id: ID): string[] {
  let staar: { varsel: ID; rammer: ID; post: ID; spor?: Svar['spor'] }[] = [];
  const tekst = (x: { varsel: ID; post: ID }) => `${x.varsel} ${x.post}`.trim();
  for (const b of brevene(hh)) {
    // Bygger posten på et annet varsel, er innsigelsen mot det gamle ikke frafalt.
    for (const u of b.utsagn ?? []) if (u.art === 'bytte_av_varsel') staar = staar.filter((x) => !(x.varsel === u.fra && u.poster.includes(x.post)));
    for (const u of b.utsagn ?? []) if (u.art === 'svar_paa_varsel') {
      const om = u.foresporsel ? u.foresporsel.element : u.varsel;
      const foer = staar.filter((x) => x.varsel === om);
      if (u.id === id) return u.mener ? [] : foer.map(tekst);
      staar = staar.filter((x) => x.varsel !== om);
      if (u.mener) staar.push({ varsel: om, rammer: rammer(u), post: '' });
    }
    for (const s of b.svar ?? []) {
      const svarene = s.spor === 'forhold' ? [{ innsigelser: s.innsigelser, post: '' }] : postene(s);
      const krav = brevene(hh).flatMap((x) => x.krav ?? []).find((k) => k.id === s.gjelder);
      const bygger = (v: ID): ID[] => {
        if (!krav || !krevd(krav)) return krav?.varsler?.some((x) => x.id === v) ? [''] : [];
        return (krav.poster as Krevdpost[]).filter((q) => q.varsler?.includes(v)).map((q) => q.id);
      };
      staar = staar.flatMap((x) => (x.spor || !bygger(x.rammer).length ? [x] : bygger(x.rammer).map((post) => ({ ...x, post, spor: s.spor }))));
      const naa = svarene.flatMap((x) => innsigelsene(x).map((i) => ({ varsel: gjelder(i), rammer: rammer(i), post: x.post, spor: s.spor })));
      if (s.id === id) return staar.filter((x) => x.spor === s.spor && !naa.some((n) => n.varsel === x.varsel && n.post === x.post)).map(tekst);
      staar = [...staar.filter((x) => x.spor !== s.spor), ...naa];
    }
  }
  return [];
}

// ── Fristen og fullmakten (EO-U77) ──
const nr = (f: { frist_id?: number; navn: string }) => f.frist_id ?? f.navn;
/**
 * Dagene for en frist den dagen `naar` er omme. `fristen` er dagene i endringsordrene som er sendt, eller lagt inn og godkjent.
 * `fullmakten` er dagene en annen sak regner med: også dem byggherren har godkjent, men ikke har ført i en endringsordre.
 * Et krav mot en post i en endringsordre sier hva dagene skal bli, så forskjellen telles og ikke hele tallet (EO-U73 punkt 2).
 */
function dageneFor(saker: Hendelse[][], frist: number | string, naar: string): { fristen: number; fullmakten: number } {
  const sendt = saker.map((hh) => hh.filter((h) => h.dato <= naar));
  const poster = sendt.flat().flatMap((h) => (h.type === 'dokument' ? [] : (h.utsagn ?? []))).flatMap((u) => (u.art === 'post' ? [u] : []));
  const erstattet = new Set(poster.flatMap((x) => x.erstatter ?? []));
  const i = (x: (typeof poster)[number]) => (x.spor === 'frist' ? x.frister.filter((f) => nr(f) === frist).reduce((sum, f) => sum + f.dager, 0) : 0);
  const fristen = poster.filter((x) => !erstattet.has(x.id)).reduce((sum, x) => sum + i(x), 0);
  const ikkeFoert = sendt.map((hh) => {
    const k = kravene(hh, 'TE').filter((x) => x.spor === 'frist').at(-1);
    const s = brevene(hh).flatMap((b) => b.svar ?? []).filter((x) => x.gjelder === k?.id).at(-1);
    // Byggherren må ha godkjent forholdet (GFK-U29 punkt 8, GFK-U41).
    if (k?.spor !== 'frist' || s?.spor !== 'frist' || utfallet(hh, 'frist') === 'ikke noe krav' || utfallet(hh, 'forhold') !== 'godkjent') return 0;
    return k.poster.filter((q) => nr(q.frist) === frist && !poster.some((x) => x.gjelder.includes(q.id))).reduce((sum, q) => {
      const x = detFoerste(leddeneI(hh, s).find((l) => l.x.post === q.id)!);
      const dager = tall(x)!;
      // Avslås hele kravet, står dagene i endringsordren som før (EO-U73 punkt 1).
      if (dager === 0 && !('blir_null' in x)) return sum;
      return sum + dager - poster.filter((y) => q.bestrider?.includes(y.id) && !erstattet.has(y.id)).reduce((n, y) => n + i(y), 0);
    }, 0);
  });
  return { fristen, fullmakten: ikkeFoert.reduce((a, b) => a + b, fristen) };
}

// ── Den avsluttede saken ──
/** Elementene i hver hendelse, som «hendelse/element», så en henvisning kan kontrolleres samlet. */
const elementene = (hh: Hendelse[]) => new Set(hh.flatMap((h) => {
  const ider: { id: ID }[] = h.type === 'dokument' ? (h.ikke_i_saken ? [] : h.innhold) : h.type === 'papirordre' ? h.utsagn
    : [...(h.utsagn ?? []), ...(h.svar ?? []), ...(h.krav ?? []).flatMap((k) => [k, ...(krevd(k) ? k.poster : [])])];
  return ider.map((x) => `${h.id}/${x.id}`);
}));
/** Utsagnet som avsluttet saken: trekket av påberopelsen eller godtakelsen av avslaget (P20). */
function avslutningen(hh: Hendelse[]): { b: Brev; id: ID; ved: 'trekk' | 'godtatt_avslag' } | null {
  for (const [i, b] of hh.entries()) if (erBrev(b)) for (const u of b.utsagn ?? [])
    if ((u.art === 'aksept' || u.art === 'trekk') && avslutter(hh.slice(0, i), u)) return { b, id: u.id, ved: u.art === 'trekk' ? 'trekk' : 'godtatt_avslag' };
  return null;
}
function avslutter(foer: Hendelse[], u: Extract<Utsagn, { art: 'aksept' | 'trekk' }>): boolean {
  if (u.art === 'trekk') return brevene(foer).flatMap((b) => b.krav ?? []).some((k) => k.id === u.gjelder && k.spor === 'forhold');
  const s = brevene(foer).flatMap((b) => b.svar ?? []).find((x) => x.id === u.gjelder);
  return s?.spor === 'forhold' && s.godkjenner.resultat === 'avslaatt';
}
/** Når totalentreprenøren sist oppga at de mottok forespørselen `id`, og i hvilket brev. */
function mottattI(brevet: Brev[], id: ID): { dato: string; brev: ID } | null {
  for (const b of [...brevet].reverse()) {
    const sagt = [...varslerI(b).flatMap((v) => (v.hjemmel === '33.6.2' ? v.svarer_paa : [])), ...(b.krav ?? []).flatMap((k) => (k.spor === 'frist' ? k.mottatte_forespoersler ?? [] : []))];
    const m = sagt.find((x) => x.element === id && x.mottatt);
    if (m) return { dato: m.mottatt!, brev: b.id };
  }
  return null;
}
/** Forespørselen om varselet i de andre sakene og det første svaret på den, slik serveren skal hente dem. `brevet` er i rekkefølge. */
function forespoerselenI(saker: Hendelse[][], brevet: Brev[], varsel: ID): string | null {
  for (const b of brevet) for (const u of b.utsagn ?? []) {
    if (u.art !== 'foresporsel' || u.varsel.id !== varsel) continue;
    const m = mottattI(brevet, u.id);
    const spurt = [u.id, b.id, b.dato, m ? [m.dato, m.brev] : null];
    const svar = detFoersteSvaret(brevet, u.id);
    if (!svar) return JSON.stringify(spurt);
    const { v, b: c } = svar;
    const dager = v.svarte === 'dager' && v.henvisning.hendelse === c.id
      ? saker.flatMap(dagenePaaVarslene).filter((x) => x.brev === c && x.varsel === varsel).flatMap((x) => x.dager).map((x) => [x.post, x.dager]) : [];
    return JSON.stringify([...spurt, v.id, v.henvisning.hendelse, v.henvisning.dato, v.svarte, dager]);
  }
  return null;
}
type Svarvarsel = Extract<Varsel, { hjemmel: '33.6.2' }>;
/** Svaret med den eldste datoen. To fra samme dag: det som ble oppgitt først. */
function detFoersteSvaret(brevet: Brev[], id: ID): { v: Svarvarsel; b: Brev } | null {
  const svar = brevet.flatMap((b) => varslerI(b).flatMap((v) => (v.hjemmel === '33.6.2' && v.svarer_paa.some((s) => s.element === id) ? [{ v, b }] : [])));
  return svar.sort((x, y) => x.v.henvisning.dato.localeCompare(y.v.henvisning.dato))[0] ?? null;
}
const forespoerselSomTekst = (f: ForespoerselOmDagene) => JSON.stringify([f.henvisning.element, f.henvisning.hendelse, f.henvisning.dato, f.mottatt ? [f.mottatt.dato, f.mottatt.oppgitt_i.hendelse] : null,
  ...(f.svar ? [f.svar.id, f.svar.henvisning.hendelse, f.svar.henvisning.dato, f.svar.svarte, (f.svar.dager ?? []).map((y) => [y.post, y.dager])] : [])]);

/** Det brevene sier om varslene: forespørslene, svarene på dem, og kravene som bygger på hvert varsel. */
function omVarslene(brev: Brev[]) {
  return {
    spurt: new Map(brev.flatMap((b) => (b.utsagn ?? []).flatMap((u) => (u.art === 'foresporsel' ? [[u.id, { varsel: u.varsel.id, brev: b.id }] as const] : [])))),
    svart: brev.flatMap((b) => varslerI(b).flatMap((v) => (v.hjemmel === '33.6.2' ? v.svarer_paa.map((s) => ({ paa: s.element, varsel: v.id, dato: v.henvisning.dato })) : []))),
    krav: brev.flatMap((b) => (b.krav ?? []).map((k) => ({ k, b }))),
  };
}

// ── Henvisningene og svaret ──
/** Bestemmelsene en innsigelse mot en post kan være etter. V1 gjelder forholdet, og V8 er en merknad. */
const INNSIGELSER: Record<Kravpost['spor'], (Hjemmel | undefined)[]> = { frist: ['33.4', '33.6.1', '33.6.2'], vederlag: ['34.1.2', '34.1.3', '34.3.3'] };
type FulltDokument = Extract<Dokument, { innhold: unknown }>;
const erFullt = (h: Hendelse | undefined): h is FulltDokument => h?.type === 'dokument' && !h.ikke_i_saken;
/** Dokumentet slik det er etter den siste rettingen. */
const sisteUtgave = (hh: Hendelse[], h: FulltDokument): FulltDokument => hh.filter(erFullt).filter((x) => x.retter === h.id).at(-1) ?? h;
/** Varslene i et dokument, med ID-en de har. */
const varslede = (h: FulltDokument) => h.innhold.flatMap((i) => (i.art === 'varsel' ? [i] : []));
/** Det i varselet som ikke kan endres når datoen rettes (P8, P11 og M1). */
const hvaDetGjelder = (v: Varsel): string => ('gjelder' in v ? v.gjelder ?? '' : '');
const innholdet = (v: Varsel) => JSON.stringify([v.hjemmel, v.henvisning.hendelse, hvaDetGjelder(v), v.hjemmel === '34.1.3' ? [v.utgifter, v.klar_over_utgiftene ?? ''] : '', v.hjemmel === '33.6.2' ? [v.svarte, v.svarer_paa.map((s) => [s.element, s.mottatt])] : '']);

function kontroller(navn: string, hh: Hendelse[], andre: Record<ID, Hendelse[]>, rekke: ID[] = []): string[] {
  const ut: string[] = [];
  const nei = (ok: boolean, t: string) => { if (!ok) ut.push(`${navn}: ${t}`); };
  const sett = new Map<ID, Hendelse>();
  const kjente = new Map<ID, Varsel>();
  const krav = new Map<ID, Krav>();
  const etterHva: Hjemler = (v) => kjente.get(v)?.hjemmel;
  const datoene = new Map<ID, string>();
  const punktene = new Map<ID, { dokument: ID; varsel?: ID }>();
  const alle = [hh, ...Object.values(andre)];
  const ordenen = ordnet(alle, rekke);
  /** Postene i endringsordrene, i alle sakene. */
  const ordrene = ordenen.flatMap((h) => (h.type === 'dokument' ? [] : (h.utsagn ?? []))).flatMap((u) => (u.art === 'post' ? [u] : []));
  /** Brevene i alle sakene til og med `h`, i den ordenen de ble sendt. */
  const tom = (h: Hendelse): Brev[] => brevene(ordenen.slice(0, ordenen.indexOf(h) + 1));
  /** Saken, hendelsen og elementet kontrolleres samlet. */
  const stedet = (s: Henvisning, h: Hendelse) => {
    const saken = s.sak ? andre[s.sak.id] : [...sett.values(), h];
    // En sak vist fra den andre siden har bare denne saken å slå opp i.
    if (!saken) return nei(Object.keys(andre).length > 0, `${s.sak!.id} er en ukjent sak`);
    const fra = saken.find((x) => x.id === s.hendelse);
    if (!fra) return nei(false, `${s.hendelse} finnes ikke før ${h.id}`);
    if (fra.type === 'brev') nei(s.dato === fra.dato, `datoen for ${s.hendelse} i ${h.id} er ikke brevets`);
    nei(fra.dato <= h.dato, `${h.id} viser til ${s.hendelse}, som er senere`);
    if (s.element) nei(elementene(saken).has(`${s.hendelse}/${s.element}`), `${s.element} finnes ikke i ${s.hendelse}`);
  };
  const varselet = (v: Varsel, h: Hendelse) => {
    stedet(v.henvisning, h);
    nei(v.henvisning.dato <= h.dato, `varselet ${v.id} er senere enn ${h.id}`);
    if (v.hjemmel === '33.6.2') for (const s of v.svarer_paa) {
      stedet(s, h);
      if (s.mottatt) nei(s.dato <= s.mottatt && s.mottatt <= h.dato, `${v.id}: forespørselen er mottatt før den ble sendt, eller etter ${h.id}`);
      // Et senere krav er ikke et nytt svar (V4). Det første kan fortsatt stå i noe eldre enn det totalentreprenøren viste til.
      if (s.element) nei(omVarslene(tom(h)).svart.every((x) => x.paa !== s.element || x.varsel === v.id || v.henvisning.dato < x.dato), `${s.element} har to svar`);
    }
    nei((datoene.get(v.id) ?? v.henvisning.dato) === v.henvisning.dato, `${v.id} har fått en annen dato uten en retting`);
    datoene.set(v.id, v.henvisning.dato);
    // Punkt 17, også for krav i andre saker, og for et krav som er trukket.
    for (const x of omVarslene(tom(h)).krav) if (x.k.varsler?.some((w) => w.id === v.id)) nei(v.henvisning.dato <= x.b.dato, `${v.id} er senere enn ${x.b.id}, som bygger på det`);
    // Forespørselen følger varselet til hver sak der det brukes (V4), uansett hvilken sak den og svaret står i.
    if (v.henvisning.sak && andre[v.henvisning.sak.id] && v.hjemmel === '33.4') {
      const f = v.forespoersel_om_dagene;
      const skal = forespoerselenI(Object.values(andre), tom(h).filter((b) => !hh.includes(b)), v.id);
      nei((f ? forespoerselSomTekst(f) : null) === skal, `${v.id} i ${h.id} har ikke forespørselen fra den andre saken: ${skal}`);
      for (const x of [f?.henvisning, f?.mottatt?.oppgitt_i, f?.svar?.henvisning]) if (x) stedet(x, h);
    } else if (!v.henvisning.sak) nei(!('forespoersel_om_dagene' in v), `${v.id} har en forespørsel uten en annen sak`);
    // Varselet i et dokument har ID-en fra dokumentet (P8).
    const saken = v.henvisning.sak ? andre[v.henvisning.sak.id] ?? [] : [...sett.values()];
    const fra = saken.find((x) => x.id === v.henvisning.hendelse);
    if (erFullt(fra)) {
      const her = varslede(sisteUtgave(saken, fra)).filter((i) => !v.henvisning.element || i.id === v.henvisning.element);
      const samme = her.filter((i) => i.hjemmel === v.hjemmel);
      nei(!samme.length || samme.some((i) => i.varsel_id === v.id), `${v.id} har en annen ID i ${fra.id}`);
      nei(!her.some((i) => i.varsel_id === v.id && i.hjemmel && i.hjemmel !== v.hjemmel), `${v.id} er brukt etter en annen bestemmelse enn i ${fra.id}`);
    }
    const foer = kjente.get(v.id);
    nei(!foer || innholdet(foer) === innholdet(v), `${v.id} er to varsler`);
    kjente.set(v.id, v);
  };
  /** V4: Én for hvert varsel, og bare før totalentreprenøren har krevd dager som bygger på det, også i en annen sak. */
  const forespoerselen = (u: Extract<Utsagn, { art: 'foresporsel' }>, h: Brev) => {
    const om = omVarslene(tom(h));
    nei([...om.spurt].every(([id, x]) => id === u.id || x.varsel !== u.varsel.id), `${u.id} er den andre forespørselen om det samme varselet`);
    nei(!krevdFoer(h).some((x) => x.varsel === u.varsel.id), `${u.id} kommer etter at dagene er krevd`);
  };
  /** Dagene som var krevd på varslene i alle sakene, til og med `h`. */
  const krevdFoer = (h: Hendelse) => { const sendt = tom(h); return alle.flatMap(dagenePaaVarslene).filter((x) => sendt.includes(x.brev)); };
  /** VS-U151: Det første brevet med dager på varselet er svaret på forespørselen, uansett sak, og sier det selv. */
  const foersteSvar = (h: Brev) => {
    const sendt = tom(h);
    for (const { varsel } of krevdFoer(h).filter((x) => x.brev === h)) for (const [id, f] of omVarslene(sendt).spurt)
      if (f.varsel === varsel) nei(detFoersteSvaret(sendt, id) !== null, `${h.id} har det første svaret på ${id}, og sier det ikke`);
  };
  /** Etter byttet bygger postene eller påberopelsen på de nye varslene, og svaret etterpå gjelder dem (P11). */
  const bytt = (u: Extract<Utsagn, { art: 'bytte_av_varsel' }>) => {
    nei(!u.til.some((v) => v.id === u.fra), `${u.id} bytter til det samme varselet`);
    for (const [id, k] of krav) krav.set(id, byttet(k, u));
  };
  /** Rettingen gjelder varselet i hele denne saken. Varselet og brevene som er sendt, er de samme (P11). */
  const rett = (u: Extract<Utsagn, { art: 'retting_av_varseldato' }>, h: Brev) => {
    nei(datoene.get(u.varsel) === u.fra, `${u.id} retter en dato ${u.varsel} ikke har`);
    for (const { k, b } of omVarslene(tom(h).filter((b) => hh.includes(b))).krav) if (k.varsler?.some((w) => w.id === u.varsel)) nei(u.til <= b.dato, `${u.varsel} er senere enn ${b.id}, som bygger på det`);
    datoene.set(u.varsel, u.til);
  };
  const foerst = (x: { foerst_gitt?: FoerstGitt }, h: Hendelse) => {
    if (!x.foerst_gitt) return;
    stedet(x.foerst_gitt.henvisning, h);
    if (x.foerst_gitt.svarte_paa) stedet(x.foerst_gitt.svarte_paa, h);
  };
  /** Det en ny sak tar opp igjen, finnes i den avsluttede saken. */
  const tattOpp = (s: HenvisningTilAnnenSak, h: Hendelse, hva: 'saken' | 'posten') => {
    const gammel = andre[s.sak.id];
    nei(Boolean(gammel), `${h.id} tar opp en ukjent sak`);
    if (!gammel) return;
    const slutt = avslutningen(gammel);
    nei(slutt !== null, `${h.id} tar opp en sak som ikke er avsluttet`);
    stedet(s, h);
    if (hva === 'saken' && slutt) nei(s.hendelse === slutt.b.id && s.element === slutt.id && 'ved' in s && s.ved === slutt.ved, `${h.id} sier ikke hva som avsluttet ${s.sak.id}`);
  };
  /** Punktene beholder ID-en når dokumentet rettes, og varslene når det legges til i en sak til. */
  const dokumentet = (h: FulltDokument) => {
    if (h.retter) nei(h.innhold.some((i) => punktene.get(i.id)?.dokument === h.retter), `${h.id} har ingen av punktene i ${h.retter}`);
    const ider = varslede(h).map((i) => i.varsel_id);
    nei(new Set(ider).size === ider.length, `${h.id} har to varsler med samme ID`);
    for (const i of h.innhold) {
      const foer = punktene.get(i.id);
      nei(!foer || (foer.dokument === h.retter && foer.varsel === i.varsel_id), `${i.id} i ${h.id} er et annet punkt fra før`);
      punktene.set(i.id, { dokument: h.retter ?? h.id, ...(i.varsel_id ? { varsel: i.varsel_id } : {}) });
      if (i.svarer_paa) stedet(i.svarer_paa, h);
    }
    const den = h.samme_som && andre[h.samme_som.sak.id]?.find((x) => x.id === h.samme_som!.hendelse);
    if (h.samme_som) nei(erFullt(den) && varslede(den).every((i) => h.innhold.some((j) => j.id === i.id && j.varsel_id === i.varsel_id)), `${h.id} har ikke de samme varslene som ${h.samme_som.hendelse}`);
    for (const x of Object.values(andre).flat().filter(erFullt)) if (x.id !== den?.id && x.samme_som?.hendelse !== h.id && varslede(x).some((i) => ider.includes(i.varsel_id)))
      nei(false, `${h.id} sier ikke at det er det samme dokumentet som ${x.id}`);
  };
  const kravetHar = (k: Kravpost, h: Brev) => {
    const poster = k.poster as Krevdpost[];
    const mine = new Set((k.varsler ?? []).map((v) => v.id));
    const brukt = new Set(poster.flatMap((x) => x.varsler ?? []));
    nei([...brukt].every((v) => mine.has(v)) && [...mine].every((v) => brukt.has(v)), `${k.id}: varslene i kravet og postene er ulike`);
    for (const x of poster) {
      foerst(x, h);
      if (x.tar_opp) tattOpp(x.tar_opp, h, 'posten');
      const n = krevdTall(x);
      nei(n === null || n > 0, `${k.id}: ${x.id} er ikke over 0`);
      if ('dager' in x) nei(Number.isInteger(x.dager), `${k.id}: ${x.id} er ikke hele dager`);
      nei(!k.trekker?.includes(x.id), `${k.id}: ${x.id} er både krevd og trukket`);
    }
    nei(poster.filter((x) => 'saerskilt' in x && x.saerskilt === 'rigg_og_drift').length < 2, `${k.id} har to poster for rigg og drift`);
    // VS-U127: Et krav som selv er varselet, sendes ikke også som et eget varsel.
    for (const u of h.utsagn ?? []) if (u.art === 'varsel') nei(!k.varsler?.some((v) => v.id === u.id || (v.henvisning.hendelse === h.id && v.hjemmel === u.hjemmel && hvaDetGjelder(v) === hvaDetGjelder(u))), `${u.id} er sendt både i kravet og for seg`);
    if (k.spor !== 'frist') return;
    // V2 og V3 trengs for alle krav om fristforlengelse, også når kravet svarer på en forespørsel.
    for (const x of k.poster) for (const hjemmel of ['33.4', '33.6.1'])
      nei(k.varsler.some((v) => v.hjemmel === hjemmel && x.varsler.includes(v.id)), `${k.id}: ${x.id} har ikke noe varsel etter ${hjemmel}`);
    for (const f of k.mottatte_forespoersler ?? []) {
      stedet(f, h);
      nei(f.dato <= f.mottatt && f.mottatt <= h.dato, `${k.id}: forespørselen er mottatt før den ble sendt, eller etter ${h.id}`);
      // Svarer kravet nå, står datoen i svaret. Viser det til et tidligere svar uten datoen, kan den oppgis her.
      nei(!k.varsler.some((v) => v.hjemmel === '33.6.2' && v.svarer_paa.some((s) => s.element === f.element && (s.mottatt || v.henvisning.hendelse === h.id))), `${k.id} sier to steder når ${f.element} ble mottatt`);
    }
    const mottatte = (k.mottatte_forespoersler ?? []).map((f) => f.element);
    nei(new Set(mottatte).size === mottatte.length, `${k.id} oppgir to ganger når en forespørsel ble mottatt`);
  };
  const godtattFoer = new Set<ID>();
  let avsluttet: { id: ID; ved: 'trekk' | 'godtatt_avslag' } | null = null;
  for (const [nr, h] of hh.entries()) {
    if (h.type === 'brev') for (const u of h.utsagn ?? []) if (u.art === 'korrigering') nei(avsluttet?.ved !== 'trekk', `${u.id} korrigerer en påberopelse som er trukket (MM-U68)`);
    if (avsluttet && h.type === 'brev') {
      const retter = (u: Utsagn) => ['innlegg', 'korrigering', 'kunnskapsdato', 'retting_av_varseldato'].includes(u.art);
      nei(!h.krav && !h.svar && (h.utsagn ?? []).every(retter), `${h.id} sendes i saken etter at ${avsluttet.id} avsluttet den`);
    }
    if (h.type === 'brev') for (const u of h.utsagn ?? []) if (u.art === 'aksept' || u.art === 'trekk') {
      const foer = hh.slice(0, nr);
      const kjent = brevene(foer).some((b) => [...(b.svar ?? []), ...(b.krav ?? [])].some((x) => x.id === u.gjelder));
      // Forløp som begynner midt i saken, har ikke det brevet svarer på.
      if (kjent) {
        utfallene++;
        const skal = somTekst(virkningen(foer, u));
        nei(somTekst(u.utfall) === skal, `utfallet i ${u.id} er ${somTekst(u.utfall)}, og ikke ${skal}`);
        const s = brevene(foer).flatMap((b) => b.svar ?? []).find((x) => x.id === u.gjelder);
        if (u.art === 'aksept' && s && s.spor !== 'forhold' && h.part === 'TE') {
          const [regnet, sagt] = [utfallet([...foer, h], s.spor), sammenfallet((u.utfall.poster as Postutfallet[] | undefined ?? []).map((x) => x.godtatt))];
          nei(regnet === sagt, `${u.id} sier «${sagt}», og utfallet er «${regnet}»`);
        }
      }
      if (u.art === 'aksept') {
        const s = brevene(foer).flatMap((b) => b.svar ?? []).find((x) => x.id === u.gjelder);
        if (s) godtattFoer.add(s.gjelder);
      }
      if (avslutter(foer, u) || u.utfall.saken) avsluttet = { id: h.id, ved: u.art === 'trekk' ? 'trekk' : 'godtatt_avslag' };
    }
    if (h.type === 'dokument' && h.retter) nei(sett.has(h.retter), `${h.id} retter noe som ikke finnes`);
    if (erFullt(h)) dokumentet(h);
    if (h.type !== 'dokument') for (const u of h.utsagn ?? []) {
      if (u.art === 'endringsordre') for (const s of u.gjelder_ogsaa ?? []) {
        nei(!u.omfatter.includes(s.id), `${u.id} både stenger ${s.id} og lar den stå`);
        if (andre[s.id]) nei((s.hvorfor === 'avsluttet') === (avslutningen(andre[s.id]!) !== null), `${u.id} sier feil om hvorfor ${s.id} ikke stenges`);
      }
      // EO-U73: Dagene i den nye posten er det de skal bli. Uten `erstatter` legges de til dem som alt står.
      if (u.art === 'post') for (const q of Object.values(andre).flatMap((x) => kravene(x, 'TE')).flatMap((k) => (krevd(k) ? (k.poster as Krevdpost[]) : [])))
        if (u.gjelder.includes(q.id)) nei((q.bestrider ?? []).every((x) => u.erstatter?.includes(x)), `${u.id} svarer på ${q.id}, men erstatter ikke det som er bestridt`);
      // GFK-U38: Et fradrag uten beløp gjelder ingen kravpost.
      if (u.art === 'post' && u.spor === 'vederlag' && u.fradrag) nei(!u.gjelder.length, `${u.id} er et fradrag og gjelder en kravpost`);
      if (u.art === 'post' && !u.gjelder.length && u.spor === 'vederlag') nei(Boolean(u.omtale), `${u.id} sier ikke hva den gjelder`);
    }
    if (h.type === 'brev') {
      for (const u of h.utsagn ?? []) {
        if (u.art === 'varsel') { nei(u.henvisning.hendelse === h.id && !u.henvisning.sak, `${u.id} sendes i ${h.id}, men viser til et annet sted`); varselet(u, h); }
        if (u.art === 'foresporsel') { varselet(u.varsel, h); forespoerselen(u, h); nei(u.varsel.hjemmel === '33.4', `${u.id} gjelder ikke et varsel etter 33.4`); }
        if (u.art === 'bytte_av_varsel') { nei(kjente.has(u.fra), `${u.id} bytter et ukjent varsel`); u.til.forEach((v) => varselet(v, h)); bytt(u); }
        if (u.art === 'retting_av_varseldato') rett(u, h);
        if (u.art === 'kunnskapsdato') nei(kjente.get(u.varsel)?.hjemmel === '34.1.3', `${u.id} viser ikke til et varsel etter 34.1.3`);
        if (u.art === 'korrigering') {
          const k = krav.get(u.gjelder);
          nei(!k || (k.spor === 'forhold' && !k.endringsordre), `${u.id} gir en dato til noe som ikke har en (P17)`);
        }
        if (u.art === 'svar_paa_varsel') {
          const v = u.varsel ? kjente.get(u.varsel) : undefined;
          if (u.foresporsel) { stedet(u.foresporsel, h); spurtOm(u.id, u, h); }
          else nei(Boolean(v), `${u.id} viser til et ukjent varsel`);
          if (v?.hjemmel === '33.6.2') nei(!u.mener || u.mener === 'ikke_et_svar', `${u.id}: innsigelsen etter 33.6.2 viser ikke til forespørselen`);
          if (u.justering) { nei(v?.hjemmel === '34.3.3', `${u.id} svarer på en justering uten et varsel etter 34.3.3`); foerst(u.justering, h); }
          foerst(u, h);
        } else if ('foerst_gitt' in u) foerst(u, h);
      }
      foersteSvar(h);
      for (const k of h.krav ?? []) {
        krav.set(k.id, k);
        if (k.erstatter) nei(krav.has(k.erstatter), `${k.id} erstatter noe ukjent`);
        k.varsler?.forEach((v) => varselet(v, h));
        foerst(k, h);
        if (krevd(k)) { kravetHar(k, h); continue; }
        if (k.tar_opp) tattOpp(k.tar_opp, h, 'saken');
        if (k.fra_sak) {
          stedet(k.fra_sak, h);
          nei(!andre[k.fra_sak.sak.id] || kravene(andre[k.fra_sak.sak.id]!, 'TE').some((x) => x.spor === 'forhold' && x.id === k.fra_sak!.element), `${k.id} viser ikke til påberopelsen i ${k.fra_sak.sak.id}`);
        }
        nei(Boolean(k.erstatter) === [...krav.values()].some((x) => x.spor === 'forhold' && x.id !== k.id), `${k.id} er en ny påberopelse i den samme saken`);
      }
      for (const s of h.svar ?? []) {
        const k = krav.get(s.gjelder);
        if (!k) { nei(false, `${s.id} svarer på et ukjent krav`); continue; }
        nei(kravene(hh, h.part === 'BH' ? 'TE' : 'BH').some((x) => x.id === k.id), `${s.id} svarer på partens eget krav`);
        if (s.spor === 'forhold') {
          foerst(s.godkjenner, h);
          nei(innsigelsene(s).every((i) => i.varsel !== undefined && k.varsler?.some((v) => v.id === i.varsel)), `${s.id}: ukjent varsel`);
          nei(Boolean(s.innsigelser) || s.godkjenner.resultat === 'avslaatt' || !s.akseptfrist, `${s.id} har en akseptfrist, men ingenting å godta`);
          continue;
        }
        if (!krevd(k)) { nei(false, `${s.id} er i feil spor`); continue; }
        const poster = k.poster as Krevdpost[];
        nei(postene(s).map((x) => x.post).join() === poster.map((x) => x.id).join(), `${s.id} svarer ikke på hver post`);
        const heleKravet = poster.every((q) => postene(s).some((x) => x.post === q.id && stemmer(k, { x, ...leddene(q, x, etterHva) })));
        nei(s.godkjenner_hele_kravet === heleKravet, `${s.id} sier ${heleKravet ? 'ikke' : 'feil'} at hele kravet er godkjent`);
        nei(Boolean(s.maa_godtas_paa_nytt) === (heleKravet && godtattFoer.has(k.id)), `${s.id} sier feil om det må godtas på nytt (P12)`);
        for (const x of postene(s)) {
          const q = poster.find((y) => y.id === x.post);
          if (q) postsvaret(s.id, k, q, x, h);
        }
      }
    }
    sett.set(h.id, h);
  }

  /** Innsigelsen etter 33.6.2 viser til en forespørsel i et brev, og til varselet den gjaldt. */
  function spurtOm(hvem: ID, i: Extract<OmVarselet, { foresporsel: object }>, h: Brev) {
    stedet(i.foresporsel, h);
    const f = omVarslene(tom(h)).spurt.get(i.foresporsel.element);
    nei(f?.brev === i.foresporsel.hendelse, `${hvem}: ${i.foresporsel.element} er ikke en forespørsel i et brev`);
    if (f) nei(f.varsel === i.om_varsel, `${hvem}: ${i.foresporsel.element} gjaldt ikke ${i.om_varsel}`);
  }

  function postsvaret(svar: ID, k: Kravpost, q: Krevdpost, x: Postsvaret, h: Brev) {
    const sine: ID[] = q.varsler ?? [];
    const innsigelser = innsigelsene(x);
    for (const i of innsigelser) {
      foerst(i, h);
      if (i.foresporsel) spurtOm(svar, i, h);
      else {
        nei(sine.includes(i.varsel), `${svar}: posten ${x.post} bygger ikke på ${i.varsel}`);
        nei(etterHva(i.varsel) !== '33.6.2', `${svar}: innsigelsen etter 33.6.2 viser ikke til forespørselen`);
      }
      nei(INNSIGELSER[k.spor].includes(etter(i, etterHva)), `${svar}: innsigelsen mot ${gjelder(i)} er etter en annen bestemmelse enn kravet`);
    }
    nei(new Set(innsigelser.map(gjelder)).size === innsigelser.length, `${svar} har to innsigelser mot det samme for ${x.post}`);
    x.merknader?.forEach((m) => { nei(sine.includes(m.varsel), `${svar}: merknaden gjelder et annet varsel`); foerst(m, h); });
    if ('ikke_hindret' in x && x.ikke_hindret) foerst(x.ikke_hindret, h);
    if (harTall(x)) return tallet(svar, q, x, h);
    // Svaret er en oppgjørsform.
    const formene = [x.godkjenner!, ...('hvis_kravets_oppgjoersform' in x && x.hvis_kravets_oppgjoersform ? [x.hvis_kravets_oppgjoersform] : [])] as Gir[];
    formene.forEach((g) => foerst(g as { foerst_gitt?: FoerstGitt }, h));
    const kravets = 'oppgjoersform' in q ? q.oppgjoersform : null;
    const denSamme = (g: Gir) => 'oppgjoersform' in g && g.oppgjoersform === kravets;
    nei(!('dager' in q), `${svar}: en oppgjørsform i svaret på en frist`);
    if (formene[1]) {
      nei(denSamme(formene[1]) && !denSamme(formene[0]!), `${svar}: svaret for det tilfellet at kravets oppgjørsform gjelder, er om en annen form`);
      nei(krevdTall(q) === null, `${svar}: svaret tar ikke stilling til beløpet når tilbudet i ${x.post} ikke godtas`);
    } else nei(denSamme(formene[0]!) || !innsigelser.some((i) => etter(i, etterHva) === '34.3.3'), `${svar} sier ikke hva som gjelder hvis enhetsprisene gjelder, men har en innsigelse etter 34.3.3`);
    if ('krever_tilbud' in x && x.krever_tilbud) { foerst(x.krever_tilbud, h); nei(navnet(formene[0]!) !== formen(q), `${svar} krever et tilbud, men godkjenner formen i ${x.post}`); }
  }

  /** Svaret er et beløp eller dager, for hele posten eller for deler av den (svar 74 A). */
  function tallet(svar: ID, q: Krevdpost, x: Postsvaret, h: Brev) {
    const krevde = krevdTall(q);
    if (krevde === null) return nei(false, `${svar}: et beløp for ${x.post}, som er krevd uten beløp`);
    const innsigelser = innsigelsene(x);
    const deler = delene(x);
    const hele = { varsler: [...(q.varsler ?? []), ...innsigelser.map(rammer)], krevd: krevde, godkjenner: x.godkjenner as Beloep | Dager, begrenset: x.begrenset as Beloep | Dager | undefined };
    for (const y of deler ?? [hele]) {
      const tallene = [...(y.begrenset ? [y.begrenset] : []), y.godkjenner];
      tallene.forEach((g) => foerst(g, h));
      const n = [0, ...tallene.map(tallI), y.krevd];
      nei(n.every((t, i) => i === 0 || n[i - 1]! <= t), `${svar}: et tall er bedre enn det neste eller kravet`);
      if ('dager' in q) nei(n.every(Number.isInteger), `${svar}: ikke hele dager`);
      const begrenses = innsigelser.some((i) => BEGRENSER.includes(etter(i, etterHva)) && y.varsler.includes(rammer(i)));
      nei(Boolean(y.begrenset) === begrenses, `${svar}: ${begrenses ? 'mangler' : 'har'} det begrensede tallet for ${x.post}`);
    }
    // Innsigelsen gjelder ikke alle varslene posten har etter bestemmelsen, eller et varsel kravet ikke viser til.
    const maa = innsigelser.some((i) => {
      const b = etter(i, etterHva);
      const rammet = innsigelser.filter((j) => etter(j, etterHva) === b).map(rammer);
      const postens = (q.varsler ?? []).filter((v) => etterHva(v) === (b === '33.6.2' ? '33.4' : b));
      return postens.some((v) => !rammet.includes(v)) || rammet.some((v) => !postens.includes(v));
    });
    if (!deler) return nei(!maa, `${svar} fordeler ikke det krevde for ${x.post}, men innsigelsene gjelder bare en del`);
    nei(maa || deler.length > 1, `${svar}: én del av ${x.post} er hele posten`);
    const staar = x.staar_fra_foer;
    const bestridt = ordrene.filter((o) => q.bestrider?.includes(o.id));
    nei((staar !== undefined) === Boolean(q.bestrider), `${svar} sier ${q.bestrider ? 'ikke hva som står' : 'at noe står'} fra før for ${x.post}`);
    if (staar !== undefined && bestridt.length === q.bestrider?.length)
      nei(staar === bestridt.reduce((a, o) => a + (o.spor === 'vederlag' ? o.beloep ?? 0 : o.frister.reduce((d, f) => d + ('frist' in q && nr(f) === nr(q.frist) ? f.dager : 0), 0)), 0), `${svar}: ${staar} er ikke det endringsordren gir for ${x.post}`);
    nei(deler.every((y) => y.krevd > 0) && deler.reduce((a, y) => a + y.krevd, 0) === krevde - (staar ?? 0), `${svar}: delene av ${x.post} blir ikke det krevde`);
    nei(new Set(deler.map((y) => [...y.varsler].sort().join())).size === deler.length, `${svar}: to deler av ${x.post} har de samme varslene`);
    // Null for hele posten har én form, når delene ikke sier noe mer.
    nei(innsigelser.length > 0 || deler.some((y) => tallI(y.godkjenner) > 0 || y.godkjenner.foerst_gitt), `${svar}: ingen av delene av ${x.post} er godkjent, og svaret er da 0 for hele`);
    const spurte = [...omVarslene(tom(h)).spurt.values()].map((f) => f.varsel);
    const bestemmelsen = (v: ID) => etterHva(v) ?? (spurte.includes(v) ? '33.4' : undefined);
    const postens = new Set((q.varsler ?? []).map(bestemmelsen).filter((b) => b !== '33.6.2'));
    for (const y of deler) {
      nei(y.varsler.every((v) => bestemmelsen(v) !== '33.6.2' && (q.varsler?.includes(v) || spurte.includes(v))), `${svar}: en del av ${x.post} bygger på et annet varsel`);
      nei([...postens].every((b) => y.varsler.some((v) => bestemmelsen(v) === b)), `${svar}: en del av ${x.post} mangler varselet etter en av bestemmelsene`);
      // VS-U155: Byggherren svarer for hvert av varslene.
      nei(!innsigelser.some((i) => i.foresporsel) || y.varsler.filter((v) => bestemmelsen(v) === '33.4').length === 1, `${svar}: en del av ${x.post} bygger på to varsler etter 33.4`);
    }
    for (const i of innsigelser) nei(deler.some((y) => y.varsler.includes(rammer(i))), `${svar}: ingen del av ${x.post} bygger på ${rammer(i)}`);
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
  return siste?.id !== u.gjelder || /^(sammenfall|godtatt)/.test(utfallet(foer, spor)) || utfallet(foer, spor) === 'ubesvart';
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
  const brudd = kontroller(f.id, f.hendelser, f.andreSaker ?? {}, f.rekkefoelge);
  if (f.avvises) sjekk(brudd.length === 1 && brudd[0]!.includes(f.avvises), `${f.id} skulle vært avvist med «${f.avvises}»: ${brudd.join('; ')}`);
  else feil.push(...brudd);
  const alle: Record<ID, Hendelse[]> = { ...f.andreSaker, [f.sak ?? ('sak-1' in (f.andreSaker ?? {}) ? 'sak-2' : 'sak-1')]: f.hendelser };
  for (const [sak, hh] of Object.entries(f.andreSaker ?? {})) feil.push(...kontroller(`${f.id} ${sak}`, hh, Object.fromEntries(Object.entries(alle).filter(([id]) => id !== sak)), f.rekkefoelge));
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
  const u = r.id.startsWith('RS') && r.spor !== 'forhold' ? leddeneI(r.hendelser, s!).map((l) => navnet(detFoerste(l))).join(' + ')
    : utfallet(r.avvises ? r.hendelser.slice(0, -1) : r.hendelser, r.spor);
  sjekk(u === r.utfallet, `${r.id}: ${u}, og ikke ${r.utfallet}`);
}
/** FO-U10 punkt 1, FO-U11 og FO-U12: Dagene totalentreprenøren kan velge forsering for. */
function forseringsdagene(hh: Hendelse[]): number {
  const krevde = brevene(hh).flatMap((b) => b.krav ?? []).find((k) => k.spor === 'frist')!.poster[0].dager;
  const svaret = leddeneI(hh, brevene(hh).flatMap((b) => b.svar ?? []).filter((s) => s.spor === 'frist').at(-1)!)[0]!;
  if (avslutningen(hh)) return 0;
  const godtatt = brevene(hh).some((b) => b.utsagn?.some((u) => u.art === 'aksept' && u.gjelder === 's1'));
  const forholdet = utfallet(hh, 'forhold');
  const godkjent = tall(detFoerste(svaret))!;
  if (forholdet === 'godkjent') return godtatt ? 0 : krevde - godkjent;
  return godtatt ? godkjent : krevde;
}
for (const r of VF) {
  feil.push(...kontroller(r.id, r.hendelser, {}));
  sjekk(String(forseringsdagene(r.hendelser)) === r.utfallet, `${r.id}: ${forseringsdagene(r.hendelser)} dager, og ikke ${r.utfallet}`);
}
console.log(`utfallet regnet av formatet: ${regnet + VF.length} rader`);

/** Dagen, frist, dagene i fristen og dagene i fullmakten. Hentet fra EO-U77, EO-U49 punkt 52, EO-U78 og #3496. */
const DAGENE: [string, string, number | string, number, number][] = [
  // Godkjent, men ikke ført. Så sendt.
  ['SU-54', d(4), 'T1', 0, 0], ['SU-54', d(5), 'T1', 0, 10], ['SU-54', d(8), 'T1', 10, 10],
  // 10 dager bestrides, 14 godkjennes, og den nye endringsordren sendes.
  ['CF-30', d(9), 'T1', 10, 10], ['CF-30', d(12), 'T1', 10, 10], ['CF-30', d(15), 'T1', 10, 14], ['CF-30', d(20), 'T1', 14, 14],
  // På papir: sendt 18.10, og registreringen godkjent 20.10. Den første gjelder en avsluttet sak.
  ['CF-30-papir', d(7), 'T1', 0, 0], ['CF-30-papir', d(8), 'T1', 10, 10], ['CF-30-papir', d(15), 'T1', 10, 14], ['CF-30-papir', d(18), 'T1', 10, 14], ['CF-30-papir', d(20), 'T1', 14, 14],
  // Avslått: De 10 dagene står. Uten svar på forholdet teller ikke de 14.
  ['CF-30-avslag', d(15), 'T1', 10, 10], ['CF-30-uten-forholdet', d(15), 'T1', 10, 10],
  ['CF-12-D1', d(15), 17, 5, 5], ['CF-12-D1', d(15), 23, 0, 0], ['N54', d(25, 2), 'Overtakelse', 5, 5],
  // De 10 dagene står når alt som er krevd i tillegg, er tapt. Ellers teller den ene dagen for vinterarbeid (svar 74 A).
  ['LD-9', d(25, 3), 'T1', 10, 10], ['LD-9-stein', d(25, 3), 'T1', 10, 11],
];
for (const [id, naar, frist, fristen, fullmakten] of DAGENE) {
  const f = FORLOEP.find((x) => x.id === id) ?? { ...SU.find((x) => x.id === id)!, andreSaker: undefined };
  const er = dageneFor([f.hendelser, ...Object.values(f.andreSaker ?? {})], frist, naar);
  sjekk(er.fristen === fristen && er.fullmakten === fullmakten, `${id} ${naar}: ${er.fristen} dager i fristen og ${er.fullmakten} i fullmakten, og ikke ${fristen} og ${fullmakten}`);
}
console.log(`dagene i fristen og fullmakten: ${DAGENE.length}`);

/**
 * Alle tallene i svaret, regnet av `ledd.ts`. RS er kolonnen «Tallene i svaret» i tabellene. RS-46 har også begrensningen etter
 * V38, og tabellen rettes i vedtaks-PR-en. N47, N50 og LD følger svar 74 A.
 */
const J = 'enhetspriser, justert';
const [J6, J7, J67] = ['v6', 'v7', 'v6 og v7'].map((v) => `${J}, begrenset av ${v}`);
const TALLENE: [string, string][] = [
  ['RS-01', '14'], ['RS-02', '60'], ['RS-03', '0 / 100'], ['RS-04', '40 / 100'], ['RS-05', '0 / 6 / 14'], ['RS-06', `${J67} / ${J7} / ${J}`], ['RS-07', '0 / 0 / 14'], ['RS-08', `tapt / ${J67} / ${J7} / ${J}`],
  ['RS-09', '0 / 0 / 6 / 14'], ['RS-10', '0 / 0'], ['RS-11', '10 / 10'], ['RS-12', '60 / 40'], ['RS-13', '120'], ['RS-14', '4 / 14'], ['RS-15', '4 / 10'], ['RS-15a', '6 / 10'], ['RS-15b', '6 / 10'],
  ['RS-17', `${J7} / ${J}`], ['RS-18', '0 / 100 + 0 / 50'], ['RS-19', '0 / 100 + 50'], ['RS-19a', '100 / 150'], ['RS-20', 'regningsarbeid'], ['RS-21', 'tapt / regningsarbeid'],
  ['RS-22', 'regningsarbeid, begrenset av v6 / regningsarbeid'], ['RS-23', `${J7} / ${J}`], ['RS-26', '0 / 6 / 14 + 5'], ['RS-27', '0 / 6 / 14'], ['RS-28', 'enhetspriser, begrenset av v6 / enhetspriser'],
  ['RS-29', '0 / 0 / 0 / 6 / 14'], ['RS-30', '0 / 14'], ['RS-31', `regningsarbeid / ${J7} / ${J}`], ['RS-32', '0 / 12'], ['RS-33', '8 / 14'], ['RS-34', '9 / 14'], ['RS-36', '0 + 80'], ['RS-37', '40 / 120 + 80'],
  ['RS-40', '0 / 0 / 14'], ['RS-41', '14'], ['RS-42', `${J67} / ${J7} / ${J}`], ['RS-43', '5 / 11'], ['RS-44', '0 / 14'], ['RS-45', `enhetspriser / ${J7} / ikke sagt`],
  ['RS-46', `tapt / enhetspriser, begrenset av v6 / ${J67} / ${J7} / ikke sagt`],
  ['N47', '3 / 9 / 14'], ['N50', '2 / 5 / 11'], ['CF-21', `enhetspriser, begrenset av v6 / ${J6} / ikke sagt`], ['CF-31-34.1.3', `regningsarbeid, begrenset av v6 / enhetspriser, begrenset av v6 / ${J67} / ${J7} / ikke sagt`],
  ['LD-1', '0 / 6 / 11'], ['LD-2', '100 / 250'], ['LD-3', 'regningsarbeid, begrenset av v2 / regningsarbeid'],
  ['LD-3-avslag', `enhetspriser, begrenset av v2 og v6 / enhetspriser, begrenset av v6 / ${J67} / ${J7} / ikke sagt`], ['LD-4', '5 / 10'], ['LD-5-9', '4 / 8'], ['LD-5-10', '4 / 8'],
  ['LD-6-stein', '2 / 7 / 10'], ['LD-6-vinter', '5 / 7 / 10'], ['LD-6-fire', '3 / 7 / 10'], ['LD-7', '3 / 12'], ['LD-8', '0 / 0 / 7 / 14'], ['LD-9', '0 / 11 / 14'], ['LD-9-stein', '11 / 14'],
  ['LD-10', `regningsarbeid, begrenset av v6 / regningsarbeid / ${J7} / ${J}`], ['CF-19', 'enhetspriser'],
];
for (const [id, fasit] of TALLENE) {
  const hh = (FORLOEP.find((f) => f.id === id) ?? RS.find((r) => r.id === id))!.hendelser;
  const s = brevene(hh).flatMap((b) => b.svar ?? []).filter((x) => x.spor !== 'forhold').at(-1)!;
  const er = leddeneI(hh, s).map((l) => [...l.ledd.map((x) => x.gir), l.ellers].map(navnet).join(' / ')).join(' + ');
  sjekk(er === fasit, `${id}: tallene i svaret er ${er}, og ikke ${fasit}`);
}
/** Der kolonnen bare er tall, kontrolleres lista mot den. */
let iTabellen = 0;
for (const [, id, kolonnen] of les('tabeller.md').matchAll(/^\| (RS-\d+[a-z]?) \|[^|]*\|[^|]*\| ([^|]*) \|/gm)) {
  const bareTall = kolonnen!.replace(' fordi fremdriften ikke ble hindret', '').match(/^(\d+(?: \/ \d+)*)(?:\.|$)/)?.[1];
  const fasit = TALLENE.find(([x]) => x === id)?.[1];
  sjekk(Boolean(fasit) || kolonnen!.startsWith('Utgått') || id === 'RS-24', `${id} mangler i lista over tallene`);
  if (bareTall) { iTabellen++; sjekk(fasit === bareTall, `${id}: ${fasit} i lista, og ${bareTall} i tabellen`); }
}
console.log(`tallene i svaret: ${TALLENE.length} svar, ${iTabellen} av dem lest av tabellen`);

/** Sammenfallet når byggherren krever et tilbud, og når de ikke gjør det (OV-U115 punkt 5a og 25). */
const SAMMENFALLET: [string, string][] = [
  ['CF-18', 'sammenfall: venter på tilbud + enhetspriser + 0'], ['CF-28-tilbud', 'godtatt: venter på tilbud'], ['CF-28-avslag', 'sammenfall: oppgjørsformen avslått'],
  // Regningsarbeid foran avslaget på justeringen, og bare avslaget (V31).
  ['CF-31', 'sammenfall: regningsarbeid'], ['N65', 'sammenfall: enhetspriser'],
];
for (const [id, fasit] of SAMMENFALLET) { const u = utfallet(FORLOEP.find((f) => f.id === id)!.hendelser, 'vederlag'); sjekk(u === fasit, `${id}: ${u}, og ikke ${fasit}`); }

/** Frafallet fra fasiten. */
const forloepet = (id: string) => (FORLOEP.find((f) => f.id === id) ?? [...SU, ...GP].find((r) => r.id === id))!.hendelser;
const FRAFALT: [string, ID, string][] = [
  ['C6', 's2', 'v1 P2'], ['C6', 's3', ''], ['N5', 's3', 'v1 P1'], ['N17', 's1', 'v1 P1'], ['N31', 's2', 'v1 P1'], ['N31', 's3', ''],
  ['N13', 's2', 'v1 P1'], ['N30', 's1', ''], ['N16', 's2', ''], ['N29', 's1', ''], ['C8', 'u2', ''],
  ['GP-03', 'u3', 'v1'], ['SU-19', 's2', 'v1 P1'], ['N19', 's3', ''], ['N6', 's2', ''], ['CF-3', 's1', 'v1 P2'], ['CF-3', 's2', ''],
];
for (const [f, s, fasit] of FRAFALT) sjekk(frafalt(forloepet(f), s).join() === fasit, `${f} ${s}: frafalt «${frafalt(forloepet(f), s).join()}», og ikke «${fasit}»`);
console.log(`frafallet: ${FRAFALT.length} svar, utfallet i godtakelsen og trekket: ${utfallene}`);

// ── En feil lagt inn for hver regel ──
type Felt = Record<string, unknown>;
/** Forløpet eller raden, stedet i dataene, den nye verdien, og det bruddet skal si. `undefined` fjerner feltet. */
const FEILENE: [string, string, unknown, string][] = [
  // Svaret og godtakelsen
  ['CF-1', '4.utsagn.0.utfall.poster.0.innsigelser', ['v5'], 'utfallet i'],
  ['CF-31-34.1.3', '2.utsagn.0.utfall.poster.0.godtatt.begrenset_av', undefined, 'utfallet i'],
  ['CF-21', '2.utsagn.0.utfall.poster.0.godtatt.begrenset_av', undefined, 'utfallet i'],
  ['LD-3', '3.utsagn.0.utfall.poster.0.godtatt', { kravet_tapt: true }, 'utfallet i'],
  ['LD-9', '4.utsagn.0.utfall.poster.0.godtatt.dager', 10, 'utfallet i'],
  // Oppgjørsformen
  ['CF-31', '1.svar.0.poster.0.hvis_kravets_oppgjoersform', undefined, 'sier ikke hva som gjelder hvis enhetsprisene gjelder'],
  ['CF-31', '1.svar.0.poster.0.hvis_kravets_oppgjoersform', { oppgjoersform: 'regningsarbeid' }, 'er om en annen form'],
  ['CF-2', '1.svar.0.poster.0.hvis_kravets_oppgjoersform', { oppgjoersform: 'enhetspriser', justert: true }, 'er om en annen form'],
  ['RS-06', '1.svar.0.poster.0.godkjenner', { beloep: 80 }, 'krevd uten beløp'],
  ['N20', '1.svar.0.poster.0.godkjenner', { oppgjoersform: 'enhetspriser' }, 'en oppgjørsform i svaret på en frist'],
  ['CF-1', '3.svar.0.poster.0', { id: 'x', post: 'P1', godkjenner: { oppgjoersform: 'regningsarbeid' }, hvis_kravets_oppgjoersform: { oppgjoersform: 'enhetspriser' } }, 'tar ikke stilling til beløpet'],
  // Innsigelsene
  ['CF-1', '3.svar.0.poster.0.innsigelser.1', { varsel: 'v5', mener: 'mangler' }, 'to innsigelser mot det samme'],
  ['F36', '2.svar.0.poster.0.innsigelser', [{ varsel: 'v1', mener: 'for_sent' }], 'er etter en annen bestemmelse'],
  ['F36', '2.svar.0.poster.0.merknader.0.varsel', 'v9', 'merknaden gjelder et annet varsel'],
  ['RS-19', '0.krav.0.poster.0.varsler', undefined, 'bygger ikke på v5'],
  ['N64', '4.svar.0.poster.0.innsigelser.0.om_varsel', 'v2', 'gjaldt ikke v2'],
  // Tallene
  ['RS-05', '1.svar.0.poster.0.begrenset', undefined, 'mangler det begrensede tallet'],
  ['RS-03', '1.svar.0.poster.0.begrenset', { beloep: 40 }, 'har det begrensede tallet'],
  ['N50', '4.svar.0.poster.0.deler.1.begrenset', { dager: 6 }, 'bedre enn det neste'],
  ['LD-2', '1.svar.0.poster.0.deler.0.godkjenner.beloep', 210, 'bedre enn det neste eller kravet'],
  ['N20', '1.svar.0.poster.0.begrenset.dager', 2.5, 'ikke hele dager'],
  // Delene
  ['RS-43', '3.svar.0.poster.0', { id: 'x', post: 'T1', innsigelser: [{ foresporsel: { hendelse: 'bf', dato: d(2), element: 'f1' }, om_varsel: 'v2', mener: 'for_sent' }], godkjenner: { dager: 11 } }, 'fordeler ikke det krevde'],
  ['N64', '4.svar.0.poster.0', { id: 'x', post: 'T1', innsigelser: [{ foresporsel: { hendelse: 'b3', dato: d(10, 3), element: 'f1' }, om_varsel: 'v1', mener: 'mangler' }], godkjenner: { dager: 14 } }, 'fordeler ikke det krevde'],
  ['LD-2', '1.svar.0.poster.0', { id: 'x', post: 'P1', innsigelser: [{ varsel: 'v1', mener: 'for_sent' }], godkjenner: { beloep: 250 } }, 'fordeler ikke det krevde'],
  ['N20', '1.svar.0.poster.0', { id: 'x', post: 'T1', deler: [{ varsler: ['v1', 'v2'], krevd: 14, godkjenner: { dager: 14 } }] }, 'er hele posten'],
  ['LD-5-9', '3.svar.0.poster.0.deler.0.krevd', 10, 'blir ikke det krevde'],
  ['LD-1', '3.svar.0.poster.0.deler.1.varsler', ['v1', 'v4'], 'har de samme varslene'],
  ['LD-1', '3.svar.0.poster.0.deler.1.varsler', ['v2'], 'mangler varselet etter en av bestemmelsene'],
  ['LD-1', '3.svar.0.poster.0.deler.1.varsler', ['v2', 'v1', 'v4'], 'to varsler etter 33.4'],
  ['LD-1', '3.svar.0.poster.0.deler.1.varsler', ['v2', 'v3', 'v4'], 'bygger på et annet varsel'],
  ['LD-1', '3.svar.0.poster.0.innsigelser.0.varsel', 'v9', 'ingen del av T1 bygger på v9'],
  ['CF-16', '5.svar.0.poster.0.deler', [{ varsler: ['v1'], krevd: 200, godkjenner: { beloep: 0 } }, { varsler: ['v2'], krevd: 100, godkjenner: { beloep: 0 } }], 'er da 0 for hele'],
  ['LD-9', '3.svar.1.poster.0.staar_fra_foer', undefined, 'sier ikke hva som står'],
  ['LD-9', '3.svar.1.poster.0.staar_fra_foer', 12, 'er ikke det endringsordren gir'],
  ['LD-1', '3.svar.0.poster.0.staar_fra_foer', 2, 'at noe står fra før'],
  ['RS-02', '1.svar.0.godkjenner_hele_kravet', true, 'feil at hele kravet er godkjent'],
  ['RS-01', '1.svar.0.godkjenner_hele_kravet', false, 'ikke at hele kravet er godkjent'],
  ['N37', '3.svar.0.maa_godtas_paa_nytt', undefined, 'godtas på nytt'],
  ['CF-18', '2.svar.0.poster.0.godkjenner', { oppgjoersform: 'regningsarbeid' }, 'krever et tilbud, men godkjenner formen'],
  ['CF-19', '4.svar.0.gjelder', 'k1', 'svarer på partens eget krav'],
  // Forespørselen
  ['N62', '3.svar.0.poster.0.innsigelser.0.varsel', 'v2', 'viser ikke til forespørselen'],
  ['CF-5', '3.utsagn.1.mener', 'for_sent', 'viser ikke til forespørselen'],
  ['CF-5', '3.utsagn.0.foresporsel.element', 'v1', 'er ikke en forespørsel'],
  ['CF-5', '2.utsagn.0.svarer_paa.0.mottatt', d(2), 'mottatt før den ble sendt'],
  ['N64', '3.krav.0.mottatte_forespoersler.0.mottatt', d(9, 3), 'mottatt før den ble sendt'],
  ['F35', '4.krav.0.varsler.1.id', 'v9', 'har to svar'],
  ['F70', '3.krav.0.varsler.1.svarte', 'dager', 'er to varsler'],
  ['N53', '0.krav.1.varsler.1', undefined, 'har det første svaret på f1'],
  ['N62', '2.krav.0.varsler.1', undefined, 'har det første svaret på f1'],
  ['CF-22', '0.krav.1.varsler.0.forespoersel_om_dagene.svar.dager.0.dager', 8, 'har ikke forespørselen'],
  ['CF-22', '0.krav.1.varsler.0.forespoersel_om_dagene.svar', undefined, 'har ikke forespørselen'],
  ['CF-24', '4.utsagn.0.til.1', undefined, 'har det første svaret på f1'],
  ['CF-27', '4.krav.0.varsler.1.henvisning', { hendelse: 'b4', dato: d(16) }, 'har to svar'],
  ['N62', '2.krav.0.mottatte_forespoersler', [{ hendelse: 'b2', dato: d(10, 3), element: 'f1', mottatt: d(11, 3) }], 'to steder når f1'],
  ['N64', '3.krav.0.mottatte_forespoersler.1', { hendelse: 'b3', dato: d(10, 3), element: 'f1', mottatt: d(12, 3) }, 'oppgir to ganger'],
  ['CF-4', '0.krav.1.varsler.0.forespoersel_om_dagene.svar', undefined, 'har ikke forespørselen'],
  ['CF-4', '0.krav.1.varsler.0.forespoersel_om_dagene.mottatt', undefined, 'har ikke forespørselen'],
  // Varselet, dokumentet og to saker
  ['N1', '0.innhold.0.varsel_id', 'v9', 'har en annen ID i e1'],
  ['N1', '0.innhold.0.hjemmel', '34.1.3', 'etter en annen bestemmelse'],
  ['CF-7', '0.samme_som', undefined, 'ikke at det er det samme dokumentet'],
  ['CF-7', '0.innhold.0.varsel_id', 'v8', 'ikke de samme varslene'],
  ['N27', '2.innhold.0.id', 'nytt', 'har ingen av punktene'],
  ['N27', '2.innhold.0.varsel_id', 'v8', 'et annet punkt fra før'],
  ['N48', '0.krav.1.poster.0.tar_opp.hendelse', 'b2', 'finnes ikke i b2'],
  ['CF-8', '0.krav.0.fra_sak.hendelse', 'a2', 'finnes ikke før'],
  ['N5', '3.svar.0.poster.0.innsigelser.0.foerst_gitt.henvisning.element', 'k1', 'k1 finnes ikke i b2'],
  ['N57', '0.utsagn.0.henvisning.hendelse', 'b0', 'viser til et annet sted'],
  // Datoene
  ['CF-15', '3.utsagn.0.fra', d(2, 3), 'retter en dato'],
  ['CF-15', '3.utsagn.0.til', d(6, 3), 'er senere enn b1'],
  ['N6', '3.utsagn.0.til.0.id', 'v1', 'bytter til det samme varselet'],
  ['F24', '2.krav.0.varsler.0.gjelder', 'vinterarbeid', 'er to varsler'],
  ['F37', '3.utsagn.0.varsel', 'v0', 'viser ikke til et varsel etter 34.1.3'],
  // Endringsordren
  ['CF-9', '0.utsagn.0.gjelder_ogsaa.0.hvorfor', 'avsluttet', 'hvorfor sak-1 ikke stenges'],
  ['CF-9', '0.utsagn.0.omfatter', ['sak-1'], 'både stenger'],
  ['CF-10-fradrag', '0.utsagn.1.gjelder', ['P1'], 'er et fradrag og gjelder en kravpost'],
  ['CF-10-post', '0.utsagn.1.omtale', undefined, 'sier ikke hva den gjelder'],
  ['CF-30', '1.utsagn.1.erstatter', undefined, 'erstatter ikke det som er bestridt'],
  ['CF-30-papir', '1.utsagn.1.erstatter', undefined, 'erstatter ikke det som er bestridt'],
  ['CF-18', '3.utsagn.0.utfall.poster.0.godtatt', { oppgjoersform: 'regningsarbeid' }, 'og utfallet er'],
  ['CF-28-avslag', '2.utsagn.0.utfall.poster.0.godtatt', { venter_paa: 'tilbud' }, 'og utfallet er'],
  // Kravet
  ['N43', '0.krav.0.poster.0.beloep', -50, 'er ikke over 0'],
  ['N20', '0.krav.0.poster.0.dager', 2.5, 'er ikke hele dager'],
  ['N43', '0.krav.0.trekker', ['P1'], 'både krevd og trukket'],
  ['CF-18', '0.krav.0.poster.1', { id: 'P2', betegnelse: 'P2', beskrivelse: 'x', saerskilt: 'rigg_og_drift', beloep: 1 }, 'to poster for rigg og drift'],
  ['C3', '0.utsagn.0', { art: 'varsel', id: 'x', hjemmel: '34.1.2', henvisning: { hendelse: 'b1', dato: d(2, 3) } }, 'både i kravet og for seg'],
];
for (const [id, sti, verdien, venter] of FEILENE) {
  const f = FORLOEP.find((x) => x.id === id) ?? { ...[...SU, ...RS, ...GP].find((x) => x.id === id)!, andreSaker: undefined };
  const kopi = structuredClone(f.hendelser);
  const deler = sti.split('.');
  const siste = deler.pop()!;
  const maal = deler.reduce((o, n) => o[n] as Felt, kopi as unknown as Felt);
  if (verdien === undefined && Array.isArray(maal)) maal.splice(Number(siste), 1);
  else if (verdien === undefined) delete maal[siste];
  else maal[siste] = verdien;
  const brudd = kontroller(id, kopi, f.andreSaker ?? {}, 'rekkefoelge' in f ? f.rekkefoelge : []);
  sjekk(brudd.some((x) => x.includes(venter)), `${id}: «${sti}» skulle gitt «${venter}», og ga: ${brudd.join('; ') || 'ingenting'}`);
}
console.log(`feil lagt inn: ${FEILENE.length}`);

/** Par som bare skiller seg i én opplysning, må ha ulik form. */
const PARENE = [['CF-6-6', 'CF-6-14'], ['CF-10-post', 'CF-10-fradrag'], ['CF-11-overslag', 'CF-11-tilbud'], ['CF-12-D1', 'CF-12-D2'], ['CF-17-avslag', 'CF-17-tapt'],
  ['CF-28-avslag', 'CF-28-tilbud'], ['CF-29-krav', 'CF-29-annen'], ['LD-5-9', 'LD-5-10'], ['LD-6-stein', 'LD-6-vinter']];
for (const [a, b] of PARENE) sjekk(JSON.stringify(forloepet(a!)) !== JSON.stringify(forloepet(b!)), `${a} og ${b} har samme form`);
console.log(`par: ${PARENE.length}`);

console.log(feil.length ? `\n${feil.length} feil\n${feil.join('\n')}` : '\n0 feil');
process.exitCode = feil.length ? 1 : 0;
