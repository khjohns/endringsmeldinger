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

type Svaret = { spor?: unknown; vurderinger?: { resultat?: unknown } };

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

function grunnlagetForVerdien(verdi: Verdi, resultat: unknown): string[] {
  const { forhold, deler, lag } = verdi;
  const medKrav = deler.some((d) => d.kilde === 'kravet');
  if (forhold?.art === 'avvist') {
    if (medKrav) return [T.ubesvarteMedInnsigelse];
    if (forhold.grunner.length > 1) return [T.innsigelseOgAvslag];
    return [forhold.grunner.includes('prekludert') ? T.innsigelseMotForholdet : T.avslaattForhold];
  }
  return [
    ...(forhold?.art === 'ubesvart' ? [T.ubesvartForhold] : []),
    ...(lag === 'subsidiaert'
      ? [resultat === 'avslaatt' ? T.avslaattMedSubsidiaert : T.subsidiaert]
      : []),
    ...(medKrav ? [T.ubesvarteTeller] : []),
  ];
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
  const resultat = forholdet(kommando);
  const grunnlag = grunnlagetForVerdien(verdi, resultat);
  if (verdi.beloep === null)
    return {
      overskrift: O.maaHa,
      stort: T.ubegrensetFullmakt,
      forklaringer: [
        ...(verdi.forhold ? grunnlag : []),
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
    // Dager uten hverdager gir ingen dagmulkt, men brevet godkjenner dem likevel (GFK-U24).
    const medDager = verdi.frister.some((f) => f.dager > 0);
    const avslag = !medDager && (resultat === undefined || resultat === 'avslaatt');
    return {
      overskrift: avslag ? O.tilAvslaget : O.tilBrevet,
      stort: null,
      forklaringer: [
        ...(medDager && verdi.forhold ? grunnlag : []),
        medDager ? T.dagerUtenDagmulkt(beloep) : T.ingenVerdi(beloep),
      ],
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
              : verdi.lag === 'subsidiaert' && verdi.forhold?.art !== 'avvist'
                ? T.beloepetSubsidiaert
                : T.beloepetByggherrenGodkjenner,
          beloep: kroner(d.beloep ?? 0),
        },
      ];
    return verdi.frister.map((f) => ({
      navn:
        verdi.frister.length > 1 ? [navn, fristnavn(f.fristId)].filter(Boolean).join(', ') : navn,
      under: f.hverdager
        ? T.dagmulkten(dager(f.dager), f.hverdager, kroner(f.sats ?? 0))
        : dager(f.dager),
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
