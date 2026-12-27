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
  // U-2, U-3: varslene i brevet.
  varslene: 'Varslene i brevet',
  radhjelp: 'Ett varsel per rad. Hvert varsel står som et eget avsnitt i brevet.',
  hvaVarsler: 'Hva varsler du?',
  /** Beskrivelsen i varselet etter § 34.3.3 og § 34.4 (VS-U96 punkt 27, VS-U105). Ordene er design. */
  beskrivelse: {
    '34.3.3': {
      etikett: 'Hva gjelder justeringen?',
      hjelp:
        'Står i brevet. Skriv hvilke enhetspriser som skal justeres, og hvorfor. Lag ett varsel for hver grunn til justering, så du senere kan si hvilket varsel en kravpost gjelder.',
      oppgi: 'Oppgi hva justeringen gjelder',
      mangler: 'Mangler hva justeringen gjelder',
    },
    '34.4': {
      etikett: 'Arbeidet varselet gjelder',
      hjelp:
        'Står i brevet. Velg ett varsel per arbeid, så du senere kan si hvilket varsel en kravpost gjelder.',
      oppgi: 'Oppgi arbeidet varselet gjelder',
      mangler: 'Mangler arbeidet varselet gjelder',
    },
  } satisfies Record<Kravpostvarselhjemmel, Record<string, string>>,
  /** Varselet etter § 34.1.3 gjelder én type utgifter (VS-U146 punkt 8). */
  utgifter: {
    spoersmaal: 'Hvilke utgifter gjelder varselet?',
    produktivitet: 'Nedsatt produktivitet eller forstyrrelser på annet arbeid',
    rigg_og_drift: 'Rigg, drift og kapitalytelser',
    etikett: 'Hva gjelder utgiftene?',
    hjelp:
      'Står i brevet. Lag ett varsel for hver type utgifter, så du senere kan si hvilket varsel en kravpost gjelder.',
    velg: 'Velg hvilke utgifter varselet gjelder.',
    mangler: 'Mangler hva utgiftene gjelder',
  },
  leggTil: 'Legg til et varsel',
  endre: KRAVSKJEMA.endre,
  ferdig: KRAVSKJEMA.ferdig,
  fjern: 'Fjern',
  endreRaden: (navn: string) => `Endre ${liten(navn)}`,
  fjernRaden: (navn: string) => `Fjern ${liten(navn)}`,
  gjelderHele: KRAVSKJEMA.gjelderHele,
  /** Et varsel som alt er gitt i saken (U-3, D-2). */
  gitt: (navn: string, b: Brevref | null, arbeid: string | undefined) =>
    `${navn} er gitt${b ? ` i ${brevref(b)}` : ''}${arbeid ? `: ${arbeid}` : ''}.`,
  ingenFlere: 'Saken kan ikke ha flere varsler etter disse bestemmelsene nå.',
  // Panelet (U-9).
  panel: 'Varslene',
  tomt: 'Ingen varsler ennå.',
  ingenVarsler: 'Legg til minst ett varsel.',
  kanIkkeSendes:
    'Varselet kan ikke sendes nå. Velg et annet varsel, eller legg det til som dokument.',
  forkastTekst: 'Det du har fylt ut i varselet, slettes. Det kan ikke gjøres om.',
  virkning: 'Hvert varsel står som et eget avsnitt i brevet. Kravet sender du senere.',
  // Tidslinja.
  sendes: 'Varslene sendes',
  oppgisIVarselet: 'Oppgis i varselet',
});
