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

type Sporrad = { stilling: Koerad['vederlag']['stilling'] };
const telles = ({ stilling }: Sporrad) => STILLINGENE[stilling].telles;
const bestriderVederlaget = (koe: Koerad) => !!koe.bestrider?.differansene.length;

/** Kravet eller endringsordren er med i tallet utvalget forklarer (U-5). */
export const MED_I_TALLET = {
  krevd: (koe: Koerad) => koe.vederlag.stilling === 'krevd',
  'i-eo': (eo: Endringsordrerad) => eo.poster.some((p) => staar(p) && p.beloep !== null),
  uenighet: (koe: Koerad) => !!koe.bestrider?.differansene.some((d) => d.differanse !== null),
  frist: (koe: Koerad) => koe.frist.stilling === 'krevd',
  'frist-i-eo': (eo: Endringsordrerad) => eo.gir_fristforlengelse,
};

/** Sakene bak nøkkeltallet. Kravene som inngår i en endringsordre, følger den inn i utvalget. */
export function sakeneI(utvalg: Utvalg, r: Rapportsvaret): ReadonlySet<string> {
  const koer = (med: (koe: Koerad) => boolean) => r.koene.filter(med).map((k) => k.sak_id);
  const medEndringsordrene = (med: (eo: Endringsordrerad) => boolean) => {
    const eoene = new Set(r.endringsordrene.filter(med).map((e) => e.sak_id));
    return [...eoene, ...koer((k) => !!k.inngaar_i && eoene.has(k.inngaar_i.sak_id))];
  };
  switch (utvalg) {
    case 'krevd':
      return new Set(koer((k) => telles(k.vederlag)));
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
      return new Set(koer((k) => telles(k.frist)));
    case 'frist-i-eo':
      return new Set(medEndringsordrene(MED_I_TALLET['frist-i-eo']));
  }
}

const erUtenfor = (spor: Sporrad) => spor.stilling !== 'ikke_krevd' && !telles(spor);

/** Hva filteret tar med. `FILTERFORKLARING` i tekstene sier det samme til leseren (T-2). */
const FILTERET: Record<
  Filter,
  { koe: (koe: Koerad) => boolean; eo: (eo: Endringsordrerad) => boolean }
> = {
  'uten-svar': {
    koe: (k) =>
      [k.forhold, k.vederlag, k.frist].some((s) => s.uten_svar !== null && !s.i_dokument.svar),
    eo: () => false,
  },
  // Kravet i en sak som inngår i en endringsordre, eller er trukket, er ikke med noe sted.
  'uten-beloep': {
    koe: (k) =>
      (telles(k.vederlag) || k.vederlag.stilling === 'bestrider') &&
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
  const plassen = (k: Koerad) => (telles(k[etter]) ? 0 : 2) + (tallet(k, etter) === null ? 1 : 0);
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

type Lenken = (sakId: string) => Sakslenken;

/** Sakene med verdien i parentes når de er få nok, og ellers bare punktumet. */
const liste = <X extends { sak_id: string }>(
  sakene: readonly X[],
  lenken: Lenken,
  verdien: (x: X) => string
): Tekstledd[] =>
  sakene.length && sakene.length <= HOEYST
    ? [': ', ...ramset(sakene.map((x) => [lenken(x.sak_id), ` (${verdien(x)})`])), '.']
    : ['.'];

function omKrevd(r: Rapportsvaret, lenken: Lenken): Tekstledd[] {
  const { krevd } = r.hele_prosjektet;
  const med = r.koene.filter(MED_I_TALLET.krevd);
  const uten = r.koene.filter((k) => telles(k.vederlag) && !MED_I_TALLET.krevd(k));
  return [
    ...(med.length
      ? [
          { fet: kroner(krevd.sum) },
          T.erSummenAvKrav(med.length),
          ...liste(med, lenken, (k) => kroner(k.vederlag.krav!.beloep!)),
        ]
      : [T.ingenKravHarBeloep]),
    ...(uten.length
      ? [
          ` ${T.visesOgsaaIkkeIBeloepet(krevd.uten_beloep, krevd.varslet)}`,
          ...liste(uten, lenken, ({ vederlag: { krav } }) =>
            krav
              ? oppramset([...new Set(krav.uten_fast_beloep.map((f) => liten(formnavn(f))))])
              : liten(T.bareVarslet)
          ),
        ]
      : []),
  ];
}

function omEndringsordrene(r: Rapportsvaret, lenken: Lenken): Tekstledd[] {
  const { sum, poster, endringsordrer, overslag } = r.hele_prosjektet.i_endringsordrer;
  const postene = r.endringsordrene.flatMap((eo) => eo.poster.map((p) => ({ eo, p })));
  /** Postene ved navn når de er få nok, og ellers antallet. */
  const om = (utvalgte: typeof postene, navngitt: string, antallet: string): Tekstledd[] => {
    if (!utvalgte.length) return [];
    if (utvalgte.length > HOEYST) return [` ${antallet}`];
    return [
      ' ',
      ...ramset(utvalgte.map(({ eo, p }) => [`${p.navn} i `, lenken(eo.sak_id)])),
      navngitt,
    ];
  };
  const uten = postene.filter(({ p }) => staarUtenBeloep(p) && !p.fradrag);
  const fradrag = postene.filter(({ p }) => staarUtenBeloep(p) && p.fradrag);
  const erstattet = postene.filter(({ p }) => !staar(p));
  return [
    ...(poster
      ? [
          { fet: kroner(sum) },
          ` er summen av ${T.posterIEo(poster, endringsordrer)}`,
          ...liste(r.endringsordrene.filter(MED_I_TALLET['i-eo']), lenken, (e) => kroner(e.telles)),
        ]
      : [T.ingenPostHarBeloep]),
    ...om(uten, T.erUtenBeloepIkkeMed, T.antallUtenBeloepIkkeMed(uten.length)),
    ...(overslag.poster ? [` ${T.overslagetEr(overslag, uten.length)}`] : []),
    ...om(
      fradrag,
      T.erFradragIkkeTrukket(fradrag.length),
      T.antallFradragIkkeTrukket(fradrag.length)
    ),
    ...(fradrag.length ? [` ${T.summenForHoey}`] : []),
    ...om(erstattet, T.erErstattetTellesIkke, T.antallErstattetTellesIkke(erstattet.length)),
  ];
}

function omUenigheten(r: Rapportsvaret, lenken: Lenken): Tekstledd[] {
  const { uenighet } = r.hele_prosjektet;
  const differansene = r.koene.flatMap((koe) =>
    (koe.bestrider?.differansene ?? []).map((d) => ({ koe, d }))
  );
  const regnet = differansene.filter(({ d }) => d.differanse !== null);
  const ikke = differansene.filter(({ d }) => d.differanse === null);
  const utsagnene = (koe: Koerad, d: Differanserad) =>
    koe.bestrider!.utsagn.filter((u) => d.bestridt.includes(u.id));

  const stykket = ({ koe, d }: (typeof differansene)[number]): Tekstledd[] => [
    lenken(koe.sak_id),
    ...(d.enige
      ? [T.parteneErEnige]
      : [
          ` (${T.minus(kroner(d.etter_kravet!), kroner(d.i_endringsordren!))} `,
          ...ramset(
            (d.staar.length ? d.staar : utsagnene(koe, d)).map((u) => [
              u.navn === null ? T.forAvslagetI : T.iPosten(u.navn),
              lenken(u.sak_id),
            ])
          ),
          ')',
        ]),
  ];
  const hvorforIkke = ({ koe, d }: (typeof differansene)[number]): Tekstledd[] => [
    T.differansenISaken,
    lenken(koe.sak_id),
    T.kanIkkeRegnesFordi,
    ...(d.kravet_har_beloep
      ? [
          ...ramset(
            d.staar.filter((p) => p.beloep === null).map((p) => [`${p.navn} i `, lenken(p.sak_id)])
          ),
          T.erUtenBeloepet,
        ]
      : [T.kravetErUtenBeloep]),
  ];
  return [
    ...(regnet.length
      ? [
          { fet: kroner(uenighet.sum) },
          ' er differansen i ',
          ...(regnet.length > HOEYST ? [T.krav(uenighet.regnet)] : ramset(regnet.map(stykket))),
          '. ',
        ]
      : []),
    ...(ikke.length > HOEYST
      ? [`${T.kanIkkeRegnesI(uenighet.kan_ikke_regnes)} `]
      : ikke.flatMap(hvorforIkke)),
    ...(regnet.length ? [T.leggesIkkeTilNoenSum] : []),
  ];
}

function omFristen(r: Rapportsvaret, lenken: Lenken): Tekstledd[] {
  const med = r.koene.filter(MED_I_TALLET.frist);
  const varslet = r.koene.filter((k) => telles(k.frist) && !MED_I_TALLET.frist(k));
  return [
    ...(med.length
      ? [
          { fet: T.krav(med.length) },
          T.omFristforlengelse,
          ...liste(med, lenken, (k) =>
            oppramset(k.frist.krav!.frister.map((f) => T.dager(f.dager)))
          ),
        ]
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

function omFristenIEo(r: Rapportsvaret, lenken: Lenken): Tekstledd[] {
  const eoene = r.endringsordrene.filter(MED_I_TALLET['frist-i-eo']);
  return [
    { fet: T.endringsordrer(eoene.length) },
    T.harFristforlengelse,
    ...liste(eoene, lenken, (e) =>
      oppramset(e.fristposter.filter(staar).flatMap((p) => p.frister.map((f) => T.dager(f.dager))))
    ),
    ` ${T.dageneLeggesIkkeSammen}`,
  ];
}

/** Regnestykket bak nøkkeltallet som en setning, med sakene som lenker (U-5 og U-15). */
export const REGNESTYKKET: Record<Utvalg, (r: Rapportsvaret, lenken: Lenken) => Tekstledd[]> = {
  krevd: omKrevd,
  'i-eo': omEndringsordrene,
  uenighet: omUenigheten,
  frist: omFristen,
  'frist-i-eo': omFristenIEo,
};
