/**
 * Hva panelet sier om fullmakten godkjenneren må ha, og det godkjenneren bekrefter (U-8 i BF-56,
 * GFK-U34 punkt 4). Verdien er regnet av serveren. En ukjent verdi krever ubegrenset fullmakt og vises
 * aldri som 0 kr (GFK-U29).
 */
import type { Fullmakt, Sakspakke, Verdi } from '#lib/api/godkjenning.ts';
import { dager, kroner } from '#lib/kjernesak/endringsordre.ts';
import { GODKJENNINGEN as T } from '#lib/components/varden/tekster/index.ts';

export interface Fullmaktslinje {
  navn: string;
  under: string;
  beloep: string;
}

export interface Fullmaktsvisning {
  overskrift: string;
  /** Det som står stort, eller `null` når verdien er 0 kr. */
  stort: string | null;
  forklaringer: string[];
  /** Det beløpet er regnet av, når det er mer enn én linje eller dagmulkt. */
  linjer: Fullmaktslinje[];
  bekreftelse: string;
  fullmakt: Fullmakt;
}

type Nullbar = { blir_null?: boolean };
type Svaret = {
  spor?: unknown;
  vurderinger?: { resultat?: unknown; frister?: Nullbar[]; kravposter?: Nullbar[] };
};

const forholdet = (kommando: Record<string, unknown>) =>
  ([kommando.svar].flat() as (Svaret | undefined)[]).find((s) => s?.spor === 'forhold')?.vurderinger
    ?.resultat;

function hvorforUkjent({ spor, kilde, ukjent }: Verdi['deler'][number]): string[] {
  switch (ukjent) {
    case 'krav_ikke_sendt':
      return [T.kravIkkeSendt(spor)];
    case 'uten_fast_beloep':
      return [kilde === 'kravet' ? T.kravUtenFastBeloep : T.utenFastBeloep];
    case 'dager_ikke_verdsatt':
      return [T.dagerUtenVerdi];
    case 'bare_varselet':
      return [T.bareVarselet(spor)];
    case null:
      return [];
  }
}

function omForholdet({ forhold, deler }: Verdi): string[] {
  const medKrav = deler.some((d) => d.kilde === 'kravet');
  if (forhold?.art === 'avvist') {
    if (medKrav) return [T.ubesvarteMedInnsigelse];
    if (forhold.grunner.length > 1) return [T.innsigelseOgAvslag];
    return [forhold.grunner.includes('prekludert') ? T.innsigelseMotForholdet : T.avslaattForhold];
  }
  if (forhold?.art === 'ubesvart') return [T.ubesvartForhold];
  return medKrav ? [T.ubesvarteTeller] : [];
}

/**
 * `fristnavn` gir navnet på fristen i fristtabellen, når brevet har flere. `leser` er den som ser
 * visningen: godkjenneren, eller saksbehandleren før brevet legges fram (U-15).
 */
export function fullmaktsvisning(
  verdi: Verdi,
  kommando: Record<string, unknown>,
  fristnavn: (fristId: number | null) => string | null = () => null,
  leser: 'godkjenneren' | 'saksbehandleren' = 'godkjenneren'
): Fullmaktsvisning {
  const O = T.fullmaktsoverskrift[leser];
  const grunnlag = omForholdet(verdi);
  if (verdi.deler.some((d) => d.subsidiaert)) grunnlag.push(T.subsidiaertVederlag);
  for (const f of verdi.frister) {
    if (f.innsigelser)
      grunnlag.push(T.subsidiaereDager(dager(f.dager), f.innsigelser, fristnavn(f.fristId)));
  }
  if (verdi.beloep === null)
    return {
      overskrift: O.maaHa,
      stort: T.ubegrensetFullmakt,
      forklaringer: [
        ...grunnlag,
        ...new Set(verdi.deler.flatMap(hvorforUkjent)),
        T.derforUbegrenset,
      ],
      linjer: [],
      bekreftelse: T.bekreftUbegrenset,
      fullmakt: { art: 'ubegrenset' },
    };
  const fullmakt: Fullmakt = { art: 'beloep', beloep: verdi.beloep };
  const beloep = kroner(verdi.beloep);
  if (verdi.beloep === 0) {
    const resultat = forholdet(kommando);
    // EO-U73 ledd 2: dager eller et beløp som skal bli 0, er ikke et avslag.
    const blirNull = ([kommando.svar].flat() as (Svaret | undefined)[]).some((s) =>
      [...(s?.vurderinger?.frister ?? []), ...(s?.vurderinger?.kravposter ?? [])].some(
        (x) => x.blir_null
      )
    );
    const avslag = resultat === 'avslaatt' || (resultat === undefined && !blirNull);
    return {
      overskrift: avslag ? O.tilAvslaget : O.tilBrevet,
      stort: null,
      forklaringer: [T.ingenVerdi(beloep)],
      linjer: [],
      bekreftelse: avslag ? T.bekreftAvslaget : T.bekreftBrevet,
      fullmakt,
    };
  }
  const linjer = verdi.deler.flatMap((d): Fullmaktslinje[] => {
    const navn = d.kilde === 'kravet' ? T.krevd(d.spor) : T.godkjent[d.spor];
    if (d.spor === 'vederlag')
      return [
        {
          navn,
          under:
            d.kilde === 'kravet'
              ? T.beloepetTotalentreprenoerenKrever
              : d.subsidiaert
                ? T.beloepetSubsidiaert
                : T.beloepetByggherrenGodkjenner,
          beloep: kroner(d.beloep ?? 0),
        },
      ];
    return verdi.frister.map((f) => ({
      navn:
        verdi.frister.length > 1 ? [navn, fristnavn(f.fristId)].filter(Boolean).join(', ') : navn,
      under: f.dager ? T.dagmulkten(dager(f.dager), kroner(f.sats ?? 0)) : dager(0),
      beloep: kroner(f.verdi ?? 0),
    }));
  });
  const enkel = linjer.length === 1 && verdi.deler[0]?.spor === 'vederlag';
  return {
    overskrift: O.maaHaFullmaktTil,
    stort: beloep,
    forklaringer: enkel && !grunnlag.length ? [linjer[0]!.under] : grunnlag,
    linjer: enkel && !grunnlag.length ? [] : linjer,
    bekreftelse: T.bekreftBeloep(beloep),
    fullmakt,
  };
}

/** «185 000 kr» eller «ubegrenset fullmakt», for endringen og kvitteringen. */
export const fullmaktsord = (f: Fullmakt): string =>
  f.art === 'ubegrenset' ? T.foerUbegrenset : kroner(f.beloep);

/** Fullmakten brevet krevde da det ble lagt fram, når det krever en annen nå (U-27), ellers `null`. */
export const endretFra = ({
  verdi,
  beloep_lagt_fram: beloep,
}: Pick<Sakspakke, 'verdi' | 'beloep_lagt_fram'>): string | null =>
  verdi.beloep === beloep
    ? null
    : fullmaktsord(beloep === null ? { art: 'ubegrenset' } : { art: 'beloep', beloep });

/** Fullmakten som kreves, midt i en setning: «fullmakt til 185 000 kr». */
export const fullmaktsleddet = (beloep: number | null): string =>
  beloep === null
    ? T.foerUbegrenset
    : beloep === 0
      ? T.medFullmaktTilBrevet
      : T.medFullmaktTil(kroner(beloep));
