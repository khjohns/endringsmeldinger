/** Dagen et krav, et svar eller et varsel ble sendt. */

import { dokumenterI, registrertDato } from '../format/leser.ts';
import type { Dokument, Krav } from '../typer.ts';
import type { Utledning } from './typer.ts';

/** Dagen brevet elementet står i, ble sendt fra løsningen (VS-U8). */
export function datoenDetBleSendt(
  u: Pick<Utledning, 'journal'>,
  utsagn: Pick<Krav, 'id' | 'dokument'>
): string {
  return sendtIBrevene(dokumenterI(u.journal), utsagn);
}

export function sendtIBrevene(
  brevene: Iterable<Dokument>,
  utsagn: Pick<Krav, 'id' | 'dokument'>
): string {
  for (const d of brevene) if (d.id === utsagn.dokument) return registrertDato(d);
  throw new Error(`${utsagn.id} står ikke i et brev i journalen.`);
}
