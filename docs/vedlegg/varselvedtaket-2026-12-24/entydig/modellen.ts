// Modellen i vedtaket slik den er ment, kort skrevet (#3462). Den viser at egenskapene følger av definisjonene.
// Den er ikke en uavhengig lesning: Den er skrevet av økta som skrev teksten.
import { type Brev, type Dag, type Forloep, type Leser, type PostSvar, type Svar, UAVKLART, type Utsagn, type Varsel } from './format.ts';

/** Svarene på de to spørsmålene om beløpet, til bruk når rekkefølgen ikke er gitt. */
type MedSvarene = PostSvar & { svarene: unknown };
type Sagt = Utsagn & { dag: Dag; fraBrev: string };
const FOELGEN: Record<string, 'tapt' | 'begrenset' | 'ingen'> = { '32.2': 'tapt', '33.4': 'tapt', '33.6.1': 'begrenset', '33.6.2': 'tapt', '34.1.2': 'tapt', '34.1.3': 'begrenset', '34.3.3': 'begrenset', '34.4': 'ingen' };
const siste = <T>(x: T[]): T | undefined => x.at(-1);

/** Svaret når utsagnene er lest i én bestemt rekkefølge. */
function iRekkefoelge(brev: Brev[]): Svar {
  const sagt: Sagt[] = brev.flatMap((b) => b.utsagn.map((u) => ({ ...u, dag: b.dag, fraBrev: b.id }) as Sagt));
  const endringsordre = sagt.some((u) => u.hva === 'gir endringsordre');
  // Spørsmålet om hva som kreves: det siste totalentreprenøren har sagt.
  const kravet = sagt.findLastIndex((u) => u.hva === 'krever'), krav = sagt[kravet];
  if (krav?.hva !== 'krever' || sagt.some((u, i) => (u.hva === 'trekker kravet' && u.versjon === krav.versjon) || (i > kravet && ['trekker påberopelsen', 'godtar avslaget på forholdet'].includes(u.hva)))) return { krav: null, poster: {}, sum: 0, endringsordre };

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
    const svarene = sagt.filter((u) => u.hva === 'svarer på beløpet' && u.versjon === krav.versjon) as Extract<Sagt, { hva: 'svarer på beløpet' }>[];
    /** Beløpet partene er enige om i ett av de to tilfellene: Byggherrens siste svar er det som er krevd, eller totalentreprenøren har godtatt det, og byggherren har ikke endret det. */
    const enigeOm = (tilfelle: 'beloep' | 'hvisForSent'): number | null => {
      const svar = svarene.filter((u) => u[tilfelle]?.[p.id] !== undefined);
      const sist = siste(svar)?.[tilfelle]![p.id];
      if (sist === undefined) return null;
      const godtatt = svar.some((x, n) => sagt.some((u) => u.hva === 'godtar beløpet' && u.svar === x.fraBrev && (u.poster?.includes(p.id) ?? true)) && svar.slice(n).every((y) => y[tilfelle]![p.id] === sist));
      return sist === p.beloep || godtatt ? sist : null;
    };
    const enige = enigeOm('beloep');
    const innsigelser: Record<string, { status: 'åpen' | 'godtatt'; datoer: Dag[] }> = {};
    const spoersmaal: Varsel[] = [];
    for (const v of varsler) {
      const gjelder = (u: Sagt) => u.hva === 'om varselet' && u.varsel === v && (u.poster?.includes(p.id) ?? true);
      const nei = (u: Sagt | undefined) => u?.hva === 'om varselet' && u.sier !== 'i tide' && FOELGEN[v.split(':')[0]] !== 'ingen';
      const om = sagt.map((u, i) => ({ u, i })).filter((x) => gjelder(x.u));
      const sist = siste(om);
      if (nei(sist?.u)) {
        // Totalentreprenøren har godtatt når byggherrens siste svar for kravposten da var en innsigelse.
        // Totalentreprenøren har godtatt en innsigelse som sto, og byggherren har ikke sagt noe annet siden.
        const enig = sagt.some((u, i) => u.hva === 'godtar innsigelsen' && u.varsel === v && nei(siste(om.filter((x) => x.i < i))?.u) && om.every((x) => x.i < i || nei(x.u)));
        innsigelser[v] = { status: enig ? 'godtatt' : 'åpen', datoer: [...new Set(om.filter((x) => nei(x.u)).map((x) => x.u.dag))] };
      }
      const brevet = v.split(':')[1];
      // Når totalentreprenøren sist lot kravposten bygge på et varsel den ikke bygde på sist den var med.
      const postens = versjoner.map((x) => ({ dag: x.u.dag, varsler: byggerPaa(x.u, p.id) })).filter((x) => x.varsler);
      const nyttFor = postens.findLast((x, n) => n > 0 && x.varsler!.includes(v) && !postens[n - 1].varsler!.includes(v))?.dag ?? -1;
      const endret = Math.max(nyttFor, sagt.findLast((u) => (u.hva === 'retter datoen' && u.brev === brevet) || u.hva === 'påberoper på nytt')?.dag ?? -1);
      if (!sist || endret > sist.u.dag) spoersmaal.push(v);
    }
    const status = Object.entries(innsigelser);
    let avklart: number | null = null;
    if (status.every(([, x]) => x.status === 'godtatt'))
      // Hele kravposten er tapt når innsigelsen mot hvert varsel etter en bestemmelse som gir tap, er godtatt.
      avklart = !status.length ? enige : status.some(([v]) => { const pkt = v.split(':')[0]; return FOELGEN[pkt] === 'tapt' && varsler.every((x) => !x.startsWith(`${pkt}:`) || x in innsigelser); }) ? 0 : enigeOm('hvisForSent');
    const sistOppgitt = (['beloep', 'hvisForSent'] as const).map((t) => siste(svarene.filter((u) => u[t]?.[p.id] !== undefined))?.[t]![p.id] ?? null);
    poster[p.id] = { innsigelser, spoersmaal: spoersmaal.sort(), enigeHvisITide: enige, avklart, svarene: sistOppgitt } as MedSvarene;
  }
  return { krav: krav.versjon, poster, sum: Object.values(poster).reduce((s, p) => s + ((p.avklart as number | null) ?? 0), 0), endringsordre };
}

/** På samme dag kommer totalentreprenørens krav og endringer først, så byggherrens svar, og godtakelsene sist. */
const plassen = (u: Utsagn) => (u.hva.startsWith('godtar') ? 2 : ['om varselet', 'svarer på beløpet', 'avslår forholdet', 'gir endringsordre'].includes(u.hva) ? 1 : 0);
/** Rekkefølgene teksten lar stå åpne: brevene fra samme part på samme dag og samme plass. */
function rekkefoelger(brev: Brev[]): Brev[][] {
  const deler = brev.flatMap((b) => [0, 1, 2].map((plass) => ({ ...b, plass, utsagn: b.utsagn.filter((u) => plassen(u) === plass) }))).filter((b) => b.utsagn.length);
  const grupper = new Map<number, typeof deler>();
  for (const d of deler) grupper.set(d.dag * 3 + d.plass, [...(grupper.get(d.dag * 3 + d.plass) ?? []), d]);
  // Trekket av påberopelsen kommer før den nye påberopelsen og kravet, når alle er fra samme dag (formatet).
  const foerst = (b: Brev) => (b.utsagn.some((u) => u.hva === 'trekker påberopelsen') ? 0 : b.utsagn.some((u) => u.hva === 'påberoper på nytt') ? 1 : 2);
  const viserTil = (b: Brev, a: Brev) => foerst(a) < foerst(b) && foerst(a) < 2 && brev.some((x) => x.dag === b.dag && x.utsagn.some((u) => u.hva === 'påberoper på nytt'));
  const stokk = (rest: Brev[]): Brev[][] => (rest.length < 2 ? [rest] : rest.flatMap((b, i) => {
    const andre = rest.filter((_, j) => j !== i);
    return andre.some((a) => viserTil(b, a)) ? [] : stokk(andre).map((x) => [b, ...x]);
  }));
  return [...grupper].sort(([x], [y]) => x - y).reduce<Brev[][]>((ut, [, g]) => stokk(g).flatMap((x) => ut.map((u) => [...u, ...x])), [[]]);
}
const ord = (x: unknown) => JSON.stringify(x);
function slaaSammen(alle: Svar[]): Svar {
  for (const s of alle.length === 1 ? alle : []) { for (const p of Object.values(s.poster)) delete (p as Partial<MedSvarene>).svarene; return s; }
  const felles = <T, R>(x: T[], hvis: (v: T[]) => R): T | R => (x.every((v) => ord(v) === ord(x[0])) ? x[0] : hvis(x));
  const uavklart = () => UAVKLART;
  const krav = felles(alle.map((s) => s.krav), uavklart);
  if (krav === UAVKLART) return { krav, poster: {}, sum: 0, endringsordre: alle[0].endringsordre };
  const poster = Object.fromEntries(Object.keys(alle[0].poster).map((id): [string, PostSvar] => {
    const p = alle.map((s) => s.poster[id]) as MedSvarene[];
    const ulike = (g: (x: MedSvarene) => unknown) => p.some((x) => ord(g(x)) !== ord(g(p[0])));
    const varsler = [...new Set(p.flatMap((x) => Object.keys(x.innsigelser)))];
    return [id, {
      innsigelser: Object.fromEntries(varsler.map((v) => [v, felles(p.map((x) => (x.innsigelser as Record<string, { status: 'åpen'; datoer: Dag[] }>)[v] ?? null), () => ({ status: UAVKLART, datoer: UAVKLART }))])) as PostSvar['innsigelser'],
      // Løsningen spør også når svaret om varselet ikke er avklart.
      spoersmaal: [...new Set([...p.flatMap((x) => x.spoersmaal as Varsel[]), ...varsler.filter((v) => ulike((x) => (x.innsigelser as Record<string, unknown>)[v] === undefined)) as Varsel[]])].sort(),
      enigeHvisITide: felles(p.map((x) => x.enigeHvisITide), uavklart),
      // Er ett av svarene om kravposten ikke avklart, er heller ikke kravposten det.
      avklart: ulike((x) => [x.svarene, Object.entries(x.innsigelser).map(([v, i]) => [v, (i as { status: string }).status])]) ? null : felles(p.map((x) => x.avklart), () => null),
    }];
  }));
  return { krav, poster, sum: Object.values(poster).reduce((s, p) => s + ((p.avklart as number | null) ?? 0), 0), endringsordre: felles(alle.map((s) => s.endringsordre), uavklart) };
}
export const les = (f: Forloep): Svar => slaaSammen(rekkefoelger(f.brev).map(iRekkefoelge));
export const hull: Leser['hull'] = [];
