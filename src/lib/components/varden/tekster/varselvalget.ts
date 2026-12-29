import type { ValgbartVarsel } from '#kjerne/utledning/visning.ts';
import type { OppgittDatofelt } from '#kjerne/typer.ts';
import type { Brevref } from '../lesing';
import { KRAVET, VARSELNAVN, brevrefMedDatoenStor } from './felles';
import { dato, haerdet } from './format';
import { DATOEN } from './korrigering';

/** Varselet etter punkt 32.2 påberopelsen bygger på (VS-U146 punkt 9, 10 og 17). */
export const VARSELVALGET = haerdet({
  // Den første påberopelsen i en ny sak.
  tittel: 'Varsel om irregulær endring',
  iDetteBrevet: 'Gis i dette brevet.',
  gittFoer: 'Varselet er gitt før',
  gittFoerHjelp: 'Varselet står i et dokument du legger ved.',
  angre: 'Varselet gis i dette brevet',
  // VS-U167: forholdet krever ikke et varsel etter punkt 32.2, men totalentreprenøren kan vise til et.
  valgfritt: 'Valgfritt for dette forholdet.',
  visTil: 'Vis til et varsel',
  angreValgfritt: 'Ikke vis til et varsel',
  linje: (d: string) => (d ? `Varslet ${dato(d)}` : 'Varselet er gitt før'),
  tidslinje: 'Varslet',
  tidslinjeKilde: 'Dokumentet du legger ved',
  // Valget i en sak som finnes.
  spoersmaal: 'Hvilke varsler bygger påberopelsen på?',
  mangler: 'Velg varselet påberopelsen bygger på.',
  navn: (v: Pick<ValgbartVarsel, 'art' | 'hjemmel' | 'spor'>) =>
    v.art === 'krav'
      ? v.spor === 'forhold' || v.spor === null
        ? 'Påberopelsen'
        : `Kravet om ${KRAVET[v.spor]}`
      : v.hjemmel
        ? VARSELNAVN[v.hjemmel]
        : 'Varsel',
  sted: (
    b: Brevref,
    v: Pick<ValgbartVarsel, 'dato' | 'gjelder'>,
    punkt: string | null = null
  ): string[] => [
    brevrefMedDatoenStor(b, v.dato) + (punkt ? `, ${punkt}` : ''),
    ...(v.gjelder ? [v.gjelder] : []),
  ],
  detteBrevet: 'Dette brevet',
  detteBrevetHjelp: 'Velg det når du varsler om noe nytt.',
  // Datoen når kategorien kan ha begge.
  byttDato: {
    klar_over_forholdet: 'Totalentreprenøren har ikke mottatt et pålegg',
    paalegg_mottatt: 'Totalentreprenøren har mottatt et pålegg',
  } satisfies Record<OppgittDatofelt, string>,
  kontrollerDatoene: (varslet: string, oppgitt: { felt: OppgittDatofelt; dato: string }) =>
    `Kontroller datoene. Varselet ble sendt ${dato(varslet)}, før ${DATOEN[oppgitt.felt]} ${dato(oppgitt.dato)}. Brevet kan sendes likevel.`,
});
