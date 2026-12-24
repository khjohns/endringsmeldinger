// Reglene i vedtaket.md (#3462), skrevet fra teksten i utkastet og ikke fra kjernen eller fasiten. Forsøkskode.
import type { Hendelse as Fra } from './fasit.ts';

/** Datoen for et varsel er rettet. */
export type Hendelse = Fra | { art: 'rettet dato'; dag: string; varsel: string };

export interface Valg {
  /** Hva de lagrede radene mente da byggherren svarte «nei» for alle kravpostene: varselet kom i tide, eller hver er tatt ut. */
  alleNei?: 'gitt opp' | 'tatt ut';
}
interface Sagt { sier: 'for sent' | 'i tide'; brev: string }
/** Svaret på ett varsel: det byggherren har sagt om varselet, og det som er sagt særskilt om en kravpost. */
interface Svaret { varselet: Sagt | null; poster: Map<string, Sagt | 'tatt ut'>; foerste: Sagt | null }
export interface Rad { hjemmel: string; gjelder: string; varsel: string; utfall: string; grunn?: string }
interface Bygger { hjemmel: string; gjelder: string; varsel: string; grunn?: string }

/** Bare for å prøve teksten uten en del av den: `gjentakelse` fra utkast 2, og uten forbeholdet om et varsel som ikke sier hva det gjelder. */
const PROEV = (process.env.PROEV ?? '').split(',');
const harKravposter = (h: string) => h === '34.3.3' || h === '34.4';
const noekkel = (h: string, varsel: string) => `${h}|${varsel}`;

export function alternativet(hendelser: readonly Hendelse[], valg: Valg = {}): Rad[] {
  const sendt = [...hendelser].sort((a, b) => (a.dag < b.dag ? -1 : a.dag > b.dag ? 1 : 0));
  let svarene = new Map<string, Svaret>();
  let versjoner: { id: string; spor: string; nr: number; bygger: Bygger[] }[] = [];
  const staar = new Map<string, number>();
  let nr = 0;

  const svaretPaa = (n: string) => svarene.get(n) ?? svarene.set(n, { varselet: null, poster: new Map(), foerste: null }).get(n)!;

  /** Prinsipp 4: kravpostene byggherren har svart for, varslene med en rettet dato, og gjentakelsene som ikke nevner et unntak. */
  const svartFor = new Map<string, Set<string>>();
  const rettet = new Set<string>();
  const uklare = new Set<string>();
  const har = (n: string, poster: Iterable<string>) => {
    const m = svartFor.get(n) ?? svartFor.set(n, new Set()).get(n)!;
    for (const p of poster) { m.add(p); uklare.delete(`${n}|${p}`); }
    rettet.delete(n);
  };

  /** Prinsipp 3: Byggherren svarer på varselet, og svaret gjelder alle kravpostene som bygger på det. */
  const omVarselet = (n: string, sagt: Sagt, nevnt: readonly string[] = []) => {
    const s = svaretPaa(n);
    const kjente = new Set(versjoner.flatMap((v) => v.bygger).filter((q) => noekkel(q.hjemmel, q.varsel) === n).map((q) => q.gjelder));
    const unntatt = [...kjente].filter((p) => s.poster.get(p) === 'tatt ut');
    har(n, kjente);
    if (sagt.sier === 'i tide') return void svarene.set(n, { varselet: sagt, poster: new Map(), foerste: null });
    // Prinsipp 5: En innsigelse som gjentas, beholder den første datoen.
    s.foerste ??= sagt;
    for (const p of kjente) if (!s.poster.has(p)) s.poster.set(p, s.foerste);
    // En kravpost byggherren har holdt utenfor, er bare med når byggherren sier det.
    for (const p of unntatt) nevnt.includes(p) ? s.poster.set(p, sagt) : PROEV.includes('gjentakelse') && uklare.add(`${n}|${p}`);
    s.varselet = s.foerste;
  };

  for (const h of sendt) {
    if (h.art === 'trekk') staar.delete(h.spor);
    else if (h.art === 'rettet dato') {
      for (const n of svarene.keys()) if (n.split('|')[1].split('#')[0] === h.varsel) rettet.add(n);
    } else if (h.art === 'trekk av påberopelsen') {
      // Trekket er ikke et utsagn om varslene. Den nye påberopelsen sier hva den bygger på (prinsipp 2).
      staar.clear();
    } else if (h.art === 'krav') {
      const k = staar.get(h.spor) ?? ++nr;
      staar.set(h.spor, k);
      const foer = versjoner.filter((v) => v.nr === k);
      const bygger: Bygger[] = h.poster.flatMap((p) => {
        if (!p.hjemmel) return [];
        // Prinsipp 2: Kravet sier varselet. Skjemaet fyller det ut fra forrige versjon.
        const rekke = foer.flatMap((v) => v.bygger.filter((q) => q.gjelder === p.id && q.hjemmel === p.hjemmel).map((q) => ({ v: v.id, varsel: q.varsel })));
        const siste = rekke.at(-1)?.varsel;
        const varsel = typeof p.valg === 'object' ? p.valg.varsel : siste !== undefined && (p.valg === undefined || rekke.some((q) => q.v === siste)) ? siste : h.id;
        // Prinsipp 1: To grunner i ett brev er to varsler.
        const delt = p.hjemmel === '34.3.3' && p.grunn && !p.grunn.startsWith('grunnen i') && !varsel.includes('#');
        return [{ hjemmel: p.hjemmel, gjelder: p.id, grunn: p.grunn, varsel: delt ? `${varsel}#${p.grunn}` : varsel }];
      });
      for (const f of h.felles ?? []) bygger.push({ hjemmel: f.hjemmel, gjelder: f.gjelder ?? f.hjemmel, varsel: f.hjemmel === '34.1.3' && f.gjelder ? `${f.varsel}#${f.gjelder}` : f.varsel });
      versjoner.push({ id: h.id, spor: h.spor, nr: k, bygger });
    } else if (h.art === 'svar') {
      if (h.krav === null) {
        for (const u of h.uttalelser) omVarselet(noekkel(u.hjemmel, u.varsel!), { sier: u.iTide ? 'i tide' : 'for sent', brev: h.brev });
        continue;
      }
      const krav = versjoner.find((v) => v.id === h.krav)!;
      const varslene = new Map<string, { hjemmel: string; alle: string[]; ja: string[]; nei: string[] }>();
      for (const q of krav.bygger) {
        const n = noekkel(q.hjemmel, q.varsel);
        (varslene.get(n) ?? varslene.set(n, { hjemmel: q.hjemmel, alle: [], ja: [], nei: [] }).get(n)!).alle.push(q.gjelder);
      }
      for (const u of h.uttalelser) {
        const q = krav.bygger.find((x) => x.hjemmel === u.hjemmel && x.gjelder === (u.post ?? u.gjelder ?? u.hjemmel))!;
        const v = varslene.get(noekkel(q.hjemmel, q.varsel))!;
        (u.iTide ? v.nei : v.ja).push(q.gjelder);
      }
      for (const [n, v] of varslene) {
        if (!v.ja.length && !v.nei.length) continue;
        const sier = (x: Sagt['sier']): Sagt => ({ sier: x, brev: h.brev });
        if (!harKravposter(v.hjemmel)) omVarselet(n, sier(v.ja.length ? 'for sent' : 'i tide'));
        else if (v.ja.length === v.alle.length) omVarselet(n, sier('for sent'), v.ja);
        else if (v.nei.length === v.alle.length && (valg.alleNei !== 'tatt ut' || !svarene.has(n))) omVarselet(n, sier('i tide'));
        else {
          const s = svaretPaa(n);
          har(n, [...v.ja, ...v.nei]);
          for (const p of v.nei) s.poster.set(p, 'tatt ut');
          if (v.ja.length) s.foerste ??= sier('for sent');
          for (const p of v.ja) {
            const egen = s.poster.get(p);
            if (egen === undefined || egen === 'tatt ut') s.poster.set(p, egen === 'tatt ut' ? sier('for sent') : s.foerste!);
          }
        }
      }
    }
  }

  const staarFor = (n: string, p: string) => {
    const s = svarene.get(n);
    const egen = s?.poster.get(p);
    return egen === 'tatt ut' ? null : (egen ?? (s?.varselet?.sier === 'for sent' && ![...s.poster.values()].includes('tatt ut') ? s.varselet : null));
  };
  const naa = [...staar].map(([spor, k]) => versjoner.filter((v) => v.spor === spor && v.nr === k).at(-1)!);
  return naa.flatMap((v) => v.bygger.map((q) => {
    const n = noekkel(q.hjemmel, q.varsel);
    const s = svarene.get(n);
    /** Kravposten er flyttet fra et annet varsel, så svaret på dette gjelder den ikke av seg selv (prinsipp 3). */
    const fra = versjoner
      .slice(0, versjoner.indexOf(v))
      .flatMap((x) => x.bygger)
      .filter((x) => x.hjemmel === q.hjemmel && x.gjelder === q.gjelder && !v.bygger.some((y) => y.gjelder === x.gjelder && y.varsel === x.varsel));
    const flyttet = fra.length > 0 && !svartFor.get(n)?.has(q.gjelder);
    const flyttetFra = fra.map((x) => staarFor(noekkel(x.hjemmel, x.varsel), x.gjelder)).find(Boolean);
    const utfall = (): string => {
      if (!s) {
        const eldre = [...svarene].some(([x, y]) => x.startsWith(`${q.hjemmel}|`) && (y.varselet?.sier === 'for sent' || [...y.poster.values()].some((p) => p !== 'tatt ut')));
        return eldre ? 'SPØR' : 'NYTT';
      }
      // Prinsipp 4: Byggherren har ikke svart for kravposten, eller datoen for varselet er rettet.
      const egen = s.poster.get(q.gjelder);
      const foer = staarFor(n, q.gjelder)?.brev ?? s.foerste?.brev ?? s.varselet?.brev ?? '';
      if (rettet.has(n) || uklare.has(`${n}|${q.gjelder}`)) return `SPØR ${foer}`;
      if (flyttet) return `SPØR ${flyttetFra?.brev ?? ''}`.trim();
      if (egen === 'tatt ut') return '-';
      if (egen) return `STÅR ${egen.brev}`;
      if (s.varselet?.sier === 'i tide' && !s.poster.size) return '-';
      const gaarFram = s.varselet && ![...s.poster.values()].includes('tatt ut') && (!harKravposter(q.hjemmel) || q.grunn || PROEV.includes('uten grunn'));
      return gaarFram ? `STÅR ${s.varselet!.brev}` : `SPØR ${foer}`.trim();
    };
    return { ...q, utfall: utfall() };
  }));
}
