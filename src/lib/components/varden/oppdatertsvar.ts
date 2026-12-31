/**
 * Byggherrens påbegynte svar når totalentreprenøren har sendt et nytt krav. «Hele» gjelder det
 * beløpet eller de dagene byggherren så, og «godtar» den oppgjørsformen, så valget må tas på nytt når
 * totalentreprenøren har endret dem (U-9 i BF-55).
 */

import type { Krav, Kravspor, Oppgjoersform } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { kravetMedId } from '#lib/kjernesak/kravene.ts';
import { fristpostene, type Fristsvarvalg } from './fristsvar';
import { vederlagspostene, type Svarvalg } from './kommandoer';

/** Kravversjonen valgene i svaret gjelder. */
export interface Svargrunnlag {
  kravet?: string;
  /** Kravet svaret ble påbegynt til, når et annet er blitt gjeldende. */
  kravetFoer?: string;
}

/** En post i kravet slik den var da svaret ble påbegynt, og nå. */
export interface Endretpost {
  /** Betegnelsen på kravposten, eller ID-en til fristen. */
  post: string;
  /** `null` når posten er ny. */
  foer: Krevd | null;
  naa: Krevd;
}
/** Beløpet eller dagene totalentreprenøren krever, og oppgjørsformen for et beløp. */
export interface Krevd {
  tall: number | null;
  form: Oppgjoersform | 'justerte_enhetspriser' | null;
}

export type Postene = Map<string, Krevd>;
const postene = { vederlag: vederlagspostene, frist: fristpostene };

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
 * Svaret følger kravet det gjelder nå. Valgene som gjelder det totalentreprenøren krevde, som «Hele»,
 * tas bort for en post som er endret. Det byggherren ellers har valgt og skrevet, står.
 */
function foelg(
  u: Utledning,
  spor: Kravspor,
  v: Svargrunnlag,
  velgPaaNytt: (endret: Endretpost) => void
) {
  const krav = u.spor[spor].gjeldendeKrav;
  if (!krav || v.kravet === krav.id) return;
  if (v.kravet) {
    const foer = kravetMedId(u, spor, v.kravet);
    for (const endret of endringene(spor, foer, krav)) velgPaaNytt(endret);
    v.kravetFoer ??= v.kravet;
  }
  v.kravet = krav.id;
}

export const foelgVederlagskravet = (v: Svarvalg, u: Utledning) =>
  foelg(u, 'vederlag', v, ({ post, foer, naa }) => {
    const valg = v.poster[post];
    if (!valg) return;
    if (valg.beloep === 'hele') valg.beloep = null;
    // En form byggherren mente, er ikke lenger et avslag når totalentreprenøren krever den.
    if (
      foer?.form !== naa.form &&
      (valg.form === 'godtar' || valg.form === 'avslaar' || valg.form === naa.form)
    )
      valg.form = null;
  });
export const foelgFristkravet = (v: Fristsvarvalg, u: Utledning) =>
  foelg(u, 'frist', v, ({ post }) => {
    const valg = v.frister[post];
    if (valg?.dager === 'alle') valg.dager = null;
  });
