/**
 * Byggherrens påbegynte svar når totalentreprenøren har sendt et nytt krav. «Hele» gjelder det
 * beløpet eller de dagene byggherren så, så valget må tas på nytt når de er endret (U-9 i BF-55).
 */

import type { Krav } from '#kjerne/typer.ts';
import { innholdIFristen } from '#kjerne/spor/frist/format.ts';
import { innholdIVederlaget, kravposterI } from '#kjerne/spor/vederlag/format.ts';
import type { Fristsvarvalg } from './fristsvar';
import type { Svarvalg } from './kommandoer';

/** Beløpet eller dagene i kravet svaret ble påbegynt til, og nå. */
export interface Endretkrav {
  /** Betegnelsen på kravposten, `null` for den særskilte vederlagsjusteringen, eller ID-en til fristen. */
  post: string | null;
  foer: number | null;
  naa: number | null;
}

const beloepene = (krav: Krav | null): Map<string | null, number | null> => {
  const s = krav && innholdIVederlaget(krav).saerskilt.produktivitet;
  return new Map<string | null, number | null>([
    ...(krav ? kravposterI(krav).map((p) => [p.betegnelse, p.beloep ?? null] as const) : []),
    ...(s ? [[null, s.beloep ?? null] as const] : []),
  ]);
};
const dagene = (krav: Krav | null): Map<string | null, number | null> =>
  new Map(krav ? innholdIFristen(krav).frister.map((f) => [f.id, f.dager]) : []);

/** Postene i `naa` som er nye eller har et annet beløp eller andre dager enn i `foer`. */
function endringene(foer: Map<string | null, number | null>, naa: typeof foer): Endretkrav[] {
  return [...naa].flatMap(([post, n]) => {
    const f = foer.get(post) ?? null;
    return foer.has(post) && f === n ? [] : [{ post, foer: f, naa: n }];
  });
}

export const endretIVederlaget = (foer: Krav | null, naa: Krav | null) =>
  endringene(beloepene(foer), beloepene(naa));
export const endretIFristen = (foer: Krav | null, naa: Krav | null) =>
  endringene(dagene(foer), dagene(naa));

/** Tar bort «Hele» for postene som er endret. Det byggherren ellers har valgt og skrevet, står. */
export function velgHelePaaNyttIVederlaget(v: Svarvalg, endret: readonly Endretkrav[]) {
  for (const { post } of endret) {
    const valg = post === null ? v.saerskilt : v.poster[post];
    if (valg?.beloep === 'hele') valg.beloep = null;
  }
}
export function velgHelePaaNyttIFristen(v: Fristsvarvalg, endret: readonly Endretkrav[]) {
  for (const { post } of endret) {
    const valg = post === null ? undefined : v.frister[post];
    if (valg?.dager === 'alle') valg.dager = null;
  }
}
