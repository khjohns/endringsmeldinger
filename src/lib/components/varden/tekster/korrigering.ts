import { stor } from '#kjerne/frosset/brevdeler.ts';
import type { Brevref } from '../lesing';
import { brevref, brevrefMedDatoen } from './felles';
import { dato, haerdet } from './format';

/** Skjemaet for korrigeringen av datoen (BF-02A, skissen `korrigering-av-datoen.html`). */
const DATOEN: Record<'paalegg_mottatt' | 'klar_over_forholdet', string> = {
  paalegg_mottatt: 'pålegget ble mottatt',
  klar_over_forholdet: 'totalentreprenøren ble klar over forholdet',
};

export const KORRIGERING = haerdet({
  tittel: (hva: keyof typeof DATOEN) => `Korriger datoen ${DATOEN[hva]}`,
  duKorrigerer: 'Du korrigerer',
  opplysningen: (o: { hva: keyof typeof DATOEN; dato: string }) =>
    `${dato(o.dato)}, oppgitt som datoen ${DATOEN[o.hva]}`,
  oppgittI: 'Oppgitt i',
  brevet: (b: Brevref) => stor(brevrefMedDatoen(b, b.registrert)),
  /** U-2 i BF-02A. */
  straks: 'Den nye datoen står i saken etter at korrigeringen er sendt.',
  lukket: 'Saken står lukket. Korrigeringen endrer ikke utfallet.',
  nyDato: (hva: keyof typeof DATOEN) => `Ny dato for når ${DATOEN[hva]}`,
  datoHjelp: 'Datoen kan ikke være etter dagens dato.',
  forklaring: 'Forklaring',
  forklaringHjelp: 'Forklaringen står i brevet under den nye datoen.',
  skrivDatoen: (hva: keyof typeof DATOEN) => `Skriv datoen ${DATOEN[hva]}.`,
  uendret: (o: { hva: keyof typeof DATOEN; dato: string; brev: Brevref }) =>
    `Datoen er den samme som i ${brevref(o.brev)}, ${dato(o.dato)}. Skriv datoen ${DATOEN[o.hva]}.`,
  etterIdag: 'Datoen er etter dagens dato. Skriv en dato fram til i dag.',
  kanIkkeLages: 'Brevet kan ikke lages ennå.',
  forkastTekst:
    'Datoen og forklaringen du har skrevet i utkastet, slettes. Det kan ikke gjøres om.',
  panel: 'Hovedlinjene i korrigeringen',
  panelTom: 'Skriv den nye datoen, så står korrigeringen her.',
  linjeNy: (hva: keyof typeof DATOEN, d: string) => `Ny dato for når ${DATOEN[hva]}: ${dato(d)}`,
  linjeTidligere: (o: { dato: string; brev: Brevref }) =>
    `Tidligere oppgitt ${dato(o.dato)} i ${brevref(o.brev)}`,
  linjeForklaring: 'Forklaringen din står under den nye datoen',
  seBrevet: 'Se brevet før sending',
  sendTekst: 'Send korrigeringen til byggherren',
  tilbakeTil: 'utkastet',
  /** U-4 i BF-02A: den nye datoen står i saken, og i en lukket sak endres ikke utfallet. */
  kvittering: (d: string, hva: keyof typeof DATOEN, lukket: boolean) =>
    `Korrigeringen er sendt til byggherren. Det står nå i saken at ${DATOEN[hva]} ${dato(d)}.${lukket ? ' Saken står lukket. Utfallet er det samme.' : ''}`,
});
