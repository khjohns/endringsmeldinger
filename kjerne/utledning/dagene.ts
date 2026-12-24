/**
 * Dagen et utsagn ble sendt, og datoen som gjelder etter rettingene (MM-U59).
 */

import { dagenSendt, dokumenterI, foerDagen } from '../format/leser.ts';
import { sisteKunnskapsdato } from '../spor/vederlag/utledning.ts';
import type { Krav } from '../typer.ts';
import { datoEtterRettingene, type SakenPaaDagen } from './rettingen.ts';
import type { Kunnskapsopplysning, Utledning } from './typer.ts';

/** TEs siste opplysning om kunnskapsdatoen i `opplysningene`, sendt til og med dagen `sendt`. */
export const kunnskapsdatoenSendtTil = (
  opplysningene: readonly Kunnskapsopplysning[],
  sendt: string | null,
  dagen: (o: Kunnskapsopplysning) => string | null
): Kunnskapsopplysning | null =>
  sisteKunnskapsdato({
    kunnskapsdatoer: opplysningene.filter((o) => !foerDagen(sendt, dagen(o))),
  });

/**
 * MM-U71 (U-8 i BF-48, VS-U86 punkt 15): TEs opplysning om kunnskapsdatoen et nytt svar i
 * vederlaget sendt dagen `p.dag` leses med, som `Svarberegning.kunnskapsdato`, eller `null`.
 */
export const kunnskapsdatoenPaaDagen = (p: SakenPaaDagen): Kunnskapsopplysning | null =>
  kunnskapsdatoenSendtTil(p.saken.kunnskapsdatoer, p.dag, (o) => datoenDetBleSendt(p.saken, o));

/**
 * Dagen kravet eller varselet ble sendt: datoen parten oppga for et registrert krav eller
 * varsel (OV-U80, OV-U5), ellers dagen dokumentet ble registrert i løsningen (VS-U8). `null`
 * når den oppgitte datoen ikke kan leses.
 */
export function datoenDetBleSendt(
  u: Pick<Utledning, 'journal'>,
  utsagn: Pick<Krav, 'id' | 'dokument'>
): string | null {
  for (const d of dokumenterI(u.journal)) {
    if (d.id === utsagn.dokument) return dagenSendt(utsagn, d);
  }
  throw new Error(`${utsagn.id} står ikke i et dokument i journalen.`);
}

/**
 * Kravene i rekkefølgen de ble sendt (`sendt`), og i rekkefølgen i journalen når de er sendt samme dag.
 * Et krav lagt til etter at kravene i sporet falt bort, kan være sendt før dem og står etter dem i
 * journalen (OV-U123 punkt 14 og 15).
 */
export function iRekkefoelgenSendt(
  journal: Utledning['journal'],
  krav: readonly Krav[],
  sendt: (k: Krav) => string | null
): Krav[] {
  return iRekkefoelgenIJournalen(journal, krav).sort((a, b) =>
    (sendt(a) ?? '').localeCompare(sendt(b) ?? '')
  );
}

/** Utsagnene i rekkefølgen dokumentene de står i, har i journalen. */
export function iRekkefoelgenIJournalen<U extends Pick<Krav, 'dokument'>>(
  journal: Utledning['journal'],
  utsagnene: readonly U[]
): U[] {
  const plass = new Map([...dokumenterI(journal)].map((d, i) => [d.id, i]));
  const i = (x: U) => plass.get(x.dokument) ?? 0;
  return [...utsagnene].sort((a, b) => i(a) - i(b));
}

/** Datoen som gjaldt for varselet eller kravet på dagen, etter rettingene sendt til og med den. */
export const datoenPaaDagen = (
  p: SakenPaaDagen<Pick<Utledning, 'journal' | 'rettinger'>>,
  utsagn: Pick<Krav, 'id' | 'dokument'>
): string | null => datoEtterRettingene(p.rettinger, utsagn.id, datoenDetBleSendt(p.saken, utsagn));

/**
 * Punkt 19 i samlevedtaket for retting av sendt brev (MM-U59): dagen som gjelder for kravet eller
 * varselet etter TEs rettinger, som premiss for nye svar og for det første varselet løsningen
 * kjenner (VS-U86). Uten en retting som har begynt å gjelde, er det `datoenDetBleSendt`.
 */
export const datoenSomGjelder = (
  u: Pick<Utledning, 'journal' | 'rettinger'>,
  utsagn: Pick<Krav, 'id' | 'dokument'>
): string | null => datoEtterRettingene(u.rettinger, utsagn.id, datoenDetBleSendt(u, utsagn));
