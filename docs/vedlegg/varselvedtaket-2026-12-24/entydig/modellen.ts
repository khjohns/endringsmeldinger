// Modellen i vedtaket slik den er ment, kort skrevet (#3462). Den viser at egenskapene følger av definisjonene.
// Den er ikke en uavhengig lesning: Den er skrevet av økta som skrev teksten.
import { type Brev, type Dag, type Forloep, type Leser, type PostSvar, type Svar, UAVKLART, type Utsagn, type Varsel } from './format.ts';

type Sagt = Utsagn & { dag: Dag; fraBrev: string };
const FOELGEN: Record<string, 'tapt' | 'begrenset' | 'ingen'> = { '32.2': 'tapt', '33.4': 'tapt', '33.6.1': 'begrenset', '33.6.2': 'tapt', '34.1.2': 'tapt', '34.1.3': 'begrenset', '34.3.3': 'begrenset', '34.4': 'ingen' };
const siste = <T>(x: T[]): T | undefined => x.at(-1);

/** Svaret når utsagnene er lest i én bestemt rekkefølge. */
function iRekkefoelge(brev: Brev[]): Svar {
  const sagt: Sagt[] = brev.flatMap((b) => b.utsagn.map((u) => ({ ...u, dag: b.dag, fraBrev: b.id }) as Sagt));
  const endringsordre = sagt.some((u) => u.hva === 'gir endringsordre');
  // Spørsmålet om hva som kreves: det siste totalentreprenøren har sagt.
  const krav = siste(sagt.filter((u) => ['krever', 'trekker kravet', 'trekker påberopelsen', 'godtar avslaget på forholdet'].includes(u.hva)));
  if (krav?.hva !== 'krever') return { krav: null, poster: {}, sum: 0, endringsordre };

  const versjoner = sagt.map((u, i) => ({ u, i })).filter((x) => x.u.hva === 'krever') as { u: Extract<Sagt, { hva: 'krever' }>; i: number }[];
  const byggerPaa = (v: (typeof versjoner)[number]['u'], id: string): Varsel[] | null => {
    const p = v.poster.find((x) => x.id === id);
    if (!p) return null;
    // Dagene i hver versjon er et eget varsel (33.6.1).
    return [...(p.varsler ?? [`${p.punkt}:${v.versjon}` as Varsel]), ...(p.punkt === '33.4' ? [`33.6.1:${v.versjon}` as Varsel] : [])];
  };
  const poster: Record<string, PostSvar> = {};
  for (const p of krav.poster) {
    const varsler = byggerPaa(krav, p.id)!;
    const svar = siste(sagt.filter((u) => u.hva === 'svarer på beløpet' && u.versjon === krav.versjon && p.id in u.beloep)) as Extract<Sagt, { hva: 'svarer på beløpet' }> | undefined;
    const svarene = sagt.map((u, i) => ({ u, i })).filter((x) => x.u.hva === 'svarer på beløpet' && x.u.versjon === krav.versjon && p.id in x.u.beloep) as { u: Extract<Sagt, { hva: 'svarer på beløpet' }>; i: number }[];
    // Det som er godtatt, gjelder så lenge byggherren ikke har sagt noe annet etter svaret som ble godtatt.
    const godtatt = svarene.some((x, n) => sagt.some((u) => u.hva === 'godtar beløpet' && u.svar === x.u.fraBrev && (u.poster?.includes(p.id) ?? true)) && svarene.slice(n).every((y) => y.u.beloep[p.id] === x.u.beloep[p.id]));
    const enige = svar && (svar.beloep[p.id] === p.beloep || godtatt) ? svar.beloep[p.id] : null;

    const innsigelser: Record<string, { status: 'åpen' | 'godtatt'; datoer: Dag[] }> = {};
    let hvisForSent: number | null = null;
    const spoersmaal: Varsel[] = [];
    for (const v of varsler) {
      const gjelder = (u: Sagt) => u.hva === 'om varselet' && u.varsel === v && (u.poster?.includes(p.id) ?? true);
      const nei = (u: Sagt | undefined) => u?.hva === 'om varselet' && u.sier !== 'i tide' && FOELGEN[v.split(':')[0]] !== 'ingen';
      const om = sagt.map((u, i) => ({ u, i })).filter((x) => gjelder(x.u));
      const sist = siste(om);
      if (nei(sist?.u)) {
        // Totalentreprenøren har godtatt når byggherrens siste svar for kravposten da var en innsigelse.
        const enig = sagt.findLastIndex((u, i) => {
          const da = siste(om.filter((x) => x.i < i))?.u;
          return u.hva === 'godtar innsigelsen' && u.varsel === v && nei(da) && om.every((x) => x.i < i || (x.u as { sier: string }).sier === (da as unknown as { sier: string }).sier);
        });
        innsigelser[v] = { status: enig >= 0 ? 'godtatt' : 'åpen', datoer: [...new Set(om.filter((x) => nei(x.u)).map((x) => x.u.dag))] };
      }
      // Tallet som var oppgitt da innsigelsen ble godtatt, så lenge byggherren ikke har endret det.
      if (innsigelser[v]?.status === 'godtatt') {
        const da = sagt.findLastIndex((u) => u.hva === 'godtar innsigelsen' && u.varsel === v);
        const tall = siste(svarene.filter((x) => x.i < da))?.u.hvisForSent?.[p.id];
        hvisForSent = tall !== undefined && svarene.every((x) => x.i < da || x.u.hvisForSent?.[p.id] === undefined || x.u.hvisForSent[p.id] === tall) ? tall : null;
      }
      const brevet = v.split(':')[1];
      const nyttFor = versjoner.findLast((x, n) => byggerPaa(x.u, p.id)?.includes(v) && n > 0 && byggerPaa(versjoner[n - 1].u, p.id)?.includes(v) === false)?.u.dag ?? -1;
      const endret = Math.max(nyttFor, sagt.findLast((u) => (u.hva === 'retter datoen' && u.brev === brevet) || u.hva === 'påberoper på nytt')?.dag ?? -1);
      if (!sist || endret >= sist.u.dag) spoersmaal.push(v);
    }
    const status = Object.entries(innsigelser);
    let avklart: number | null = null;
    if (status.every(([, x]) => x.status === 'godtatt'))
      // Hele kravposten er tapt når innsigelsen mot hvert varsel etter en bestemmelse som gir tap, er godtatt.
      avklart = !status.length ? enige : status.some(([v]) => { const pkt = v.split(':')[0]; return FOELGEN[pkt] === 'tapt' && varsler.every((x) => !x.startsWith(`${pkt}:`) || x in innsigelser); }) ? 0 : hvisForSent;
    poster[p.id] = { innsigelser, spoersmaal: spoersmaal.sort(), enigeHvisITide: enige, avklart };
  }
  return { krav: krav.versjon, poster, sum: Object.values(poster).reduce((s, p) => s + ((p.avklart as number | null) ?? 0), 0), endringsordre };
}

/** Alle rekkefølgene av brevene fra samme dag, der et brev som viser til et annet, kommer etter det. */
function rekkefoelger(brev: Brev[]): Brev[][] {
  const dager = [...new Set(brev.map((b) => b.dag))].sort((a, b) => a - b);
  const viserTil = (b: Brev, a: Brev) => b.utsagn.some((u) => (u.hva === 'godtar beløpet' && u.svar === a.id)
    || (u.hva === 'om varselet' && u.varsel.split(':')[1] === a.id)
    || (['trekker kravet', 'svarer på beløpet'].includes(u.hva) && a.utsagn.some((x) => x.hva === 'krever' && 'versjon' in u && x.versjon === u.versjon)));
  const stokk = (rest: Brev[]): Brev[][] => (rest.length < 2 ? [rest] : rest.flatMap((b, i) => {
    const andre = rest.filter((_, j) => j !== i);
    return andre.some((a) => viserTil(b, a)) ? [] : stokk(andre).map((r) => [b, ...r]);
  }));
  const alle = dager.reduce<Brev[][]>((ut, d) => stokk(brev.filter((b) => b.dag === d)).flatMap((r) => ut.map((u) => [...u, ...r])), [[]]);
  // En innsigelse kan bare godtas etter at den er sagt.
  const mulig = (r: Brev[]) => r.every((b, i) => b.utsagn.every((u) => u.hva !== 'godtar innsigelsen' || r.slice(0, i + 1).some((x) => x.utsagn.some((y) => y.hva === 'om varselet' && y.varsel === u.varsel && y.sier !== 'i tide'))));
  const mulige = alle.length < 2 ? alle : alle.filter(mulig);
  return mulige.length ? mulige : alle;
}
const ord = (x: unknown) => JSON.stringify(x);
function slaaSammen(alle: Svar[]): Svar {
  if (alle.length === 1) return alle[0];
  const felles = <T, R>(x: T[], hvis: (v: T[]) => R): T | R => (x.every((v) => ord(v) === ord(x[0])) ? x[0] : hvis(x));
  const uavklart = () => UAVKLART;
  const krav = felles(alle.map((s) => s.krav), uavklart);
  if (krav === UAVKLART) return { krav, poster: {}, sum: 0, endringsordre: alle[0].endringsordre };
  const poster = Object.fromEntries(Object.keys(alle[0].poster).map((id): [string, PostSvar] => {
    const p = alle.map((s) => s.poster[id]);
    const varsler = [...new Set(p.flatMap((x) => Object.keys(x.innsigelser)))];
    return [id, {
      innsigelser: Object.fromEntries(varsler.map((v) => [v, felles(p.map((x) => (x.innsigelser as Record<string, { status: 'åpen'; datoer: Dag[] }>)[v] ?? null), () => ({ status: UAVKLART, datoer: UAVKLART }))])) as PostSvar['innsigelser'],
      spoersmaal: felles(p.map((x) => x.spoersmaal), uavklart), enigeHvisITide: felles(p.map((x) => x.enigeHvisITide), uavklart), avklart: felles(p.map((x) => x.avklart), () => null),
    }];
  }));
  return { krav, poster, sum: Object.values(poster).reduce((s, p) => s + ((p.avklart as number | null) ?? 0), 0), endringsordre: felles(alle.map((s) => s.endringsordre), uavklart) };
}
export const les = (f: Forloep): Svar => slaaSammen(rekkefoelger(f.brev).map(iRekkefoelge));
export const hull: Leser['hull'] = [];
