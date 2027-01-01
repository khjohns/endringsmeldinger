import { PARTEN } from '#kjerne/frosset/brevdeler.ts';
import { dager } from '#kjerne/frosset/tekst.ts';
import type { Fristrad, Part, Standpunkt } from '#kjerne/typer.ts';
import type { DagerUtenforDatoen } from '../fristoversikt';
import type { Brevref } from '../lesing';
import type { Innsigelsen } from '../svarvilkaar';
import { VEDERLAGET } from './vederlaget';
import { brevref } from './felles';
import { dagensDato, dato, haerdet, kalenderdager } from './format';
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
  erstatter: (n: number) => `De nye datoene er regnet uten ${dager(n)} som er bestridt.`,
  /** Når endringsordren alt har svart på kravet i saken (KA-U77). */
  gitt: (n: number) =>
    `De nye datoene er regnet uten ${dager(n)} som endringsordren gir for kravet i denne saken.`,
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
        return `Partene er enige om ${dager(n)} i sak`;
      case 'godkjent':
        return `Byggherren har godkjent ${dager(n)} i sak`;
      case 'subsidiaert_til_forholdet':
      case 'subsidiaert_i_fristen':
        return `Byggherren har bare godkjent ${dager(n)} subsidiært i sak`;
    }
  },
  /** Grunnen til at dagene bare er godkjent subsidiært, etter lenken til saken (FT-94). */
  utenforGrunn: (grunnlag: DagerUtenforDatoen['grunnlag']) =>
    grunnlag === 'subsidiaert_til_forholdet'
      ? ', fordi forholdet ikke er godkjent.'
      : grunnlag === 'subsidiaert_i_fristen'
        ? ', fordi kravet er avslått.'
        : '.',
  ikkeMedIDatoen: 'Dagene er ikke med i datoen, fordi de ikke står i en sendt endringsordre.',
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
  utsagn: (hva: 'krav' | 'svar', d: string, oppgittAv?: Part) => {
    const n = kalenderdager(d, dagensDato());
    const siden = n < 0 ? '' : n === 0 ? ' (i dag)' : ` (for ${dager(n)} siden)`;
    const navn = hva === 'krav' ? 'Kravet' : 'Svaret';
    return oppgittAv
      ? `${navn} er fra ${dato(d)}${siden} ifølge ${PARTEN[oppgittAv]}.`
      : `${navn} ble sendt ${dato(d)}${siden}.`;
  },
  svarfrist:
    'Byggherren skal svare uten ugrunnet opphold etter å ha mottatt et begrunnet krav som angir antall dager. Innsigelser mot kravet kan gå tapt hvis de kommer for sent (punkt 33.7).',
  sentSvar:
    'Mener totalentreprenøren at byggherren svarte for sent, må totalentreprenøren si fra skriftlig uten ugrunnet opphold etter å ha mottatt svaret. Ellers regnes svaret som gitt i tide (punkt 5).',
  innleggOmSvaret: 'Skriv innlegg om svaret',
  innleggOmKravet: 'Svar på kravet i et innlegg',
  /** Veiledningen under forespørselen etter punkt 33.6.2 (U-9, V-1 A). */
  foresporsel: (d: string, dagerSiden: number) =>
    `Byggherren ba om dagene ${dato(d)}, ${dagerSiden <= 0 ? 'i dag' : `for ${dagerSiden} ${dagerSiden === 1 ? 'dag' : 'dager'} siden`}. Svarer totalentreprenøren ikke uten ugrunnet opphold, tapes kravet på fristforlengelse (punkt 33.6.2 tredje ledd).`,
});
