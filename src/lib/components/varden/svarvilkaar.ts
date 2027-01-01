import type { Subsidiaergrunn } from '#kjerne/regler/forhold.ts';
import type { Kravspor, MenerOmVarselet, Standpunkt } from '#kjerne/typer.ts';
import type { TidligereSvar } from '#kjerne/utledning/visning.ts';
import { forholdetVedVisning } from '#lib/kjernesak/kontekst.svelte.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { punktnavnIDokument } from '#kjerne/innganger/varselvalget.ts';
import { brevMedElement, brevetMedDatoen, type Brevet, type Brevref } from './lesing';

/**
 * En innsigelse et standpunkt bygger på. `gjelder` er kravposten et varsel etter § 34.3.3 eller
 * beregningsregelen gjelder, og innsigelsen rammer bare standpunktene til den (OV-U117).
 */
export type Innsigelsen =
  | { art: 'grunn'; grunn: Subsidiaergrunn; brev: Brevet }
  | { art: 'varsel'; hjemmel: string; gjelder?: string; mener?: MenerOmVarselet }
  | { art: 'beregningsregel'; gjelder: string }
  /** Avslaget på at enhetsprisene justeres (VS-U158, VS-U160). */
  | { art: 'justering'; gjelder: string }
  | { art: 'spesifisering' }
  | { art: 'hindring' };

export interface Standpunktliste {
  /** Grunnene fra svaret på forholdet (OV-U33), med brevet de står i. */
  grunner: { grunn: Subsidiaergrunn; brev: Brevet }[];
  /** Standpunktene, med brevet en påberopelse gjelder. */
  standpunkter: { standpunkt: Standpunkt; brev: Brevref | null; vilkaar?: Vilkaaret }[];
}

export interface Vilkaaret {
  vilkaar: Innsigelsen[];
  heller: boolean;
}

/** GR-U34 punkt 12–14. Det senere svaret på forholdet står ved tallene, uten å endre brevet. */
export function forholdetIKortet(u: Utledning, spor: Kravspor, alle: Brevet[]) {
  const forhold = forholdetVedVisning(u, spor);
  const brev = alle.find((b) => b.id === forhold?.forholdsbrev) ?? null;
  const vilkaar: Innsigelsen[] =
    brev && forhold?.betingelse === 'avvist'
      ? forhold.grunner.map((grunn) => ({ art: 'grunn', grunn, brev }))
      : [];
  return { brev, vilkaar, betingelse: forhold?.betingelse };
}

/** Varslene slik de sto da byggherren svarte, også etter et bytte eller en retting (MM-U50). */
export function varselbrevVedSvaret(u: Utledning, svar: TidligereSvar | undefined, alle: Brevet[]) {
  if (!svar || svar.standpunkt.art !== 'rettidighet') return null;
  const x = svar.standpunkt;
  if (x.mener === 'mangler') return null;
  // Punkt 33.6.2 viser til totalentreprenørens svar, ikke forespørselen.
  if (x.hjemmel === '33.6.2') return brevMedElement(u, x.gjelder);
  const treff = svar.varsler;
  if (treff.length !== 1) return null;
  const v = treff[0]!;
  const b = alle.find((b) => b.id === v.dokument);
  if (!b || !v.sendt) return b ?? null;
  const punktnavn =
    v.kilde === 'dokument' && v.dokument && v.element
      ? punktnavnIDokument(u, v.dokument, v.element)
      : null;
  return brevetMedDatoen(b, v.sendt, punktnavn);
}
