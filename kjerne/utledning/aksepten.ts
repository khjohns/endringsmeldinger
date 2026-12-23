/**
 * Om en aksept kan leses (`kontrollerAksepter`), og om den strider mot journalen før den
 * (`akseptenStrider`, GR-U8, GR-U9).
 */

import { dokumenterI } from '../format/leser.ts';
import type { Svar } from '../typer.ts';
import { frafaller } from '../spor/forhold/utledning.ts';
import type { Bakover, Enighet, Sporutledning, Ugyldig, Utledning, Utsagn } from './typer.ts';

/** Enigheten om svaret `svar`, også når det ikke er det gjeldende (OV-U110), eller `null`. */
export const enighetenOm = (
  { enighet, enigheterOmEldreSvar }: Pick<Sporutledning, 'enighet' | 'enigheterOmEldreSvar'>,
  svar: Pick<Svar, 'id'>
): Enighet | null =>
  [enighet, ...enigheterOmEldreSvar].find((e) => e?.grunnlag.svar === svar.id) ?? null;

/**
 * Hvorfor en aksept av svaret strider mot journalen, eller `null`. Tilbudet av en aksept lagt
 * til leser det samme (`tilbudteLagtTil`, D-9 i BF-49).
 */
export function akseptenStrider(
  svaret: Svar | undefined,
  gjelder: string | null,
  u: Utledning,
  utenVirkning: (id: string | null) => boolean
): string | null {
  const sporet = svaret?.spor;
  if (sporet && u.spor[sporet].trukket)
    return 'en aksept av et svar i et spor etter at kravet er trukket (MM-U43, GR-U5)';
  // GR-U9 også for et frafall i et svar som ikke lenger er gjeldende (#2022 punkt 3).
  if (svaret?.spor === 'forhold' && frafaller(svaret)) return 'en aksept av et frafall (GR-U9)';
  if (sporet && u.spor[sporet].enighet && u.spor[sporet].gjeldendeSvar?.id === gjelder)
    return 'en aksept av et svar med registrert enighet (GR-U8)';
  // GR-U8 for et svar som ikke lenger er gjeldende: en aksept lagt til med datoen den ble sendt,
  // kan gjelde et eldre svar (OV-U98), og leseren godtar ingen av disse (`kontrollerAksepter`).
  if (svaret?.beslutningsgrunnlag.sammenfall)
    return 'en aksept av et svar partene er enige om ved sammenfall (GR-U8)';
  if (
    sporet &&
    [...dokumenterI(u.journal)].some((d) =>
      d.utsagn.some((a) => a.art === 'aksept' && a.gjelder === gjelder && !utenVirkning(a.id))
    )
  )
    return 'en aksept av et svar totalentreprenøren alt har godtatt (GR-U8)';
  return null;
}

export function kontrollerAksepter(
  aksepter: readonly Utsagn<'aksept'>[],
  alleSvar: Map<string, Svar>,
  bakover: Bakover,
  ugyldig: Ugyldig
): void {
  for (const a of aksepter) {
    if (!alleSvar.has(a.gjelder) || !bakover(a.id, a.gjelder))
      ugyldig(a.id, 'aksepten viser til et svar som ikke står før den');
    // GR-U8: et svar som godkjenner hele kravet, kan ikke godtas, og to aksepter av samme
    // svar er tvetydige.
    else if (alleSvar.get(a.gjelder)!.beslutningsgrunnlag.sammenfall)
      ugyldig(a.id, 'aksepten gjelder et svar partene alt er enige om ved sammenfall');
    else if (aksepter.filter((x) => x.gjelder === a.gjelder).length > 1)
      ugyldig(a.id, 'svaret er godtatt to ganger');
  }
}
