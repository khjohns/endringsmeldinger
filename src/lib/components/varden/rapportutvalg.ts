/**
 * Sakene i et utvalg, et søk og et filter i rapporten, og regnestykket bak et nøkkeltall (U-5, T-2 og
 * T-3 i BF-53). Alt følger klassifiseringen i radene fra kjernen, så antallet i et utvalg er det
 * kjernen har telt. Beløpene i regnestykket er kjernens.
 */
import type {
  Differanserad,
  Endringsordrerad,
  Koerad,
  Vederlagspostrad,
} from '#kjerne/utledning/rapport.ts';
import { kroner } from '#lib/kjernesak/endringsordre.ts';
import {
  bestridtOmVederlaget,
  saksmerke,
  STILLINGENE,
  type Rapportsvaret,
} from '#lib/kontroll/rapport.ts';
import type { Filter, Sorteringsfelt, Utvalg } from './rapportvalg';
import { formnavn, liten, oppramset, RAPPORTEN as T } from './tekster';

/** En sak en tekst viser til, som fører til raden i rapporten (U-16). */
export interface Sakslenken {
  sakId: string;
  kode: string;
}
export type Tekstledd = string | Sakslenken | { fet: string };

/** Posten eller avslaget er ikke erstattet. */
export const staar = (x: { erstattet_av: readonly unknown[] }) => !x.erstattet_av.length;
export const staarUtenBeloep = (p: Vederlagspostrad) => staar(p) && p.beloep === null;

const erKrevd = ({ vederlag: { stilling } }: Koerad) =>
  stilling === 'krevd' || stilling === 'uten_beloep' || stilling === 'varslet';
const erKrevdFrist = ({ frist: { stilling } }: Koerad) =>
  stilling === 'krevd' || stilling === 'varslet';
const bestriderVederlaget = (koe: Koerad) => !!koe.bestrider?.differansene.length;

/** Sakene bak nøkkeltallet. Kravene som inngår i en endringsordre, følger den inn i utvalget. */
export function sakeneI(utvalg: Utvalg, r: Rapportsvaret): ReadonlySet<string> {
  const koer = (med: (koe: Koerad) => boolean) => r.koene.filter(med).map((k) => k.sak_id);
  const medEndringsordrene = (med: (eo: Endringsordrerad) => boolean) => {
    const eoene = new Set(r.endringsordrene.filter(med).map((e) => e.sak_id));
    return [...eoene, ...koer((k) => !!k.inngaar_i && eoene.has(k.inngaar_i.sak_id))];
  };
  switch (utvalg) {
    case 'krevd':
      return new Set(koer(erKrevd));
    case 'i-eo':
      return new Set(medEndringsordrene((e) => e.poster.length > 0));
    case 'uenighet':
      return new Set([
        ...koer(bestriderVederlaget),
        ...r.koene.flatMap((k) => {
          const omVederlaget = bestridtOmVederlaget(k);
          return (k.bestrider?.utsagn ?? [])
            .filter((u) => omVederlaget.has(u.id))
            .map((u) => u.sak_id);
        }),
      ]);
    case 'frist':
      return new Set(koer(erKrevdFrist));
    case 'frist-i-eo':
      return new Set(medEndringsordrene((e) => e.gir_fristforlengelse));
  }
}

const erUtenfor = ({ stilling }: { stilling: Koerad['vederlag']['stilling'] }) =>
  stilling !== 'ikke_krevd' && !STILLINGENE[stilling].telles;

/** Hva filteret tar med. `FILTERFORKLARING` i tekstene sier det samme til leseren (T-2). */
const FILTERET: Record<
  Filter,
  { koe: (koe: Koerad) => boolean; eo: (eo: Endringsordrerad) => boolean }
> = {
  'uten-svar': {
    koe: (k) => !!(k.forhold.uten_svar || k.vederlag.uten_svar || k.frist.uten_svar),
    eo: () => false,
  },
  // Kravet i en sak som inngår i en endringsordre, eller er trukket, er ikke med noe sted.
  'uten-beloep': {
    koe: (k) =>
      (erKrevd(k) || k.vederlag.stilling === 'bestrider') &&
      (!k.vederlag.krav || k.vederlag.krav.uten_fast_beloep.length > 0),
    eo: (e) => e.poster.some(staarUtenBeloep),
  },
  'ikke-med': {
    koe: (k) => erUtenfor(k.vederlag) || erUtenfor(k.frist) || saksmerke(k) !== null,
    eo: (e) => {
      const postene = [...e.poster, ...e.fristposter];
      return postene.length > 0 && !postene.some(staar);
    },
  },
};

export const sakeneMed = (filter: Filter, r: Rapportsvaret): ReadonlySet<string> =>
  new Set([
    ...r.koene.filter((k) => k.gruppe && FILTERET[filter].koe(k)).map((k) => k.sak_id),
    ...r.endringsordrene.filter(FILTERET[filter].eo).map((e) => e.sak_id),
  ]);

// Sorteringen

/** Tallet et krav sorteres etter. Av flere frister er det den lengste, fordi dagene ikke legges sammen. */
function tallet(koe: Koerad, etter: Exclude<Sorteringsfelt, 'sak'>): number | null {
  if (etter === 'vederlag') return koe.vederlag.krav?.beloep ?? null;
  const dager = koe.frist.krav?.frister.map((f) => f.dager) ?? [];
  return dager.length ? Math.max(...dager) : null;
}

/** Kravene i summen først, og et krav uten tall sist i hver del (U-5). */
export function sortertEtterTallet(
  koene: readonly Koerad[],
  etter: Exclude<Sorteringsfelt, 'sak'>,
  synkende: boolean
): Koerad[] {
  const plassen = (k: Koerad) =>
    (STILLINGENE[k[etter].stilling].telles ? 0 : 2) + (tallet(k, etter) === null ? 1 : 0);
  return [...koene].sort(
    (a, b) =>
      plassen(a) - plassen(b) ||
      ((tallet(a, etter) ?? 0) - (tallet(b, etter) ?? 0)) * (synkende ? -1 : 1)
  );
}

// Regnestykket

/** Leddene med komma og «og» mellom. */
const ramset = (leddene: readonly Tekstledd[][]): Tekstledd[] =>
  leddene.flatMap((ledd, i) => [
    ...(i === 0 ? [] : [i === leddene.length - 1 ? ' og ' : ', ']),
    ...ledd,
  ]);
/** Flere enn dette står som et antall, uten lenker (U-5). */
const HOEYST = 6;

/** Regnestykket bak nøkkeltallet som en setning, med sakene som lenker (U-5 og U-15). */
export function regnestykket(
  utvalg: Utvalg,
  r: Rapportsvaret,
  lenken: (sakId: string) => Sakslenken
): Tekstledd[] {
  const s = r.hele_prosjektet;
  const liste = <X extends { sak_id: string }>(
    sakene: readonly X[],
    verdien: (x: X) => string
  ): Tekstledd[] =>
    sakene.length && sakene.length <= HOEYST
      ? [': ', ...ramset(sakene.map((x) => [lenken(x.sak_id), ` (${verdien(x)})`])), '.']
      : ['.'];
  const dagene = (koe: Koerad) => oppramset(koe.frist.krav!.frister.map((f) => T.dager(f.dager)));

  if (utvalg === 'krevd') {
    const med = r.koene.filter((k) => k.vederlag.stilling === 'krevd');
    const uten = r.koene.filter((k) => erKrevd(k) && k.vederlag.stilling !== 'krevd');
    return [
      ...(med.length
        ? [
            { fet: kroner(s.krevd.sum) },
            T.erSummenAvKrav(med.length),
            ...liste(med, (k) => kroner(k.vederlag.krav!.beloep!)),
          ]
        : [T.ingenKravHarBeloep]),
      ...(uten.length
        ? [
            ` ${T.visesOgsaaIkkeIBeloepet(s.krevd.uten_beloep, s.krevd.varslet)}`,
            ...liste(uten, ({ vederlag: { krav } }) =>
              krav
                ? oppramset([...new Set(krav.uten_fast_beloep.map((f) => liten(formnavn(f))))])
                : liten(T.bareVarslet)
            ),
          ]
        : []),
    ];
  }

  if (utvalg === 'i-eo') {
    const { sum, poster, endringsordrer, overslag } = s.i_endringsordrer;
    const postene = r.endringsordrene.flatMap((eo) => eo.poster.map((p) => ({ eo, p })));
    const om = (
      utvalgte: { eo: Endringsordrerad; p: Vederlagspostrad }[],
      navngitt: (n: number) => string,
      antallet: (n: number) => string
    ): Tekstledd[] =>
      !utvalgte.length
        ? []
        : utvalgte.length > HOEYST
          ? [` ${antallet(utvalgte.length)}`]
          : [
              ' ',
              ...ramset(utvalgte.map(({ eo, p }) => [`${p.navn} i `, lenken(eo.sak_id)])),
              navngitt(utvalgte.length),
            ];
    const uten = postene.filter(({ p }) => staarUtenBeloep(p) && !p.fradrag);
    const fradrag = postene.filter(({ p }) => staarUtenBeloep(p) && p.fradrag);
    return [
      ...(poster
        ? [
            { fet: kroner(sum) },
            ` er summen av ${T.posterIEo(poster, endringsordrer)}`,
            ...liste(
              r.endringsordrene.filter((e) => e.poster.some((p) => staar(p) && p.beloep !== null)),
              (e) => kroner(e.telles)
            ),
          ]
        : [T.ingenPostHarBeloep]),
      ...om(uten, () => T.erUtenBeloepIkkeMed, T.antallUtenBeloepIkkeMed),
      ...(overslag.poster ? [` ${T.overslagetEr(overslag, uten.length)}`] : []),
      ...om(fradrag, T.erFradragIkkeTrukket, T.antallFradragIkkeTrukket),
      ...(fradrag.length ? [` ${T.summenForHoey}`] : []),
      ...om(
        postene.filter(({ p }) => !staar(p)),
        T.erErstattetTellesIkke,
        T.antallErstattetTellesIkke
      ),
    ];
  }

  if (utvalg === 'uenighet') {
    const differansene = r.koene.flatMap((koe) =>
      (koe.bestrider?.differansene ?? []).map((d) => ({ koe, d }))
    );
    const utsagnene = (koe: Koerad, d: Differanserad) =>
      koe.bestrider!.utsagn.filter((u) => d.bestridt.includes(u.id));
    const regnet = differansene.filter(({ d }) => d.differanse !== null);
    const ikke = differansene.filter(({ d }) => d.differanse === null);
    return [
      ...(regnet.length
        ? [
            { fet: kroner(s.uenighet.sum) },
            ' er differansen i ',
            ...(regnet.length > HOEYST
              ? [T.krav(s.uenighet.regnet)]
              : ramset(
                  regnet.map(({ koe, d }) => [
                    lenken(koe.sak_id),
                    ` (${T.minus(kroner(d.krevd!), kroner(d.i_endringsordren!))} `,
                    ...ramset(
                      utsagnene(koe, d).map((u) => [
                        u.navn === null ? T.forAvslagetI : T.iPosten(u.navn),
                        lenken(u.sak_id),
                      ])
                    ),
                    ')',
                  ])
                )),
            '. ',
          ]
        : []),
      ...(ikke.length > HOEYST
        ? [`${T.kanIkkeRegnesI(s.uenighet.kan_ikke_regnes)} `]
        : ikke.flatMap(({ koe, d }): Tekstledd[] => [
            T.differansenISaken,
            lenken(koe.sak_id),
            T.kanIkkeRegnesFordi,
            ...(d.krevd === null
              ? [T.kravetErUtenBeloep]
              : [
                  ...ramset(
                    utsagnene(koe, d)
                      .filter((u) => u.navn !== null && u.beloep === null)
                      .map((u) => [`${u.navn} i `, lenken(u.sak_id)])
                  ),
                  T.erUtenBeloepet,
                ]),
          ])),
      ...(regnet.length ? [T.leggesIkkeTilNoenSum] : []),
    ];
  }

  if (utvalg === 'frist') {
    const med = r.koene.filter((k) => k.frist.stilling === 'krevd');
    const varslet = r.koene.filter((k) => k.frist.stilling === 'varslet');
    return [
      ...(med.length
        ? [{ fet: T.krav(med.length) }, T.omFristforlengelse, ...liste(med, dagene)]
        : [T.ingenFristkrav]),
      ...(varslet.length
        ? [
            ` ${T.varslerVisesOgsaa(varslet.length)}`,
            ...(varslet.length <= HOEYST
              ? [': ', ...ramset(varslet.map((k) => [lenken(k.sak_id)]))]
              : []),
            '.',
          ]
        : []),
      ...(med.length ? [` ${T.dageneLeggesIkkeSammen}`] : []),
    ];
  }

  const eoene = r.endringsordrene.filter((e) => e.gir_fristforlengelse);
  return [
    { fet: T.endringsordrer(eoene.length) },
    T.harFristforlengelse,
    ...liste(eoene, (e) =>
      oppramset(e.fristposter.filter(staar).flatMap((p) => p.frister.map((f) => T.dager(f.dager))))
    ),
    ` ${T.dageneLeggesIkkeSammen}`,
  ];
}
