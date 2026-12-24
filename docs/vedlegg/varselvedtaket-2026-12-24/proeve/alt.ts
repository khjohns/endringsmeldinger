// Alternativet i #3462: innsigelsen følger varselet. Skrevet uten å bruke reglene i fasiten.
import type { Hendelse } from './fasit.ts';
/**
 * `avgrenset: 'med forbehold'`: svaret følger varselet til en ny kravpost bare når byggherren har svart for
 * hele varselet, og grunnen er oppgitt. Ellers spør løsningen.
 * `avgrenset: 'spør'`: er en kravpost tatt ut, spør løsningen om en kravpost byggherren ikke har uttalt seg om.
 */
export type Valg = { alleNei: 'gitt opp' | 'tatt ut'; avgrenset?: 'spør' | 'med forbehold' };
type Svaret = { sier: 'for sent' | 'i tide' | 'gitt opp'; brev: string; ut: Set<string>; ja: Set<string>; egne: Map<string, string>; delvis?: boolean };
export type Rad = { hjemmel: string; gjelder: string; varsel: string; utfall: string; grunn?: string };
const erPost = (h: string) => h === '34.3.3' || h === '34.4';
export function alternativet(hendelser: readonly Hendelse[], valg: Valg): Rad[] {
  const sendt = [...hendelser].sort((a, b) => (a.dag < b.dag ? -1 : a.dag > b.dag ? 1 : 0));
  let svar = new Map<string, Svaret>();
  let versjoner: { id: string; spor: string; nr: number; v: { hjemmel: string; gjelder: string; varsel: string; grunn?: string }[] }[] = [];
  const staar = new Map<string, number>(); let nr = 0;
  const n = (h: string, v: string) => `${h}|${v}`;
  const siFra = (h: string, varsel: string, brev: string) => {
    const s = svar.get(n(h, varsel));
    if (s?.sier === 'for sent') return s;
    const ny: Svaret = { sier: 'for sent', brev, ut: new Set(), ja: new Set(), egne: new Map() };
    svar.set(n(h, varsel), ny); return ny;
  };
  for (const h of sendt) {
    if (h.art === 'trekk') staar.delete(h.spor);
    else if (h.art === 'trekk av påberopelsen') { svar = new Map(); versjoner = []; staar.clear(); }
    else if (h.art === 'krav') {
      const k = staar.get(h.spor) ?? ++nr; staar.set(h.spor, k);
      const foer = versjoner.filter((x) => x.nr === k);
      const v: { hjemmel: string; gjelder: string; varsel: string; grunn?: string }[] = h.poster.flatMap((p) => {
        if (!p.hjemmel) return [];
        const rekke = foer.flatMap((x) => x.v.filter((y) => y.gjelder === p.id && y.hjemmel === p.hjemmel).map((y) => ({ x: x.id, varsel: y.varsel })));
        const siste = rekke.at(-1)?.varsel;
        const varsel = typeof p.valg === 'object' ? p.valg.varsel : siste !== undefined && (p.valg === undefined || rekke.some((y) => y.x === siste)) ? siste : h.id;
        // Varselet etter 34.3.3 er brevet og grunnen (VS-U134).
        return [{ hjemmel: p.hjemmel, gjelder: p.id, grunn: p.grunn, varsel: p.hjemmel === '34.3.3' && p.grunn && !p.grunn.startsWith('grunnen i') && !varsel.includes('#') ? `${varsel}#${p.grunn}` : varsel }];
      });
      for (const f of h.felles ?? []) v.push({ hjemmel: f.hjemmel, gjelder: f.gjelder ?? f.hjemmel, varsel: f.hjemmel === '34.1.3' && f.gjelder ? `${f.varsel}#${f.gjelder}` : f.varsel });
      versjoner.push({ id: h.id, spor: h.spor, nr: k, v });
    } else if (h.art === 'svar') {
      if (h.krav === null) {
        for (const u of h.uttalelser) {
          if (u.iTide) { const s = svar.get(n(u.hjemmel, u.varsel!)); svar.set(n(u.hjemmel, u.varsel!), { sier: s?.sier === 'for sent' ? 'gitt opp' : 'i tide', brev: h.brev, ut: new Set(), ja: new Set(), egne: new Map() }); }
          else siFra(u.hjemmel, u.varsel!, h.brev);
        }
        continue;
      }
      const k = versjoner.find((x) => x.id === h.krav)!;
      const grupper = new Map<string, { ja: string[]; nei: string[]; alle: string[]; hj: string; varsel: string }>();
      for (const q of k.v) { const g = grupper.get(n(q.hjemmel, q.varsel)) ?? { ja: [], nei: [], alle: [], hj: q.hjemmel, varsel: q.varsel }; g.alle.push(q.gjelder); grupper.set(n(q.hjemmel, q.varsel), g); }
      for (const u of h.uttalelser) {
        const q = k.v.find((x) => x.hjemmel === u.hjemmel && (u.post === undefined ? x.gjelder === (u.gjelder ?? u.hjemmel) : x.gjelder === u.post))!;
        const g = grupper.get(n(q.hjemmel, q.varsel))!; (u.iTide ? g.nei : g.ja).push(q.gjelder);
      }
      for (const [key, g] of grupper) {
        if (g.ja.length) {
          const ny = svar.get(key)?.sier !== 'for sent';
          const s = siFra(g.hj, g.varsel, h.brev);
          for (const p of g.ja) if (s.ut.delete(p) && !ny) s.egne.set(p, h.brev);
          if (ny && g.ja.length < g.alle.length) s.delvis = true;
          g.ja.forEach((p) => s.ja.add(p));
          g.nei.forEach((p) => s.ut.add(p));
        } else if (g.nei.length) {
          const s = svar.get(key);
          if (s?.sier === 'for sent') {
            const alle = !erPost(g.hj) || g.alle.every((p) => g.nei.includes(p) || s.ut.has(p));
            if (alle && (valg.alleNei === 'gitt opp' || !erPost(g.hj))) svar.set(key, { ...s, sier: 'gitt opp' });
            else g.nei.forEach((p) => s.ut.add(p));
          } else if (!s) svar.set(key, { sier: 'i tide', brev: h.brev, ut: new Set(), ja: new Set(), egne: new Map() });
        }
      }
    }
  }
  const siste = [...staar].map(([spor, k]) => versjoner.filter((v) => v.spor === spor && v.nr === k).at(-1)!);
  return siste.flatMap((v) => v.v).map((q) => {
    const s = svar.get(n(q.hjemmel, q.varsel));
    const gammel = [...svar].some(([key, x]) => key.startsWith(`${q.hjemmel}|`) && x.sier === 'for sent' && key !== n(q.hjemmel, q.varsel));
    if (valg.avgrenset === 'med forbehold' && q.hjemmel === '34.3.3' && s?.sier === 'for sent' && !s.ut.has(q.gjelder) && !s.ja.has(q.gjelder) && (s.delvis || s.ut.size || !q.grunn)) return { ...q, utfall: `SPØR ${s.brev}` };
    if (valg.avgrenset === 'spør' && s?.sier === 'for sent' && s.ut.size && !s.ut.has(q.gjelder) && !s.ja.has(q.gjelder)) return { ...q, utfall: `SPØR ${s.brev}` };
    const utfall = !s ? (gammel ? 'SPØR' : 'NYTT') : s.sier === 'for sent' && !s.ut.has(q.gjelder) ? `STÅR ${s.egne.get(q.gjelder) ?? s.brev}` : '-';
    return { ...q, utfall };
  });
}
