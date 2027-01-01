import { dager } from '#kjerne/frosset/tekst.ts';
import type { Fristrad, Standpunkt } from '#kjerne/typer.ts';
import type { DagerUtenforDatoen } from '../fristoversikt';
import type { Brevref } from '../lesing';
import type { Innsigelsen } from '../svarvilkaar';
import { VEDERLAGET } from './vederlaget';
import { brevref } from './felles';
import { dato, haerdet } from './format';
import { standpunkttekst } from './standpunkt';

/** Siden for fristforlengelsen (BF-45, prototypen `fristoversikt.html` v2, oppsett B). */
export const FRISTEN = haerdet({
  tittel: 'Fristforlengelse',
  kortet: 'Kravet og svaret',
  /** Kortet før kravet, når totalentreprenøren har varslet uten dager (U-9). */
  utenKrav: 'Kravet om fristforlengelse',
  ikkeAngitt: (varsel: Brevref) =>
    `Dagene er ikke angitt. Totalentreprenøren varslet i ${brevref(varsel)}.`,
  forAlle: 'For alle fristene',
  vurderingen: 'Vurderingen av kravet',
  perFrist: 'Per frist',
  krevd: 'Krevd',
  alternativ: (
    ved: Fristrad['alternativer'][number]['ved'],
    innsigelser: readonly Standpunkt[]
  ) => {
    switch (ved) {
      case 'tap': {
        const hjemler = innsigelser.flatMap((s) => (s.art === 'rettidighet' ? [s.hjemmel] : []));
        return hjemler.length > 1
          ? 'Hvis én eller begge innsigelsene etter punkt 33.4 og 33.6.2 fører frem'
          : `Hvis innsigelsen etter punkt ${hjemler[0]} fører frem`;
      }
      case 'manglende_hindring':
        return 'Hvis fremdriften ikke er hindret av forholdet';
      case 'begrensning':
        return 'Hvis kravet begrenses etter punkt 33.6.1';
      case 'ellers':
        return innsigelser.length
          ? 'Hvis ingen av innsigelsene fører frem'
          : 'Byggherren godkjenner';
    }
  },
  godkjent: 'Byggherren godkjenner',
  /** VS-U88 punkt 11: svaret oppgir ikke dagene byggherren måtte forstå. */
  ikkeOppgitt: 'Antall dager er ikke oppgitt',
  ikkeSvart: 'Byggherren har ikke svart på dette kravet.',
  /** Fristen med nummeret i Del II punkt E.1, som overskrift for blokken (U-4). */
  frist: (nummer: string | null) => (nummer ? `Frist ${nummer}` : 'Frist'),
  /** Fristen med nummeret og navnet, eller bare navnet uten nummer. */
  fristnavn: (f: { nummer: string | null; navn: string }) =>
    f.nummer ? `Frist ${f.nummer} ${f.navn}` : f.navn,
  /** Dagene og den nye fristen ved dagene (U-5): «20 dager · ny frist 15. september 2027». */
  nyFrist: (d: string) => `ny frist ${dato(d)}`,
  /** Dagene i kravet i registreringene i høyre kolonne, i rekkefølgen i brevet (U-12). */
  kravdagene: (frister: { nummer: string | null; navn: string; dager: number }[]) =>
    frister.map((f) => `${f.nummer ? `Frist ${f.nummer}` : f.navn}: ${dager(f.dager)}.`).join(' '),
  kalenderdager: 'Dagene er kalenderdager. Ny frist er regnet fra fristen slik den er før kravet.',
  erstatter: (n: number) =>
    `${dager(n)} i endringsordren er bestridt i denne saken. ${n === 1 ? 'Den' : 'De'} er ikke lagt til i de nye datoene.`,
  /** Når endringsordren alt har svart på kravet i saken (KA-U77). */
  gitt: (n: number) =>
    `Endringsordren har alt gitt ${dager(n)} for kravet i denne saken. ${n === 1 ? 'Den' : 'De'} er ikke lagt til en gang til i de nye datoene.`,
  /** Når en annen post i endringsordren bare erstatter den bestridte (EO-U59 regel 1). */
  gittOgErstatter: (gitt: number, erstatter: number) =>
    `Endringsordren har alt gitt ${dager(gitt)} for kravet i denne saken. Ytterligere ${dager(erstatter)} er bestridt eller erstatter det som er bestridt. De ${gitt + erstatter} dagene er ikke lagt til en gang til i de nye datoene.`,
  /** Når posten i endringsordren også svarer på krav i andre saker. */
  fellesPost: 'Ny frist vises ikke, fordi dagene i endringsordren gjelder krav i flere saker.',
  /** Gjeldende frist uten forlengelser i endringsordrer (U-5). */
  somIKontrakten: (d: string) => `Fristen er ${dato(d)} etter kontrakten.`,
  /** Gjeldende frist med forlengelsene i endringsordrene, før lenkene til dem (U-5, EO-U77 punkt 1). */
  forlenget: (d: string, iKontrakten: string, antall: number) =>
    `Fristen er ${dato(d)} etter ${antall > 1 ? 'endringsordrene' : 'endringsordren'} som er sendt. I kontrakten er fristen ${dato(iKontrakten)}.`,
  forlengelsen: (n: number) => `forlenget fristen med ${dager(n)}.`,
  endringsordre: 'Endringsordre',
  /** Dagene i en annen sak som ikke er med i datoen, før lenken til saken (EO-U77 punkt 2, FT-94). */
  utenfor: (n: number, grunnlag: DagerUtenforDatoen['grunnlag']) => {
    switch (grunnlag) {
      case 'avtalt':
      case 'godkjent':
        return `Byggherren har godkjent ${dager(n)} i sak`;
      case 'avtalt_betinget':
      case 'subsidiaert_til_forholdet':
      case 'subsidiaert_i_fristen':
        return `Byggherren har bare godkjent ${dager(n)} subsidiært i sak`;
    }
  },
  /** Grunnen til at dagene bare er godkjent subsidiært, etter lenken til saken (FT-94). */
  utenforGrunn: (grunnlag: DagerUtenforDatoen['grunnlag']) =>
    grunnlag === 'avtalt_betinget' || grunnlag === 'subsidiaert_til_forholdet'
      ? ', fordi forholdet ikke er godkjent.'
      : grunnlag === 'subsidiaert_i_fristen'
        ? ', fordi kravet er avslått.'
        : '.',
  flyttesFoerst: 'Fristen flyttes først når dagene står i en endringsordre som er sendt.',
  ukjent: (iKontrakten: string) =>
    `Fristen er ${dato(iKontrakten)} i kontrakten. Forlengelsene i andre saker kan ikke regnes med, fordi en annen sak i prosjektet ikke kan leses.`,
  ikkeRegistrert: 'Fristen er ikke registrert for prosjektet.',
  /** Vilkåret for et standpunkt i fristsvaret (BF-45 U-3 og U-4). */
  vilkaar: (innsigelser: readonly Innsigelsen[], heller = false) =>
    VEDERLAGET.lagetVilkaar(innsigelser, heller),
  /** Standpunktet i et eget svar på varselet (OV-U42). */
  standpunkt: (s: Standpunkt) => `${standpunkttekst(s, false)}.`,
  /**
   * Avslaget av dagene for én frist, med begrunnelsen slik den står i brevet (U-13,
   * MM-U50).
   */
  avslag: (begrunnelse: string | null) =>
    `Byggherren avslår dagene for fristen.${begrunnelse ? ` ${begrunnelse}` : ''}`,
  /** Handlingen under forespørselen etter punkt 33.6.2 (U-6). */
  svarPaaForesporsel: 'Svar på forespørselen',
  /** Linja under raden for forsering etter punkt 33.8 (U-6, svar 3 A, OV-U2). */
  forseringsdager: (f: { nummer?: string | null; navn: string }, antall: number) =>
    `${FRISTEN.fristnavn({ nummer: f.nummer ?? null, navn: f.navn })}: ${dager(antall)}`,
  forseringLinje: 'Forsering sendes som egen sak.',
  svarfrist:
    'Byggherren skal svare uten ugrunnet opphold etter å ha mottatt et begrunnet krav som angir antall dager. Innsigelser mot kravet kan gå tapt hvis de kommer for sent (punkt 33.7).',
  /** Veiledningen under forespørselen etter punkt 33.6.2 (U-9, V-1 A). */
  foresporsel: (d: string, dagerSiden: number) =>
    `Byggherren ba om dagene ${dato(d)}, ${dagerSiden <= 0 ? 'i dag' : `for ${dagerSiden} ${dagerSiden === 1 ? 'dag' : 'dager'} siden`}. Svarer totalentreprenøren ikke uten ugrunnet opphold, tapes kravet på fristforlengelse (punkt 33.6.2 tredje ledd).`,
});
