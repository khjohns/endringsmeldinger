/**
 * Kontrollerer at hvert forløp og hver rad på vedtaksgrenen finnes i dataene, at henvisningene i dem treffer, og at
 * utfallet og frafallet kan regnes rett av formatet. Kjør: node formatkontroll.ts
 */
import { execFileSync } from 'node:child_process';
import type {
  Brev, Dokument, ForespoerselOmDagene, Fristkrav, Fristutfall, FoerstGitt, Hendelse, Henvisning, HenvisningTilAnnenSak, ID, Innsigelse, Krav, Part, Svar, Utfall, Utsagn, Varsel,
  Vederlagskrav, Vederlagsutfall,
} from './formatet.ts';
import { d } from './formatbyggere.ts';
import { FORLOEP } from './formatforloepene.ts';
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
type Ledetpost = Extract<Svar, { poster: unknown }>['poster'][number];
type Svarverdi = Ledetpost['ellers'];
const postene = (s: Svar): Ledetpost[] => (s.spor === 'forhold' ? [] : s.poster);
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
function tall(g: Svarverdi): number | null {
  if ('deler' in g && g.deler) return (g.deler as ({ beloep: number } | { dager: number })[]).reduce((sum, x) => sum + ('beloep' in x ? x.beloep : x.dager), 0);
  if ('beloep' in g && g.beloep !== undefined) return g.beloep;
  return 'dager' in g && g.dager !== undefined ? g.dager : null;
}
function navnet(g: Svarverdi): string {
  if ('kravet_tapt' in g) return 'tapt';
  if ('ikke_sagt' in g) return 'ikke sagt';
  if ('oppgjoersform_avslaatt' in g) return 'oppgjørsformen avslått';
  if ('oppgjoersform' in g)
    return [g.oppgjoersform, g.justert ? 'justert' : '', g.begrenset_av ? `begrenset av ${g.begrenset_av.join(' og ')}` : ''].filter(Boolean).join(', ');
  return String(tall(g));
}
/** Varselet innsigelsen gjelder, eller forespørselen etter 33.6.2. */
const gjelder = (i: Innsigelse): ID => (i.foresporsel ? i.foresporsel.element : i.varsel);
const innsigelsene = (x: { ledd?: { innsigelser?: Innsigelse[] }[] }): Innsigelse[] => (x.ledd ?? []).flatMap((l) => l.innsigelser ?? []);
const foerste = (x: Ledetpost): Svarverdi => x.ledd?.[0].godkjenner ?? x.ellers;
type Krevdpost = Kravpost['poster'][number];
/** Beløpet eller dagene i kravet, eller null når det er en oppgjørsform uten et beløp. */
const krevdTall = (q: Krevdpost): number | null => ('dager' in q ? q.dager : 'beloep' in q ? q.beloep : null);
const formen = (q: Krevdpost) => ('oppgjoersform' in q ? [q.oppgjoersform, 'justert' in q && q.justert ? 'justert' : ''].filter(Boolean).join(', ') : '');

/** P12: Svaret stemmer med posten uten et ledd. Merknadene leses ikke. */
function stemmer(k: Kravpost, x: Ledetpost): boolean {
  const q = (k.poster as Krevdpost[]).find((y) => y.id === x.post);
  if (!q || x.ledd || ('krever_tilbud' in x && x.krever_tilbud)) return false;
  return krevdTall(q) === null ? navnet(x.ellers) === formen(q) : tall(x.ellers) === krevdTall(q);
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
  if (!godtatt && (!alt || harGodtatt)) return 'ikke sammenfall';
  return sammenfallet(postene(svar).map(detGodtatte));
}
/**
 * Det totalentreprenøren godtar for posten. Det første leddet bestemmer det. Krever byggherren et tilbud, er det ikke noe
 * sammenfall om posten (OV-U115 punkt 5a og 25).
 */
const detGodtatte = (x: Ledetpost) => ('krever_tilbud' in x && x.krever_tilbud ? { venter_paa: 'tilbud' as const } : foerste(x));
function sammenfallet(poster: (Svarverdi | { venter_paa: 'tilbud' })[]): string {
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
  if (s.spor === 'forhold') return 'resultat' in s.ellers && s.ellers.resultat === 'avslaatt' ? { ...bort, saken: 'avsluttet' } : { ...bort, forholdet: 'tapt' };
  const k = alle.find((x) => x.id === s.gjelder) as Kravpost;
  // Alle innsigelsene i svaret på posten er godtatt (P12).
  const poster = postene(s).map((x) => ({
    post: x.post,
    krevd: detKrevde((k.poster as Krevdpost[]).find((q) => q.id === x.post)!),
    godtatt: detGodtatte(x),
    ...(x.ledd ? { ledd: x.ledd[0].id } : {}),
    ...(innsigelsene(x).length ? { innsigelser: innsigelsene(x).map(gjelder) as [ID, ...ID[]] } : {}),
  })) as [Vederlagsutfall];
  const forholdet = alle.some((x) => x.spor === 'forhold') ? utfallet(foer, 'forhold') : 'godkjent';
  return forholdet === 'godkjent' || forholdet === 'frafalt' ? { poster } : { poster, betinget: true };
}
const somTekst = (u: Utfall) => JSON.stringify([
  (u.poster as Postutfallet[] | undefined)?.map((x) => [x.post, verdi(x.krevd), verdi(x.godtatt), x.ledd ?? '', x.innsigelser ?? []]) ?? [],
  'betinget' in u && u.betinget === true, u.forholdet ?? '', u.faller_bort ?? [], u.saken ?? '']);
let utfallene = 0;

/**
 * P12 og P13: Innsigelsene et svar frafaller, som «varsel post», funnet av ID-ene. Formatet har ikke noe felt for det.
 * Et svar bare på varselet gjelder hver post som siden bygger på det. Når byggherren svarer på kravet, deles det på postene.
 */
function frafalt(hh: Hendelse[], id: ID): string[] {
  let staar: { varsel: ID; post: ID; spor?: Svar['spor'] }[] = [];
  const tekst = (x: { varsel: ID; post: ID }) => `${x.varsel} ${x.post}`.trim();
  const spurtOm = new Map(brevene(hh).flatMap((b) => (b.utsagn ?? []).flatMap((u) => (u.art === 'foresporsel' ? [[u.id, u.varsel.id] as const] : []))));
  for (const b of brevene(hh)) {
    // Bygger posten på et annet varsel, er innsigelsen mot det gamle ikke frafalt.
    for (const u of b.utsagn ?? []) if (u.art === 'bytte_av_varsel') staar = staar.filter((x) => !(x.varsel === u.fra && u.poster.includes(x.post)));
    for (const u of b.utsagn ?? []) if (u.art === 'svar_paa_varsel') {
      const om = u.foresporsel ? u.foresporsel.element : u.varsel;
      const foer = staar.filter((x) => x.varsel === om);
      if (u.id === id) return u.mener ? [] : foer.map(tekst);
      staar = staar.filter((x) => x.varsel !== om);
      if (u.mener) staar.push({ varsel: om, post: '' });
    }
    for (const s of b.svar ?? []) {
      const svarene = s.spor === 'forhold' ? [{ ledd: s.ledd, post: '' }] : postene(s);
      const krav = brevene(hh).flatMap((x) => x.krav ?? []).find((k) => k.id === s.gjelder);
      const bygger = (om: ID): ID[] => {
        const v = spurtOm.get(om) ?? om;
        if (!krav || !krevd(krav)) return krav?.varsler?.some((x) => x.id === v) ? [''] : [];
        return (krav.poster as Krevdpost[]).filter((q) => q.varsler?.includes(v)).map((q) => q.id);
      };
      staar = staar.flatMap((x) => (x.spor || !bygger(x.varsel).length ? [x] : bygger(x.varsel).map((post) => ({ varsel: x.varsel, post, spor: s.spor }))));
      const naa = svarene.flatMap((x) => innsigelsene(x).map((i) => ({ varsel: gjelder(i), post: x.post, spor: s.spor })));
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
      const x = foerste(s.poster.find((y) => y.post === q.id)!);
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
  return s?.spor === 'forhold' && 'resultat' in s.ellers && s.ellers.resultat === 'avslaatt';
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
const REKKE: string[] = ['32.2', '33.4', '33.6.2', 'ikke_hindret', '33.6.1', '34.1.2', '34.1.3', 'annen_oppgjoersform', '34.3.3'];
/**
 * Avslaget på justeringen er etter 34.1.2 og foran 34.1.3 og 34.3.3 (VS-U158 og V30). Mener byggherren også at en annen
 * oppgjørsform gjelder, står den foran avslaget, for avslaget forutsetter totalentreprenørens oppgjørsform (V31).
 */
const REKKE_MED_AVSLAG: string[] = ['34.1.2', 'annen_oppgjoersform', 'ingen_justering', '34.1.3', '34.3.3'];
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
  const datoene = new Map<ID, string>();
  const punktene = new Map<ID, { dokument: ID; varsel?: ID }>();
  const alle = [hh, ...Object.values(andre)];
  const ordenen = ordnet(alle, rekke);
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
    const nye = u.til.map((v) => v.id);
    nei(!nye.includes(u.fra), `${u.id} bytter til det samme varselet`);
    for (const [id, k] of krav) {
      if (!k.varsler?.some((v) => v.id === u.fra)) continue;
      const varsler = [...k.varsler, ...u.til];
      if (!krevd(k)) { if (u.poster.includes(k.id)) krav.set(id, { ...k, varsler } as Krav); continue; }
      const poster = (k.poster as Krevdpost[]).map((q) => (u.poster.includes(q.id) ? { ...q, varsler: q.varsler?.flatMap((v) => (v === u.fra ? nye : [v])) } : q));
      krav.set(id, { ...k, varsler, poster } as Kravpost);
    }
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
          if (u.foresporsel) { stedet(u.foresporsel, h); nei(omVarslene(tom(h)).spurt.has(u.foresporsel.element), `${u.id}: ${u.foresporsel.element} er ikke en forespørsel i et brev`); }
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
          foerst(s.ellers as object, h);
          nei(innsigelsene(s).every((i) => i.varsel !== undefined && k.varsler?.some((v) => v.id === i.varsel)), `${s.id}: ukjent varsel`);
          nei(Boolean(s.ledd) || !('resultat' in s.ellers) || s.ellers.resultat === 'avslaatt' || !s.akseptfrist, `${s.id} har en akseptfrist, men ingenting å godta`);
          continue;
        }
        if (!krevd(k)) { nei(false, `${s.id} er i feil spor`); continue; }
        const poster = k.poster as Krevdpost[];
        nei(postene(s).map((x) => x.post).join() === poster.map((x) => x.id).join(), `${s.id} svarer ikke på hver post`);
        const heleKravet = postene(s).every((x) => stemmer(k, x));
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

  function postsvaret(svar: ID, k: Kravpost, q: Krevdpost, x: Ledetpost, h: Brev) {
    const { spurt } = omVarslene(tom(h));
    const sine = new Set(q.varsler ?? []);
    const hjemmelen = (i: Innsigelse) => (i.foresporsel ? '33.6.2' : (kjente.get(i.varsel)?.hjemmel ?? ''));
    const rekke = x.ledd?.some((l) => l.hvis === 'ingen_justering') ? REKKE_MED_AVSLAG : REKKE;
    const plass = (x.ledd ?? []).map((l) => {
      if (l.hvis !== 'varselet') { foerst(l, h); return rekke.indexOf(l.hvis as string); }
      l.innsigelser.forEach((i) => {
        if (i.foresporsel) { stedet(i.foresporsel, h); nei(spurt.get(i.foresporsel.element)?.brev === i.foresporsel.hendelse, `${svar}: ${i.foresporsel.element} er ikke en forespørsel i et brev`); }
        else {
          nei(sine.has(i.varsel), `${svar}: posten ${x.post} bygger ikke på ${i.varsel}`);
          nei(hjemmelen(i) !== '33.6.2', `${svar}: innsigelsen etter 33.6.2 viser ikke til forespørselen`);
        }
        foerst(i, h);
      });
      const hjemler = new Set(l.innsigelser.map(hjemmelen));
      nei(hjemler.size === 1, `${svar}: et ledd har innsigelser etter flere bestemmelser`);
      return rekke.indexOf([...hjemler][0]!);
    });
    nei(plass.every((n, i) => n >= 0 && (i === 0 || n > plass[i - 1]!)), `${svar}: leddene for ${x.post} står i feil rekkefølge`);
    const gg = [...(x.ledd ?? []).map((l) => l.godkjenner), x.ellers] as Svarverdi[];
    for (const [nr, g] of gg.entries()) {
      if ('foerst_gitt' in g) foerst(g, h);
      if ('deler' in g && g.deler) {
        const deler = g.deler as { varsel: ID; foerst_gitt?: FoerstGitt }[];
        nei(new Set(deler.map((y) => y.varsel)).size === deler.length, `${svar}: et varsel har to deler`);
        deler.forEach((y) => { foerst(y, h); nei(sine.has(y.varsel) || [...spurt.values()].some((z) => z.varsel === y.varsel), `${svar}: en del bygger på et annet varsel`); });
      }
      if ('oppgjoersform' in g) {
        // Begrensningen gjelder alle innsigelsene i leddet, og ellers bare innsigelser i leddene etter (P15).
        const her = innsigelsene({ ledd: (x.ledd ?? []).slice(nr, nr + 1) }).map(gjelder);
        const etter = innsigelsene({ ledd: (x.ledd ?? []).slice(nr + 1) }).filter((i) => ['34.1.3', '34.3.3'].includes(hjemmelen(i))).map(gjelder);
        const av: ID[] = g.begrenset_av ?? [];
        nei(her.every((v) => av.includes(v)) && av.every((v) => her.includes(v) || etter.includes(v)), `${svar}: begrensningen gjelder andre varsler enn innsigelsene`);
      }
      if ('kravet_tapt' in g) nei(krevdTall(q) === null && plass[nr] === rekke.indexOf('34.1.2'), `${svar}: bare 34.1.2 kan gi at et krav uten beløp er tapt`);
    }
    // Avslaget på justeringen står foran innsigelsen etter 34.1.3 eller 34.3.3, og da sier svaret ikke hva som gjelder ellers
    // (VS-U158, og arbeidsvalget V30 når bare 34.1.3 kom for sent).
    const avslaar = (x.ledd ?? []).findIndex((l) => l.hvis === 'ingen_justering');
    const begrenser = innsigelsene(x).some((i) => ['34.1.3', '34.3.3'].includes(hjemmelen(i)));
    nei(('ikke_sagt' in x.ellers) === avslaar >= 0 && (avslaar < 0 || begrenser), `${svar}: bare et avslag på justeringen med en innsigelse etter kan la resten stå usagt`);
    nei(!begrenser || formen(q) !== 'enhetspriser, justert' || navnet(x.ellers) !== 'enhetspriser', `${svar}: avslaget på justeringen står etter innsigelsen`);
    if ('krever_tilbud' in x && x.krever_tilbud) { foerst(x.krever_tilbud, h); nei(navnet(x.ellers) !== formen(q), `${svar} krever et tilbud, men godkjenner formen i ${x.post}`); }
    const n = gg.map(tall).filter((t): t is number => t !== null);
    nei([...n, krevdTall(q) ?? Infinity].every((t, i, l) => i === 0 || l[i - 1]! <= t), `${svar}: et tall er bedre enn det neste eller kravet`);
    x.merknader?.forEach((m) => { nei(sine.has(m.varsel), `${svar}: merknaden gjelder et annet varsel`); foerst(m, h); });
    if (k.spor !== 'frist' || !('dager' in q)) return;
    // Innsigelsen etter 33.6.2 rammer bare dagene byggherren sier bygger på varselet de spurte om. Bygger fristen på flere
    // varsler, eller på et annet, har alle tallene en del for hvert varsel, unntatt 0 (VS-U155 og VS-U157). Er alle 0, sier
    // innsigelsen selv hvor mange dager det gjelder.
    const etter = innsigelsene(x).filter((i) => i.foresporsel !== undefined);
    const spurtOm = etter.flatMap((i) => spurt.get(gjelder(i))?.varsel ?? []);
    const varslene = new Set([...spurtOm, ...k.varsler.filter((v) => v.hjemmel === '33.4' && sine.has(v.id)).map((v) => v.id)]);
    const flere = spurtOm.length > 0 && varslene.size > new Set(spurtOm).size;
    if (flere) for (const g of gg)
      nei(tall(g) === 0 || ('deler' in g && [...varslene].every((v) => (g.deler as { varsel: ID }[]).some((y) => y.varsel === v))), `${svar}: dagene for ${x.post} er ikke fordelt på varslene`);
    const maa = flere && !gg.some((g) => 'deler' in g);
    nei(etter.every((i) => (i.dager_paa_varselet !== undefined) === maa), `${svar} sier ${maa ? 'ikke' : 'to steder'} hvilke dager innsigelsen etter 33.6.2 gjelder`);
    const sagt = etter.map((i) => i.dager_paa_varselet ?? 0);
    nei(sagt.every((t) => Number.isInteger(t) && t >= 0) && sagt.reduce((a, t) => a + t, 0) <= q.dager, `${svar}: innsigelsen etter 33.6.2 gjelder flere dager enn kravet`);
    for (const [nr, l] of (x.ledd ?? []).entries()) if (l.innsigelser?.some((i) => i.foresporsel)) {
      const g = l.godkjenner as Svarverdi;
      // Innsigelsen tar ikke dagene byggherren godkjenner for et annet varsel (VS-U149).
      const dagene = (z: Svarverdi, v: ID) => ('deler' in z ? (z.deler as { varsel: ID; dager: number }[]).find((y) => y.varsel === v)?.dager ?? 0 : 0);
      nei([...varslene].every((v) => spurtOm.includes(v) || dagene(g, v) >= dagene(gg[nr + 1]!, v)), `${svar}: innsigelsen etter 33.6.2 tar dager for et annet varsel`);
      nei(tall(g) === 0 || ('deler' in g && (g.deler as { varsel: ID; dager: number }[]).every((y) => !spurtOm.includes(y.varsel) || y.dager === 0)), `${svar}: dagene det ble spurt om, er ikke 0`);
    }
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
];
for (const [id, naar, frist, fristen, fullmakten] of DAGENE) {
  const f = FORLOEP.find((x) => x.id === id) ?? { ...SU.find((x) => x.id === id)!, andreSaker: undefined };
  const er = dageneFor([f.hendelser, ...Object.values(f.andreSaker ?? {})], frist, naar);
  sjekk(er.fristen === fristen && er.fullmakten === fullmakten, `${id} ${naar}: ${er.fristen} dager i fristen og ${er.fullmakten} i fullmakten, og ikke ${fristen} og ${fullmakten}`);
}
console.log(`dagene i fristen og fullmakten: ${DAGENE.length}`);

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
  ['CF-1', '4.utsagn.0.utfall.poster.0.ledd', 's1-P1-2', 'utfallet i'],
  ['CF-2', '1.svar.0.poster.0.ledd.0.hvis', 'annen_oppgjoersform', 'feil rekkefølge'],
  ['CF-2', '1.svar.0.poster.0.ellers', { oppgjoersform: 'enhetspriser', justert: true }, 'kan la resten stå usagt'],
  ['CF-31', '1.svar.0.poster.0.ledd.0.hvis', 'ingen_justering', 'feil rekkefølge'],
  ['CF-31', '1.svar.0.poster.0.ledd.1.hvis', 'annen_oppgjoersform', 'kan la resten stå usagt'],
  ['CF-31-34.1.3', '1.svar.0.poster.0.ledd.0.godkjenner.begrenset_av', ['v5'], 'andre varsler enn innsigelsene'],
  ['CF-2', '1.svar.0.poster.0.ledd.0', undefined, 'kan la resten stå usagt'],
  ['RS-06', '1.svar.0.poster.0.ellers', { oppgjoersform: 'enhetspriser' }, 'står etter innsigelsen'],
  ['N63', '3.svar.0.poster.0.ellers.deler.1.varsel', 'v1', 'et varsel har to deler'],
  ['RS-17', '1.svar.0.poster.0.ledd.0.godkjenner.begrenset_av', ['v7b'], 'andre varsler enn innsigelsene'],
  ['RS-17', '1.svar.0.poster.0.ledd.0.godkjenner.begrenset_av', ['v7', 'v7b'], 'andre varsler enn innsigelsene'],
  ['RS-06', '1.svar.0.poster.0.ledd.0.godkjenner.begrenset_av', ['v7'], 'andre varsler enn innsigelsene'],
  ['RS-03', '1.svar.0.poster.0.ledd.0.godkjenner', { kravet_tapt: true }, 'uten beløp er tapt'],
  ['RS-02', '1.svar.0.godkjenner_hele_kravet', true, 'feil at hele kravet er godkjent'],
  ['RS-01', '1.svar.0.godkjenner_hele_kravet', false, 'ikke at hele kravet er godkjent'],
  ['N37', '3.svar.0.maa_godtas_paa_nytt', undefined, 'godtas på nytt'],
  ['CF-18', '2.svar.0.poster.0.ellers', { oppgjoersform: 'regningsarbeid' }, 'krever et tilbud, men godkjenner formen'],
  ['CF-19', '4.svar.0.gjelder', 'k1', 'svarer på partens eget krav'],
  // Forespørselen
  ['RS-43', '3.svar.0.poster.0.ellers', { dager: 11 }, 'er ikke fordelt'],
  ['RS-43', '3.svar.0.poster.0.ledd.0.godkjenner.deler.1.dager', 4, 'tar dager for et annet varsel'],
  ['RS-43', '3.svar.0.poster.0.ledd.0.godkjenner.deler.0.dager', 1, 'er ikke 0'],
  ['N62', '3.svar.0.poster.0.ledd.0.innsigelser.0.varsel', 'v2', 'viser ikke til forespørselen'],
  ['CF-5', '3.utsagn.1.mener', 'for_sent', 'viser ikke til forespørselen'],
  ['CF-5', '3.utsagn.0.foresporsel.element', 'v1', 'er ikke en forespørsel'],
  ['CF-5', '2.utsagn.0.svarer_paa.0.mottatt', d(2), 'mottatt før den ble sendt'],
  ['CF-6-6', '3.svar.0.poster.0.ledd.0.innsigelser.0.dager_paa_varselet', undefined, 'ikke hvilke dager'],
  ['CF-6-6', '3.svar.0.poster.0.ledd.0.innsigelser.0.dager_paa_varselet', 15, 'flere dager enn kravet'],
  ['N63', '3.svar.0.poster.0.ledd.0.innsigelser.0.dager_paa_varselet', 6, 'to steder hvilke dager'],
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
  ['N5', '3.svar.0.poster.0.ledd.0.innsigelser.0.foerst_gitt.henvisning.element', 'k1', 'k1 finnes ikke i b2'],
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
  ['CF-28-avslag', 'CF-28-tilbud'], ['CF-29-krav', 'CF-29-annen']];
for (const [a, b] of PARENE) sjekk(JSON.stringify(forloepet(a!)) !== JSON.stringify(forloepet(b!)), `${a} og ${b} har samme form`);
console.log(`par: ${PARENE.length}`);

console.log(feil.length ? `\n${feil.length} feil\n${feil.join('\n')}` : '\n0 feil');
process.exitCode = feil.length ? 1 : 0;
