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
      for (const p of Object.values(x.poster)) if (typeof p.innsigelser !== 'string' && Object.values(p.innsigelser).some((v) => v.status === 'åpen') && typeof p.avklart === 'number' && !(p.avklart === 0 && Object.values(p.innsigelser).some((v) => v.status === 'godtatt'))) noter(krav, `${hvem}avklart med en åpen innsigelse`, `${s.navn}: ${navn}`);
      if (l === 1 && filA === filB) return;
      const les = [a, b][l].les;
      const uten = (bort: (u: Utsagn) => boolean): Forloep => ({ ...f, brev: f.brev.map((v) => ({ ...v, utsagn: v.utsagn.filter((u) => !bort(u)) })) });
      /** Sammenligner bare når det samme kravet står. Godtar totalentreprenøren et beløp etter et godtatt avslag, står kravet igjen. */
      const per = (y: Svar, g: (p: PostSvar) => unknown) => (y.krav !== x.krav ? sammeKrav(g) : perPost(y, g));
      const sammeKrav = (g: (p: PostSvar) => unknown) => perPost(x, g);
      const perPost = (y: Svar, g: (p: PostSvar) => unknown) => ord(Object.entries(y.poster).sort().map(([p, v]) => [p, g(v)]));
      const statusene = (p: PostSvar) => (typeof p.innsigelser === 'string' ? p.innsigelser : Object.entries(p.innsigelser).map(([v, q]) => [v, q.status]));
      const brutt = (n: string) => noter(krav, `${hvem}${n}`, `${s.navn}: ${navn}`);
      const morgendagen = dager.at(-1)! + 1;
      const og = (...brev: { fra: 'TE' | 'BH'; utsagn: Utsagn[] }[]): Forloep => ({ ...f, brev: [...f.brev, ...brev.map((v, m) => ({ ...v, id: `ny${m}`, dag: morgendagen + m, iLoesningen: true }))] });
      // 1. Rekkefølgen brevene legges til i, og rekkefølgen i lista og i hvert brev.
      const snudd: Forloep = { ...f, brev: [...f.brev].reverse().map((v, j) => ({ ...v, utsagn: [...v.utsagn].reverse(), ...(v.lagtTil ? { lagtTil: 200 + j } : {}) })) };
      if (ord(les(snudd)) !== ord(x)) brutt('rekkefølgen brevene legges til i, betyr noe');
      // 4. Spørsmålene om varselet og beløpet er uavhengige av hverandre.
      if (per(les(uten((u) => ['om varselet', 'godtar innsigelsen', 'innsigelsen kom for sent'].includes(u.hva))), (p) => p.enigeHvisITide) !== per(x, (p) => p.enigeHvisITide)) brutt('det som er sagt om varselet, endrer beløpet partene er enige om');
      if (per(les(uten((u) => ['svarer på beløpet', 'godtar beløpet'].includes(u.hva))), (p) => [p.innsigelser, p.spoersmaal]) !== per(x, (p) => [p.innsigelser, p.spoersmaal])) brutt('det som er sagt om beløpet, endrer innsigelsen eller spørsmålene');
      // 5. Et utsagn om varselet for P1 rører ikke de andre kravpostene.
      const andre = (y: Svar) => ord(Object.entries(y.poster).filter(([p]) => p !== 'P1').sort());
      if (andre(les(uten((u) => u.hva === 'om varselet' && ord(u.poster) === '["P1"]'))) !== andre(x)) brutt('et utsagn om P1 endrer en annen kravpost');
      // 6. Den ene parten endrer ikke det den andre har sagt.
      if (per(les(uten((u) => ['retter datoen', 'godtar beløpet', 'innsigelsen kom for sent'].includes(u.hva))), (p) => p.innsigelser) !== per(x, (p) => p.innsigelser)) brutt('det totalentreprenøren gjør, endrer byggherrens innsigelse');
      // Avslagene og beløpene er med, for å godta et svar er noe annet enn å godta ingenting.
      if (ord(les({ ...f, brev: f.brev.flatMap((v) => (v.fra === 'TE' ? [v] : [{ ...v, utsagn: v.utsagn.filter((u) => u.hva === 'avslår forholdet' || u.hva === 'svarer på beløpet') }])) }).krav) !== ord(x.krav)) brutt('det byggherren sier, endrer hvilket krav som gjelder');
      // 7. Uten noe fra byggherren er ingenting avklart.
      if (Object.values(les({ ...f, brev: f.brev.filter((v) => v.fra === 'TE') }).poster).some((p) => typeof p.avklart === 'number')) brutt('avklart uten at byggherren har sagt noe');
      // 8. To brev fra samme part på samme dag, skrevet som ett, når godtakelsene viser til utsagnene og ikke bare til brevet.
      const j = dager.findIndex((d, m) => m > 0 && d === dager[m - 1]);
      if (j > 0) {
        const [p, q] = [f.brev[f.brev.length - n + j - 1], f.brev[f.brev.length - n + j]];
        const viser = f.brev.some((v) => v.utsagn.some((u) => u.hva === 'godtar beløpet' && [p.id, q.id].includes(u.svar)));
        if (p.fra === q.fra && ![p, q].some((v) => v.utsagn.some((u) => u.hva === 'krever')) && (!viser || [p, q].filter((v) => v.utsagn.some((u) => u.hva === 'svarer på beløpet')).length < 2)) {
          const id = q.utsagn.some((u) => u.hva === 'svarer på beløpet') ? q.id : p.id;
          if (ord(les({ ...f, brev: f.brev.filter((v) => v !== q).map((v) => (v === p ? { ...p, id, utsagn: [...p.utsagn, ...q.utsagn] } : v)) })) !== ord(x)) brutt('ett eller to brev samme dag gir ulikt svar');
        }
      }
      // 9. Gjentar byggherren det siste de sa, endrer det ikke noe som er sagt eller avklart. Et spørsmål løsningen har stilt, kan bli besvart.
      const siste = f.brev.findLast((v) => v.fra === 'BH');
      if (siste && f.brev.filter((v) => v.fra === 'BH' && v.dag === siste.dag).length === 1 && !ord(x).includes(UAVKLART)) {
        const uD = (y: Svar) => ord([y.krav, per(y, (p) => [p.avklart, p.enigeHvisITide, statusene(p)])]);
        if (!siste.utsagn.some((u) => u.hva === 'avslår forholdet') && uD(les(og({ fra: 'BH', utsagn: siste.utsagn }))) !== uD(x)) brutt('det samme sagt én gang til gir et annet svar');
      }
      // 10. Et svar på en versjon som ikke gjelder, betyr ikke noe.
      const eldre = (u: Utsagn) => u.hva === 'svarer på beløpet' && u.versjon !== x.krav;
      if (x.krav !== UAVKLART && x.krav && f.brev.some((v) => v.utsagn.some(eldre)) && ord(les(uten(eldre))) !== ord(x)) brutt('et svar på en eldre versjon betyr noe');
      // 14. Det kan alltid bli avklart: Svarer byggherren ja til alt, er hele kravet avklart. Godtar totalentreprenøren alt byggherren sier, er det også avklart.
      const gjeldende = f.brev.flatMap((v) => v.utsagn).find((u) => u.hva === 'krever' && u.versjon === x.krav);
      if (gjeldende?.hva === 'krever') {
        const varsler = (p: (typeof gjeldende.poster)[number]) => [...(p.varsler ?? [`${p.punkt}:${gjeldende.versjon}` as const]), ...(p.punkt === '33.4' ? [`33.6.1:${gjeldende.versjon}` as const] : [])];
        const alle = [...new Set(gjeldende.poster.flatMap(varsler))];
        const om = (sier: 'i tide' | 'for sent') => alle.map((varsel): Utsagn => ({ hva: 'om varselet', varsel, sier }));
        const krevd = Object.fromEntries(gjeldende.poster.map((p) => [p.id, p.beloep]));
        const ja = les(og({ fra: 'BH', utsagn: [...om('i tide'), { hva: 'svarer på beløpet', versjon: gjeldende.versjon, beloep: krevd }] }));
        // Er forholdet gitt opp samme dag som kravet eller senere, er det ikke lenger krevd noe å si ja til. Da må totalentreprenøren godta svaret.
        const dagen = (hva: (u: Utsagn) => boolean) => Math.max(...f.brev.filter((v) => v.utsagn.some(hva)).map((v) => v.dag));
        const stroeket = dagen((u) => u.hva === 'godtar avslaget på forholdet') >= dagen((u) => u === gjeldende);
        if (!stroeket && ja.sum !== Object.values(krevd).reduce((p, v) => p + v, 0)) brutt('kravet er ikke avklart når byggherren sier ja til alt');
        const sent = les(og(
          { fra: 'BH', utsagn: [...om('for sent'), { hva: 'svarer på beløpet', versjon: gjeldende.versjon, beloep: Object.fromEntries(gjeldende.poster.map((p) => [p.id, 7])), hvisForSent: Object.fromEntries(gjeldende.poster.map((p) => [p.id, 5])), forutsetter: Object.fromEntries(gjeldende.poster.map((p) => [p.id, varsler(p).filter((v) => !v.startsWith('34.4'))])) }] },
          { fra: 'TE', utsagn: [...alle.map((varsel): Utsagn => ({ hva: 'godtar innsigelsen', varsel })), { hva: 'godtar beløpet', svar: 'ny0' }] },
        ));
        const venter = gjeldende.poster.reduce((p, v) => p + ({ '34.4': 7, '34.1.3': 5, '34.3.3': 5 }[v.punkt as '34.4'] ?? 0), 0);
        if (Object.values(sent.poster).some((p) => typeof p.avklart !== 'number') || sent.sum !== venter) brutt('kravet er ikke avklart når totalentreprenøren godtar alt byggherren sier');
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
