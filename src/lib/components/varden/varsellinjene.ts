/**
 * Linjene for varslene i tidslinja «Varsler og datoer» (U-3, U-8 og U-9 i BF-52): hvert varsel som
 * er gitt, også i et krav eller i påberopelsen, med dagen som gjelder og brevet. Hvilket varsel som
 * er gitt, og når, leses av kjernen. Modulen avgjør ingenting selv.
 */

import { gjelderVarslingsplikten } from '#kjerne/frosset/byggeklosser.ts';
import { GJELDENDE_REGLER, type Regelsett } from '#kjerne/regler/regelsett.ts';
import type { Kravspor, Spor, Varselhjemmel } from '#kjerne/typer.ts';
import {
  akseptfristen,
  slikDenVises,
  type VarseletErGitt,
  varsleneEtterDato,
  varsleneIVederlaget,
} from '#lib/kjernesak/kontekst.svelte.ts';
import {
  innsigelsenGjelderIkke,
  innsigelserUtenKravpost,
  type Aarsaken,
} from '#lib/kjernesak/vederlagskrav.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import {
  sendteFristvarsler,
  varsleneForFristkravet,
  punktnavnForFristvarsel,
} from '#lib/kjernesak/kravene.ts';
import { brevetMedDatoen, oppgitteDatoer, type Brevet, type OppgittDato } from './lesing';
import { VARSLENE, oppramset, postenEllerVarselet } from './tekster';

/** Varselet etter punkt 32.2 kan også stå i et dokument (VS-U146 punkt 10). */
export type Varselkilde = VarseletErGitt | 'dokument';

/** En linje i tidslinja: et varsel som er gitt, med brevet (U-3 i BF-52). */
export interface Varsellinje {
  noekkel: string;
  /** Varselet, eller kravet som er varselet. */
  id: string;
  naar: string;
  hjemmel: Varselhjemmel;
  gitt: Varselkilde;
  arbeid: string | null;
  brev: Brevet;
}

type Varselet = Omit<Varsellinje, 'brev' | 'noekkel' | 'naar' | 'arbeid'> & {
  id: string;
  dokument: string;
  sendt: string;
  arbeid?: string | null;
  kravpost?: string;
  punktnavn?: string | null;
};

/** Et varsel uten et brev i `alle` står ikke. */
function linjene(varslene: readonly Varselet[], alle: readonly Brevet[]): Varsellinje[] {
  const brev = new Map(alle.map((b) => [b.id, b]));
  return varslene.flatMap((v) => {
    const b = brev.get(v.dokument);
    return b
      ? [
          {
            noekkel: `${v.id}:${v.hjemmel}:${v.kravpost ?? ''}`,
            id: v.id,
            naar: v.sendt,
            hjemmel: v.hjemmel,
            gitt: v.gitt,
            arbeid: v.arbeid ?? null,
            brev:
              v.hjemmel === '33.4' && v.gitt === 'dokument'
                ? brevetMedDatoen(b, v.sendt, v.punktnavn)
                : b,
          },
        ]
      : [];
  });
}

/** Årsaken for én kravpost, med betegnelsen når innsigelsen gjaldt flere. */
export interface Aarsakslinje {
  art: Aarsaken['art'];
  post: string | null;
  brev: Brevet;
}

/**
 * Linja for en innsigelse som ikke står mot noen kravpost (VS-U137 punkt 5), eller som byggherren må ta stilling
 * til om også gjelder en annen kravpost (VS-U137 punkt 10).
 */
export interface Innsigelseslinje {
  noekkel: string;
  naar: string;
  hjemmel: '34.3.3' | '34.4';
  /** Navnet på kravpostene den gjaldt da den ble fremsatt. Tom når den bare gjaldt varselet. */
  kravposter: string[];
  /** Hvorfor den ikke står mot noen kravpost, med brevet det følger av. */
  aarsaker: Aarsakslinje[];
  /** Kravpostene, eller varslene de viser til nå, byggherren ikke har tatt stilling til innsigelsen for. */
  uavklartFor: string | null;
  /** Arbeidet varselet gjelder. */
  arbeid: string | null;
  brev: Brevet;
}

/** Det svaret i brevet `dokument` sa at innsigelsen ikke gjelder for kravposten, ellers `null`. */
export function innsigelsenGjaldtIkke(
  u: Utledning,
  dokument: string,
  post: { id: string; betegnelse: string }
): string | null {
  const x = innsigelsenGjelderIkke(u, dokument).get(post.id);
  return x ? postenEllerVarselet(post.betegnelse, x.annetVarsel !== null) : null;
}

/** Linjene for innsigelsene fra `innsigelserUtenKravpost`. */
export function innsigelseslinjene(u: Utledning, alle: readonly Brevet[]): Innsigelseslinje[] {
  const varslene = varsleneIVederlaget(u);
  const kravet = alle.find((b) => b.id === u.spor.vederlag.gjeldendeKrav?.dokument);
  return innsigelserUtenKravpost(u).flatMap((i) => {
    const { hjemmel, varsel, dokument, kravposter, gittOppFor, uavklartFor } = i;
    const brev = alle.find((b) => b.id === dokument);
    if (!brev) return [];
    const aarsaker = kravposter.flatMap(({ betegnelse, aarsak }): Aarsakslinje[] => {
      const b = aarsak && alle.find((x) => x.id === aarsak.dokument);
      return b
        ? [{ art: aarsak.art, post: kravposter.length > 1 ? betegnelse : null, brev: b }]
        : [];
    });
    if (!kravposter.length && kravet && !gittOppFor.length)
      aarsaker.push({ art: 'ingen_kravpost', post: null, brev: kravet });
    if (!kravposter.length) {
      const brevene = [...Map.groupBy(gittOppFor, (p) => p.dokument)];
      for (const [nr, [id, poster]] of brevene.entries()) {
        const b = alle.find((x) => x.id === id);
        const post = oppramset(poster.map((p) => p.betegnelse));
        const art = nr < brevene.length - 1 ? 'gitt_opp_i_flere_brev' : 'gitt_opp';
        if (b) aarsaker.push({ art, post, brev: b });
      }
    }
    return [
      {
        noekkel: `innsigelse:${hjemmel}:${varsel}:${dokument}`,
        naar: brev.sendt ?? brev.registrert,
        hjemmel,
        kravposter: kravposter.map((p) => p.navn),
        aarsaker,
        uavklartFor: uavklartFor.length
          ? oppramset(uavklartFor.map((p) => postenEllerVarselet(p.post, p.annetVarsel)))
          : null,
        arbeid: varslene.find((v) => v.id === varsel && v.hjemmel === hjemmel)?.arbeid ?? null,
        brev,
      },
    ];
  });
}

/** U-3: varslene om vederlagsjustering, også de gitt i et krav (`varsleneIVederlaget`). */
export const varsellinjeneIVederlaget = (u: Utledning, alle: readonly Brevet[]) =>
  linjene(varsleneIVederlaget(u), alle);

/** VS-U163 nr. 2. Tidslinjen har også varslene sendt etter det siste kravet. */
export function varsellinjeneIFristen(u: Utledning, alle: readonly Brevet[]): Varsellinje[] {
  const saken = slikDenVises(u);
  const krav = saken.spor.frist.gjeldendeKrav;
  const varsler = new Map(sendteFristvarsler(saken).map((v) => [v.id, v]));
  // OV-U144. Kravet som vises etter bortfall har også sine egne varsler.
  if (krav) for (const v of varsleneForFristkravet(saken, krav)) varsler.set(v.id, v);
  return linjene(
    [...varsler.values()].map(
      ({ id, hjemmel, henvisning: h }): Varselet =>
        'dokument' in h
          ? {
              id,
              hjemmel,
              dokument: h.dokument,
              sendt: h.dato,
              gitt: 'dokument',
              punktnavn: punktnavnForFristvarsel(saken, id),
            }
          : {
              id,
              hjemmel,
              dokument: h.hendelse,
              sendt: h.dato,
              gitt: saken.elementer[id].art === 'krav' ? 'kravet' : 'sendt',
            }
    ),
    alle
  );
}

/**
 * U-9: varslene etter punkt 32.2 den gjeldende påberopelsen bygger på: påberopelsen selv, et annet brev eller
 * et dokument (VS-U146 punkt 9 og 10). De står bare der varslingsplikten gjelder kategorien (GR-U11,
 * GR-U31, svar B 03.12 i #2601).
 */
export function varsellinjeneIForholdet(
  u: Utledning,
  alle: readonly Brevet[],
  regler: Regelsett = GJELDENDE_REGLER
): Varsellinje[] {
  const saken = slikDenVises(u);
  const { krav, gjeldendeKrav } = saken.spor.forhold;
  if (!gjeldendeKrav || !gjelderVarslingsplikten(gjeldendeKrav, regler)) return [];
  const varslene = varsleneEtterDato(saken, gjeldendeKrav).map(
    ({ id, henvisning: h }): Varselet => {
      const felles = { id, hjemmel: '32.2' as const, sendt: h.dato };
      if ('dokument' in h) return { ...felles, dokument: h.dokument, gitt: 'dokument' };
      const iPaaberopelsen = h.element === undefined && krav.some((k) => k.dokument === h.hendelse);
      return { ...felles, dokument: h.hendelse, gitt: iPaaberopelsen ? 'kravet' : 'sendt' };
    }
  );
  return linjene(varslene, alle);
}

/** U-9: varslene i alle sporene, med varselet i forholdet først. */
export const varsellinjeneISaken = (u: Utledning, alle: readonly Brevet[], regler?: Regelsett) => [
  ...varsellinjeneIForholdet(u, alle, regler),
  ...varsellinjeneIFristen(u, alle),
  ...varsellinjeneIVederlaget(u, alle),
];

/** En frist i kontrakten i gruppen «Fristene i kontrakten» i tidslinja (BF-20 U-5). */
export interface Fristlinje {
  noekkel: string;
  naar: string;
  hva: string;
  kilde: string;
  krevd: boolean;
}

/**
 * Akseptfristen i byggherrens svar i hvert av sporene, med brevet (HF-U23, U-3 i BF-52). Med flere
 * spor sier linja hvilket krav svaret gjelder (U-9).
 */
export function akseptfristene(
  u: Utledning,
  sporene: readonly Kravspor[],
  alle: readonly Brevet[]
): Fristlinje[] {
  return sporene.flatMap((spor) => {
    const a = akseptfristen(u, spor);
    const b = a && alle.find((x) => x.id === a.brev);
    return a && b
      ? [
          {
            noekkel: `akseptfrist:${spor}`,
            naar: a.dato,
            hva: sporene.length > 1 ? VARSLENE.akseptfristPaaKravet[spor] : VARSLENE.akseptfrist,
            kilde: VARSLENE.akseptfristKilde(b),
            krevd: false,
          },
        ]
      : [];
  });
}

/** Datoene partene har oppgitt i sporene (U-3 og U-9 i BF-52). */
export const datoeneITidslinja = (u: Utledning, sporene: readonly Spor[]): OppgittDato[] =>
  oppgitteDatoer(u).filter((d) => d.spor.some((s) => sporene.includes(s)));
