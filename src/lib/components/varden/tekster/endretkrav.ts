import { dager, kroner } from '#kjerne/frosset/tekst.ts';
import type { Endretpost } from '../oppdatertsvar';
import { formnavn } from './felles';
import { haerdet, samlet } from './format';

/** Det totalentreprenøren har endret i kravposten eller fristen (U-9 i BF-55). */
export const ENDRET_KRAV = haerdet(({ foer, naa }: Endretpost): string => {
  const siden = 'siden du begynte på svaret.';
  if (!foer)
    return `Totalentreprenøren har lagt til ${naa.form ? 'kravposten' : 'fristen'} ${siden}`;
  const tall = (n: number | null) => (naa.form ? kroner(n ?? 0) : samlet(dager(n ?? 0)));
  const endringen =
    foer.form !== naa.form
      ? `oppgjørsformen fra ${formnavn(foer.form)} til ${formnavn(naa.form)}`
      : `kravet fra ${tall(foer.tall)} til ${tall(naa.tall)}`;
  return `Totalentreprenøren har endret ${endringen} ${siden} Se over svaret.`;
});
