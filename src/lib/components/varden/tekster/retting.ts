import { liste, stor } from '#kjerne/frosset/brevdeler.ts';
import type { Varselhjemmel } from '#kjerne/typer.ts';
import type { Brevref } from '../lesing';
import { brevref } from './felles';
import { dato, haerdet } from './format';

/**
 * TEs retting av datoen for et varsel eller et krav lagt til som korrespondanse, i tråden, i
 * skjemaet og i svarskjemaet (BF-50). Ordlyden avgjøres i byggingen (U-1–U-6, U-10).
 */
type Det = { art: 'varsel'; hjemmel: Varselhjemmel } | { art: 'krav' };
type Datoen = { dato: string; brev: Brevref; retting: boolean };

const hva = (d: Det) => (d.art === 'varsel' ? `varselet etter punkt ${d.hjemmel}` : 'kravet');
const ifolge = (d: Datoen) => (d.retting ? ` ifølge ${brevref(d.brev)}` : '');

export const RETTING = haerdet({
  // Tråden (U-1, U-5).
  rett: 'Rett datoen',
  rettNavn: (d: Det) => `Rett datoen for ${hva(d)}`,
  /** Foran datoen, som står uthevet etter teksten. */
  sendt: (d: Det) => `${stor(hva(d))} ble sendt`,
  /** Etter datoen: brevet med rettingen datoen kommer fra. */
  ifolge: (d: Datoen) => `${ifolge(d)}.`,
  /** De tidligere datoene, den opprinnelige først, med brevet hver rettet dato sto i (U-5). */
  historikken: (datoene: readonly Datoen[]) => {
    const [oppgitt, ...rettinger] = datoene.slice(0, -1);
    return `Først oppgitt ${dato(oppgitt!.dato)}.${
      rettinger.length
        ? ` Senere rettet til ${liste(rettinger.map((d) => `${dato(d.dato)} i ${brevref(d.brev)}`))}.`
        : ''
    }`;
  },
  retter: (d: Det, brev: Brevref, fra: string, til: string) =>
    `${stor(hva(d))} i ${brevref(brev)} ble sendt ${dato(til)}, ikke ${dato(fra)}.`,
  rettetIgjen: (b: Brevref) => `Rettet på nytt i ${brevref(b)}.`,

  vedSvaret: (d: Det, dag: string, b: Brevref) =>
    `${stor(hva(d))} var oppgitt som sendt ${dato(dag)} i ${brevref(b)} da svaret ble sendt.`,

  // Svarskjemaet (U-6).
  iSvaret: (d: Datoen, hva: 'varselet' | 'kravet' | 'påberopelsen') =>
    `${stor(hva)} ble sendt ${dato(d.dato)} ifølge ${brevref(d.brev)}.`,

  // Kravskjemaet (U-10).
  fast: (d: Datoen, etter: number | null) =>
    `Varselet ble sendt ${dato(d.dato)} ifølge ${brevref(d.brev)}.${etter === null ? '' : ` Det var ${etter} kalenderdager etter at du ble klar over forholdet.`}`,
  egetBrevLenke: 'Rett datoen i et eget brev',

  // Skjemaet (U-2, U-4, U-9).
  detRad: (d: Det) => stor(hva(d)),
  brevet: (b: Brevref) => `Brev fra totalentreprenøren lagt til ${dato(b.registrert)}`,
  sendtRad: 'Sendt',
  sendtVerdi: (d: Datoen) => `${dato(d.dato)}${ifolge(d)}`,
  straks: 'Den nye datoen står i saken etter at brevet er sendt.',
  lukket: 'Saken står lukket. Brevet endrer ikke utfallet.',
  endringsordre: (kode: string) =>
    `Saken inngår i endringsordre ${kode}. Brevet endrer ikke utfallet.`,
  etikett: (d: Det) => `Ny dato for når ${hva(d)} ble sendt`,
  datoHjelp: 'Datoen kan ikke være etter dagens dato.',
  forklaring: 'Forklaring',
  forklaringHjelp: 'Forklaringen står i brevet under den nye datoen.',
  skrivDatoen: 'Skriv den nye datoen.',
  uendret: (det: Det, d: Datoen) =>
    `${stor(hva(det))} står allerede som sendt ${dato(d.dato)}. Skriv en annen dato.`,
  etterIdag: (valgt: string, idag: string) =>
    `Datoen ${dato(valgt)} er etter dagens dato, ${dato(idag)}. Skriv en dato fram til i dag.`,
  kanIkkeLages: 'Brevet kan ikke lages ennå.',
  forkastTekst:
    'Datoen og forklaringen du har skrevet i utkastet, slettes. Det kan ikke gjøres om.',
  panel: 'Hovedlinjene i brevet',
  panelTom: 'Skriv den nye datoen, så står brevet her.',
  linjeNy: (d: string) => `Ny dato: ${dato(d)}`,
  linjeGjelder: (d: Datoen) => `Oppgitt før: ${dato(d.dato)}`,
  linjeForklaring: 'Forklaringen din står under datoen',
  tidslinje: (d: Det) => (d.art === 'varsel' ? 'Varselet sendt' : 'Kravet sendt'),
  tidslinjeKilde: 'Den nye datoen i rettingen',
  seBrevet: 'Se brevet før sending',
  sendTekst: 'Send brevet til byggherren',
  tilbakeTil: 'utkastet',
  /** U-4: den nye datoen står i saken, og i en lukket sak endres ikke utfallet. */
  kvittering: (det: Det, d: string, lukket: boolean, endringsordre?: string) =>
    [
      `Brevet er sendt til byggherren. ${stor(hva(det))} står nå som sendt ${dato(d)}.`,
      ...(lukket ? ['Saken står lukket, og utfallet er det samme.'] : []),
      ...(endringsordre
        ? [`Saken inngår i endringsordre ${endringsordre}. Utfallet er det samme.`]
        : []),
    ].join(' '),
});
