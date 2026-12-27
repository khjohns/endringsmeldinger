import { skillet } from './ordlyd.ts';

/** Det korte brevet om varselet påberopelsen bygger på (VS-U146 punkt 11). */
export const VARSELENDRINGENES_ORDLYD = {
  /** `fra` er brevet eller dokumentet før byttet, eller `null` når påberopelsen selv var varselet. */
  bytte: (til: readonly string[], paaberopelsen: string, fra: string | null) =>
    `Totalentreprenøren viser nå til ${til.map((sted, i) => `${skillet(i, til.length)}${sted}`).join('')} som varsel etter punkt 32.2 for påberopelsen i ${paaberopelsen}. Tidligere ${fra === null ? 'var påberopelsen selv varselet' : `viste totalentreprenøren til ${fra}`}.`,
  retting: (varselet: string, dato: string, brevet: string, tidligere: string) =>
    `Totalentreprenøren oppgir nå at varselet etter punkt 32.2 i ${varselet} ble sendt ${dato}. I ${brevet} oppga totalentreprenøren ${tidligere}.`,
};
