/**
 * Summen av et innhold som JSON, uavhengig av rekkefølgen på nøklene. Oppdragene
 * (`levering.ts`) og kommandoene (`kommandosum`) regnes begge herfra. Modulen har ingen
 * avhengigheter, så kommandolaget ikke trekker inn PDF-stakken (#805).
 */

import { createHash, timingSafeEqual } from 'node:crypto';

/** JSON med nøklene sortert, så summen kan regnes på nytt av det basen gir tilbake. */
export function kanonisk(verdi: unknown): string {
  if (Array.isArray(verdi))
    return `[${verdi.map((v) => (v === undefined ? 'null' : kanonisk(v))).join(',')}]`;
  if (verdi !== null && typeof verdi === 'object')
    return `{${Object.keys(verdi)
      .sort()
      .filter((k) => (verdi as Record<string, unknown>)[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${kanonisk((verdi as Record<string, unknown>)[k])}`)
      .join(',')}}`;
  return JSON.stringify(verdi);
}

/** sha256 i heksadesimal av bytene, eller av teksten som UTF-8. */
export const sha256 = (innhold: string | Uint8Array): string =>
  createHash('sha256').update(innhold).digest('hex');

export const sjekksum = (innhold: unknown): string => sha256(kanonisk(innhold));

const bytesum = (tekst: string) => createHash('sha256').update(tekst, 'utf8').digest();

/**
 * Om tekstene er like, i konstant tid: like summer har lik lengde, så sammenligningen tar
 * like lang tid uansett hva som er sendt.
 */
export const likeIKonstantTid = (mottatt: string, forventet: string): boolean =>
  timingSafeEqual(bytesum(mottatt), bytesum(forventet));
