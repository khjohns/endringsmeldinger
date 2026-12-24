import { liste, stor } from '#kjerne/frosset/brevdeler.ts';
import { medBeskrivelsen, RETTINGSTITTEL } from '#kjerne/frosset/ordlyd.ts';
import type { Brevref, Datorettingene, Rettetdato } from '../lesing';
import { brevref, KRAVET, VARSELNAVN } from './felles';
import { dato, haerdet, punkt } from './format';

/**
 * TEs retting av datoen for et varsel eller et krav lagt til som korrespondanse, i tråden, i
 * skjemaet og i svarskjemaet (BF-50). Ordlyden avgjøres i byggingen (U-1–U-6, U-10).
 */
type Det = Datorettingene['det'];
const hva = (d: Det) =>
  d.art === 'varsel'
    ? `varselet etter punkt ${d.hjemmel}`
    : d.spor === 'forhold'
      ? 'påberopelsen'
      : 'kravet';
const rettetI = (b: Brevref) => `, rettet i ${brevref(b)}`;
const datoFor = (hva: string) => `Datoen for ${hva} er`;
const iSvaret = (
  d: Pick<Rettetdato, 'dato' | 'brev'>,
  hva: 'varselet' | 'kravet' | 'påberopelsen'
) => `${datoFor(hva)} ${dato(d.dato)}${rettetI(d.brev)}.`;

export const RETTING = haerdet({
  // Tråden (U-1, U-5).
  rett: 'Rett datoen',
  rettNavn: (d: Det) => `Rett datoen for ${hva(d)}`,
  /** Kortet for utkastet. To varsler i samme spor kan ha hvert sitt (#3352). */
  utkastet: (d: Det | null) =>
    d?.art === 'varsel'
      ? `${RETTINGSTITTEL.varsel} etter ${punkt(d.hjemmel)}${medBeskrivelsen(d.hjemmel, d.arbeid || undefined)}`
      : RETTINGSTITTEL.krav,
  /** Foran datoen, som står uthevet etter teksten. */
  gjelder: (d: Det, flere: boolean) => {
    if (d.art === 'krav')
      return datoFor(flere && d.spor !== 'forhold' ? `kravet om ${KRAVET[d.spor]}` : hva(d));
    if (!flere) return datoFor('varselet');
    const navn = VARSELNAVN[d.hjemmel].replace(/^Varsel/, 'varselet');
    return datoFor(`${navn}${medBeskrivelsen(d.hjemmel, d.arbeid || undefined)}`);
  },
  /** Etter datoen: brevet med rettingen datoen kommer fra. */
  kilde: (b: Brevref) => `${rettetI(b)}.`,
  /** Tidligere rettinger med dato og brev (U-5). */
  historikken: (datoene: readonly Rettetdato[]) => {
    const tidligere = datoene.slice(1, -1);
    return tidligere.length
      ? ` Tidligere rettet til ${liste(tidligere.map((d) => `${dato(d.dato)} i ${brevref(d.brev)}`))}.`
      : '';
  },
  retter: (d: Det, brev: Brevref, fra: string, til: string) =>
    `${stor(hva(d))} i ${brevref(brev)} ble sendt ${dato(til)}, ikke ${dato(fra)}.`,
  rettetIgjen: (b: Brevref) => `Rettet på nytt i ${brevref(b)}.`,

  vedSvaret: (d: Det, dag: string, b: Brevref, rettetI: Brevref | null) =>
    `Da byggherren sendte svaret, var ${hva(d)} oppgitt som sendt ${dato(dag)} (${brevref(b)}).${rettetI ? ` Totalentreprenøren rettet datoen i ${brevref(rettetI)}.` : ''}`,

  // Svarskjemaet (U-6).
  iSvaret,

  // Kravskjemaet (U-10).
  egetBrevLenke: 'Rett datoen i et eget brev',

  // Skjemaet (U-2, U-4, U-9).
  detRad: (d: Det) => stor(hva(d)),
  brevet: (b: Brevref) => `Brev fra totalentreprenøren lagt til ${dato(b.registrert)}`,
  sendtRad: 'Sendt',
  sendtVerdi: (d: Rettetdato) => `${dato(d.dato)}${d.retting ? rettetI(d.brev) : ''}`,
  straks: 'Den nye datoen står i saken etter at brevet er sendt.',
  lukket: 'Saken står lukket. Brevet endrer ikke utfallet.',
  endringsordre: (kode: string) =>
    `Saken inngår i endringsordre ${kode}. Brevet endrer ikke utfallet.`,
  etikett: (d: Det) => `Ny dato for når ${hva(d)} ble sendt`,
  datoHjelp: 'Datoen kan ikke være etter dagens dato.',
  forklaring: 'Forklaring',
  forklaringHjelp: 'Forklaringen står i brevet under den nye datoen.',
  skrivDatoen: 'Skriv den nye datoen.',
  uendret: (det: Det, d: Rettetdato) =>
    `${stor(hva(det))} står allerede som sendt ${dato(d.dato)}. Skriv en annen dato.`,
  etterIdag: (valgt: string, idag: string) =>
    `Datoen ${dato(valgt)} er etter dagens dato, ${dato(idag)}. Skriv en dato fram til i dag.`,
  kanIkkeLages: 'Brevet kan ikke lages ennå.',
  forkastTekst:
    'Datoen og forklaringen du har skrevet i utkastet, slettes. Det kan ikke gjøres om.',
  panel: 'Hovedlinjene i brevet',
  panelTom: 'Skriv den nye datoen, så står brevet her.',
  linjeNy: (d: string) => `Ny dato: ${dato(d)}`,
  linjeGjelder: (d: Rettetdato) => `Oppgitt før: ${dato(d.dato)}`,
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
