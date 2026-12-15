import type { Brevref } from '../lesing';
import { brevref } from './felles';
import { dato, haerdet } from './format';

/**
 * Datoen TE ble klar over at utgiftene etter punkt 34.1.3 annet ledd ville påløpe, i tråden, i
 * skjemaene og i svarskjemaet (BF-48). Ordlyden avgjøres i byggingen (U-1 og U-5).
 */
type Opplysningen = { dato: string; brev: Brevref };

const LUKKET =
  'Saken står lukket. Brevet endrer ikke utfallet. Byggherren kan ta stilling til datoen i et innlegg.';

const KUNNSKAPSDATO_IKKE_OPPGITT = 'Totalentreprenøren har ikke oppgitt når utgiftene ble kjent.';

export const KUNNSKAPSDATO = haerdet({
  // Tråden (U-7, U-8).
  oppgitt: (d: string) =>
    `Klar over utgiftene ved produktivitetstap ${dato(d)}, ifølge totalentreprenøren.`,
  /** Over «Oppgi datoen»: hvilke utgifter datoen gjelder, med ordene i kravet (U-7 i BF-52). */
  ikkeOppgitt:
    'Totalentreprenøren har ikke oppgitt når utgiftene ved nedsatt produktivitet eller forstyrrelser på annet arbeid ble kjent.',
  endrer: (forrige: Opplysningen | null) =>
    forrige
      ? `Endrer datoen i ${brevref(forrige.brev)}, som var ${dato(forrige.dato)}.`
      : 'Datoen var ikke oppgitt før.',
  endretI: (b: Brevref) => `Endret i ${brevref(b)}.`,
  /** Ved varselet uten datoen, når TE har oppgitt den i et eget brev senere (U-7). */
  oppgittSenere: (o: Opplysningen) =>
    `Brevet oppgir ikke når utgiftene ble kjent. Totalentreprenørens siste opplysning er ${dato(o.dato)}, i ${brevref(o.brev)}.`,
  oppgi: 'Oppgi datoen',
  endre: 'Endre datoen',
  handlingNavn: (oppgitt: boolean) =>
    `${oppgitt ? 'Endre' : 'Oppgi'} datoen totalentreprenøren ble klar over at utgiftene ville påløpe`,
  /** Hva brevet gjør med saken (D-4 og D-6 i BF-48), og `null` når byggherren ikke har svart. */
  staar: (lukket: boolean, svar: Brevref | null): string | null =>
    lukket
      ? LUKKET
      : svar
        ? `Svaret i ${brevref(svar)} endres ikke. Byggherren kan ta stilling til datoen i et senere svar.`
        : null,
  /** U-8: TEs siste opplysning da svaret ble sendt, når TE har oppgitt en ny dato etter det. */
  vedSvaret: (o: Opplysningen | null, senere: Brevref) =>
    o
      ? `Da byggherren sendte svaret, hadde totalentreprenøren oppgitt ${dato(o.dato)} som datoen utgiftene ble kjent (${brevref(o.brev)}). Totalentreprenøren endret datoen i ${brevref(senere)}.`
      : `Da byggherren sendte svaret, hadde totalentreprenøren ikke oppgitt når utgiftene ble kjent. Totalentreprenøren oppga datoen i ${brevref(senere)}.`,

  // Svarskjemaet (U-9).
  stoettetittel: 'Varselet etter punkt 34.1.3',
  iSvaret: (o: Opplysningen | null) =>
    o
      ? `Totalentreprenøren oppgir å ha blitt klar over at utgiftene ville påløpe ${dato(o.dato)}, i ${brevref(o.brev)}.`
      : KUNNSKAPSDATO_IKKE_OPPGITT,

  // Kravskjemaet (U-1, U-10).
  etikett: 'Når ble totalentreprenøren klar over at utgiftene ville påløpe?',
  hjelp: 'Datoen står i brevet etter varselet.',
  /** U-6: datoen i korrespondanse som alt er sendt, sammenlignet med datoen den ble sendt (VS-U83). */
  etterSendt: (valgt: string, sendt: string) =>
    `Datoen ${dato(valgt)} er etter datoen korrespondansen ble sendt, ${dato(sendt)}. Skriv en dato fram til den.`,
  etterBrevet: (valgt: string, sendes: string) =>
    `Datoen ${dato(valgt)} er etter datoen brevet sendes, ${dato(sendes)}. Skriv en dato fram til den.`,
  fast: (o: Opplysningen | null) =>
    o
      ? `Klar over utgiftene ved produktivitetstap ${dato(o.dato)}, oppgitt i ${brevref(o.brev)}.`
      : 'Det er ikke oppgitt når totalentreprenøren ble klar over at utgiftene ville påløpe.',
  egetBrevLenke: (oppgitt: boolean) => `${oppgitt ? 'Endre' : 'Oppgi'} datoen i et eget brev`,

  // Skjemaet for det egne brevet (U-5, U-6).
  gjelder: 'Gjelder',
  varselet: (b: Brevref) => `Varselet etter punkt 34.1.3 i ${brevref(b)} av ${dato(b.registrert)}`,
  sisteOpplysning: 'Sist oppgitt',
  opplysningen: (o: Opplysningen | null) =>
    o ? `${dato(o.dato)}, i ${brevref(o.brev)}` : 'Ikke oppgitt',
  straks: 'Den nye datoen står i saken etter at brevet er sendt.',
  lukket: 'Saken står lukket. Brevet endrer ikke utfallet.',
  datoHjelp: 'Datoen kan ikke være etter dagens dato.',
  forklaring: 'Forklaring',
  forklaringHjelp: 'Forklaringen står i brevet under datoen.',
  skrivDatoen: 'Skriv datoen totalentreprenøren ble klar over at utgiftene ville påløpe.',
  uendret: (o: Opplysningen) =>
    `Datoen er den samme som i ${brevref(o.brev)}, ${dato(o.dato)}. Skriv en annen dato.`,
  etterIdag: (valgt: string, idag: string) =>
    `Datoen ${dato(valgt)} er etter dagens dato, ${dato(idag)}. Skriv en dato fram til i dag.`,
  kanIkkeLages: 'Brevet kan ikke lages ennå.',
  forkastTekst:
    'Datoen og forklaringen du har skrevet i utkastet, slettes. Det kan ikke gjøres om.',
  panel: 'Hovedlinjene i brevet',
  panelTom: 'Skriv datoen, så står brevet her.',
  linjeNy: (d: string) => `Klar over utgiftene ved produktivitetstap: ${dato(d)}`,
  linjeTidligere: (o: Opplysningen | null) =>
    o ? `Tidligere oppgitt ${dato(o.dato)} i ${brevref(o.brev)}` : 'Ikke oppgitt før',
  linjeForklaring: 'Forklaringen din står under datoen',
  seBrevet: 'Se brevet før sending',
  sendTekst: 'Send brevet til byggherren',
  tilbakeTil: 'utkastet',
  /** U-7 i BF-48: den nye datoen står i saken, og i en lukket sak endres ikke utfallet. */
  kvittering: (d: string, lukket: boolean) =>
    `Brevet er sendt til byggherren. Det står nå i saken at totalentreprenøren ble klar over at utgiftene ville påløpe ${dato(d)}.${lukket ? ' Saken står lukket. Utfallet er det samme.' : ''}`,
});
