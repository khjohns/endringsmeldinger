import type { Subsidiaergrunn } from '#kjerne/regler/forhold.ts';
import type { Kravspor, MenerOmVarselet, Standpunkt, Svar } from '#kjerne/typer.ts';
import { forholdetVedVisning } from '#lib/kjernesak/kontekst.svelte.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { kjentKravvarsel } from '#lib/kjernesak/vederlagskrav.ts';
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

/** Varslene slik de sto da byggherren svarte, også etter et bytte (VS-U146 punkt 11–13). */
export function varselbrevVedSvaret(
  u: Utledning,
  svar: Svar,
  x: Extract<Standpunkt, { art: 'rettidighet' }>,
  alle: Brevet[]
) {
  if (x.mener === 'mangler') return null;
  if (x.hjemmel === '33.6.2') return brevMedElement(u, x.gjelder);
  const treff = (u.varsleneVedSvaret[svar.id] ?? []).filter(
    (v) =>
      v.hjemmel === x.hjemmel &&
      (v.post === null || v.post === x.gjelder) &&
      (!x.motVarslene || x.motVarslene.includes(v.varselId ?? v.varsel))
  );
  if (treff.length !== 1) return null;
  const v = treff[0]!;
  const kjent = kjentKravvarsel(u, v.varselId ?? v.varsel);
  const sted = kjent?.sted ?? u.elementer[v.varsel]?.hendelse;
  const b = alle.find((b) => b.id === sted);
  return b && v.sendt ? brevetMedDatoen(b, v.sendt, kjent?.punktnavn) : (b ?? null);
}
