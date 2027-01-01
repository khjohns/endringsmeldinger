import { haerdet, oppramset } from './format';
import type { Brevref } from '../lesing';
import { GRENSEN_FOR_VEDLEGG, brevref } from './felles';

/**
 * Skjemaet for TEs nye versjon av påberopelsen (BF-10).
 */
export const NYVERSJON = haerdet({
  tekst: 'Begrunnelse',
  /** Begrunnelsen kreves (oppdragsgiver 07.11, PR 1650). Knappen er aktiv (MM-U32). */
  manglerTekst: 'Skriv en begrunnelse for å gå videre.',
  vedlegg: 'Vedlegg',
  /** U-8 i BF-10: `tidligere` er brevene med en tidligere påberopelse som har vedlegg. */
  vedleggHjelp: (tidligere: Brevref[]) =>
    `${tidligere.length ? `Legg ved det som er nytt. De tidligere vedleggene står i ${oppramset(tidligere.map(brevref))}. ` : ''}Hver fil kan være opptil ${GRENSEN_FOR_VEDLEGG}.`,
  /**
   * Brevrelasjonene i brevkontrollen: rekkefølgen og henvisningen, ikke hva brevene sier i forhold
   * til hverandre, og uten eier på TEs eget brev (oppdragsgiver 07.11, PR 1650; språkfila).
   */
  forrigeBrev: 'Forrige brev',
  forrigeBrevet: (krav: Brevref) => `Påberopelsen i ${brevref(krav)}`,
  viserTilBrev: (svar: Brevref) => `Byggherrens svar i ${brevref(svar)}`,
  /** D-6 og 10d: svaret står, og det nye brevet avviker (KA-U52 punkt 5 og designdelen). */
  svaretStaar: (svar: Brevref) =>
    `Svaret i ${brevref(svar)} står som før. Det nye brevet avviker fra det.`,
  forkastTekst: 'Begrunnelsen og vedleggene i utkastet slettes. Det kan ikke gjøres om.',
  sendTekst: 'Send til byggherren',
  tilbakeTil: 'utkastet',
  kanIkkeLages: 'Brevet kan ikke lages ennå.',
  kvittering: 'Brevet er sendt til byggherren.',
});
