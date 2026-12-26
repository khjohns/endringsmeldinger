/**
 * Kontrollerer at hvert forløp og hver rad på vedtaksgrenen finnes i dataene, at henvisningene i dem treffer, og at
 * utfallet, tallene i svaret og frafallet kan regnes rett av formatet. Kjør: node formatkontroll.ts
 */
import { execFileSync } from 'node:child_process';
import type {
  Brev, Dokument, Fristkrav, Fristutfall, FoerstGitt, Hendelse, Henvisning, HenvisningTilAnnenSak, Hjemmel, ID, Innsigelse, Krav, Kravinnsigelse, InnsigelseMotForholdet, MerknadOmVarselet, OmAarsaken, OmInnsigelsen, Part, Svar,
  Utfall, Utsagn, Varsel, Vederlagskrav, Vederlagspost, Vederlagsutfall,
} from './formatet.ts';
import {
  bhSvarer, d, dgr, enhetspriser, forholdetForSent, forholdssvar, FORMEN_AVSLAATT, forSent, forSentEtter, frist, fristkrav, fristsvar, henv, ikkeHindret, ikkeSkrevet, justeres, justert, kr, kravetForSent, manglerEtter, p, paaForm, paalegg, post,
  regning as regningsarbeid, rigg, sier, spoer, spurtI, svarForSent, svikt, teKrever, tePaaberoper, utenVarsel, varsel, vederlagskrav, vederlagssvar, type M,
} from './formatbyggere.ts';
import { FORLOEP } from './formatforloepene.ts';
import { detFoerste, etter, gjelderPosten, harBeloep, leddene, leddeneOmForholdet, omFristen, type Gir, type Hjemler, type Krevdpost, type Leddene, type OmKravet, type Postsvaret } from './ledd.ts';
import { GP, RS, SU, VF, type Rad } from './formatradene.ts';

const GREN = '4aff9a219'; // claude/vedtak-74-3498, #3519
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
/** Varselet gjelder årsaken, og ingen post er knyttet til det (76 D og 77 D). */
const omAarsaken = (h: Hjemmel | undefined) => h === '33.4' || h === '34.1.2';
const varslerI = (b: Brev): Varsel[] => [
  ...(b.utsagn ?? []).flatMap((x) => (x.art === 'varsel' ? [x] : x.art === 'viser_til_varsel' ? [x.varsel] : x.art === 'bytte_av_varsel' ? x.til : [])), ...(b.krav ?? []).flatMap((k) => k.varsler ?? []),
];
/** Alle hendelsene i sakene etter datoen. To fra samme dag står som i sakene. */
const ordnet = (saker: Hendelse[][]): Hendelse[] => saker.flat().sort((a, b) => a.dato.localeCompare(b.dato));

// ── Forespørselen ──
/**
 * Det løsningen viser om en forespørsel (76 D punkt 4 og 5): dagene som var krevd i saken før den, svaret totalentreprenøren har
 * vist til, også i en annen sak eller et dokument, og ellers det første kravet etter den. Kravet kan stå i saken forespørselen er sendt i,
 * i `her`, saken den ses fra, eller i en sak der byggherren har vist til den. Ingen regel leser det.
 */
function omForespoerselen(sak: Hendelse[], andre: Hendelse[][], id: ID, her: Hendelse[] = sak): string {
  const nr = sak.findIndex((h) => h.type === 'brev' && h.utsagn?.some((u) => u.art === 'foresporsel' && u.id === id));
  const kravI = (hh: Hendelse[]) => brevene(hh).filter((h) => h.part === 'TE' && h.krav?.some((k) => k.spor === 'frist'));
  const svarer = (h: Hendelse) => (h.type === 'papirordre' || (h.type === 'dokument' && h.ikke_i_saken) ? []
    : h.type === 'dokument' ? h.innhold.flatMap((i) => (i.svarer_paa ? [i.svarer_paa] : []))
      : [...(h.krav ?? []).flatMap((k) => (k.spor === 'frist' ? k.svarer_paa ?? [] : [])), ...(h.utsagn ?? []).flatMap((u) => (u.art === 'kan_ikke_beregne_dagene' ? u.svarer_paa : []))]);
  const sendt = (h: Hendelse) => (h.type === 'dokument' && !h.ikke_i_saken ? h.sendt : h.dato);
  const svar = [sak, ...andre].flat().filter((h) => svarer(h).some((x) => x.element === id)).sort((a, b) => sendt(a).localeCompare(sendt(b)))[0];
  const visesDer = (hh: Hendelse[]) => hh === her || brevene(hh).some((b) => b.svar?.some((s) => s.spor === 'frist' && s.innsigelser?.some((i) => i.foresporsler?.some((f) => f.sak && f.element === id))));
  const etterpaa = kravI([...sak.slice(nr + 1), ...andre.filter(visesDer).flat().filter((h) => h.dato >= sak[nr]!.dato)]).sort((a, b) => a.dato.localeCompare(b.dato))[0];
  // Et krav som er trukket før forespørselen, er ikke krevd lenger.
  return [utfallet(sak.slice(0, nr), 'frist') !== 'ikke noe krav' ? 'dagene var krevd før' : '',
    svar ? `besvart i ${svar.id} ${sendt(svar)}` : etterpaa ? `dagene er krevd i ${etterpaa.id} ${etterpaa.dato}` : 'ikke besvart'].filter(Boolean).join(', ');
}

// ── Varslene kravene bygger på ──
/** Et varsel et krav eller en påberopelse bygger på, med brevet det ble sendt i. */
interface Bygd { varsel: ID; spor: Svar['spor']; brev: Brev }
/**
 * Det hvert brev i saken gjør med varslene kravene bygger på: kravet selv, byttet, og et varsel totalentreprenøren viser til etter kravet (76 D punkt 2).
 * Også kravene som er trukket, er med, for datoene i dem må fortsatt stemme (punkt 17).
 */
function bygdPaa(hh: Hendelse[]): Bygd[] {
  const ut: Bygd[] = [];
  const sist: Partial<Record<Svar['spor'], { k: Krav; brev: Brev }>> = {};
  for (const b of brevene(hh)) {
    for (const k of b.krav ?? []) {
      sist[k.spor] = { k, brev: b };
      for (const v of k.varsler ?? []) ut.push({ varsel: v.id, spor: k.spor, brev: b });
    }
    for (const u of b.utsagn ?? []) {
      if (u.art === 'bytte_av_varsel')
        for (const s of Object.values(sist)) if (ut.some((x) => x.varsel === u.fra && x.brev === s.brev && x.spor === s.k.spor)) for (const v of u.til) ut.push({ varsel: v.id, spor: s.k.spor, brev: s.brev });
      const s = u.art === 'viser_til_varsel' ? sist[SPORET[u.varsel.hjemmel]] : undefined;
      if (s && u.art === 'viser_til_varsel') ut.push({ varsel: u.varsel.id, spor: s.k.spor, brev: s.brev });
      if (u.art === 'trekk' || u.art === 'aksept') for (const [spor, x] of Object.entries(sist)) if ([u.gjelder, ...(u.utfall.faller_bort ?? [])].includes(x.k.id)) delete sist[spor as Svar['spor']];
    }
  }
  return ut;
}
const SPORET = { '33.4': 'frist', '34.1.2': 'vederlag' } as const;

// ── Tallene ──
/** Beløpet eller dagene. Et krav som er tapt uten å ha et beløp, og en oppgjørsform, har ikke noe tall. */
const tall = (g: Gir): number | null => ('beloep' in g ? g.beloep : 'dager' in g ? g.dager : null);
function navnet(g: Gir): string {
  if ('kravet_tapt' in g) return 'tapt';
  if ('ikke_sagt' in g) return 'ikke sagt';
  if ('resultat' in g) return g.resultat;
  if ('oppgjoersform_avslaatt' in g) return ['oppgjørsformen avslått', g.staar_igjen ? `står igjen: ${g.staar_igjen}` : ''].filter(Boolean).join(', ');
  if ('oppgjoersform' in g)
    return [g.oppgjoersform, g.justert ? 'justert' : '', 'begrenset_av' in g && g.begrenset_av ? `begrenset av ${g.begrenset_av.map((i) => i.varsel ?? i.hjemmel).join(' og ')}` : '', 'staar_igjen' in g && g.staar_igjen ? `står igjen: ${g.staar_igjen}` : ''].filter(Boolean).join(', ');
  return String(tall(g));
}
/** Varselet innsigelsen gjelder, eller bestemmelsen når den gjelder hele posten. */
const gjelder = (i: Innsigelse | InnsigelseMotForholdet | Kravinnsigelse | OmInnsigelsen): string => i.varsel ?? i.hjemmel;
const innsigelsene = (x: { innsigelser?: Innsigelse[] }): Innsigelse[] => x.innsigelser ?? [];
/** Alle innsigelsene i svaret som gjelder posten, også de mot hele kravet. */
const motPosten = (s: Svar, x: Postsvaret): (Innsigelse | Kravinnsigelse)[] => [...(s.spor === 'forhold' ? [] : gjelderPosten(s, x.post)), ...innsigelsene(x)];
/** Beløpet eller dagene i kravet, eller null når det er en oppgjørsform uten et beløp. */
const krevdTall = (q: Krevdpost): number | null => ('dager' in q ? q.dager : 'beloep' in q ? q.beloep : null);
const formen = (q: Krevdpost) => ('oppgjoersform' in q ? [q.oppgjoersform, 'justert' in q && q.justert ? 'justert' : ''].filter(Boolean).join(', ') : '');

/** Kravet etter at postene er byttet til andre varsler (P11). Varselet etter 33.4 og 34.1.2 byttes ikke. */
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
  return postene(s).map((x) => ({ x, ...leddene((k.poster as Krevdpost[]).find((q) => q.id === x.post)!, x, s as OmKravet, (id) => etterHva.get(id)) }));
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
        // 82 B: Et subsidiært frafall gjør ikke forholdet avklart.
        frafalt = r === 'frafalt' && !s.innsigelser;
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
    ...(motPosten(s, l.x).length ? { innsigelser: motPosten(s, l.x).map((i) => (i.varsel ? { varsel: i.varsel } : { hjemmel: i.hjemmel })) as [OmInnsigelsen] } : {}),
  })) as [Vederlagsutfall];
  const forholdet = alle.some((x) => x.spor === 'forhold') ? utfallet(foer, 'forhold') : 'godkjent';
  return forholdet === 'godkjent' || forholdet === 'frafalt' ? { poster } : { poster, betinget: true };
}
const somTekst = (u: Utfall) => JSON.stringify([
  (u.poster as Postutfallet[] | undefined)?.map((x) => [x.post, verdi(x.krevd), verdi(x.godtatt), (x.innsigelser ?? []).map(gjelder)]) ?? [],
  'betinget' in u && u.betinget === true, u.forholdet ?? '', u.faller_bort ?? [], u.saken ?? '']);
let utfallene = 0;

/**
 * P12 og P13: Innsigelsene et svar frafaller, som «varsel post» eller «bestemmelse post». Formatet har ikke noe felt for det.
 * Et svar bare på varselet gjelder hver post i kravet som siden viser til det. Når byggherren svarer på kravet, deles det på postene.
 */
function frafalt(hh: Hendelse[], id: ID): string[] {
  /** `paa` er varselet, forespørselen eller bestemmelsen, og `varsel` er varselet byggherren har svart på for seg. */
  let staar: { paa: string; varsel?: ID; post: ID; spor?: Svar['spor'] }[] = [];
  const tekst = (x: { paa: string; post: ID }) => `${x.paa} ${x.post}`.trim();
  const hjemler = new Map(brevene(hh).flatMap(varslerI).map((v) => [v.id, v.hjemmel]));
  for (const b of brevene(hh)) {
    // Bygger posten på et annet varsel, er innsigelsen mot det gamle ikke frafalt.
    for (const u of b.utsagn ?? []) if (u.art === 'bytte_av_varsel') staar = staar.filter((x) => !(x.paa === u.fra && u.poster.includes(x.post)));
    for (const u of b.utsagn ?? []) if (u.art === 'svar_paa_varsel') {
      const om = (u.varsel ?? u.foresporsel?.element ?? u.begrunnelse)!;
      const foer = staar.filter((x) => x.varsel === om);
      if (u.id === id) return u.mener ? [] : foer.map(tekst);
      staar = staar.filter((x) => x.varsel !== om);
      if (u.mener && u.mener !== 'ikke_et_svar') staar.push({ paa: om, varsel: om, post: '' });
    }
    for (const s of b.svar ?? []) {
      const krav = brevene(hh).flatMap((x) => x.krav ?? []).find((k) => k.id === s.gjelder);
      const poster = (v: ID): ID[] => {
        if (!krav?.varsler?.some((x) => x.id === v)) return [];
        return krevd(krav) ? (krav.poster as Krevdpost[]).filter((q) => omAarsaken(hjemler.get(v)) || q.varsler?.includes(v)).map((q) => q.id) : [''];
      };
      const bestemmelsen = (v: ID): string => { const h = hjemler.get(v); return omAarsaken(h) || h === '32.2' || h === '33.6.1' ? h! : v; };
      staar = staar.flatMap((x) => (x.spor || !poster(x.paa).length ? [x] : poster(x.paa).map((post) => ({ paa: bestemmelsen(x.paa), post, spor: s.spor }))));
      const naa = s.spor === 'forhold' ? (s.innsigelser ?? []).map((i) => ({ paa: gjelder(i), post: '', spor: s.spor }))
        : postene(s).flatMap((x) => motPosten(s, x).map((i) => ({ paa: gjelder(i), post: x.post, spor: s.spor })));
      if (s.id === id) return [...new Set(staar.filter((x) => x.spor === s.spor && !naa.some((n) => n.paa === x.paa && n.post === x.post)).map(tekst))];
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
// ── Henvisningene og svaret ──
/** Bestemmelsene en innsigelse mot én post kan være etter. V1 gjelder forholdet, og V8 er en merknad. */
const INNSIGELSER: Record<Kravpost['spor'], (Hjemmel | undefined)[]> = { frist: ['33.6.1'], vederlag: ['34.1.3', '34.3.3'] };
type FulltDokument = Extract<Dokument, { innhold: unknown }>;
const erFullt = (h: Hendelse | undefined): h is FulltDokument => h?.type === 'dokument' && !h.ikke_i_saken;
/** Dokumentet slik det er etter den siste rettingen. */
const sisteUtgave = (hh: Hendelse[], h: FulltDokument): FulltDokument => hh.filter(erFullt).filter((x) => x.retter === h.id).at(-1) ?? h;
/** Varslene i et dokument, med ID-en de har. */
const varslede = (h: FulltDokument) => h.innhold.flatMap((i) => (i.art === 'varsel' ? [i] : []));
/** Det i varselet som ikke kan endres når datoen rettes (P8, P11 og M1). */
const hvaDetGjelder = (v: Varsel): string => ('gjelder' in v ? v.gjelder ?? '' : '');
const innholdet = (v: Varsel) => JSON.stringify([v.hjemmel, v.henvisning.hendelse, hvaDetGjelder(v), v.hjemmel === '34.1.3' ? [v.utgifter, v.klar_over_utgiftene ?? ''] : '']);

function kontroller(navn: string, hh: Hendelse[], andre: Record<ID, Hendelse[]>, egen: ID = 'sak-1'): string[] {
  const ut: string[] = [];
  const nei = (ok: boolean, t: string) => { if (!ok) ut.push(`${navn}: ${t}`); };
  const sett = new Map<ID, Hendelse>();
  const kjente = new Map<ID, Varsel>();
  const krav = new Map<ID, Krav>();
  const etterHva: Hjemler = (v) => kjente.get(v)?.hjemmel;
  const datoene = new Map<ID, string>();
  const begrunnelser = new Set<ID>();
  const punktene = new Map<ID, { dokument: ID; varsel?: ID }>();
  const ordenen = ordnet([hh, ...Object.values(andre)]);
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
  /** Det kravene i alle sakene bygger på, til og med brevet `h`. */
  const bygdPaaTil = (h: Hendelse, saker: Hendelse[][]) => saker.flatMap((x) => bygdPaa(tom(h).filter((b) => x.includes(b))));
  /** Kravene og påberopelsen som ikke er erstattet, trukket eller falt bort. */
  const kravSomStaar = () => {
    const borte = new Set(brevene([...sett.values()]).flatMap((b) => [...(b.krav ?? []).flatMap((k) => (k.erstatter ? [k.erstatter] : [])),
      ...(b.utsagn ?? []).flatMap((u) => (u.art === 'trekk' ? [u.gjelder, ...(u.utfall.faller_bort ?? [])] : u.art === 'aksept' ? u.utfall.faller_bort ?? [] : []))]));
    return [...krav.values()].filter((k) => !borte.has(k.id));
  };
  const varselet = (v: Varsel, h: Hendelse) => {
    stedet(v.henvisning, h);
    nei(v.henvisning.dato <= h.dato, `varselet ${v.id} er senere enn ${h.id}`);
    nei((datoene.get(v.id) ?? v.henvisning.dato) === v.henvisning.dato, `${v.id} har fått en annen dato uten en retting`);
    datoene.set(v.id, v.henvisning.dato);
    // Punkt 17, også for krav i andre saker, og for et krav som er trukket.
    for (const x of bygdPaaTil(h, [hh, ...Object.values(andre)])) if (x.varsel === v.id) nei(v.henvisning.dato <= x.brev.dato, `${v.id} er senere enn ${x.brev.id}, som bygger på det`);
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
  /** Byggherren har bedt om dagene i brevet eller dokumentet det vises til. */
  const spurtOm = (hvem: ID, f: Henvisning, h: Brev) => {
    stedet(f, h);
    const saken = f.sak ? andre[f.sak.id] : [...sett.values()];
    if (!saken) return;
    const dok = saken.find((x) => x.id === f.hendelse);
    if (dok?.type === 'dokument') nei(f.dato <= h.dato, `${hvem}: forespørselen i ${f.hendelse} er senere enn ${h.id}`);
    if (dok?.type === 'dokument') return nei(!f.element || (erFullt(dok) && dok.innhold.some((i) => i.art === 'foresporsel' && i.id === f.element)), `${hvem}: ${f.element} er ikke en forespørsel i et dokument`);
    nei(brevene(saken).some((b) => b.id === f.hendelse && b.utsagn?.some((u) => u.art === 'foresporsel' && u.id === f.element)), `${hvem}: ${f.element} er ikke en forespørsel i et brev`);
  };
  /** Totalentreprenøren svarer på en forespørsel i et brev, eller på et dokument. */
  const svarerPaa = (hvem: ID, paa: Henvisning[] | undefined, h: Brev) => paa?.forEach((f) => (f.element ? spurtOm(hvem, f, h) : stedet(f, h)));
  /** Etter byttet bygger postene eller påberopelsen på de nye varslene, og svaret etterpå gjelder dem (P11). */
  const bytt = (u: Extract<Utsagn, { art: 'bytte_av_varsel' }>) => {
    nei(!u.til.some((v) => v.id === u.fra), `${u.id} bytter til det samme varselet`);
    nei(![etterHva(u.fra), ...u.til.map((v) => v.hjemmel)].some(omAarsaken), `${u.id} bytter et varsel som gjelder hele kravet (76 D)`);
    for (const [id, k] of krav) krav.set(id, byttet(k, u));
  };
  /** Kravet viser til varselet også når totalentreprenøren først sier det i et kort brev (76 D punkt 2). Ved en endring er det ingen etter 34.1.2 (77 D). */
  const knyttTilKravet = (v: Varsel & { hjemmel: OmAarsaken }) => {
    if (v.hjemmel === '34.1.2' && gjelderEnEndring()) return;
    for (const k of kravSomStaar()) if (k.spor === SPORET[v.hjemmel] && !k.varsler?.some((x) => x.id === v.id)) krav.set(k.id, { ...k, varsler: [...(k.varsler ?? []), v] } as Krav);
  };
  const gjelderEnEndring = () => { const x = [...krav.values()].filter((y) => y.spor === 'forhold').at(-1); return x?.spor === 'forhold' && x.hovedkategori === 'endring'; };
  /** Rettingen gjelder varselet i hele denne saken. Varselet og brevene som er sendt, er de samme (P11). */
  const rett = (u: Extract<Utsagn, { art: 'retting_av_varseldato' }>, h: Brev) => {
    nei(datoene.get(u.varsel) === u.fra, `${u.id} retter en dato ${u.varsel} ikke har`);
    for (const x of bygdPaaTil(h, [hh])) if (x.varsel === u.varsel) nei(u.til <= x.brev.dato, `${u.varsel} er senere enn ${x.brev.id}, som bygger på det`);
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
    nei([...brukt].every((v) => mine.has(v) && !omAarsaken(etterHva(v))) && [...mine].every((v) => brukt.has(v) || omAarsaken(etterHva(v))), `${k.id}: varslene i kravet og postene er ulike`);
    // 76 D og 77 D: Kravet viser til alle varslene om årsaken i saken. Ved en endring trengs ikke det etter 34.1.2. Byggherren kan likevel gjøre innsigelsen (svar 83 A).
    const hjemmel = k.spor === 'frist' ? '33.4' : '34.1.2';
    const grunnlaget = [...krav.values()].filter((x) => x.spor === 'forhold').at(-1);
    const endring = k.spor === 'vederlag' && gjelderEnEndring();
    if (endring) nei(!k.varsler?.some((v) => v.hjemmel === hjemmel), `${k.id} viser til et varsel etter 34.1.2 for en endring`);
    else for (const v of new Set([...sett.values()].filter(erBrev).filter((b) => b.part === h.part).flatMap(varslerI).filter((v) => v.hjemmel === hjemmel).map((v) => v.id))) nei(mine.has(v), `${k.id} viser ikke til ${v}, som er sendt i saken`);
    if (!endring && grunnlaget && k.spor === 'vederlag') nei(Boolean(k.varsler?.some((v) => v.hjemmel === hjemmel)), `${k.id} har ikke noe varsel etter ${hjemmel}`);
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
    svarerPaa(k.id, k.svarer_paa, h);
    // V2 og V3 trengs for alle krav om fristforlengelse, også når kravet svarer på en forespørsel.
    nei(k.varsler.some((v) => v.hjemmel === '33.4'), `${k.id} har ikke noe varsel etter 33.4`);
    for (const x of k.poster) nei(x.varsler.some((v) => etterHva(v) === '33.6.1'), `${k.id}: ${x.id} har ikke noe varsel etter 33.6.1`);
  };
  const godtattFoer = new Set<ID>();
  let stengt: ID | null = null;
  let avsluttet: { id: ID; ved: 'trekk' | 'godtatt_avslag' } | null = null;
  for (const [nr, h] of hh.entries()) {
    if (h.type === 'brev') for (const u of h.utsagn ?? []) if (u.art === 'korrigering') nei(avsluttet?.ved !== 'trekk', `${u.id} korrigerer en påberopelse som er trukket (MM-U68)`);
    if (avsluttet && h.type === 'brev') {
      const retter = (u: Utsagn) => ['innlegg', 'korrigering', 'kunnskapsdato', 'retting_av_varseldato'].includes(u.art);
      nei(!h.krav && !h.svar && (h.utsagn ?? []).every(retter), `${h.id} sendes i saken etter at ${avsluttet.id} avsluttet den`);
    }
    if (stengt && h.type === 'brev') for (const u of h.utsagn ?? []) nei(!['varsel', 'viser_til_varsel', 'foresporsel', 'kan_ikke_beregne_dagene'].includes(u.art), `${u.id} sendes etter at saken er stengt av ${stengt}`);
    if (h.type !== 'dokument') for (const u of h.utsagn ?? []) if (u.art === 'endringsordre' && u.omfatter.includes(egen)) stengt = h.id;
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
        if (u.art === 'viser_til_varsel') { nei(u.varsel.henvisning.hendelse !== h.id, `${u.id} viser til et varsel i det samme brevet`); varselet(u.varsel, h); knyttTilKravet(u.varsel); }
        if (u.art === 'foresporsel') nei(u.gjelder.trim() !== '', `${u.id} sier ikke hva forespørselen gjelder`);
        if (u.art === 'kan_ikke_beregne_dagene') { begrunnelser.add(u.id); svarerPaa(u.id, u.svarer_paa, h); }
        if (u.art === 'bytte_av_varsel') { nei(kjente.has(u.fra), `${u.id} bytter et ukjent varsel`); u.til.forEach((v) => varselet(v, h)); bytt(u); }
        if (u.art === 'retting_av_varseldato') rett(u, h);
        if (u.art === 'kunnskapsdato') nei(kjente.get(u.varsel)?.hjemmel === '34.1.3', `${u.id} viser ikke til et varsel etter 34.1.3`);
        if (u.art === 'korrigering') {
          const k = krav.get(u.gjelder);
          nei(!k || (k.spor === 'forhold' && !k.endringsordre), `${u.id} gir en dato til noe som ikke har en (P17)`);
        }
        if (u.art === 'svar_paa_varsel') {
          const v = u.varsel ? kjente.get(u.varsel) : undefined;
          if (u.foresporsel) spurtOm(u.id, u.foresporsel, h);
          else if (u.begrunnelse) nei(begrunnelser.has(u.begrunnelse), `${u.id} viser til en ukjent begrunnelse`);
          else nei(Boolean(v), `${u.id} viser til et ukjent varsel`);
          // P16 og 76 D punkt 2: Viser et krav som står til varselet, svarer byggherren i svaret på kravet.
          if (v) nei(!kravSomStaar().some((k) => k.varsler?.some((x) => x.id === v.id)), `${u.id} svarer bare på ${v.id}, som et krav viser til`);
          if (u.justering) { nei(v?.hjemmel === '34.3.3', `${u.id} svarer på en justering uten et varsel etter 34.3.3`); foerst(u.justering, h); }
          foerst(u, h);
        } else if ('foerst_gitt' in u) foerst(u, h);
      }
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
          for (const i of s.innsigelser ?? []) foerst(i, h);
          nei(Boolean(s.innsigelser) || s.godkjenner.resultat === 'avslaatt' || !s.akseptfrist, `${s.id} har en akseptfrist, men ingenting å godta`);
          continue;
        }
        if (!krevd(k)) { nei(false, `${s.id} er i feil spor`); continue; }
        const poster = k.poster as Krevdpost[];
        nei(postene(s).map((x) => x.post).join() === poster.map((x) => x.id).join(), `${s.id} svarer ikke på hver post`);
        // Et slikt svar kan ikke sendes, og resten av forløpet bygger på det.
        if (!motHeleKravet(s, k, h)) return ut;
        const heleKravet = poster.every((q) => postene(s).some((x) => x.post === q.id && stemmer(k, { x, ...leddene(q, x, s, etterHva) })));
        nei(s.godkjenner_hele_kravet === heleKravet, `${s.id} sier ${heleKravet ? 'ikke' : 'feil'} at hele kravet er godkjent`);
        nei(Boolean(s.maa_godtas_paa_nytt) === (heleKravet && godtattFoer.has(k.id)), `${s.id} sier feil om det må godtas på nytt (P12)`);
        if (s.spor === 'frist' && s.ikke_hindret) foerst(s.ikke_hindret, h);
        for (const x of postene(s)) {
          const q = poster.find((y) => y.id === x.post);
          if (q) postsvaret(s, k, q, x, h);
        }
      }
    }
    sett.set(h.id, h);
  }

  /** 78 C: Byggherren har for hver post skrevet hva innsigelsen betyr, sagt at den ikke gjelder, eller ikke skrevet noe. */
  function motHeleKravet(s: Exclude<Svar, { spor: 'forhold' }>, k: Kravpost, h: Brev): boolean {
    const innsigelser: Kravinnsigelse[] = s.innsigelser ?? [];
    const poster = k.poster as Krevdpost[];
    nei(new Set(innsigelser.map((i) => i.hjemmel)).size === innsigelser.length, `${s.id} har to innsigelser mot det samme for hele kravet`);
    const hver = innsigelser.every((i) => i.poster.map((y) => y.post).join() === poster.map((q) => q.id).join());
    nei(hver, `${s.id} sier ikke for hver post hva innsigelsen mot hele kravet betyr`);
    if (!hver) return false;
    for (const i of innsigelser) {
      foerst(i, h);
      i.foresporsler?.forEach((f) => spurtOm(s.id, f, h));
      nei(new Set(i.foresporsler?.map((f) => `${f.sak?.id ?? ''}/${f.hendelse}/${f.element ?? ''}`)).size === (i.foresporsler?.length ?? 0), `${s.id} viser to ganger til den samme forespørselen`);
      nei(i.poster.some((y) => !y.gjelder_ikke), `${s.id}: innsigelsen etter ${i.hjemmel} gjelder ingen av postene`);
      for (const y of i.poster) {
        foerst(y, h);
        const x = postene(s).find((z) => z.post === y.post);
        // OV-U115 punkt 24: Mener byggherren at en annen oppgjørsform gjelder, tar ikke svaret stilling til beløpet.
        if (y.beloep !== undefined) nei(Boolean(x) && harBeloep(x!), `${s.id} skriver et beløp for ${y.post}, men godkjenner en oppgjørsform`);
        if (y.staar_igjen !== undefined) {
          nei(Boolean(x) && !harBeloep(x!), `${s.id} skriver med ord hva som står igjen av ${y.post}, men godkjenner et beløp`);
          nei(y.staar_igjen.trim() !== '', `${s.id} sier ikke hva som står igjen av ${y.post}`);
        }
      }
    }
    return true;
  }

  function postsvaret(s: Exclude<Svar, { spor: 'forhold' }>, k: Kravpost, q: Krevdpost, x: Postsvaret, h: Brev) {
    const svar = s.id;
    const sine: ID[] = q.varsler ?? [];
    const innsigelser = innsigelsene(x);
    const l = leddene(q, x, s, etterHva);
    const tallet = (g: object) => foerst(g as { foerst_gitt?: FoerstGitt }, h);
    for (const i of innsigelser) {
      foerst(i, h);
      if (i.varsel) nei(sine.includes(i.varsel), `${svar}: posten ${x.post} bygger ikke på ${i.varsel}`);
      nei(INNSIGELSER[k.spor].includes(etter(i, etterHva)), `${svar}: innsigelsen mot ${gjelder(i)} er etter en annen bestemmelse enn kravet`);
      if (i.godkjenner) tallet(i.godkjenner);
      if (etter(i, etterHva) === '34.3.3') nei('justert' in q && q.justert === true, `${svar} har innsigelsen etter 34.3.3 mot ${x.post} uten at justerte enhetspriser er krevd`);
    }
    nei(new Set(innsigelser.map(gjelder)).size === innsigelser.length, `${svar} har to innsigelser mot det samme for ${x.post}`);
    for (const m of x.merknader ?? []) {
      if (m.hjemmel === '34.4') nei('oppgjoersform' in q && q.oppgjoersform === 'regningsarbeid', `${svar} har merknaden etter 34.4 til ${x.post} uten at regningsarbeid er krevd`);
      nei(Boolean(m.hjemmel) || (m.varsel ? sine.includes(m.varsel) : begrunnelser.has(m.begrunnelse!)), `${svar}: merknaden gjelder et annet varsel`);
      // VS-U146 punkt 12 og V8, og OV-U115 punkt 25.
      if (m.varsel && etterHva(m.varsel)) nei(etterHva(m.varsel) === '34.4', `${svar} har en merknad til ${m.varsel}, men bare den etter 34.4 er uten følge`);
      foerst(m, h);
    }
    tallet(x.godkjenner);
    if (omFristen(x)) {
      if (!('dager' in q)) return nei(false, `${svar}: dager for ${x.post}, som er en kravpost`);
      return stiger(svar, q, l);
    }
    if (harBeloep(x)) {
      if ('dager' in q || krevdTall(q) === null) return nei(false, `${svar}: et beløp for ${x.post}, som er krevd uten beløp`);
      const begrenses = innsigelser.some((i) => etter(i, etterHva) === '34.1.3');
      nei(Boolean(x.begrenset) === begrenses, `${svar}: ${begrenses ? 'mangler' : 'har'} det begrensede tallet for ${x.post}`);
      if (x.begrenset) tallet(x.begrenset);
      return stiger(svar, q, l);
    }
    // Svaret er en oppgjørsform. Rigg og drift har ingen, så byggherren skriver et tall (OV-U89 punkt 17 og VS-U165).
    nei(!('saerskilt' in q && q.saerskilt === 'rigg_og_drift'), `${svar} skriver ikke et tall for rigg og drift i ${x.post}`);
    const hvisKravets = x.hvis_kravets_oppgjoersform;
    const kravets = 'oppgjoersform' in q ? q.oppgjoersform : null;
    const denSamme = (g: Gir) => 'oppgjoersform' in g && g.oppgjoersform === kravets;
    nei(!('dager' in q), `${svar}: en oppgjørsform i svaret på en frist`);
    nei(krevdTall(q) === null || 'oppgjoersform' in x.godkjenner, `${svar} sier ikke hvilken oppgjørsform som gjelder i stedet for beløpet i ${x.post} (OV-U115 punkt 24)`);
    if (hvisKravets) {
      tallet(hvisKravets);
      nei(denSamme(hvisKravets) && !denSamme(x.godkjenner), `${svar}: svaret for det tilfellet at kravets oppgjørsform gjelder, er om en annen form`);
      nei(krevdTall(q) === null, `${svar}: svaret tar ikke stilling til beløpet når tilbudet i ${x.post} ikke godtas`);
    } else nei(denSamme(x.godkjenner) || !innsigelser.some((i) => etter(i, etterHva) === '34.3.3'), `${svar} sier ikke hva som gjelder hvis enhetsprisene gjelder, men har en innsigelse etter 34.3.3`);
    // OV-U115 punkt 5a gjelder det som står først i svaret (svar 81 A).
    const kravetsForm = (g: Gir) => denSamme(g) && Boolean((g as { justert?: true }).justert) === Boolean('justert' in q && q.justert);
    if (x.krever_tilbud) { foerst(x.krever_tilbud, h); nei(!kravetsForm(x.godkjenner), `${svar} krever et tilbud, men godkjenner formen i ${x.post}`); }
  }

  /** Hvert tall forutsetter at innsigelsen og alle de neste fører fram, så det kan ikke være bedre enn det neste. */
  function stiger(svar: ID, q: Krevdpost, l: Leddene) {
    const n = [0, ...l.ledd.map((y) => tall(y.gir)), tall(l.ellers), krevdTall(q)];
    nei(n.every((t, i) => t !== null && (i === 0 || n[i - 1]! <= t)), `${svar}: et tall er bedre enn det neste eller kravet`);
    if ('dager' in q) nei(n.every(Number.isInteger), `${svar}: ikke hele dager`);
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
  const egen = f.sak ?? ('sak-1' in (f.andreSaker ?? {}) ? 'sak-2' : 'sak-1');
  const brudd = kontroller(f.id, f.hendelser, f.andreSaker ?? {}, egen);
  if (f.avvises) sjekk(brudd.length === 1 && brudd[0]!.includes(f.avvises), `${f.id} skulle vært avvist med «${f.avvises}»: ${brudd.join('; ')}`);
  else feil.push(...brudd);
  const alle: Record<ID, Hendelse[]> = { ...f.andreSaker, [egen]: f.hendelser };
  for (const [sak, hh] of Object.entries(f.andreSaker ?? {})) feil.push(...kontroller(`${f.id} ${sak}`, hh, Object.fromEntries(Object.entries(alle).filter(([id]) => id !== sak)), sak));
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
  const u = r.id.startsWith('RS') && r.spor !== 'forhold' ? leddeneI(r.hendelser, s!).map((l) => ('krever_tilbud' in l.x && l.x.krever_tilbud ? 'venter på tilbud' : navnet(detFoerste(l)))).join(' + ')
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
  // De 10 dagene står når alt som er krevd i tillegg, er tapt. Ellers teller det tallet byggherren har skrevet.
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
 * 34.1.3 (VS-U165). LD følger 78 C, og D-forløpene 76 D, 77 D og arbeidsvalgene 1 til 3.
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
  ['RS-47', '0 / 6 / 11'], ['RS-48', '50 / 150'], ['RS-49', 'enhetspriser, står igjen: Fasaden / enhetspriser'], ['RS-50', '11 / 15'], ['RS-51', '40 / 120 + 0 / 80'], ['RS-52', '13 / 15'],
  ['RS-53', 'regningsarbeid / enhetspriser'], ['RS-54', `regningsarbeid, begrenset av v6 / enhetspriser, begrenset av v6 / ${J6} / ikke sagt`], ['RS-55', `enhetspriser, begrenset av v6 / ${J6} / ikke sagt`],
  ['RS-56', 'regningsarbeid, står igjen: Fasaden / regningsarbeid'], ['RS-57', '120 / 200'], ['RS-58', '8 / 12'], ['RS-59', '0'], ['RS-60', `enhetspriser / ${J7} / ikke sagt`],
  ['N68', '11 / 15'], ['N69', `enhetspriser, begrenset av v6 / ${J6} / ikke sagt`], ['N69c', `regningsarbeid, begrenset av v6 / enhetspriser, begrenset av v6 / ${J6} / ikke sagt`],
  ['N70', 'enhetspriser, står igjen: Fasaden / enhetspriser'], ['N70b', 'tapt / enhetspriser'], ['N74', '0 / 14'], ['K-1', '5 / 14 + 2 / 7'], ['K-5', '0 / 14 + 0 / 5'],
  ['N47', '3 / 9 / 14'], ['N50', '2 / 5 / 11'], ['CF-21', `enhetspriser, begrenset av v6 / ${J6} / ikke sagt`], ['CF-31-34.1.3', `regningsarbeid, begrenset av v6 / enhetspriser, begrenset av v6 / ${J67} / ${J7} / ikke sagt`],
  ['LD-2', '40 / 120 + 0 / 80'], ['LD-2-ikke-skrevet', '0 / 40 / 120 + 0 / 80'], ['LD-2-samlet', '120 / 200'], ['LD-2-avslag', '40 / 120 + 80'], ['LD-3', 'regningsarbeid, står igjen: Gravingen etter 1. oktober / regningsarbeid'],
  ['LD-3-avslag', `enhetspriser, begrenset av v6, står igjen: Betongen / enhetspriser, begrenset av v6 / ${J67} / ${J7} / ikke sagt`],
  ['LD-8', '0 / 0 / 7 / 14'], ['LD-9', '0 / 11 / 14'], ['LD-9-stein', '11 / 14'], ['LD-9-beloep', '120 / 180'], ['CF-16', '100 + 80'], ['F28', '0 / 100 + 40'],
  ['LD-10', `regningsarbeid, begrenset av v6 / regningsarbeid / ${J7} / ${J}`], ['CF-19', 'enhetspriser'], ['C4', '8 / 10'], ['N57', '0 / 0 / 14'], ['N63', '5 / 11'], ['N64', '0 / 14'],
  ['D-2', '5 / 11'], ['D-4', '10 / 14'], ['D-5', '4 / 8 / 14'], ['D-6', '8 / 8 / 14'], ['D-8', '0 / 14'], ['D-9', '3 / 14'], ['D-10', '14'], ['D-12', '60 / 100 + 0 / 40'],
  ['D-14', '0 / 14'], ['D-15-ord', 'regningsarbeid, står igjen: Gravingen etter 10. mars / regningsarbeid'], ['D-15-ikke-skrevet', 'tapt / regningsarbeid'],
  ['D-16-gjelder-ikke', '4 / 14 + 5'], ['D-16-ikke-skrevet', '4 / 14 + 0 / 5'], ['D-17', `enhetspriser / ${J7} / ikke sagt`], ['D-17-regning', `regningsarbeid / ${J7} / ${J}`],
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
/** Det løsningen viser om forespørselen f1, eller g1 (76 D punkt 4 og 5). */
const FORESPOERSELEN: [string, ID, string, string?][] = [
  ['D-5', 'f1', `besvart i b3 ${d(20, 3)}`], ['D-7', 'f1', 'dagene var krevd før, ikke besvart'], ['D-8', 'f1', `dagene er krevd i b3 ${d(20, 3)}`],
  ['N64', 'f1', `dagene er krevd i b4 ${d(1, 5)}`], ['N33', 'f1', `besvart i b2 ${d(8)}`], ['CF-27', 'f1', `besvart i e1 ${d(8)}`], ['CF-5', 'f1', `besvart i b3 ${d(20)}`],
  ['N49', 'f1', `besvart i ny1 ${d(1, 6)}`, 'sak-1'], ['N53', 'f1', `besvart i b1 ${d(1, 4)}`, 'sak-1'], ['N53d', 'f1', 'ikke besvart'], ['D-9', 'g1', `dagene er krevd i b3 ${d(20, 3)}`, 'sak-1'],
  ['N71', 'f1', `besvart i b3 ${d(20, 3)}`], ['N72', 'f1', `dagene var krevd før, besvart i b6 ${d(14, 3)}`], ['N74', 'g1', `dagene er krevd i b3 ${d(20, 3)}`, 'sak-1'], ['K-1', 'f2', `dagene er krevd i b3 ${d(20, 3)}`], ['K-4', 'f1', 'ikke besvart'],
];
for (const [id, f, fasit, sak] of FORESPOERSELEN) {
  const x = FORLOEP.find((y) => y.id === id)!;
  const andre = Object.entries(x.andreSaker ?? {});
  const er = sak ? omForespoerselen(x.andreSaker![sak]!, [x.hendelser, ...andre.filter(([n]) => n !== sak).map(([, hh]) => hh)], f) : omForespoerselen(x.hendelser, andre.map(([, hh]) => hh), f);
  sjekk(er === fasit, `${id}: forespørselen er vist som «${er}», og ikke «${fasit}»`);
}
console.log(`forespørslene: ${FORESPOERSELEN.length}`);
{
  // Før byggherren har svart, ses forespørselen fra KOE-2 med kravet der. En sak som ikke har noe med den å gjøre, viser ikke kravet sitt.
  const { hendelser, andreSaker } = FORLOEP.find((f) => f.id === 'N74')!;
  const [koe1, uten] = [andreSaker!['sak-1']!, hendelser.slice(0, -1)];
  sjekk(omForespoerselen(koe1, [uten], 'g1', uten) === `dagene er krevd i b3 ${d(20, 3)}` && omForespoerselen(koe1, [uten], 'g1') === 'ikke besvart', 'N74: kravet i KOE-2 vises ikke der, eller vises i KOE-1 før byggherren har vist til forespørselen');
  // Svaret viser til begge forespørslene, også når de gjelder hver sin frist.
  const s = brevene(FORLOEP.find((f) => f.id === 'K-1')!.hendelser).flatMap((b) => b.svar ?? [])[0]!;
  sjekk(s.spor === 'frist' && s.innsigelser?.[0].foresporsler?.map((f) => f.element).join() === 'f1,f2', 'K-1: svaret viser ikke til begge forespørslene');
}

/** 76 D punkt 2: Et varsel, en henvisning til et eller en forespørsel endrer ikke utfallet, uansett hvor i saken det kommer. */
let uendret = 0;
for (const f of FORLOEP) for (const spor of ['forhold', 'vederlag', 'frist'] as const) for (const [i, h] of f.hendelser.entries())
  if (h.type === 'brev' && !h.krav && !h.svar && h.utsagn?.every((u) => ['varsel', 'viser_til_varsel', 'foresporsel', 'kan_ikke_beregne_dagene', 'svar_paa_varsel'].includes(u.art))) {
    if (!f.hendelser.some((x) => x.type === 'brev' && x.krav?.some((k) => k.spor === spor))) continue;
    // Når en post bygger på varselet, kan det ikke tas bort uten at kravet mister det.
    if (h.utsagn.some((u) => u.art === 'varsel' && !omAarsaken(u.hjemmel))) continue;
    uendret++;
    const [med, uten] = [f.hendelser, f.hendelser.filter((_, j) => j !== i)].map((hh) => utfallet(hh, spor));
    sjekk(med === uten, `${f.id}: ${h.id} endrer utfallet fra ${uten} til ${med}`);
  }
console.log(`varsler og forespørsler som ikke endrer utfallet: ${uendret}`);
sjekk(utfallet(FORLOEP.find((f) => f.id === 'D-3')!.hendelser, 'frist') === 'sammenfall: 10', 'D-3: svaret kan ikke godtas etter det nye varselet');

console.log(`tallene i svaret: ${TALLENE.length} svar, ${iTabellen} av dem lest av tabellen`);

/** Sammenfallet når byggherren krever et tilbud, og når de ikke gjør det (OV-U115 punkt 5a og 25). */
const SAMMENFALLET: [string, string][] = [
  ['CF-18', 'sammenfall: venter på tilbud + enhetspriser + 0'], ['CF-28-tilbud', 'godtatt: venter på tilbud'], ['D-17', 'godtatt: venter på tilbud'], ['D-17-regning', 'godtatt: venter på tilbud'], ['CF-28-avslag', 'sammenfall: oppgjørsformen avslått'],
  // Regningsarbeid foran avslaget på justeringen, og bare avslaget (V31).
  ['CF-31', 'sammenfall: regningsarbeid'], ['N65', 'sammenfall: enhetspriser'],
];
for (const [id, fasit] of SAMMENFALLET) { const u = utfallet(FORLOEP.find((f) => f.id === id)!.hendelser, 'vederlag'); sjekk(u === fasit, `${id}: ${u}, og ikke ${fasit}`); }

/** Frafallet fra fasiten. */
const forloepet = (id: string) => (FORLOEP.find((f) => f.id === id) ?? [...SU, ...GP].find((r) => r.id === id))!.hendelser;
const FRAFALT: [string, ID, string][] = [
  ['C6', 's2', 'v1 P2'], ['C6', 's3', ''], ['N5', 's3', '34.1.2 P1'], ['N17', 's1', '34.1.2 P1'], ['N31', 's2', '34.1.2 P1'], ['N31', 's3', ''],
  ['N13', 's2', '34.1.2 P1'], ['N30', 's1', ''], ['N16', 's2', ''], ['N29', 's1', ''], ['C8', 'u2', ''],
  ['GP-03', 'u3', 'v1'], ['SU-19', 's2', '34.1.2 P1'], ['N19', 's3', ''], ['N6', 's2', ''], ['CF-3', 's1', 'v1 P2'], ['CF-3', 's2', ''],
  ['D-10', 's2', '33.4 T1'], ['D-11', 's1', '33.4 T1'], ['D-3-svaret', 'u6', ''],
];
for (const [f, s, fasit] of FRAFALT) sjekk(frafalt(forloepet(f), s).join() === fasit, `${f} ${s}: frafalt «${frafalt(forloepet(f), s).join()}», og ikke «${fasit}»`);
console.log(`frafallet: ${FRAFALT.length} svar, utfallet i godtakelsen og trekket: ${utfallene}`);

// ── En feil lagt inn for hver regel ──
type Felt = Record<string, unknown>;
/** Forløpet eller raden, stedet i dataene, den nye verdien, og det bruddet skal si. `undefined` fjerner feltet. */
const FEILENE: [string, string, unknown, string][] = [
  // Svaret og godtakelsen
  ['CF-1', '4.utsagn.0.utfall.poster.0.innsigelser', [{ hjemmel: '34.1.2' }], 'utfallet i'],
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
  ['CF-1', '3.svar.0.innsigelser.1', { hjemmel: '34.1.2', mener: 'mangler', poster: [{ post: 'P1', beloep: 0 }] }, 'to innsigelser mot det samme for hele kravet'],
  ['F36', '2.svar.0.poster.0.innsigelser', [{ varsel: 'v1', mener: 'for_sent' }], 'er etter en annen bestemmelse'],
  ['F36', '2.svar.0.poster.0.merknader.0.varsel', 'v9', 'merknaden gjelder et annet varsel'],
  ['RS-36', '1.svar.0.poster.0.innsigelser', [{ varsel: 'v6b', mener: 'for_sent' }], 'bygger ikke på v6b'],
  ['N28', '1.svar.0.poster.0.innsigelser.1.varsel', 'v2', 'to innsigelser mot det samme for P1'],
  // Funnene i den samlede kontrollen
  ['RS-23', '1.svar.0.poster.0', { id: 'x', post: 'P1', merknader: [{ varsel: 'v7', mener: 'for_sent' }], godkjenner: { oppgjoersform: 'enhetspriser', justert: true } }, 'bare den etter 34.4 er uten følge'],
  ['CF-18', '2.svar.0.poster.2', { id: 'x', post: 'P3', godkjenner: { oppgjoersform: 'regningsarbeid' } }, 'ikke et tall for rigg og drift'],
  ['K-1', '5.svar.0.innsigelser.0.foresporsler.1', { hendelse: 'b2', dato: d(10, 3), element: 'f1' }, 'to ganger til den samme forespørselen'],
  ['RS-31', '1.svar.0.poster.0.hvis_kravets_oppgjoersform', undefined, 'ikke hva som gjelder hvis enhetsprisene gjelder'],
  // 82 B og 83 A
  ['I-1-godtatt', '4.utsagn.0.utfall', {}, 'utfallet i'],
  ['I-2', '1.svar.1.poster.0.begrenset', undefined, 'mangler det begrensede tallet'],
  ['I-2', '1.svar.1.poster.0.begrenset', { beloep: 260000 }, 'bedre enn det neste'],
  ['I-2', '2.utsagn.0.utfall.poster.0.godtatt.beloep', 250000, 'utfallet i'],
  ['I-3', '2.utsagn.0.utfall.poster.0.innsigelser', undefined, 'utfallet i'],
  ['I-6', '3.svar.0.innsigelser.0.foresporsler.0', { hendelse: 'b1', dato: d(1, 3) }, 'er ikke en forespørsel i et brev'],
  ['I-6', '3.svar.0.innsigelser.0.foresporsler.0.dato', d(2, 4), 'er senere enn b4'],
  ['I-6', '3.svar.0.innsigelser.0.foresporsler.0.element', 'x', 'x finnes ikke i e1'],
  ['I-5', '2.utsagn.0.utfall.poster.0.godtatt.begrenset_av', undefined, 'utfallet i'],
  // Ikke avgjort (83 A): 34.3.3 uten justerte enhetspriser, og 34.4 uten regningsarbeid
  ['I-5', '1.svar.1.poster.0.innsigelser.0.hjemmel', '34.3.3', 'uten at justerte enhetspriser er krevd'],
  ['I-2', '1.svar.1.poster.0.innsigelser.0.hjemmel', '34.3.3', 'uten at justerte enhetspriser er krevd'],
  ['I-5', '1.svar.1.poster.0.merknader', [{ hjemmel: '34.4', mener: 'mangler' }], 'uten at regningsarbeid er krevd'],
  // Innsigelsen mot hele kravet
  ['D-16-gjelder-ikke', '4.svar.0.innsigelser.0.poster.1', undefined, 'sier ikke for hver post'],
  ['D-16-gjelder-ikke', '4.svar.0.innsigelser.0.poster.1.post', 'Overtakelse', 'sier ikke for hver post'],
  ['D-4', '4.svar.0.innsigelser.0.poster.0', { post: 'T1', gjelder_ikke: true }, 'gjelder ingen av postene'],
  ['D-16-gjelder-ikke', '5.utsagn.0.utfall.poster.1.innsigelser', [{ hjemmel: '33.4' }], 'utfallet i'],
  ['D-16-ikke-skrevet', '5.utsagn.0.utfall.poster.1.godtatt.dager', 5, 'utfallet i'],
  ['D-15-ord', '2.svar.0.poster.0.godkjenner', { oppgjoersform_avslaatt: true }, 'ikke hvilken oppgjørsform som gjelder'],
  ['D-15-ord', '3.utsagn.0.utfall.poster.0.godtatt.staar_igjen', undefined, 'utfallet i'],
  ['D-17', '2.svar.0.poster.0.godkjenner', { oppgjoersform: 'enhetspriser', justert: true }, 'krever et tilbud, men godkjenner formen'],
  ['D-17-regning', '2.svar.0.poster.0.hvis_kravets_oppgjoersform', undefined, 'ikke hva som gjelder hvis enhetsprisene gjelder'],
  // Varselet om årsaken
  ['D-2', '5.krav.0.varsler.1', undefined, 'viser ikke til v2'],
  ['D-1', '3.krav.0.varsler.0', undefined, 'har ikke noe varsel etter 33.4'],
  ['D-1', '3.krav.0.poster.0.varsler.0', 'v1', 'varslene i kravet og postene er ulike'],
  ['D-10', '5.utsagn.0', { id: 'u', art: 'bytte_av_varsel', poster: ['T1'], fra: 'v1', til: [{ id: 'v2', hjemmel: '33.4', henvisning: { hendelse: 'e1', dato: d(1, 3) } }] }, 'bytter et varsel som gjelder hele kravet'],
  ['D-10', '5.utsagn.0.varsel.henvisning', { hendelse: 'b5', dato: d(2, 4) }, 'viser til et varsel i det samme brevet'],
  ['D-3-svaret', '6.utsagn.0.varsel', 'v1', 'som et krav viser til'],
  ['N26', '0.krav.1.varsler', undefined, 'har ikke noe varsel etter 34.1.2'],
  ['N39', '0.krav.1.varsler', [{ id: 'v9', hjemmel: '34.1.2', henvisning: { hendelse: 'b1', dato: d(1) } }], 'for en endring'],
  ['N20', '0.krav.0.varsler.0', undefined, 'har ikke noe varsel etter 33.4'],
  ['N20', '0.krav.0.poster.0.varsler', [], 'har ikke noe varsel etter 33.6.1'],
  // Tallene
  ['RS-04', '1.svar.0.poster.0.begrenset', undefined, 'mangler det begrensede tallet'],
  ['RS-03', '1.svar.0.poster.0.begrenset', { beloep: 40 }, 'har det begrensede tallet'],
  ['N50', '4.svar.0.innsigelser.0.poster.0.dager', 10, 'bedre enn det neste'],
  ['LD-8', '3.svar.0.innsigelser.0.poster.0.dager', 1, 'bedre enn det neste'],
  ['D-4', '4.svar.0.innsigelser.0.poster.0.dager', 15, 'bedre enn det neste'],
  ['LD-2-ikke-skrevet', '1.svar.0.innsigelser.0.poster.0', { post: 'P1', beloep: 41 }, 'bedre enn det neste'],
  ['D-12', '2.svar.0.innsigelser.0.poster.0', { post: 'P1', staar_igjen: 'x' }, 'men godkjenner et beløp'],
  ['LD-3', '2.svar.0.innsigelser.0.poster.0', { post: 'P1', beloep: 0 }, 'men godkjenner en oppgjørsform'],
  ['LD-3', '2.svar.0.innsigelser.0.poster.0.staar_igjen', ' ', 'ikke hva som står igjen'],
  ['LD-2', '1.svar.0.poster.0.godkjenner.beloep', 130, 'bedre enn det neste eller kravet'],
  ['N20', '1.svar.0.poster.0.innsigelser.0.godkjenner.dager', 2.5, 'ikke hele dager'],
  ['D-15-ikke-skrevet', '2.svar.0.innsigelser.0.poster.0', { post: 'P1', beloep: 50 }, 'men godkjenner en oppgjørsform'],
  ['RS-02', '1.svar.0.poster.0.godkjenner', { dager: 1 }, 'som er en kravpost'],
  ['RS-02', '1.svar.0.godkjenner_hele_kravet', true, 'feil at hele kravet er godkjent'],
  ['RS-01', '1.svar.0.godkjenner_hele_kravet', false, 'ikke at hele kravet er godkjent'],
  ['N37', '3.svar.0.maa_godtas_paa_nytt', undefined, 'godtas på nytt'],
  ['SU-32', '1.svar.0.akseptfrist', d(20), 'ingenting å godta'],
  ['RS-37', '1.svar.0.poster.1', undefined, 'svarer ikke på hver post'],
  ['CF-18', '2.svar.0.poster.0.godkjenner', { oppgjoersform: 'regningsarbeid' }, 'krever et tilbud, men godkjenner formen'],
  ['CF-19', '4.svar.0.gjelder', 'k1', 'svarer på partens eget krav'],
  // Forespørselen
  ['CF-5', '3.utsagn.0.foresporsel.element', 'v1', 'er ikke en forespørsel'],
  ['CF-5', '3.utsagn.1.begrunnelse', 'v1', 'ukjent begrunnelse'],
  ['D-5', '4.svar.0.innsigelser.1.foresporsler.0.element', 'v1', 'er ikke en forespørsel'],
  ['D-9', '4.svar.0.innsigelser.0.foresporsler.1.element', 'g2', 'g2 finnes ikke i a1'],
  ['D-5', '3.krav.0.svarer_paa.0.element', 'v1', 'er ikke en forespørsel'],
  ['D-7', '3.utsagn.0.gjelder', ' ', 'ikke hva forespørselen gjelder'],
  // Varselet, dokumentet og to saker
  ['N1', '0.innhold.0.varsel_id', 'v9', 'har en annen ID i e1'],
  ['N1', '0.innhold.0.hjemmel', '34.1.3', 'etter en annen bestemmelse'],
  ['CF-7', '0.samme_som', undefined, 'ikke at det er det samme dokumentet'],
  ['CF-7', '0.innhold.0.varsel_id', 'v8', 'ikke de samme varslene'],
  ['N27', '2.innhold.0.id', 'nytt', 'har ingen av punktene'],
  ['N27', '2.innhold.0.varsel_id', 'v8', 'et annet punkt fra før'],
  ['N48', '0.krav.1.poster.0.tar_opp.hendelse', 'b2', 'finnes ikke i b2'],
  ['CF-8', '0.krav.0.fra_sak.hendelse', 'a2', 'finnes ikke før'],
  ['N5', '3.svar.0.innsigelser.0.foerst_gitt.henvisning.element', 'k1', 'k1 finnes ikke i b2'],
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
  const maal = deler.reduce<Felt | undefined>((o, n) => o?.[n] as Felt | undefined, kopi as unknown as Felt);
  if (!maal) { feil.push(`${id}: «${sti}» finnes ikke i forløpet`); continue; }
  if (verdien === undefined && Array.isArray(maal)) maal.splice(Number(siste), 1);
  else if (verdien === undefined) delete maal[siste];
  else maal[siste] = verdien;
  const brudd = kontroller(id, kopi, f.andreSaker ?? {}, 'sak' in f && f.sak ? f.sak : 'sak-1' in (f.andreSaker ?? {}) ? 'sak-2' : 'sak-1');
  sjekk(brudd.some((x) => x.includes(venter)), `${id}: «${sti}» skulle gitt «${venter}», og ga: ${brudd.join('; ') || 'ingenting'}`);
}
console.log(`feil lagt inn: ${FEILENE.length}`);

/**
 * Svar 81 A: Hvilken oppgjørsform byggherren enn mener gjelder, og om de krever et tilbud eller mener at fremdriften ikke ble hindret, kan de ha
 * alle innsigelsene samtidig. Svaret sier hva hver av dem fører til, og kan sendes. Det gjelder også frafallet av pålegget (82 B), og når
 * totalentreprenøren har beskrevet kravet slik at varselet ikke trengs (83 A).
 */
let valgene = 0;
{
  const [v5, v6, v7, v8] = [varsel('v5', '34.1.2', henv('b1', 1)), varsel('v6', '34.1.3', henv('b1', 1), 'fasaden'), varsel('v7', '34.3.3', henv('b1', 1), 'stein'), varsel('v8', '34.4', henv('b1', 1), 'graving')];
  const prod = { saerskilt: 'produktivitet' } as const;
  const [regning, enhet, just] = [paaForm('regningsarbeid'), paaForm('enhetspriser'), justeres()];
  const mot = [ikkeSkrevet('34.1.2'), forSent('v6')];
  const proev = (navn: string, hh: Hendelse[], ...hjemler: string[]) => {
    valgene++;
    const s = brevene(hh).at(-1)!.svar!.at(-1)!;
    feil.push(...kontroller(navn, hh, {}));
    const hvis = leddeneI(hh, s).flatMap((l) => l.ledd.map((x) => x.hvis));
    sjekk(hjemler.every((x) => hvis.includes(x as Hjemmel)), `${navn}: svaret sier ikke hva hver innsigelse fører til: ${hvis.join()}`);
  };
  const svarer = (navn: string, varsler: Varsel[], post: Vederlagspost, svaret: ReturnType<typeof vederlagssvar>, ...hjemler: string[]) =>
    proev(navn, [teKrever('b1', 1, vederlagskrav('k1', varsler, [post])), bhSvarer('b2', 9, svaret)], ...hjemler);
  for (const tilbud of [false, true]) {
    const mer = tilbud ? { krever_tilbud: {} } : {};
    const navn = (x: string) => `valg: ${x}${tilbud ? ', med et krav om tilbud' : ''}`;
    for (const [hva, form, hvis] of [['justert', just], ['ikke justert', enhet], ['regningsarbeid', regning, just], ['regningsarbeid, ikke justert', regning, enhet], ['formen avslått', FORMEN_AVSLAATT, just], ['formen avslått, ikke justert', FORMEN_AVSLAATT, enhet]] as const) {
      // OV-U115 punkt 5a: De kan ikke godkjenne kravets oppgjørsform og kreve et tilbud.
      if (tilbud && form === just) continue;
      svarer(navn(hva), [v5, v6, v7], justert('P1', 100, ['v6', 'v7'], prod), vederlagssvar('s1', 'k1', post('P1', [...mot, forSent('v7')], form, { ...(hvis ? { hvis_kravets_oppgjoersform: hvis } : {}), ...mer })), '34.1.2', '34.1.3', '34.3.3');
    }
    // Kravposten er regningsarbeid. Det byggherren sier om varselet etter 34.4, er en merknad, og den kan også stå uansett hva de svarer.
    for (const [hva, form] of [['regningsarbeid godkjent', regning], ['enhetspriser i stedet for regningsarbeid', enhet], ['regningsarbeid avslått', FORMEN_AVSLAATT]] as const) {
      if (tilbud && form === regning) continue;
      svarer(navn(hva), [v5, v6, v8], { ...regningsarbeid('P1', ['v6', 'v8']), ...prod } as Vederlagspost, vederlagssvar('s1', 'k1', post('P1', mot, form, { merknader: [{ varsel: 'v8', mener: 'for_sent' }], ...mer })), '34.1.2', '34.1.3');
    }
  }
  for (const [hva, tall] of [['avslått', 0], ['hele er godkjent', 100]] as const)
    svarer(`valg: beløpet er ${hva}`, [v5, v6], p('P1', 100, ['v6'], prod), vederlagssvar('s1', 'k1', post('P1', [forSentEtter('34.1.2', kr(0)), forSent('v6')], kr(tall), { begrenset: kr(0) })), '34.1.2', '34.1.3');
  svarer('valg: rigg og drift', [v5], rigg('P1', 100, []), vederlagssvar('s1', 'k1', post('P1', [forSentEtter('34.1.2', kr(0))], kr(80))), '34.1.2');
  svarer('valg: lavere fast sum', [v5, v6], p('P1', 100, ['v6'], prod), vederlagssvar('s1', 'k1', post('P1', [forSentEtter('34.1.2', kr(0)), forSent('v6')], kr(80), { begrenset: kr(40) })), '34.1.2', '34.1.3');
  svarer('valg: fast sum er regningsarbeid', [v5, v6], p('P1', 100, ['v6'], prod), vederlagssvar('s1', 'k1', post('P1', mot, regning)), '34.1.2', '34.1.3');
  const [v2, v3] = [varsel('v2', '33.4', henv('b0', 1)), varsel('v3', '33.6.1', henv('b1', 3))];
  for (const hindret of [true, false]) {
    const s = fristsvar('s1', 'k1', post('T1', [forSentEtter('33.4', dgr(0)), svarForSent(dgr(0), spurtI('bf', 2, 'f1')), kravetForSent(dgr(6))], dgr(14)));
    proev(`valg: ${hindret ? 'hindret' : 'ikke hindret'}`, [sier('b0', 'TE', 1, { art: 'varsel', ...v2 }), sier('bf', 'BH', 2, spoer('f1')), teKrever('b1', 3, fristkrav('k1', [v2, v3], [frist('T1', 14, ['v3'])])), bhSvarer('b2', 9, hindret ? s : ikkeHindret(s))], '33.4', '33.6.2', '33.6.1');
  }
  const v0 = varsel('v0', '32.2', henv('b1', 1));
  for (const paaberopt of [paalegg('k0', 1, [v0]), svikt('k0', 1)]) for (const r of paaberopt.hovedkategori === 'endring' ? ['godkjent', 'avslaatt', 'frafalt'] as const : ['godkjent', 'avslaatt'] as const) {
    valgene++;
    const hh: Hendelse[] = [tePaaberoper('b1', 1, paaberopt), bhSvarer('b2', 9, forholdssvar('s0', 'k0', r, forholdetForSent))];
    feil.push(...kontroller(`valg: ${paaberopt.hovedkategori} er ${r}`, hh, {}));
    sjekk(utfallet(hh, 'forhold') === 'ikke avklart', `valg: ${paaberopt.hovedkategori} er ${r}: ${utfallet(hh, 'forhold')}`);
  }
  // Frafallet står når forholdet påberopes på nytt (GR-U41 punkt 3). Et subsidiært frafall er ikke et svar som står (82 B).
  for (const [innsigelse, venter] of [[undefined, 'frafalt'], [forholdetForSent, 'ubesvart']] as const) {
    const hh: Hendelse[] = [tePaaberoper('b1', 1, paalegg('k0', 1, [v0])), bhSvarer('b2', 5, forholdssvar('s0', 'k0', 'frafalt', innsigelse)), tePaaberoper('b3', 8, paalegg('k0b', 1, [v0], { erstatter: 'k0' }))];
    feil.push(...kontroller('valg: påberopt på nytt', hh, {}));
    sjekk(utfallet(hh, 'forhold') === venter, `påberopt på nytt etter et frafall: ${utfallet(hh, 'forhold')}, og ikke ${venter}`);
  }
  // 83 A: Kravposten bygger ikke på noe varsel, og forholdet er en endring. Byggherren har likevel alle innsigelsene, uansett hva de svarer.
  const krevde: [string, Vederlagspost][] = [['fast sum', p('P1', 100, [])], ['rigg og drift', rigg('P1', 100, [])], ['enhetspriser', enhetspriser('P1', [])], ['særskilt fast sum', p('P1', 100, [], prod)], ['justerte enhetspriser', justert('P1', 100, [])], ['regningsarbeid', regningsarbeid('P1', [])]];
  for (const [hva, q] of krevde) {
    // Den etter 34.3.3 og merknaden etter 34.4 bare når justerte enhetspriser eller regningsarbeid er krevd. Resten er ikke avgjort.
    const ingenVarsler = [utenVarsel('34.1.3'), ...(hva === 'justerte enhetspriser' ? [utenVarsel('34.3.3')] : [])];
    const merknad = hva === 'regningsarbeid' ? { merknader: [{ hjemmel: '34.4', mener: 'mangler' }] as M<MerknadOmVarselet> } : {};
    const svarene = [
      ...('beloep' in q ? [post('P1', [manglerEtter('34.1.2', kr(0)), ...ingenVarsler], kr(80), { begrenset: kr(20) })] : []),
      ...(hva === 'rigg og drift' ? [] : [regning, enhet, just].map((form) => {
        const annen = hva === 'justerte enhetspriser' && form === regning;
        return post('P1', [ikkeSkrevet('34.1.2'), ...ingenVarsler], form, { ...(annen ? { hvis_kravets_oppgjoersform: just } : {}), ...merknad });
      })),
    ];
    for (const x of svarene)
      proev(`valg uten varsel: ${hva}`, [teKrever('b1', 1, paalegg('k0', 1, [v0]), vederlagskrav('k1', [], [q])), bhSvarer('b2', 9, vederlagssvar('s1', 'k1', x))], '34.1.2', '34.1.3', ...(hva === 'justerte enhetspriser' ? ['34.3.3'] : []));
  }
}
console.log(`valgene i svaret, med alle innsigelsene: ${valgene}`);

/** Par som bare skiller seg i én opplysning, må ha ulik form. */
const PARENE = [['CF-10-post', 'CF-10-fradrag'], ['CF-11-overslag', 'CF-11-tilbud'], ['CF-12-D1', 'CF-12-D2'], ['CF-17-avslag', 'CF-17-tapt'],
  ['CF-28-avslag', 'CF-28-tilbud'], ['CF-29-krav', 'CF-29-annen'], ['D-5', 'D-6'], ['D-15-ord', 'D-15-ikke-skrevet'], ['D-16-gjelder-ikke', 'D-16-ikke-skrevet'], ['LD-2', 'LD-2-ikke-skrevet']];
for (const [a, b] of PARENE) sjekk(JSON.stringify(forloepet(a!)) !== JSON.stringify(forloepet(b!)), `${a} og ${b} har samme form`);
console.log(`par: ${PARENE.length}`);

console.log(feil.length ? `\n${feil.length} feil\n${feil.join('\n')}` : '\n0 feil');
process.exitCode = feil.length ? 1 : 0;
