/**
 * Om en aksept kan leses (`kontrollerAksepter`), og om den strider mot journalen før den
 * (`akseptenStrider`, GR-U8, GR-U9).
 */

import { dokumenterI } from '../format/leser.ts';
import { erKravspor, type Svar } from '../typer.ts';
import { frafaller } from '../spor/forhold/utledning.ts';
import type { Bakover, Enighet, Sporutledning, Ugyldig, Utledning, Utsagn } from './typer.ts';

/** Enigheten om svaret `svar`, også når det ikke er det gjeldende (OV-U110), eller `null`. */
export const enighetenOm = (
  { enighet, enigheterOmEldreSvar }: Pick<Sporutledning, 'enighet' | 'enigheterOmEldreSvar'>,
  svar: Pick<Svar, 'id'>
): Enighet | null =>
  [enighet, ...enigheterOmEldreSvar].find((e) => e?.grunnlag.svar === svar.id) ?? null;

/** VS-U146 punkt 12: tidligere godtakelse av et svar på samme krav. */
export function harGodtattSvarPaaKravet(
  u: Utledning,
  spor: Svar['spor'],
  gjelder: string
): boolean {
  if (!erKravspor(spor)) return false;
  const svarene = new Set(
    u.spor[spor].svar.filter((svar) => svar.gjelder === gjelder).map((svar) => svar.id)
  );
  return [...dokumenterI(u.journal)].some((d) =>
    d.utsagn.some((a) => a.art === 'aksept' && svarene.has(a.gjelder))
  );
}

/**
 * Hvorfor en aksept av svaret strider mot journalen, eller `null`.
 */
export function akseptenStrider(
  svaret: Svar | undefined,
  gjelder: string,
  u: Utledning
): string | null {
  const sporet = svaret?.spor;
  if (svaret && u.bortfall[svaret.gjelder])
    return 'en aksept av et svar på et krav etter at det er falt bort (OV-U144)';
  // GR-U9 også for et frafall i et svar som ikke lenger er gjeldende (#2022 punkt 3).
  if (svaret && erKravspor(svaret.spor) && u.spor[svaret.spor].gjeldendeSvar?.id !== gjelder)
    return 'en aksept av et eldre svar (VS-U146 punkt 12)';
  if (svaret?.spor === 'forhold' && frafaller(svaret)) return 'en aksept av et frafall (GR-U9)';
  if (sporet && u.spor[sporet].enighet && u.spor[sporet].gjeldendeSvar?.id === gjelder)
    return 'en aksept av et svar med registrert enighet (GR-U8)';
  if (svaret?.beslutningsgrunnlag.sammenfall)
    return 'en aksept av et svar partene er enige om ved sammenfall (GR-U8)';
  if (
    sporet &&
    [...dokumenterI(u.journal)].some((d) =>
      d.utsagn.some((a) => a.art === 'aksept' && a.gjelder === gjelder)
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
