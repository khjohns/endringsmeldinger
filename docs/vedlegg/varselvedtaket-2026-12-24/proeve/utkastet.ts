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

const harKravposter = (h: string) => h === '34.3.3' || h === '34.4';
const noekkel = (h: string, varsel: string) => `${h}|${varsel}`;

export function alternativet(hendelser: readonly Hendelse[], valg: Valg = {}): Rad[] {
  const sendt = [...hendelser].sort((a, b) => (a.dag < b.dag ? -1 : a.dag > b.dag ? 1 : 0));
  let svarene = new Map<string, Svaret>();
  let versjoner: { id: string; spor: string; nr: number; bygger: Bygger[]; t: number }[] = [];
  const staar = new Map<string, number>();
  let nr = 0;
  /** Plassen i rekkefølgen. */
  let t = 0;

  const svaretPaa = (n: string) => svarene.get(n) ?? svarene.set(n, { varselet: null, poster: new Map(), foerste: null }).get(n)!;

  /** Prinsipp 4: når byggherren sist nevnte kravposten i et svar på varselet, og når datoen for varselet ble rettet. */
  const nevntVed = new Map<string, number>();
  const rettetVed = new Map<string, number>();
  const erAvgrenset = (s: Svaret) => [...s.poster.values()].includes('tatt ut') || (s.varselet === null && s.poster.size > 0);

  /** Prinsipp 3. `nevnt` er kravpostene svaret nevner. Et svar som ikke nevner noen, gjelder varselet. */
  const omVarselet = (n: string, sagt: Sagt, nevnt: readonly string[] = []) => {
    for (const p of nevnt) nevntVed.set(`${n}|${p}`, t);
    const s = svaretPaa(n);
    if (sagt.sier === 'i tide') return void svarene.set(n, { varselet: sagt, poster: new Map(), foerste: null });
    const avgrenset = erAvgrenset(s);
    s.foerste ??= sagt;
    if (!avgrenset) {
      s.varselet = s.foerste;
      const kjente = versjoner.flatMap((v) => v.bygger).filter((q) => noekkel(q.hjemmel, q.varsel) === n).map((q) => q.gjelder);
      for (const p of new Set(kjente)) if (!s.poster.has(p)) s.poster.set(p, s.foerste);
    }
    // Prinsipp 5: Utvider byggherren innsigelsen til en kravpost, har det datoen da det ble sagt.
    for (const p of nevnt) if (typeof s.poster.get(p) !== 'object') s.poster.set(p, sagt);
  };

  for (const h of sendt) {
    t++;
    if (h.art === 'trekk') staar.delete(h.spor);
    else if (h.art === 'rettet dato') {
      for (const n of svarene.keys()) if (n.split('|')[1].split('#')[0] === h.varsel) rettetVed.set(n, t);
    } else if (h.art === 'trekk av påberopelsen') {
      // Trekket er ikke et utsagn om varslene. Den nye påberopelsen sier hva den bygger på (prinsipp 2), og løsningen spør (prinsipp 4).
      for (const q of versjoner.flatMap((v) => v.bygger)) rettetVed.set(noekkel(q.hjemmel, q.varsel), t);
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
      versjoner.push({ id: h.id, spor: h.spor, nr: k, bygger, t });
    } else if (h.art === 'svar') {
      if (h.krav === null) {
        for (const u of h.uttalelser) omVarselet(noekkel(u.hjemmel, u.varsel!), { sier: u.iTide ? 'i tide' : 'for sent', brev: h.brev }, harKravposter(u.hjemmel) ? [] : [u.gjelder ?? u.hjemmel]);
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
        const nevnt = [...v.ja, ...v.nei];
        if (v.ja.length === v.alle.length) omVarselet(n, sier('for sent'), nevnt);
        else if (v.nei.length === v.alle.length && (!harKravposter(v.hjemmel) || valg.alleNei !== 'tatt ut' || !svarene.has(n))) omVarselet(n, sier('i tide'), nevnt);
        else {
          const s = svaretPaa(n);
          for (const p of nevnt) nevntVed.set(`${n}|${p}`, t);
          for (const p of v.nei) s.poster.set(p, 'tatt ut');
          if (v.ja.length) s.foerste ??= sier('for sent');
          for (const p of v.ja) if (typeof s.poster.get(p) !== 'object') s.poster.set(p, s.poster.get(p) === undefined && !erAvgrenset(s) && s.varselet?.sier === 'for sent' ? s.varselet : sier('for sent'));
        }
      }
    }
  }

  const staarFor = (n: string, p: string) => {
    const s = svarene.get(n);
    const egen = s?.poster.get(p);
    return egen === 'tatt ut' ? null : (egen ?? (s?.varselet?.sier === 'for sent' && !erAvgrenset(s) ? s.varselet : null));
  };
  const naa = [...staar].map(([spor, k]) => versjoner.filter((v) => v.spor === spor && v.nr === k).at(-1)!);
  return naa.flatMap((v) => v.bygger.map((q) => {
    const n = noekkel(q.hjemmel, q.varsel);
    const s = svarene.get(n);
    /** Når totalentreprenøren sist la varselet til kravposten, eller tok bort et varsel byggherren hadde gjort innsigelse mot. */
    let endret = 0;
    let fra: Sagt | null = null;
    let foerDette: Bygger[] | null = null;
    for (const x of versjoner) {
      const dens = x.bygger.filter((y) => y.hjemmel === q.hjemmel && y.gjelder === q.gjelder);
      if (!dens.length) continue;
      if (foerDette && dens.some((y) => y.varsel === q.varsel)) {
        const borte = foerDette.filter((y) => !dens.some((z) => z.varsel === y.varsel)).map((y) => staarFor(noekkel(y.hjemmel, y.varsel), y.gjelder)).find(Boolean);
        if (borte || !foerDette.some((y) => y.varsel === q.varsel)) { endret = x.t; fra = borte ?? null; }
      }
      foerDette = dens;
    }
    const nevnt = nevntVed.get(`${n}|${q.gjelder}`) ?? 0;
    const utfall = (): string => {
      if (!s) {
        const eldre = [...svarene].some(([x, y]) => x.startsWith(`${q.hjemmel}|`) && (y.varselet?.sier === 'for sent' || [...y.poster.values()].some((p) => p !== 'tatt ut')));
        return fra ? `SPØR ${fra.brev}` : eldre ? 'SPØR' : 'NYTT';
      }
      // Prinsipp 4: Bare et svar som nevner kravposten, svarer på spørsmålet.
      const egen = s.poster.get(q.gjelder);
      // Innsigelsen kravposten hadde fra før, gjelder så lenge. Den vises etter «SPØR».
      const egne = typeof egen === 'object' ? egen.brev : staarFor(n, q.gjelder)?.brev;
      const foer = (endret > nevnt ? fra?.brev : undefined) ?? egne ?? '';
      if ((rettetVed.get(n) ?? 0) > nevnt) return `SPØR ${foer}`.trim();
      // Innsigelsen fra før, og en innsigelse uten avgrensning mot varselet kravposten nå bygger på.
      if (endret > nevnt) return `SPØR ${[...new Set([fra?.brev, egne].filter(Boolean))].join(' og ')}`.trim();
      if (egen === 'tatt ut') return '-';
      if (egen) return `STÅR ${egen.brev}`;
      if (s.varselet?.sier === 'i tide' && !s.poster.size) return '-';
      return s.varselet && !erAvgrenset(s) && (!harKravposter(q.hjemmel) || q.grunn) ? `STÅR ${s.varselet.brev}` : 'SPØR';
    };
    return { ...q, utfall: utfall() };
  }));
}
