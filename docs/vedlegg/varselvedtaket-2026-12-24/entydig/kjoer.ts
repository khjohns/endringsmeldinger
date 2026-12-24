// Kjører alle forløpene i to lesninger av vedtaket, og grupperer uenighetene og kravene som brytes.
//   node kjoer.ts <leser a> <leser b> [lengde] [sett]
import { type Forloep, type Leser, type PostSvar, type Svar, U, UAVKLART, type Utsagn } from './format.ts';
import { forloepene, SETT } from './forloep.ts';

const [, , filA, filB, lengde = '4', bare] = process.argv;
const [a, b] = (await Promise.all([filA, filB].map((f) => import(new URL(f, `file://${process.cwd()}/`).href)))) as [Leser, Leser];
const ord = (x: unknown): string => JSON.stringify(x, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([p], [q]) => (p < q ? -1 : 1))) : v));
/** Hvert felt for seg: `P1.avklart` og så videre. */
export function felt(s: Svar): Record<string, unknown> {
  const ut: Record<string, unknown> = { krav: s.krav, sum: s.sum, endringsordre: s.endringsordre };
  for (const [p, x] of Object.entries(s.poster)) {
    ut[`${p}.spørsmål`] = x.spoersmaal; ut[`${p}.enige`] = x.enigeHvisITide; ut[`${p}.avklart`] = x.avklart;
    if (typeof x.innsigelser === 'string') ut[`${p}.innsigelser`] = x.innsigelser;
    else {
      ut[`${p}.innsigelser`] = Object.keys(x.innsigelser).sort();
      for (const [v, i] of Object.entries(x.innsigelser)) { ut[`${p}.status ${v}`] = i.status; ut[`${p}.datoer ${v}`] = i.datoer; }
    }
  }
  return ut;
}
const slag = (x: unknown) => (x === U ? 'U' : x === UAVKLART ? 'UAVKLART' : 'svar');

interface Gruppe { antall: number; korteste: string[] }
const grupper = new Map<string, Gruppe>(), krav = new Map<string, Gruppe>();
/** Et forløp er med blant de korteste når ingen kortere forløp med et utvalg av de samme brevene er i gruppa. */
function noter(m: Map<string, Gruppe>, n: string, forloep: string) {
  const g = m.get(n) ?? { antall: 0, korteste: [] };
  g.antall++;
  const brev = forloep.split(/[ =]/);
  if (g.korteste.length < 400 && !g.korteste.some((k) => k.split(/[ =]/).every((x) => brev.includes(x)))) g.korteste.push(forloep);
  m.set(n, g);
}
let antall = 0, ulike = 0, ukjent = 0;
for (const s of SETT) {
  if (bare && s.navn !== bare) continue;
  let i = 0, u = 0, t = 0;
  for (let n = 1; n <= +lengde; n++) for (const { navn, f, f0, dager } of forloepene(s, n)) {
    if (f0.length !== n) continue;
    i++;
    const svar = [a, b].map((l) => l.les(structuredClone(f)));
    const [fa, fb] = svar.map(felt);
    let ulik = false, uk = false;
    for (const k of new Set([...Object.keys(fa), ...Object.keys(fb)])) {
      const x = fa[k], y = fb[k];
      if (x === U || y === U) uk = true;
      else if (ord(x) !== ord(y)) ulik = true;
      if (x === U || y === U || ord(x) !== ord(y)) noter(grupper, `${s.navn} | ${k.replace(/^(P\d|F)\./, 'post.')} | A: ${slag(x)}, B: ${slag(y)}`, navn);
    }
    if (ulik) u++; if (uk) t++;
    // Kravene, for hver leser.
    svar.forEach((x, l) => {
      const hvem = `${'AB'[l]}: `;
      const tall = Object.values(x.poster).map((p) => p.avklart);
      if (typeof x.sum === 'number' && tall.every((v) => v === null || typeof v === 'number') && tall.reduce<number>((p, v) => p + ((v as number) ?? 0), 0) !== x.sum) noter(krav, `${hvem}summen er ikke kravpostene lagt sammen`, `${s.navn}: ${navn}`);
      for (const p of Object.values(x.poster)) if (typeof p.innsigelser !== 'string' && Object.values(p.innsigelser).some((v) => v.status === 'åpen') && typeof p.avklart === 'number') noter(krav, `${hvem}avklart med en åpen innsigelse`, `${s.navn}: ${navn}`);
      if (i % 7 === 0) {
        const uten = (bort: (u: Utsagn) => boolean): Forloep => ({ ...f, brev: f.brev.map((v) => ({ ...v, utsagn: v.utsagn.filter((u) => !bort(u)) })) });
        const les = [a, b][l].les;
        const per = (y: Svar, g: (p: PostSvar) => unknown) => ord(Object.entries(y.poster).sort().map(([p, v]) => [p, g(v)]));
        // De to spørsmålene er uavhengige av hverandre.
        if (per(les(uten((u) => ['om varselet', 'godtar innsigelsen', 'innsigelsen kom for sent'].includes(u.hva))), (p) => p.enigeHvisITide) !== per(x, (p) => p.enigeHvisITide)) noter(krav, `${hvem}det som er sagt om varselet, endrer beløpet partene er enige om`, `${s.navn}: ${navn}`);
        if (per(les(uten((u) => ['svarer på beløpet', 'godtar beløpet'].includes(u.hva))), (p) => [p.innsigelser, p.spoersmaal]) !== per(x, (p) => [p.innsigelser, p.spoersmaal])) noter(krav, `${hvem}det som er sagt om beløpet, endrer innsigelsen eller spørsmålene`, `${s.navn}: ${navn}`);
        // Et utsagn om varselet for P1 rører ikke de andre kravpostene.
        const andre = (y: Svar) => ord(Object.entries(y.poster).filter(([p]) => p !== 'P1').sort());
        if (andre(les(uten((u) => u.hva === 'om varselet' && ord(u.poster) === '["P1"]'))) !== andre(x)) noter(krav, `${hvem}et utsagn om P1 endrer en annen kravpost`, `${s.navn}: ${navn}`);
        // Ingen mister et utsagn på grunn av noe den andre gjør: Det totalentreprenøren sier om dato, påberopelse, beløp og sen innsigelse, tar ikke bort en innsigelse.
        const tatt = (y: Svar) => per(y, (p) => p.innsigelser);
        if (tatt(les(uten((u) => ['retter datoen', 'godtar beløpet', 'innsigelsen kom for sent'].includes(u.hva)))) !== tatt(x)) noter(krav, `${hvem}det totalentreprenøren gjør, endrer byggherrens innsigelse`, `${s.navn}: ${navn}`);
        if (x.krav !== UAVKLART && ord(les({ ...f, brev: f.brev.filter((v) => v.fra === 'TE') }).krav) !== ord(x.krav)) noter(krav, `${hvem}det byggherren sier, endrer hvilket krav som gjelder`, `${s.navn}: ${navn}`);
        // Et svar på en versjon som ikke gjelder, betyr ikke noe.
        const eldre = (u: Utsagn) => u.hva === 'svarer på beløpet' && u.versjon !== x.krav;
        if (x.krav !== UAVKLART && x.krav && f.brev.some((v) => v.utsagn.some(eldre)) && ord(les(uten(eldre))) !== ord(x)) noter(krav, `${hvem}et svar på en eldre versjon betyr noe`, `${s.navn}: ${navn}`);
        // Gjentar byggherren det siste de sa, endrer det ikke noe.
        const siste = f.brev.findLast((v) => v.fra === 'BH');
        if (siste && f.brev.filter((v) => v.fra === 'BH' && v.dag === siste.dag).length === 1 && ['om varselet', 'svarer på beløpet'].includes(siste.utsagn[0].hva) && !ord(x).includes(UAVKLART)) {
          const igjen: Forloep = { ...f, brev: [...f.brev, { ...siste, id: `${siste.id}igjen`, dag: dager.at(-1)! + 1 }] };
          const uD = (y: Svar) => per(y, (p) => [p.avklart, p.enigeHvisITide, typeof p.innsigelser === 'string' ? p.innsigelser : Object.entries(p.innsigelser).map(([v, q]) => [v, q.status])]);
          if (uD(les(igjen)) !== uD(x)) noter(krav, `${hvem}det samme sagt én gang til gir et annet svar`, `${s.navn}: ${navn}`);
        }
        // Ingen blir bundet av bare den andres ord: Uten brevene fra en av partene etter kravet er ingenting avklart ved en godtakelse.
        const bareTe: Forloep = { ...f, brev: f.brev.filter((v) => v.fra === 'TE') };
        if (Object.values(les(bareTe).poster).some((p) => typeof p.avklart === 'number')) noter(krav, `${hvem}avklart uten at byggherren har sagt noe`, `${s.navn}: ${navn}`);
        // Rekkefølgen brevene legges til i, og rekkefølgen i lista.
        const snudd: Forloep = { ...f, brev: [...f.brev].reverse().map((v, j) => ({ ...v, ...(v.lagtTil ? { lagtTil: 200 + j } : {}) })) };
        if (ord([a, b][l].les(snudd)) !== ord(x)) noter(krav, `${hvem}rekkefølgen brevene legges til i, betyr noe`, `${s.navn}: ${navn}`);
        // To brev fra samme part på samme dag, skrevet som ett.
        const j = dager.findIndex((d, m) => m > 0 && d === dager[m - 1]);
        const [p, q] = [f.brev[f.brev.length - n + j - 1], f.brev[f.brev.length - n + j]];
        if (j > 0 && !ord(x).includes(UAVKLART) && p.fra === q.fra && !['krever', 'svarer på beløpet'].some((h) => p.utsagn.concat(q.utsagn).filter((v) => v.hva === h).length > 1) && ![p, q].some((v) => v.utsagn[0].hva === 'krever')) {
          const ett: Forloep = { ...f, brev: f.brev.filter((v) => v !== q).map((v) => (v === p ? { ...p, id: q.utsagn.some((u) => u.hva === 'svarer på beløpet') ? q.id : p.id, utsagn: [...p.utsagn, ...q.utsagn] } : v)) };
          if (ord([a, b][l].les(ett)) !== ord(x)) noter(krav, `${hvem}ett eller to brev samme dag gir ulikt svar`, `${s.navn}: ${navn}`);
        }
      }
    });
  }
  console.log(`${s.navn}: ${i} forløp, ${u} med ulikt svar, ${t} med «teksten sier det ikke»`);
  antall += i; ulike += u; ukjent += t;
}
console.log(`Til sammen ${antall} forløp, ${ulike} ulike, ${ukjent} med «teksten sier det ikke»\n`);
for (const [tittel, m] of [['Uenigheter', grupper], ['Krav som brytes', krav]] as const) {
  console.log(`== ${tittel}: ${m.size} grupper`);
  for (const [n, g] of [...m].sort(([, p], [, q]) => q.antall - p.antall)) console.log(`${g.antall} | ${n} | ${g.korteste.slice(0, 5).join(' ; ')}${g.korteste.length > 5 ? ` ; +${g.korteste.length - 5}` : ''}`);
}
