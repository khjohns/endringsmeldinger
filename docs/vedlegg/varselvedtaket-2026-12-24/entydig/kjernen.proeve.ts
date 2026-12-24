// Sammenligner dagens kjerne (`kjernen.ts`) med en leser av vedtaket, felt for felt, og grupperer forskjellene.
// Fra roten av repoet:
//   LESER=<absolutt sti til leserfila> LENGDE=3 [SETT=enighet,versjoner,fristen,påberopelsen] [UT=<fil>] \
//     npx vitest run --config docs/vedlegg/varselvedtaket-2026-12-24/entydig/kjernen.config.ts
// Med FORLOEP="K2 G2 ; D=aD" og ett SETT skrives bare de forløpene, slik kjernen viser dem, og med leseren når den er oppgitt.
import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { type Leser, type Svar, U, UAVKLART } from './format.ts';
import { bygg, forloepene, SETT } from './forloep.ts';
import { IKKE_I_KJERNEN, type Kjernepost, kjernen } from './kjernen.ts';

const { LESER, LENGDE = '3', SETT: bare = 'enighet,versjoner,fristen,påberopelsen', FORLOEP, UT } = process.env;
const linjer: string[] = [];
const skriv = (x: string) => { linjer.push(x); console.log(x); };

interface Gruppe { antall: number; korteste: string[] }
/** Et forløp er med blant de korteste når ingen kortere forløp med et utvalg av de samme brevene er i gruppa. */
function noter(m: Map<string, Gruppe>, n: string, forloep: string) {
  const g = m.get(n) ?? { antall: 0, korteste: [] };
  g.antall++;
  const brev = forloep.split(/[ =]/);
  if (g.korteste.length < 400 && !g.korteste.some((k) => k.split(/[ =]/).every((x) => brev.includes(x)))) g.korteste.push(forloep);
  m.set(n, g);
}
const verdi = (x: unknown): string =>
  x === U ? 'U' : x === UAVKLART ? 'uavklart' : x === null ? 'ikke noe' : x === 0 ? '0' : typeof x === 'number' ? 'beløp' : Array.isArray(x) ? (x.length ? x.join('+') : 'ingen') : String(x);

/** Feltene som sammenlignes. Datoen er den første, fordi kjernen viser bare den. */
function felt(s: Pick<Svar, 'krav' | 'sum' | 'endringsordre'> & { poster: Record<string, Kjernepost> }) {
  const ut: Record<string, unknown> = { krav: s.krav, sum: s.sum, endringsordre: s.endringsordre };
  const poster: Record<string, unknown> = {};
  for (const [p, x] of Object.entries(s.poster)) {
    poster[`${p}.avklart`] = x.avklart; poster[`${p}.enigeHvisITide`] = x.enigeHvisITide; poster[`${p}.spørsmål`] = x.spoersmaal;
    if (typeof x.innsigelser === 'string') { poster[`${p}.åpne innsigelser`] = x.innsigelser; continue; }
    const status = (v: string) => Object.entries(x.innsigelser).filter(([, i]) => i.status === v).map(([n]) => n).sort();
    const ukjent = Object.values(x.innsigelser).find((i) => i.status === U || i.status === UAVKLART);
    poster[`${p}.åpne innsigelser`] = ukjent ? ukjent.status : status('åpen');
    poster[`${p}.godtatte innsigelser`] = ukjent ? ukjent.status : status('godtatt');
    for (const [v, i] of Object.entries(x.innsigelser)) poster[`${p}.første dato ${v}`] = Array.isArray(i.datoer) ? i.datoer[0] : i.datoer;
  }
  return { ut, poster };
}

it('kjernen mot vedtaket', async () => {
  const leser = LESER ? ((await import(/* @vite-ignore */ LESER)) as Leser) : null;
  if (FORLOEP) {
    const s = SETT.find((x) => x.navn === bare)!;
    const start = Object.entries(s.start).map(([id, m]) => ({ id, fra: m.fra, dag: 10, iLoesningen: true, utsagn: m.utsagn }));
    for (const forloep of FORLOEP.split(';').map((x) => x.trim())) {
      const valgt: string[] = [], dager: number[] = [];
      for (const [, skille, id] of forloep.matchAll(/([ =]?)([^ =]+)/g)) { dager.push((dager.at(-1) ?? 10) + (skille === '=' ? 0 : 1)); valgt.push(id); }
      const f = bygg(s, start, valgt, dager);
      skriv(`${bare}: ${forloep}\n  kjernen: ${JSON.stringify(kjernen(f, bare))}${leser ? `\n  vedtaket: ${JSON.stringify(leser.les(f))}` : ''}`);
    }
    return;
  }
  if (!leser) throw new Error('Oppgi LESER');
  const grupper = new Map<string, Gruppe>(), avvist = new Map<string, Gruppe>(), utenfor = new Map<string, Gruppe>();
  for (const navn of bare.split(',')) {
    const s = SETT.find((x) => x.navn === navn)!;
    let kjoert = 0, ulike = 0, avviste = 0, hoppet = 0;
    const fra = Date.now();
    for (let n = 1; n <= +LENGDE; n++) for (const { navn: forloep, f, f0 } of forloepene(s, n, 1)) {
      if (f0.length !== n) continue;
      const k = kjernen(f, navn);
      if (!k) { hoppet++; continue; }
      if (!k.svar) { const ikke = k.avvist.at(-1)!; hoppet++; noter(utenfor, `${navn} | ${ikke.brev} | ${ikke.grunn.slice(IKKE_I_KJERNEN.length)}`, forloep); continue; }
      kjoert++;
      if (k.avvist.length) {
        avviste++;
        for (const a of k.avvist) noter(avvist, `${navn} | ${a.brev} | ${a.grunn}`, forloep);
        continue;
      }
      const a = felt(k.svar), b = felt(leser.les(structuredClone(f)));
      let ulik = false;
      const sammenlign = (x: Record<string, unknown>, y: Record<string, unknown>, bareBegge = false) => {
        for (const n of new Set([...Object.keys(x), ...Object.keys(y)])) {
          if (JSON.stringify(x[n]) === JSON.stringify(y[n]) || (bareBegge && !(n in x && n in y))) continue;
          ulik = true;
          const [p, q] = [verdi(x[n]), verdi(y[n])];
          const dato = n.includes('første dato');
          noter(grupper, `${navn} | ${n.replace(/^(P\d|F)\./, 'post.')} | ${dato ? (typeof y[n] === 'number' ? ((x[n] as number) < (y[n] as number) ? 'eldre → nyere' : 'nyere → eldre') : `dato → ${q}`) : p === q ? `${p} → et annet beløp` : `${p} → ${q}`}`, forloep);
        }
      };
      sammenlign(a.ut, b.ut);
      // Kravpostene sammenlignes bare når kravet er det samme. Datoen bare for en innsigelse begge har.
      if (a.ut.krav === b.ut.krav) {
        const deler = (x: Record<string, unknown>, dato: boolean) => Object.fromEntries(Object.entries(x).filter(([n]) => n.includes('første dato') === dato));
        sammenlign(deler(a.poster, false), deler(b.poster, false));
        sammenlign(deler(a.poster, true), deler(b.poster, true), true);
      }
      if (ulik) ulike++;
    }
    const alle = kjoert + hoppet;
    skriv(`${navn}: ${alle} forløp, ${hoppet} kan ikke uttrykkes, ${avviste} med et avvist brev, ${kjoert - avviste} sammenlignet, ${ulike} ulike (${((Date.now() - fra) / Math.max(1, alle)).toFixed(1)} s per 1000 forløp)`);
  }
  for (const [tittel, m] of [['Forskjeller, kjernen → vedtaket', grupper], ['Forløp der kjernen avviste et brev', avvist], ['Forløp som ikke kan uttrykkes, ved det første brevet', utenfor]] as const) {
    skriv(`\n== ${tittel}: ${m.size} grupper`);
    for (const [n, g] of [...m].sort(([, p], [, q]) => q.antall - p.antall)) skriv(`${g.antall} | ${n} | ${g.korteste.slice(0, 5).join(' ; ')}${g.korteste.length > 5 ? ` ; +${g.korteste.length - 5}` : ''}`);
  }
  if (UT) writeFileSync(UT, `${linjer.join('\n')}\n`);
});
