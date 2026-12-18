import { haerdet } from './format';
import type { Brevref } from '../lesing';
import { brevref } from './felles';

/**
 * Skjemaet for TEs nye versjon av påberopelsen (BF-10).
 */
export const NYVERSJON = haerdet({
  tekst: 'Begrunnelse',
  /** Begrunnelsen kreves (oppdragsgiver 07.11, PR 1650). Knappen er aktiv (MM-U32). */
  manglerTekst: 'Skriv en begrunnelse for å gå videre.',
  /**
   * Brevrelasjonene i brevkontrollen: rekkefølgen og henvisningen, ikke hva brevene sier i forhold
   * til hverandre, og uten eier på TEs eget brev (oppdragsgiver 07.11, PR 1650; språkfila).
   */
  forrigeBrev: 'Forrige brev',
  forrigeBrevet: (krav: Brevref) => `Påberopelsen i ${brevref(krav)}`,
  viserTilBrev: (svar: Brevref) => `Byggherrens svar i ${brevref(svar)}`,
  /** D-6 og 10d: en registrert enighet står (KA-U52 punkt 5). */
  enighet: (svar: Brevref) =>
    `Du godtok svaret i ${brevref(svar)}. Enigheten står, og det nye brevet avviker fra den.`,
  forkastTekst: 'Begrunnelsen du har skrevet i utkastet, slettes. Det kan ikke gjøres om.',
  sendTekst: 'Send til byggherren',
  tilbakeTil: 'utkastet',
  kanIkkeLages: 'Brevet kan ikke lages ennå.',
  kvittering: 'Brevet er sendt til byggherren.',
});
