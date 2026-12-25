/**
 * Sammenligner prøvene med dagens kjerne på sakene kjernetestene bruker. Hver sak er en journal
 * `utledKravOmEndringsordre` fikk under en kjøring av testene (`j-*.jsonl`), og `t-*.jsonl` har testen.
 *
 *   node sammenlign.ts <mappe> <del> <antall deler>
 */
import { readFileSync, readdirSync } from 'node:fs';
import { deepStrictEqual } from 'node:assert';
import { KJERNE } from '../../../../kjerne/versjon.ts';
import { utledKravOmEndringsordre } from '../../../../kjerne/utledning/utled.ts';
import { innholdIFristen } from '../../../../kjerne/spor/frist/format.ts';
import { innholdIVederlaget } from '../../../../kjerne/spor/vederlag/format.ts';
import type { Domenehendelse } from '../../../../kjerne/typer.ts';
import { erRegistrert } from '../../../../kjerne/format/leser.ts';
import { oversett } from './fra-kjernen.ts';
import { Avvist, sendBrevet } from './sending.ts';
import { type SendtBrev, utfallet } from './siste-ord.ts';
import { utfalletFraTilstanden } from './tilstand.ts';
import type { Dokument, Utfall } from './typer.ts';

export interface Posten {
  krav: string;
  svar: string | null;
  enig: boolean;
  /** Beløpet eller dagene de er enige om. */
  enigeOm?: number | null;
}
type Poster = Record<string, Posten>;

/** Utfallet for hver kravpost og frist i dagens kjerne: hvilket krav, hvilket svar og om de er enige. */
function dagens(journal: Domenehendelse[]): { poster: Poster; forstaatt: boolean } {
  const u = utledKravOmEndringsordre(journal, KJERNE.regler);
  const poster: Poster = {};
  for (const n of ['vederlag', 'frist'] as const) {
    const { gjeldendeKrav: k, gjeldendeSvar: s, enighet } = u.spor[n];
    if (!k) continue;
    const ider =
      n === 'frist'
        ? innholdIFristen(k).frister.map((f) => `frist ${f.id}`)
        : [
            ...innholdIVederlaget(k).kravposter.map((p) => p.id),
            ...(innholdIVederlaget(k).saerskilt.produktivitet ? ['produktivitet'] : []),
          ];
    const rader = (n === 'frist' ? s?.utregning.frister : s?.utregning.poster) as
      | { gjelder?: string; saerskilt?: string; lag: { beloep?: number; dager?: number }[] }[]
      | undefined;
    for (const id of ider) {
      const rad = rader?.find((r) => (n === 'frist' ? `frist ${r.gjelder}` : (r.saerskilt ?? r.gjelder)) === id);
      poster[id] = {
        krav: k.dokument,
        svar: s?.dokument ?? null,
        enig: !!enighet,
        ...(enighet ? { enigeOm: rad?.lag[0]?.beloep ?? rad?.lag[0]?.dager ?? null } : {}),
      };
    }
  }
  return { poster, forstaatt: u.forstaatt };
}

const proevens = (u: Utfall): Poster => {
  const ut: Poster = {};
  for (const [id, p] of Object.entries(u.poster)) {
    if (!p.krav) continue;
    const en = p.linjer.length === 1 && !p.linjer[0].hvis.length && !p.linjer[0].hvisIkke.length;
    const enig = p.sammenfall || (en && (p.godtatt || (p.krevd === null && p.formen)));
    ut[id] = { krav: p.krav, svar: p.svar, enig, ...(enig ? { enigeOm: p.linjer[0].beloep } : {}) };
  }
  return ut;
};

const likt = (a: unknown, b: unknown) => {
  try {
    deepStrictEqual(a, b);
    return true;
  } catch {
    return false;
  }
};

/**
 * Reglene i dag som teksten endrer. Blir svaret likt når en av dem gjelder i prøven, er forskjellen
 * forklart av teksten.
 */
const GAMLE = {
  'punkt 12: enighet for hver kravpost og ikke for hele svaret': 'hele svaret',
  'punkt 13 og 14: et godtatt avslag trekker ikke kravene av seg selv': 'avslag',
  'punkt 12 og V1: innsigelsen etter 32.2 hindrer sammenfall': '32.2',
  'V8: varselet etter 34.4 er en merknad og ingen forutsetning': '34.4',
  'punkt 3: et registrert dokument endrer ikke utfallet': 'registrert',
  'punkt 23: en ny innsigelse mot en besvart kravpost står i et nytt svar': 'innsigelse alene',
} as const;
type Gammel = keyof typeof GAMLE;
const KOMBINASJONER: Gammel[][] = (() => {
  const alle = Object.keys(GAMLE) as Gammel[];
  const ut: Gammel[][] = [];
  for (let n = 0; n < 1 << alle.length; n++) ut.push(alle.filter((_, i) => n & (1 << i)));
  return ut.sort((a, b) => a.length - b.length);
})();

/** Dokumentene slik de ville vært med reglene i dag. */
function medGamleRegler(dok: readonly Dokument[], g: ReadonlySet<string>): Dokument[] {
  let ut = [...dok];
  if (g.has('registrert'))
    ut = ut
      .map((x): Dokument => (x.kanal === 'registrert' && x.lagtTilAv === x.part ? { id: x.id, kanal: 'brev', part: x.part, dag: x.dag, utsagn: x.utsagn } : x))
      // I dag kan et krav registreres med en dato før påberopelsen.
      .map((x, i) => ({ x: x.utsagn.some((u) => u.art === 'paaberoper') && i < 2 ? { ...x, dag: '' } : x, i }))
      .sort((a, b) => a.x.dag.localeCompare(b.x.dag) || a.i - b.i)
      .map(({ x }) => x);
  if (g.has('avslag'))
    ut = ut.map((x) =>
      x.utsagn.some((u) => u.art === 'godtar_avslaget')
        ? { ...x, utsagn: [...x.utsagn, { art: 'trekker_alt', slag: 'vederlag' }, { art: 'trekker_alt', slag: 'frist' }] }
        : x
    );
  if (g.has('32.2'))
    ut = ut.map((x) => ({
      ...x,
      utsagn: x.utsagn
        .map((u) => (u.art === 'paaberoper' ? { ...u, varsler: [] } : u))
        .filter((u) => !('innsigelse' in u && u.innsigelse === 'varsel:32.2')),
    }));
  if (g.has('34.4'))
    ut = ut.map((x) => ({
      ...x,
      utsagn: x.utsagn.map((u) =>
        u.art === 'krever'
          ? { ...u, varsler: u.varsler.map((v) => (v.hjemmel === '34.4' ? { ...v, hjemmel: '34.3.3' as const } : v)) }
          : u
      ),
    }));
  if (g.has('innsigelse alene'))
    // Dagens kjerne tar imot innsigelsen alene. Prøven leser den da som en gjentakelse.
    ut = ut.flatMap((x) => (x.utsagn.length === 1 && x.utsagn[0].art === 'om_innsigelsen' ? [] : [x]));
  return ut;
}

function proev(dok: readonly Dokument[], gamle: Gammel[], dagensPoster: Poster) {
  const g = new Set<string>(gamle.map((x) => GAMLE[x]));
  const leses = medGamleRegler(dok, g);
  let sendte: SendtBrev[] = [];
  try {
    for (const [i, x] of leses.entries())
      if (x.kanal === 'brev') sendte = [...sendte, sendBrevet(x, sendte, leses.slice(0, i))];
  } catch (e) {
    if (e instanceof Avvist) return { utfall: 'avvist', grunn: e.message };
    return { utfall: 'feil', grunn: String((e as Error).stack).slice(0, 300) };
  }
  const p = proevens(utfallet(sendte));
  const q = proevens(utfalletFraTilstanden(sendte, leses));
  if (!likt(p, q)) return { utfall: 'prøvene er uenige', p, q };
  if (g.has('hele svaret'))
    for (const slag of [true, false]) {
      const i = Object.entries(p).filter(([id]) => id.startsWith('frist ') === slag);
      const enig = i.every(([, x]) => x.enig);
      for (const [id, x] of i) {
        x.enig = enig;
        if (enig) x.enigeOm ??= dagensPoster[id]?.enigeOm;
        else delete x.enigeOm;
      }
    }
  return likt(p, dagensPoster) ? { utfall: 'likt' } : { utfall: 'ulikt', proeven: p };
}

const [mappe, del, deler] = [process.argv[2], Number(process.argv[3] ?? 0), Number(process.argv[4] ?? 1)];
const linjer = (p: string) => readdirSync(mappe).filter((f) => f.startsWith(p)).flatMap((f) => readFileSync(`${mappe}/${f}`, 'utf8').split('\n').filter(Boolean));
const sett = new Set<string>();
for (const l of linjer('j-')) {
  const [h, t] = [l.slice(0, 16), l.slice(17)];
  if (sett.has(h) || parseInt(h.slice(0, 6), 16) % deler !== del) continue;
  sett.add(h);
  const journal = JSON.parse(t) as Domenehendelse[];
  const reg = journal.some(
    (x) => x.art === 'dokument' && erRegistrert(x.dokument.opplysninger) && (x.dokument.krav.length || x.dokument.svar.length || x.dokument.utsagn.length)
  );
  const antall = journal.filter((x) => x.art === 'dokument').length;
  const felles = { h, reg, antall };
  const ut = (x: object) => console.log(JSON.stringify({ ...felles, ...x }));
  const d = dagens(journal);
  if (!d.forstaatt) {
    ut({ utfall: 'ikke forstått i dag' });
    continue;
  }
  const dok = oversett(journal);
  let foerste: object | null = null;
  let forklaring: string[] | null = null;
  for (const gamle of KOMBINASJONER) {
    const r = proev(dok, gamle, d.poster);
    foerste ??= r;
    if (r.utfall !== 'likt') continue;
    forklaring = gamle;
    break;
  }
  // Reglene i dag om datoen er ikke gjenskapt i prøven. Bygger dagens svar på et registrert krav eller
  // svar for hver post som er ulik, er punkt 3 årsaken.
  if (!forklaring && foerste && 'proeven' in foerste) {
    const p = foerste.proeven as Poster;
    const registrert = (id: string | null) => dok.some((x) => x.id === id && x.kanal === 'registrert');
    const ulike = Object.keys({ ...d.poster, ...p }).filter((id) => !likt(d.poster[id], p[id]));
    if (ulike.every((id) => registrert(d.poster[id]?.krav ?? null) || registrert(d.poster[id]?.svar ?? null)))
      forklaring = ['punkt 3: et registrert dokument endrer ikke utfallet'];
  }
  ut({ ...foerste, forklaring, ...(forklaring?.length ? {} : { dagens: d.poster }) });
}
