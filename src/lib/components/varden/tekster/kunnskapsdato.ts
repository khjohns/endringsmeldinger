import type { Brevref } from '../lesing';
import type { Utgiftene } from '#lib/kjernesak/vederlagskrav.ts';
import {
  KORTBREV,
  SAKEN_ER,
  type Lukning,
  brevref,
  brevrefMedDatoen,
  klarOverUtgiftene,
} from './felles';
import { dato, haerdet, oppramset } from './format';

/**
 * Datoen TE ble klar over at utgiftene etter punkt 34.1.3 annet ledd ville påløpe, i tråden, i
 * skjemaene og i svarskjemaet (BF-48). Ordlyden avgjøres i byggingen (U-1 og U-5).
 */
type Opplysningen = { dato: string; brev: Brevref };

type Datovarselet = { navn: string | null; utgifter: Utgiftene };

/** Utgiftene med ordene i kravet (`PRODUKTIVITET` og `RIGG` i kjernen). */
const UTGIFTENE_I_KRAVET: Record<Utgiftene, string> = {
  produktivitet: 'ved nedsatt produktivitet eller forstyrrelser på annet arbeid',
  rigg_og_drift: 'til rigg og drift i forlenget byggetid',
};

const forVarselet = (navn: string | null) => (navn ? ` for ${navn}` : '');

const KUNNSKAPSDATO_IKKE_OPPGITT = 'Totalentreprenøren har ikke oppgitt når utgiftene ble kjent.';

export const KUNNSKAPSDATO = haerdet({
  ...KORTBREV,
  // Tråden (U-7, U-8).
  /** Hvilket varsel datoen gjelder, når saken har flere etter punkt 34.1.3 (VS-U146 punkt 17). */
  navnet: ({ poster, gjelder }: { poster: string[]; gjelder: string | null }): string | null =>
    poster.length ? oppramset(poster) : gjelder && `«${gjelder}»`,
  oppgitt: (d: string, v: Datovarselet) =>
    `${klarOverUtgiftene(v.utgifter)}${forVarselet(v.navn)} ${dato(d)}, ifølge totalentreprenøren.`,
  /** Hvilke utgifter datoen gjelder, med ordene i kravet (U-7 i BF-52). Meldingen åpner brevet (#3087). */
  ikkeOppgitt: (v: Datovarselet) =>
    `Totalentreprenøren har ikke oppgitt når utgiftene ${UTGIFTENE_I_KRAVET[v.utgifter]}${forVarselet(v.navn)} ble kjent.`,
  endrer: (forrige: Opplysningen | null) =>
    forrige
      ? `Endrer datoen i ${brevref(forrige.brev)}, som var ${dato(forrige.dato)}.`
      : 'Datoen var ikke oppgitt før.',
  endretI: (b: Brevref) => `Endret i ${brevref(b)}.`,
  /** Lenken i verktøylinja over brevet sier hvilken dato den gjelder (#3087). */
  oppgi: (navn: string | null = null) => `Oppgi når utgiftene${forVarselet(navn)} ble kjent`,
  endre: (navn: string | null = null) => `Endre når utgiftene${forVarselet(navn)} ble kjent`,
  /** Hva brevet gjør med saken (D-4 og D-6 i BF-48), og `null` når byggherren ikke har svart. */
  staar: (lukning: Lukning | null, svar: Brevref | null): string | null =>
    lukning
      ? `${KUNNSKAPSDATO.lukket(lukning)} Byggherren kan ta stilling til datoen i et innlegg.`
      : svar
        ? `Svaret i ${brevref(svar)} endres ikke. Byggherren kan ta stilling til datoen i et senere svar.`
        : null,
  /** U-8: TEs siste opplysning da svaret ble sendt, når TE har oppgitt en ny dato etter det. */
  vedSvaret: (o: Opplysningen | null, senere: Brevref, navn: string | null = null) =>
    o
      ? `Da byggherren sendte svaret, hadde totalentreprenøren oppgitt ${dato(o.dato)} som datoen utgiftene${forVarselet(navn)} ble kjent (${brevref(o.brev)}). Totalentreprenøren endret datoen i ${brevref(senere)}.`
      : `Da byggherren sendte svaret, hadde totalentreprenøren ikke oppgitt når utgiftene${forVarselet(navn)} ble kjent. Totalentreprenøren oppga datoen i ${brevref(senere)}.`,

  // Svarskjemaet (U-9).
  stoettetittel: 'Varselet etter punkt 34.1.3',
  iSvaret: (o: Opplysningen | null) =>
    o
      ? `Totalentreprenøren oppgir å ha blitt klar over at utgiftene ville påløpe ${dato(o.dato)}, i ${brevref(o.brev)}.`
      : KUNNSKAPSDATO_IKKE_OPPGITT,

  // Kravskjemaet (U-1, U-10).
  etikett: 'Når ble totalentreprenøren klar over at utgiftene ville påløpe?',
  hjelp: 'Datoen står i brevet etter varselet.',
  etterBrevet: (valgt: string, sendes: string) =>
    `Datoen ${dato(valgt)} er etter datoen brevet sendes, ${dato(sendes)}. Skriv en dato fram til den.`,
  ikkeOppgittFoer:
    'Det er ikke oppgitt når totalentreprenøren ble klar over at utgiftene ville påløpe.',
  egetBrevLenke: (oppgitt: boolean) => `${oppgitt ? 'Endre' : 'Oppgi'} datoen i et eget brev`,

  // Skjemaet for det egne brevet (U-5, U-6).
  gjelder: 'Gjelder',
  varselet: (b: Brevref, navn: string | null) =>
    `Varselet etter punkt 34.1.3${forVarselet(navn)} i ${brevrefMedDatoen(b, b.registrert)}`,
  sisteOpplysning: 'Sist oppgitt',
  opplysningen: (o: Opplysningen | null) =>
    o ? `${dato(o.dato)}, i ${brevref(o.brev)}` : 'Ikke oppgitt',
  straks: 'Den nye datoen står i saken etter at brevet er sendt.',
  lukket: (lukning: Lukning): string => `${SAKEN_ER[lukning]} Brevet endrer ikke utfallet.`,
  datoHjelp: 'Datoen kan ikke være etter dagens dato.',
  forklaringHjelp: 'Forklaringen står i brevet under datoen.',
  skrivDatoen: 'Skriv datoen totalentreprenøren ble klar over at utgiftene ville påløpe.',
  uendret: (o: Opplysningen) =>
    `Datoen er den samme som i ${brevref(o.brev)}, ${dato(o.dato)}. Skriv en annen dato.`,
  etterIdag: (valgt: string, idag: string) =>
    `Datoen ${dato(valgt)} er etter dagens dato, ${dato(idag)}. Skriv en dato fram til i dag.`,
  forkastTekst:
    'Datoen og forklaringen du har skrevet i utkastet, slettes. Det kan ikke gjøres om.',
  panel: 'Hovedlinjene i brevet',
  panelTom: 'Skriv datoen, så står brevet her.',
  linjeNy: (d: string, utgifter: Utgiftene) => `${klarOverUtgiftene(utgifter)}: ${dato(d)}`,
  linjeTidligere: (o: Opplysningen | null) =>
    o ? `Tidligere oppgitt ${dato(o.dato)} i ${brevref(o.brev)}` : 'Ikke oppgitt før',
  linjeForklaring: 'Forklaringen din står under datoen',
  sendTekst: 'Send brevet til byggherren',
  /** U-7 i BF-48: den nye datoen står i saken, og i en lukket sak endres ikke utfallet. */
  kvittering: (d: string, lukket: boolean) =>
    `Brevet er sendt til byggherren. Det står nå i saken at totalentreprenøren ble klar over at utgiftene ville påløpe ${dato(d)}.${lukket ? ' Utfallet er det samme.' : ''}`,
});
