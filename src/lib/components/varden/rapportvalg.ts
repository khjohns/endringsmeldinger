/**
 * Valgene leseren gjør i rapporten (U-3 og U-5 i BF-53), og formen de har i adressen (T-6): bare
 * valgene som avviker fra standarden, står der, og en verdi som ikke finnes, gir standarden.
 */
import type { Rapportgruppe } from '#kjerne/utledning/rapport.ts';
import { GRUPPENES_NAVN } from '#lib/kontroll/rapport.ts';

export type Kolonnevalg = 'samlet' | 'vederlag' | 'frist' | 'alle';
/** Nøkkeltallet leseren undersøker sakene bak. */
export type Utvalg = 'krevd' | 'i-eo' | 'uenighet' | 'frist' | 'frist-i-eo';
export type Filter = 'uten-svar' | 'uten-beloep' | 'ikke-med';
export type Sorteringsfelt = 'sak' | 'vederlag' | 'frist';
export interface Sortering {
  etter: Sorteringsfelt;
  synkende: boolean;
}

export interface Rapportvalg {
  kolonner: Kolonnevalg;
  utvalg: Utvalg | null;
  filter: Filter | null;
  finn: string;
  sortering: Sortering;
  gruppert: boolean;
  /** Gruppene leseren har åpnet når alle sakene vises. */
  aapne: readonly Rapportgruppe[];
  /** Gruppene leseren har lukket i et utvalg, et søk eller et filter, der de er åpne fra før. */
  lukket: readonly Rapportgruppe[];
}

export const STANDARDVALG: Rapportvalg = {
  kolonner: 'samlet',
  utvalg: null,
  filter: null,
  finn: '',
  sortering: { etter: 'sak', synkende: false },
  gruppert: true,
  aapne: [],
  lukket: [],
};

const KOLONNEVALGENE: readonly Kolonnevalg[] = ['samlet', 'vederlag', 'frist', 'alle'];
export const UTVALGENE: readonly Utvalg[] = ['krevd', 'i-eo', 'uenighet', 'frist', 'frist-i-eo'];
export const FILTRENE: readonly Filter[] = ['uten-svar', 'uten-beloep', 'ikke-med'];
export const SORTERINGSFELTENE: readonly Sorteringsfelt[] = ['sak', 'vederlag', 'frist'];

const RAPPORTGRUPPENE = Object.keys(GRUPPENES_NAVN) as Rapportgruppe[];

const gyldig = <T extends string>(verdiene: readonly T[], verdi: string | null | undefined) =>
  verdiene.find((v) => v === verdi) ?? null;

/** Søket eller filteret viser bare noen av sakene, så ingen sum forklarer radene (U-5). */
export const soekerEllerFiltrerer = (v: Pick<Rapportvalg, 'finn' | 'filter'>): boolean =>
  v.filter !== null || v.finn.trim() !== '';
/** Utvalget, søket eller filteret viser bare noen av sakene. */
export const viserNoen = (v: Pick<Rapportvalg, 'finn' | 'filter' | 'utvalg'>): boolean =>
  v.utvalg !== null || soekerEllerFiltrerer(v);

export function lesRapportvalg(p: Pick<URLSearchParams, 'get'>): Rapportvalg {
  const gruppene = (navn: string) => {
    const valgte = (p.get(navn) ?? '').split(',');
    return RAPPORTGRUPPENE.filter((g) => valgte.includes(g));
  };
  const sortering = p.get('sorter');
  const filter = gyldig(FILTRENE, p.get('vis'));
  const finn = p.get('finn') ?? '';
  return {
    kolonner: gyldig(KOLONNEVALGENE, p.get('kolonner')) ?? STANDARDVALG.kolonner,
    // Utvalget og søket eller filteret utelukker hverandre.
    utvalg: soekerEllerFiltrerer({ finn, filter }) ? null : gyldig(UTVALGENE, p.get('utvalg')),
    filter,
    finn,
    sortering: {
      etter: gyldig(SORTERINGSFELTENE, sortering?.replace(/^-/, '')) ?? 'sak',
      synkende: sortering?.startsWith('-') ?? false,
    },
    gruppert: p.get('grupper') !== 'nei',
    aapne: gruppene('aapne'),
    lukket: gruppene('lukket'),
  };
}

/** Søkedelen av adressen med «?», eller en tom tekst for standardvalget. */
export function skrivRapportvalg(v: Rapportvalg): string {
  const p = new URLSearchParams();
  const sett = (navn: string, verdi: string | null | false) => verdi && p.set(navn, verdi);
  sett('utvalg', v.utvalg);
  sett('vis', v.filter);
  sett('finn', v.finn.trim());
  sett('kolonner', v.kolonner !== STANDARDVALG.kolonner && v.kolonner);
  sett(
    'sorter',
    (v.sortering.etter !== 'sak' || v.sortering.synkende) &&
      `${v.sortering.synkende ? '-' : ''}${v.sortering.etter}`
  );
  sett('grupper', !v.gruppert && 'nei');
  sett('aapne', v.aapne.join(','));
  sett('lukket', viserNoen(v) && v.lukket.join(','));
  // Kommaet mellom gruppene er lov i søkedelen, og adressen er lettere å lese med det.
  const tekst = p.toString().replaceAll('%2C', ',');
  return tekst && `?${tekst}`;
}
