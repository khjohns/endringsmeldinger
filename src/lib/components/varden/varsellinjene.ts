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
import type { Utledning } from '#kjerne/utledning/typer.ts';
import {
  sendteFristvarsler,
  varsleneForFristkravet,
  punktnavnForFristvarsel,
} from '#lib/kjernesak/kravene.ts';
import { brevetMedDatoen, oppgitteDatoer, type Brevet, type OppgittDato } from './lesing';
import { VARSLENE } from './tekster';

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
