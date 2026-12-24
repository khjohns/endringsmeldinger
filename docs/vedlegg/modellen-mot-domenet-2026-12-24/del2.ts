// Del 2: oversetter bevis-sakene i docs/domenetabell/ til modellen og sammenligner svarene.
//   node del2.ts [-v] [--ikke-plass]
// Et steg bevis-saken sier er avvist, tas ikke med. Hvert steg får sin egen «dag», også innenfor samme dato,
// så prøven gjelder rekkefølgen bevis-saken har. At modellen bare kjenner dagen, prøves for seg nederst.
import { readFileSync } from 'node:fs';
import { modellen, type Utsagn } from './modellen.ts';

type J = Record<string, any>;
const les = (fil: string): J => JSON.parse(readFileSync(new URL(`../../domenetabell/${fil}`, import.meta.url), 'utf8'));
class IkkePlass extends Error {}
const ikkePlass = (grunn: string): never => { throw new IkkePlass(grunn); };

const BASIS = Date.parse('2026-09-20');
const tidspunkt = (steg: J, nr: number) => (steg.sendt ? Math.round((Date.parse(steg.sendt) - BASIS) / 86_400_000) * 1000 : 0) + nr;

class Oversetter {
  utsagn: Utsagn[] = [];
  /** Etiketten på et svar: spørsmålene det svarte på. */
  svar = new Map<string, { spor: string; om: J[]; brev: string }>();
  krav = new Map<string, { spor: string; poster: string[]; varsler: string[] }>();
  /** Etiketten på det siste i hvert spor. */
  siste: Record<string, string> = {};
  sisteSvar: Record<string, string> = {};
  varsel: Record<string, string> = {};
  nr = 0;
  sammeDag = false;

  legg(fra: 'TE' | 'BH', dag: number, brev: string, u: J, utenfor = false) {
    this.utsagn.push({ ...u, fra, dag, brev, ...(utenfor ? { utenfor: true } : {}) });
  }

  steg(s: J) {
    const nr = ++this.nr, dag = this.sammeDag ? tidspunkt(s, 0) : tidspunkt(s, nr), brev = s.dokument ?? (s.handling === 'brev' ? s.navn : undefined) ?? `b${nr}`;
    if (s.sak && s.sak !== 'hoved') ikkePlass('flere saker');
    if (s.format) ikkePlass('en hendelse løsningen ikke forstår');
    switch (s.handling) {
      case 'krav': case 'krav_rad': return this.kravet(s, dag, brev);
      case 'brev': for (const x of s.svar) this.svaret(x, dag, brev, false); return;
      case 'revisjon': return this.svaret(s, dag, brev, false);
      case 'rad':
        if (s.krav === true) return this.kravet(s, dag, brev);
        if (Array.isArray(s.svar)) { for (const x of s.svar) this.svaret(x, dag, brev, true); return; }
        if (s.spor) return this.svaret(s, dag, brev, true);
        if (s.art === 'aksept') return this.aksepten(s.gjelder, dag, brev);
        if (s.art === 'trekk') return this.trekket(this.krav.get(s.gjelder)?.spor ?? ikkePlass('trekk av noe ukjent'), dag, brev, true);
        if (s.art === 'innlegg') return;
        return ikkePlass(s.art ? `utsagnet «${s.art}»` : 'avklaring av et registrert brev');
      case 'aksept': return this.aksepten(s.svar ?? this.sisteSvar[s.spor] ?? ikkePlass('aksept uten svar'), dag, brev);
      case 'trekk': return this.trekket(s.spor, dag, brev, false);
      case 'varsel': {
        const hjemmel = s.hjemmel ?? ({ frist: '33.4', vederlag: '34.1.2', forhold: '32.2' } as J)[s.spor];
        this.varsel[s.spor] ??= `${hjemmel}:${s.navn ?? brev}`;
        return this.legg('TE', dag, brev, { hva: 'varsler', varsel: this.varsel[s.spor] });
      }
      case 'innlegg': case 'registrert_brev': case 'ikke_i_saken': return; // Dokumentasjon: ingen virkning i noen av dem.
      case 'retting': case 'korrigering': return this.legg('TE', dag, brev, { hva: 'retter datoen', varselbrev: s.gjelder?.split('#')[0] ?? '' });
      case 'regelendring': return ikkePlass('reglene er endret etter at brevet ble sendt');
      case 'henvisning': case 'utstede_endringsordre': return this.legg('BH', dag, brev, { hva: 'gir endringsordre' });
      default: return ikkePlass(`handlingen «${s.handling}»`);
    }
  }

  kravet(s: J, dag: number, brev: string) {
    const navn = s.navn ?? `K${this.nr}`;
    if (s.spor === 'forhold') {
      const varsler = s.hovedkategori === undefined && s.underkategori !== 'endringsordre' ? [this.varsel.forhold ?? `32.2:${navn}`] : [];
      this.krav.set(navn, { spor: 'forhold', poster: [], varsler });
      this.siste.forhold = navn;
      return this.legg('TE', dag, brev, { hva: 'påberoper', versjon: navn, varsler });
    }
    let poster: { id: string; krevd: number | string; varsler: string[] }[];
    if (s.spor === 'frist') {
      const varsler = [this.varsel.frist ?? (this.varsel.frist = `33.4:${navn}`), `33.6.1:${navn}`];
      poster = s.frister ? s.frister.map((x: J) => ({ id: String(x.navn ?? x.erstatter ?? x.frist_id), krevd: x.dager, varsler })) : [{ id: 'D', krevd: s.dager, varsler }];
    } else {
      const forhold = this.krav.get(this.siste.forhold), v = forhold?.varsler.length ? [] : [this.varsel.vederlag ?? (this.varsel.vederlag = `34.1.2:${navn}`)];
      const form: J = { tilbud: undefined, enhetspriser: 'enhetspriser', justerte_enhetspriser: 'justerte enhetspriser', regningsarbeid: 'regningsarbeid' };
      const hjemmel: J = { justerte_enhetspriser: ['34.3.3'], regningsarbeid: ['34.4'] };
      poster = s.kravposter
        ? s.kravposter.map((x: J, i: number) => ({ id: x.post ?? `P${i + 1}`, krevd: form[x.oppgjoersform] ?? x.belop, varsler: [...v, ...(hjemmel[x.oppgjoersform] ?? []).map((h: string) => `${h}:${navn}`)] }))
        : [{ id: 'P1', krevd: s.belop, varsler: v }];
      if (s.produktivitet) poster.push({ id: 'produktivitet', krevd: s.produktivitet, varsler: [...v, `34.1.3:${navn}`] });
    }
    this.krav.set(navn, { spor: s.spor, poster: poster.map((p) => p.id), varsler: poster[0].varsler });
    this.siste[s.spor] = navn;
    this.legg('TE', dag, brev, { hva: 'krever', spor: s.spor, versjon: navn, poster });
  }

  svaret(x: J, dag: number, brev: string, utenfor: boolean) {
    const til = x.gjelder ?? (x.erstatter && [...this.svar].find(([n]) => n === x.erstatter)?.[1].om.map((o) => o.forholdet ?? o.versjon).find(Boolean)) ?? this.siste[x.spor];
    const k = this.krav.get(til) ?? ikkePlass('svar på noe som ikke finnes i saken');
    const om: J[] = [], sier = (q: J, svar: unknown) => { om.push(q); this.legg('BH', dag, brev, { hva: 'svarer', om: q, svar }, utenfor); };
    const krevd = (id: string) => this.utsagn.find((u) => u.versjon === til)?.poster.find((p: J) => p.id === id)?.krevd;
    if (x.spor === 'forhold') {
      if (x.varslet_i_tide !== undefined) for (const varsel of k.varsler) sier({ varsel }, x.varslet_i_tide ? 'ja' : 'nei');
      sier({ forholdet: til }, ({ godkjent: 'ja', avslaatt: 'nei', paalegg_frafalt: 'frafaller' } as J)[x.resultat]);
    } else if (x.spor === 'vederlag') {
      if (x.metode_akseptert === false) ikkePlass('avslag på tilbudet med byggherrens beløp i en annen oppgjørsform (34.2.2)');
      const forSent = x.varslet_i_tide === false ? k.varsler : [];
      if (x.varslet_i_tide !== undefined) for (const varsel of k.varsler) sier({ varsel }, x.varslet_i_tide ? 'ja' : 'nei');
      const poster: J[] = x.kravposter ?? k.poster.map((post) => ({ ...x, post }));
      if (!x.kravposter && k.poster.length > 1) ikkePlass('ett beløp på et krav med flere kravposter');
      void forSent;
      for (const p of poster) {
        const id = p.post ?? k.poster[0], svar = p.metode_akseptert ? krevd(id) : p.vurdering === 'avslaatt' ? 0 : p.vurdering === 'delvis' ? p.godkjent_belop : krevd(id);
        sier({ versjon: til, post: id, ...(typeof svar === 'number' ? { forutsetter: [] } : {}) }, svar);
      }
    } else {
      if (x.hindring === false) ikkePlass('fristkravet er avslått fordi fremdriften ikke er hindret (33.1), med dagene subsidiært');
      const [v334, v3361] = k.varsler;
      if (x.varsel_i_tide !== undefined) sier({ varsel: v334 }, x.varsel_i_tide ? 'ja' : 'nei');
      if (x.spesifisering_i_tide !== undefined) sier({ varsel: v3361 }, x.spesifisering_i_tide ? 'ja' : 'nei');
      if (k.poster.length > 1) ikkePlass('svar på flere frister i bevis-sakens format');
      const post = k.poster[0];
      sier({ versjon: til, post, forutsetter: [] }, x.dager ?? krevd(post));
      if (x.maatte_forstaa !== undefined) sier({ versjon: til, post, forutsetter: [v3361] }, x.maatte_forstaa);
    }
    const navn = x.navn ?? `S${this.nr}${x.spor}`;
    this.svar.set(navn, { spor: x.spor, om, brev });
    this.sisteSvar[x.spor] = navn;
  }

  /** Aksepten gjelder hele svaret (KA-U88 punkt 7): Alt byggherren sa nei til, og oppgjøret. */
  aksepten(navn: string, dag: number, brev: string) {
    const s = this.svar.get(navn) ?? ikkePlass('aksept av noe som ikke er et svar');
    for (const om of s.om) this.legg('TE', dag, brev, { hva: 'godtar', om, svaret: s.brev });
  }
  trekket(spor: string, dag: number, brev: string, utenfor: boolean) {
    this.legg('TE', dag, brev, { hva: 'trekker', versjon: this.siste[spor] ?? ikkePlass('trekk uten et krav') }, utenfor);
  }
}

/** Modellen har ikke «kravene er avgjort». Lest slik OV-U3 sier det: forholdet er avklart, og partene er enige om hvert krav som er sendt. */
const avgjort = (o: Oversetter, x: J) => x.girRett === 'ja' && !!(o.siste.vederlag || o.siste.frist) && [x.vederlag, x.frist].every((k) => !k || k.uenige?.length === 0);
const SPOR = { vederlag: 'vederlag', frist: 'frist' } as const;
/** Handlingene i bevis-saker.json, som er skrevet med navnene fra Python-stien. */
const HANDLING: J = { grunnlag: ['krav', 'forhold'], grunnlag_ny_versjon: ['krav', 'forhold'], vederlagskrav: ['krav', 'vederlag'], vederlagskrav_ny_versjon: ['krav', 'vederlag'], fristkrav: ['krav', 'frist'], fristkrav_spesifisert: ['krav', 'frist'], grunnlagssvar: ['revisjon', 'forhold'], vederlagssvar: ['revisjon', 'vederlag'], vederlagssvar_revidert: ['revisjon', 'vederlag'], fristsvar: ['revisjon', 'frist'], fristvarsel: ['varsel', 'frist'] };
const VERDI: J = { EO: 'endringsordre', IRREG: 'irregulaer_endring', avslatt: 'avslaatt', frafalt: 'paalegg_frafalt', grunnlag: 'forhold' };
function fraPython(s: J): J {
  if (s.handling === 'konsekvensvarsel') return { handling: 'varsel', spor: 'konsekvens', hjemmel: '34.1.3' };
  if (s.handling.startsWith('eo_') || s.sak) return { handling: s.handling, sak: s.sak };
  const [handling, spor] = HANDLING[s.handling] ?? [s.handling, s.spor && (VERDI[s.spor] ?? s.spor)];
  return Object.fromEntries(Object.entries({ ...s, handling, spor }).map(([k, x]) => [k, (typeof x === 'string' && VERDI[x]) || x]));
}
/** Forventningene i bevis-saker.json. Bare det som sier noe om kravene, er oversatt. */
function fraPythonForventet(o: Oversetter, sti: string, ventet: any): { fikk: unknown; ventet: unknown } | string | undefined {
  const x = modellen.sak(o.utsagn), [a, b] = sti.split('.'), k = x[a], f: string = x.forholdet;
  if (sti === 'overordnet_status') {
    if (ventet?.ikke === 'OMFORENT' || ventet === 'OMFORENT') return { fikk: avgjort(o, x), ventet: ventet === 'OMFORENT' };
    if (String(ventet).startsWith('LUKKET') || ventet?.ikke) return { fikk: x.aapen ? 'åpen' : 'avsluttet', ventet: ventet?.ikke ? 'åpen' : 'avsluttet' };
    return undefined;
  }
  if (sti.startsWith('er_subsidiaert')) return spoersmaalet(o, `subsidiaer_aarsaker.${sti.split('_')[2]}`, ventet ? ['ja'] : []);
  if (sti === 'grunnlag.avklart') return { fikk: x.girRett === 'ja', ventet };
  if (sti === 'grunnlag.status') return ventet === 'trukket' || ventet === 'frafalt' ? { fikk: f, ventet } : ventet === 'avslatt_akseptert' ? { fikk: f, ventet: 'enige om avslaget' } : ventet === 'sendt' ? { fikk: f, ventet: 'venter på svar' } : ventet === 'laast' ? { fikk: f, ventet: 'godkjent' } : undefined;
  if (sti.startsWith('endringsordre_data')) return 'telling på tvers av saker og endringsordrer';
  if (a !== 'vederlag' && a !== 'frist') return undefined;
  switch (b) {
    case 'te_akseptert': if (ventet === false) return undefined; // Modellen sier at de er enige, ikke hvordan.
    // fallthrough
    case 'enighet': return { fikk: (k?.enige ?? null) !== null, ventet };
    case 'oppgjort': return { fikk: (k?.avklart ?? null) !== null, ventet };
    case 'krevd_belop': case 'krevd_dager': return { fikk: Object.values(k?.krevd ?? {})[0], ventet };
    case 'godkjent_belop': case 'godkjent_dager': return { fikk: k?.svar ?? null, ventet };
    case 'status': return ventet === 'trukket' ? { fikk: k, ventet: null } : ventet === 'avslatt_akseptert' ? { fikk: k?.enige ?? null, ventet: 0 } : ventet === 'sendt' ? { fikk: k?.svar ?? null, ventet: null } : ventet === 'delvis_godkjent' ? { fikk: k?.enige ?? null, ventet: null } : ventet === 'godkjent' ? { fikk: (k?.enige ?? null) !== null, ventet: true } : undefined;
    default: return undefined;
  }
}

/** Oversetter en forventning til et spørsmål modellen kan svare på. `undefined`: forventningen gjelder noe modellen ikke skal si. */
function spoersmaalet(o: Oversetter, sti: string, ventet: unknown): { fikk: unknown; ventet: unknown } | string | undefined {
  const x = modellen.sak(o.utsagn), [a, b, ...c] = sti.split('.'), rest = c.join('.');
  const f: string = x.forholdet, spor = b in SPOR ? x[b] : undefined, enige = spor?.enige ?? null;
  const nei32 = o.utsagn.length ? modellen.sak(o.utsagn).girRett !== 'ja' && ['godkjent', 'frafalt'].includes(f) : false;
  switch (a) {
    case 'forhold_avklart': return { fikk: x.girRett === 'ja', ventet };
    case 'forhold_avvist': return { fikk: f === 'enige om avslaget', ventet };
    case 'frafalt': return { fikk: f === 'frafalt', ventet };
    case 'trukket': return b === 'forhold' ? { fikk: f === 'trukket', ventet } : { fikk: x[b] === null && !!o.siste[b], ventet: ventet && !!o.siste[b] };
    case 'gjeldende_krav': return b === 'forhold' ? undefined : { fikk: spor?.versjon ?? null, ventet };
    case 'gjeldende_svar': return b === 'forhold' ? { fikk: !['venter på svar', 'ikke påberopt', 'trukket'].includes(f), ventet: ventet !== null } : { fikk: spor ? spor.svar !== null : false, ventet: ventet !== null };
    case 'subsidiaer_aarsaker': {
      const v = ventet as string[];
      return { fikk: spor && (f === 'avslått' || nei32 || (f === 'enige om avslaget')) ? 'subsidiært' : 'ikke subsidiært', ventet: v.length ? 'subsidiært' : 'ikke subsidiært' };
    }
    case 'enighet':
      if (b === 'forhold') {
        if (rest === 'kilde' || rest === '') return { fikk: x.girRett === 'ja' && f === 'godkjent' ? 'enige' : x.girRett === 'nei' && f !== 'trukket' ? 'enige' : 'ikke enige', ventet: ventet === null ? 'ikke enige' : 'enige' };
        return undefined;
      }
      if (rest === '') return { fikk: enige === null ? 'ikke enige' : 'enige', ventet: ventet === null ? 'ikke enige' : 'enige' };
      if (rest === 'virkning') return { fikk: enige === null ? 'ikke enige' : x.girRett === 'ja' ? 'virksom' : x.girRett === 'nei' ? 'uten_virkning' : 'betinget', ventet };
      if (rest === 'utfall.beloep' || rest === 'utfall.dager') return { fikk: enige, ventet };
      return undefined;
    case 'kravene_avgjort': return { fikk: avgjort(o, x), ventet };
    case 'visning':
      if (b !== 'status') return undefined;
      if (ventet === 'kan_ikke_utledes') return 'en sak løsningen ikke forstår';
      if (ventet === 'avsluttet_avslaatt' || ventet === 'avsluttet_trukket') return { fikk: x.aapen ? 'åpen' : 'avsluttet', ventet: 'avsluttet' };
      return undefined;
    case 'inngaar_i_endringsordre': return { fikk: x.endringsordre !== null, ventet };
    case 'forstaatt': return ventet === false ? 'en sak løsningen ikke forstår' : undefined;
    case 'telling': return 'telling på tvers av saker og endringsordrer';
    case 'kan_velge_forsering': return 'forsering';
    case 'uten_virkning': return undefined;
    default: return undefined;
  }
}


const v = process.argv.includes('-v');
interface Resultat { ulike: Map<string, string[]>; tall: Record<string, string[]>; grunner: Map<string, string[]>; kontroller: number }
function kjoer(data: J, steget: (s: J) => J, spoer: typeof spoersmaalet, sammeDag = false): Resultat {
  const tall: Record<string, string[]> = { like: [], ulike: [], 'ingen plass': [], 'bare det som kan sendes, vises eller lagres': [] };
  const ulike = new Map<string, string[]>(), grunner = new Map<string, string[]>();
  const merk = (grunn: string, id: string) => grunner.set(grunn, [...new Set([...(grunner.get(grunn) ?? []), id])]);
  let kontroller = 0;
  for (const F of data.forlop as J[]) {
    if (F.saker || F.sakstype) { tall['ingen plass'].push(F.id); merk('flere saker og endringsordresaken', F.id); continue; }
    const o = new Oversetter(), avvik: string[] = [];
    let spurt = 0, mangler: string | undefined;
    if (sammeDag) o.sammeDag = true;
    try {
      const sjekk = (etter: number) => {
        for (const c of (F.kontroller as J[]).filter((x) => x.etter === etter && !x.prov))
          for (const [sti, ventet] of Object.entries(c.forventet)) {
            const q = spoer(o, sti, ventet);
            if (q === undefined) continue;
            if (typeof q === 'string') { mangler = q; merk(q, F.id); continue; }
            spurt++; kontroller++;
            if (JSON.stringify(q.fikk) !== JSON.stringify(q.ventet)) avvik.push(`steg ${etter}: ${sti} ventet ${JSON.stringify(q.ventet)}, modellen ${JSON.stringify(q.fikk)}`);
          }
      };
      for (const s of data.prefikser[F.start] ?? []) o.steg(steget(s));
      sjekk(0);
      (F.steg as J[]).forEach((s, i) => {
        if ((F.kontroller as J[]).some((c) => c.etter === i + 1 && !c.prov && c.forventet.avvist === true)) o.nr++; else o.steg(steget(s));
        sjekk(i + 1);
      });
    } catch (e) {
      if (!(e instanceof IkkePlass)) throw new Error(`${F.id}: ${(e as Error).stack}`);
      mangler = e.message; merk(e.message, F.id);
    }
    if (avvik.length) { ulike.set(F.id, [F.rader.join(', '), ...avvik]); tall.ulike.push(F.id); }
    else tall[mangler ? 'ingen plass' : spurt ? 'like' : 'bare det som kan sendes, vises eller lagres'].push(F.id);
  }
  return { ulike, tall, grunner, kontroller };
}

/** Avvikene er lest og sortert for hånd. Et avvik som ikke står her, er nytt. */
const KJENT: Record<string, { hva: string; forloep: Record<string, string[]> }> = JSON.parse(readFileSync(new URL('./kjente-avvik.json', import.meta.url), 'utf8'))['forløp'];
const forventet = new Map(Object.entries(KJENT).flatMap(([k, x]) => Object.entries(x.forloep).map(([id, linjer]) => [id, { k, linjer }] as const)));
let nye = 0;
const vis = (navn: string, r: Resultat, n: number) => {
  console.log(`\n== ${navn}: ${n} forløp, ${r.kontroller} sammenlignede svar`);
  for (const [k, x] of Object.entries(r.tall)) console.log(`  ${k}: ${x.length}${v ? ` (${x.join(' ')})` : ''}`);
  for (const [id, linjer] of r.ulike) {
    const treff = forventet.get(id), kjent = treff && linjer.slice(1).every((l) => treff.linjer.includes(l)) ? treff.k : undefined;
    if (!kjent) nye++;
    if (v || !kjent) console.log(`  ${kjent ? `kjent (${kjent})` : 'NYTT AVVIK'} ${id} (${linjer[0]})\n     ${linjer.slice(1).join('\n     ')}`);
  }
  console.log('  Modellen har ikke plass til (et forløp kan stå flere steder):');
  for (const [g, x] of [...r.grunner].sort((p, q) => q[1].length - p[1].length)) console.log(`    ${x.length} ${g}${v ? `: ${x.join(' ')}` : ''}`);
};
const maal = les('bevis-saker-maalmodell.json'), eldre = les('bevis-saker.json');
const a = kjoer(maal, (s) => s, spoersmaalet), b = kjoer(eldre, fraPython, fraPythonForventet);
vis('bevis-saker-maalmodell.json', a, maal.forlop.length);
vis('bevis-saker.json', b, eldre.forlop.length);
console.log('\n== De kjente avvikene');
for (const [k, x] of Object.entries(KJENT)) { const alle = Object.keys(x.forloep), her = alle.filter((id) => a.ulike.has(id) || b.ulike.has(id)); console.log(`  ${k}: ${her.length} av ${alle.length} forløp står igjen. ${x.hva}`); }
const c = kjoer(maal, (s) => s, spoersmaalet, true), d = kjoer(eldre, fraPython, fraPythonForventet, true);
const bareDag = [...c.ulike.keys()].filter((id) => !a.ulike.has(id)).concat([...d.ulike.keys()].filter((id) => !b.ulike.has(id)));
console.log(`\n== Med datoene slik de står i bevis-sakene, der alt fra løsningen er sendt samme dag: ${bareDag.length} forløp til blir ulike${v ? ` (${bareDag.join(' ')})` : ''}`);
console.log(`\nDel 2: ${nye} nye avvik.`);
if (process.argv.includes('--linjer')) console.log(JSON.stringify(Object.fromEntries([...a.ulike, ...b.ulike].map(([id, l]) => [id, l.slice(1)]))));
process.exitCode = nye ? 1 : 0;
