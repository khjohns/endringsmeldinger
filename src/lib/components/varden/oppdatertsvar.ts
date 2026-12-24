/**
 * Byggherrens påbegynte svar når totalentreprenøren har sendt et nytt krav. «Hele» gjelder det
 * beløpet eller de dagene byggherren så, så valget må tas på nytt når de er endret (U-9 i BF-55).
 */

import type { Krav, Kravspor } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { kravetMedId } from '#lib/kjernesak/eldrekrav.ts';
import { innholdIFristen } from '#kjerne/spor/frist/format.ts';
import { innholdIVederlaget, kravposterI } from '#kjerne/spor/vederlag/format.ts';
import type { Fristsvarvalg } from './fristsvar';
import type { Svarvalg } from './kommandoer';

/** Kravversjonen valgene i svaret gjelder. */
export interface Svargrunnlag {
  kravet?: string;
  /** Kravet svaret ble påbegynt til, når et annet er blitt gjeldende. */
  kravetFoer?: string;
}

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

const endringeneI = {
  vederlag: (foer: Krav | null, naa: Krav | null) => endringene(beloepene(foer), beloepene(naa)),
  frist: (foer: Krav | null, naa: Krav | null) => endringene(dagene(foer), dagene(naa)),
};

/** Postene som er endret siden svaret ble påbegynt, til skjemaet. */
export const endretSidenSvaret = (
  u: Utledning,
  spor: Kravspor,
  v: Svargrunnlag,
  krav: Krav
): Endretkrav[] =>
  v.kravetFoer ? endringeneI[spor](kravetMedId(u, spor, v.kravetFoer), krav) : [];

/**
 * Svaret følger kravet som gjelder nå. «Hele» for en post som er endret, tas bort. Det byggherren
 * ellers har valgt og skrevet, står.
 */
function foelg(
  u: Utledning,
  spor: Kravspor,
  v: Svargrunnlag,
  krav: Krav | null,
  velgPaaNytt: (post: string | null) => void
) {
  if (!krav || v.kravet === krav.id) return;
  if (v.kravet) {
    const foer = kravetMedId(u, spor, v.kravet);
    for (const { post } of endringeneI[spor](foer, krav)) velgPaaNytt(post);
    v.kravetFoer ??= v.kravet;
  }
  v.kravet = krav.id;
}

export const foelgVederlagskravet = (v: Svarvalg, u: Utledning, krav: Krav | null) =>
  foelg(u, 'vederlag', v, krav, (post) => {
    const valg = post === null ? v.saerskilt : v.poster[post];
    if (valg?.beloep === 'hele') valg.beloep = null;
  });
export const foelgFristkravet = (v: Fristsvarvalg, u: Utledning, krav: Krav | null) =>
  foelg(u, 'frist', v, krav, (post) => {
    const valg = post === null ? undefined : v.frister[post];
    if (valg?.dager === 'alle') valg.dager = null;
  });
