/**
 * Tekstene i et utkast som ikke kan sendes lenger, så parten kan kopiere dem (svaret 24.12 i #3344).
 */
import { USENDT } from './tekster';

export interface Usendttekst {
  navn: string;
  tekst: string;
}

const NAVN: Record<string, string | undefined> = {
  tittel: USENDT.felt.tittel,
  tekst: USENDT.felt.tekst,
  hvaGjelder: USENDT.felt.hvaGjelder,
  beskrivelse: USENDT.felt.beskrivelse,
  pns: USENDT.felt.pns,
  begrunnelse: USENDT.felt.begrunnelse,
  begrunnelser: USENDT.felt.begrunnelse,
  grunnB: USENDT.felt.begrunnelse,
  forklaring: USENDT.felt.forklaring,
  forbehold: USENDT.felt.forbehold,
  arbeid: USENDT.felt.arbeid,
  endringsordre: USENDT.felt.endringsordre,
  identifikasjon: USENDT.felt.dokument,
};

/** Fritekstene i valgene til et skjema, i rekkefølgen de står. */
export function tekstene(valg: unknown, navn: string | null = null): Usendttekst[] {
  if (typeof valg === 'string') return navn && valg.trim() ? [{ navn, tekst: valg.trim() }] : [];
  if (typeof valg !== 'object' || valg === null) return [];
  return Object.entries(valg).flatMap(([felt, v]) => {
    // Forholdet er valgt i en liste, med tekster parten ikke har skrevet.
    if (felt === 'forhold' && typeof v === 'object') return [];
    // Postene slik de sto i brevet, står også i utkastet.
    if (felt === 'iBrevet') return [];
    if (felt === 'frister' && Array.isArray(v))
      return v.flatMap((f: { nummer?: string; navn?: string } | null) =>
        tekstene([f?.nummer, f?.navn].filter(Boolean).join(' '), USENDT.felt.frist)
      );
    // Begrunnelsene i et svar er en tekst per punkt.
    return tekstene(v, NAVN[felt] ?? navn);
  });
}
