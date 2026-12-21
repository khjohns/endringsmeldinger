/**
 * Henvisningsraden (#2998, punkt 2 i anbefalingen 12.12 i #1423): en handling i én sak skriver
 * den i journalen til saken den rammer, i samme transaksjon. Raden er ikke et brev og ikke et
 * utsagn fra parten. Aktøren, siden og teamet er de som gjorde handlingen, og tidspunktet er
 * basens klokke for skrivingen av raden.
 */

import type { Henvisning, Journalrad, Part } from '../typer.ts';
import type { Kjerne } from '../versjon.ts';
import { lesJournal } from '../format/leser.ts';

export interface Henvisningskontekst {
  /** Saken raden står i, og den rammer. */
  sakId: string;
  /** Versjonen saken har før raden. */
  versjon: number;
  eventId: string;
  tidspunkt: Date;
  aktoerId: string;
  part: Part;
  teamId: string | null;
}

export class Henvisningsfeil extends Error {}

/**
 * Raden for henvisningen, lest tilbake med kjernens leser før den gis ut, så kjernen aldri
 * skriver en henvisning den ikke forstår.
 *
 * @throws Henvisningsfeil
 */
export function henvisningsrad(k: Henvisningskontekst, h: Henvisning, kjerne: Kjerne): Journalrad {
  const rad: Journalrad = {
    event_id: k.eventId,
    sak_id: k.sakId,
    event_type: 'henvisning_fra_sak',
    versjon: k.versjon + 1,
    tidsstempel: k.tidspunkt.toISOString(),
    aktor_id: k.aktoerId,
    aktor_rolle: k.part,
    aktor_team_id: k.teamId,
    refererer_til_event_id: null,
    format: kjerne.format,
    data: {
      art: h.art,
      fra_sak: h.fraSak,
      fra_hendelse: h.fraHendelse,
      ...(h.utsagn ? { utsagn: h.utsagn } : {}),
    },
  };
  const [lest] = lesJournal([rad], kjerne.leserformat);
  if (lest.art !== 'henvisning')
    throw new Henvisningsfeil(
      `Kjernen forstår ikke henvisningen den selv skriver: ${lest.art === 'ukjent' ? lest.grunn : lest.art}`
    );
  return rad;
}
