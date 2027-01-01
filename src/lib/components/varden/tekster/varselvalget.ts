import type { ValgbartVarsel } from '#kjerne/utledning/visning.ts';
import type { Kravvarselhjemmel, OppgittDatofelt } from '#kjerne/typer.ts';
import type { Brevref } from '../lesing';
import { KRAVET, VARSELNAVN, brevrefMedDatoenStor, brevrefStor } from './felles';
import { dato, haerdet, oppramset } from './format';
import { DATOEN } from './korrigering';

const DET_VARSLEDE: Record<Kravvarselhjemmel, string> = {
  '33.4': 'fristforlengelsen',
  '34.1.2': 'vederlagsjusteringen',
  '34.1.3': 'den særskilte vederlagsjusteringen',
  '34.3.3': 'justeringen av enhetsprisene',
  '34.4': 'regningsarbeidet',
};

/** Spørsmålet om varslene et krav viser til. `poster` er kravpostene det gjelder. */
export const hvorVarslet = (hjemmel: Kravvarselhjemmel, poster: string[] = []) =>
  `Hvor er ${DET_VARSLEDE[hjemmel]}${poster.length ? ` for ${oppramset(poster)}` : ''} varslet?`;

/** Feilmeldingen i vederlagskravet. Det kan mangle flere varsler, så den sier hvilket. */
export const velgHvorVarslet = (hjemmel: Kravvarselhjemmel) =>
  `Velg hvor ${DET_VARSLEDE[hjemmel]} er varslet.`;

/** Som `hvorVarslet`, når kravet alt viser til et varsel. */
export const hvorOgsaaVarslet = (hjemmel: Kravvarselhjemmel) =>
  `Hvor er ${DET_VARSLEDE[hjemmel]} også varslet?`;

const navnet = (v: Pick<ValgbartVarsel, 'art' | 'hjemmel' | 'spor'>) =>
  v.art === 'krav'
    ? v.spor === 'forhold' || v.spor === null
      ? 'Påberopelse'
      : `Krav om ${KRAVET[v.spor]}`
    : v.hjemmel
      ? VARSELNAVN[v.hjemmel]
      : 'Varsel';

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
  spoersmaal: (underkategori: string | null) =>
    `Hvor er ${underkategori === 'irregulaer_endring' ? 'den irregulære endringen' : 'forholdet'} varslet?`,
  flere: (antall: number) => (antall > 1 ? 'Du kan velge flere.' : undefined),
  mangler: 'Velg hvor det er varslet.',
  laast: 'Varselet følger med i kravet og kan ikke velges bort.',
  /** Et varsel i lista. Stedet står først, så to varsler med samme navn kan skilles. */
  valget: (
    b: Brevref,
    v: Pick<ValgbartVarsel, 'art' | 'hjemmel' | 'spor' | 'dato' | 'gjelder'>,
    punkt: string | null = null
  ): { tekst: string; forklaring: string[] } => {
    const gjelder = v.gjelder ? [v.gjelder] : [];
    return b.nummer !== null
      ? {
          tekst: `${brevrefStor(b)}: ${navnet(v)}`,
          forklaring: [`Sendt ${dato(v.dato)}`, ...gjelder],
        }
      : {
          tekst: brevrefMedDatoenStor(b, v.dato) + (punkt ? `, ${punkt}` : ''),
          forklaring: [navnet(v), ...gjelder],
        };
  },
  detteBrevet: 'Dette brevet',
  detteBrevetHjelp: 'Velg dette hvis du varsler nå.',
  // Datoen når kategorien kan ha begge.
  byttDato: {
    klar_over_forholdet: 'Totalentreprenøren har ikke mottatt et pålegg',
    paalegg_mottatt: 'Totalentreprenøren har mottatt et pålegg',
  } satisfies Record<OppgittDatofelt, string>,
  kontrollerDatoene: (varslet: string, oppgitt: { felt: OppgittDatofelt; dato: string }) =>
    `Kontroller datoene. Varselet ble sendt ${dato(varslet)}, før ${DATOEN[oppgitt.felt]} ${dato(oppgitt.dato)}. Brevet kan sendes likevel.`,
});
