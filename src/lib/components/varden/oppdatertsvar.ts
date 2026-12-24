/**
 * Byggherrens påbegynte svar når totalentreprenøren har sendt et nytt krav. «Hele» gjelder det
 * beløpet eller de dagene byggherren så, og «godtar» den oppgjørsformen, så valget må tas på nytt når
 * totalentreprenøren har endret dem (U-9 i BF-55).
 */

import type { Krav, Kravpost, Kravspor, Oppgjoersform } from '#kjerne/typer.ts';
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

/** En post i kravet slik den var da svaret ble påbegynt, og nå. */
export interface Endretpost {
  /** Betegnelsen på kravposten, `null` for den særskilte vederlagsjusteringen, eller ID-en til fristen. */
  post: string | null;
  /** `null` når posten er ny. */
  foer: Krevd | null;
  naa: Krevd;
}
/** Beløpet eller dagene totalentreprenøren krever, og oppgjørsformen for et beløp. */
export interface Krevd {
  tall: number | null;
  form: Oppgjoersform | null;
}

type Postene = Map<string | null, Krevd>;
const postene = {
  vederlag: (krav: Krav): Postene => {
    const s = innholdIVederlaget(krav).saerskilt.produktivitet;
    const krevd = (p: Pick<Kravpost, 'beloep' | 'oppgjoersform'>): Krevd => ({
      tall: p.beloep ?? null,
      form: p.oppgjoersform,
    });
    return new Map([
      ...kravposterI(krav).map((p) => [p.betegnelse, krevd(p)] as [string, Krevd]),
      ...(s ? [[null, krevd(s)] as [null, Krevd]] : []),
    ]);
  },
  frist: (krav: Krav): Postene =>
    new Map(innholdIFristen(krav).frister.map((f) => [f.id, { tall: f.dager, form: null }])),
};

/** Postene i `naa` som er nye, eller som har et annet beløp, andre dager eller en annen form enn i `foer`. */
function endringene(spor: Kravspor, foer: Krav | null, naa: Krav): Endretpost[] {
  const sto: Postene = foer ? postene[spor](foer) : new Map();
  return [...postene[spor](naa)].flatMap(([post, n]) => {
    const f = sto.get(post) ?? null;
    return f && f.tall === n.tall && f.form === n.form ? [] : [{ post, foer: f, naa: n }];
  });
}

/** Postene som er endret siden svaret ble påbegynt, til skjemaet. */
export const endretSidenSvaret = (
  u: Utledning,
  spor: Kravspor,
  v: Svargrunnlag,
  krav: Krav
): Endretpost[] => (v.kravetFoer ? endringene(spor, kravetMedId(u, spor, v.kravetFoer), krav) : []);

/**
 * Svaret følger kravet som gjelder nå. Valgene som gjelder det totalentreprenøren krevde, som «Hele»,
 * tas bort for en post som er endret. Det byggherren ellers har valgt og skrevet, står.
 */
function foelg(
  u: Utledning,
  spor: Kravspor,
  v: Svargrunnlag,
  krav: Krav | null,
  velgPaaNytt: (endret: Endretpost) => void
) {
  if (!krav || v.kravet === krav.id) return;
  if (v.kravet) {
    const foer = kravetMedId(u, spor, v.kravet);
    for (const endret of endringene(spor, foer, krav)) velgPaaNytt(endret);
    v.kravetFoer ??= v.kravet;
  }
  v.kravet = krav.id;
}

export const foelgVederlagskravet = (v: Svarvalg, u: Utledning, krav: Krav | null) =>
  foelg(u, 'vederlag', v, krav, ({ post, foer, naa }) => {
    const valg = post === null ? v.saerskilt : v.poster[post];
    if (valg?.beloep === 'hele') valg.beloep = null;
    if (valg?.form === 'godtar' && foer?.form !== naa.form) valg.form = null;
  });
export const foelgFristkravet = (v: Fristsvarvalg, u: Utledning, krav: Krav | null) =>
  foelg(u, 'frist', v, krav, ({ post }) => {
    const valg = post === null ? undefined : v.frister[post];
    if (valg?.dager === 'alle') valg.dager = null;
  });
