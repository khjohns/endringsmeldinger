import { KRAVET } from './felles';
import { haerdet } from './format';

type Kravspor = 'vederlag' | 'frist';

/** Et spor uten varsel eller krav fra totalentreprenøren (OV-U125, U-1–U-3 i BF-51). */
export const TOMT_SPOR = haerdet({
  /** U-2: linja under betegnelsen på siden for sporet. */
  linje: (spor: Kravspor) =>
    `Totalentreprenøren har ikke sendt eller lagt til et varsel eller krav om ${KRAVET[spor]} i saken.`,
  /** U-1: det første kravet som hovedvalg. */
  sendKrav: (spor: Kravspor) => `Send krav om ${KRAVET[spor]}`,
});
