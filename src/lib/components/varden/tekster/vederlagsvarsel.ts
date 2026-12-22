import type { Kravpostvarselhjemmel } from '#kjerne/typer.ts';
import type { Brevref } from '../lesing';
import { brevref } from './felles';
import { haerdet } from './format';
import { liten } from './fristkrav';
import { KRAVSKJEMA } from './kravskjema';

/**
 * Skjemaet for varslene i vederlaget (BF-37, prototypen `varsler-i-ett-brev.html`). Navnene
 * på varslene er `varselnavn` i kravskjemaet, og oppsummeringen viser ikke punktnummeret (U-9).
 */
export const VEDERLAGSVARSEL = haerdet({
  tittel: 'Varsel',
  tittelRegistrert: 'Registrer et varsel sendt på annen måte',
  // U-2, U-3: varslene i brevet.
  varslene: 'Varslene i brevet',
  radhjelp: 'Ett varsel per rad. Hvert varsel står som et eget avsnitt i brevet.',
  radhjelpRegistrert: 'Ett varsel per rad, slik dokumentet varslet dem.',
  hvaVarsler: 'Hva varsler du?',
  /** Et varsel sendt utenfor løsningen: dokumentet varslet, ikke brukeren nå (#3137). */
  hvaVarslet: 'Hva varslet dokumentet?',
  /** Beskrivelsen i varselet etter § 34.3.3 og § 34.4 (VS-U96 punkt 27, VS-U105). Ordene er design. */
  beskrivelse: {
    '34.3.3': {
      etikett: 'Hva gjelder justeringen?',
      hjelp:
        'Står i brevet. Skriv hvilke enhetspriser som skal justeres, og hvorfor. Lag ett varsel for hver grunn til justering, så du senere kan si hvilket varsel en kravpost gjelder.',
      hjelpRegistrert:
        'Skriv hvilke enhetspriser som skal justeres, og hvorfor. Lag ett varsel for hver grunn til justering, så du senere kan si hvilket varsel en kravpost gjelder.',
      oppgi: 'Oppgi hva justeringen gjelder',
      mangler: 'Mangler hva justeringen gjelder',
      ikkeOppgitt: 'Det er ikke oppgitt hva justeringen gjelder',
    },
    '34.4': {
      etikett: 'Arbeidet varselet gjelder',
      hjelp:
        'Står i brevet. Velg ett varsel per arbeid, så du senere kan si hvilket varsel en kravpost gjelder.',
      hjelpRegistrert:
        'Velg ett varsel per arbeid, så du senere kan si hvilket varsel en kravpost gjelder.',
      oppgi: 'Oppgi arbeidet varselet gjelder',
      mangler: 'Mangler arbeidet varselet gjelder',
      ikkeOppgitt: 'Arbeidet er ikke oppgitt',
    },
  } satisfies Record<Kravpostvarselhjemmel, Record<string, string>>,
  leggTil: 'Legg til et varsel',
  endre: KRAVSKJEMA.endre,
  ferdig: KRAVSKJEMA.ferdig,
  fjern: 'Fjern',
  endreRaden: (navn: string) => `Endre ${liten(navn)}`,
  fjernRaden: (navn: string) => `Fjern ${liten(navn)}`,
  gjelderHele: KRAVSKJEMA.gjelderHele,
  gjelderSaerskilt: 'Gjelder den særskilte vederlagsjusteringen',
  /** Et varsel som alt er gitt i saken (U-3, D-2). */
  gitt: (navn: string, b: Brevref | null, arbeid: string | undefined) =>
    `${navn} er gitt${b ? ` i ${brevref(b)}` : ''}${arbeid ? `: ${arbeid}` : ''}.`,
  ingenFlere: 'Saken kan ikke ha flere varsler etter disse bestemmelsene nå.',
  // U-5: hvordan varselet gis. Lenkene har samme ordlyd som i fristkravet (#3082).
  hvordan: 'Hvordan varsler du?',
  gisIBrevet: 'Varslene gis i dette brevet.',
  ingenBrevtekst:
    'Det lages ingen brevtekst for et registrert dokument. Dokumentet er det du meddelte.',
  // Panelet (U-9).
  panel: 'Varslene',
  tomt: 'Ingen varsler ennå.',
  ingenVarsler: 'Legg til minst ett varsel.',
  kanIkkeSendes: 'Varselet kan ikke sendes nå. Velg et annet varsel, eller registrer det.',
  kanIkkeRegistreres: 'Varselet kan ikke registreres nå. Velg et annet varsel.',
  registrer: 'Registrer varslene',
  registrert: 'Varslene er registrert.',
  forkastTekst: 'Det du har fylt ut i varselet, slettes. Det kan ikke gjøres om.',
  virkning: 'Hvert varsel står som et eget avsnitt i brevet. Kravet sender du senere.',
  // Tidslinja.
  sendes: 'Varslene sendes',
  oppgisIVarselet: 'Oppgis i varselet',
});
