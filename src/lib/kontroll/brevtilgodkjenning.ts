/**
 * Om brevet som sendes, har teksten som ble lagt fram til godkjenning (GFK-U40). Serveren avviser et
 * brev med en annen tekst, og siden for godkjenningen viser det før godkjenneren prøver.
 */
import type { ForhaandsvistBrev } from '../../../kjerne/kommandoer/kommando.ts';

/** Nummeret, hodet, underskriften og datoen er ikke med: de settes når brevet sendes. */
const teksten = (b: Partial<ForhaandsvistBrev>) => [
  b.brevtittel ?? null,
  b.deres_ref ?? null,
  b.brevtekst ?? null,
  b.ledetekster ?? null,
  b.inndeling ?? null,
];

/** JSON med feltene i fast rekkefølge. */
const fast = (verdi: unknown): string =>
  JSON.stringify(verdi, (_, v: unknown) =>
    typeof v === 'object' && v !== null && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v
  );

export const sammeTekst = (
  lagtFram: Partial<ForhaandsvistBrev>,
  naa: Partial<ForhaandsvistBrev>
): boolean => fast(teksten(lagtFram)) === fast(teksten(naa));
