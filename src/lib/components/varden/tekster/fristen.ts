import { liste, PARTEN } from '#kjerne/frosset/brevdeler.ts';
import { dager } from '#kjerne/frosset/tekst.ts';
import type { Part, Standpunkt } from '#kjerne/typer.ts';
import type { Brevref } from '../lesing';
import type { Innsigelsen } from '../svarlagene';
import { VEDERLAGET } from './vederlaget';
import { brevref } from './felles';
import { dagensDato, dato, haerdet, kalenderdager, punkt } from './format';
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
  perFrist: 'Per frist',
  krevd: 'Krevd',
  /** Laget når svaret har ett (U-4). */
  godkjent: 'Byggherren godkjenner',
  /** VS-U88 punkt 11: svaret oppgir ikke dagene byggherren måtte forstå. */
  ikkeOppgitt: 'Antall dager er ikke oppgitt',
  /**
   * Navnet på raden for et lag per frist: vilkåret i kortform, eller «Byggherren godkjenner» for
   * laget uten vilkår (U-4, svar 2 B 19.11 i `docs/vedlegg/stabelen-2163-2026-11-19`). En grunn fra
   * forholdet har ingen kortform og står med vilkåret i brevets ord. `medHjemmel` skiller varslene
   * i vederlaget, som har flere (D1 A 24.11 i #2248).
   */
  radnavn: (innsigelser: readonly Innsigelsen[], heller: boolean, medHjemmel = false): string => {
    if (!innsigelser.length) return 'Byggherren godkjenner';
    // Uten kortform: grunnen fra forholdet, beregningsregelen og avslaget på justeringen.
    if (innsigelser.some((i) => ['grunn', 'beregningsregel', 'justering'].includes(i.art)))
      return VEDERLAGET.lagetVilkaar(innsigelser, heller);
    const kort = innsigelser.map((i) =>
      i.art === 'varsel'
        ? i.hjemmel === '33.6.2'
          ? i.mener === 'mangler'
            ? 'innsigelsen om manglende svar ikke fører frem'
            : 'svaret på forespørselen kom i tide'
          : medHjemmel
            ? `varselet etter ${punkt(i.hjemmel)} kom i tide`
            : 'varselet kom i tide'
        : i.art === 'spesifisering'
          ? 'kravet ble spesifisert i tide'
          : 'fremdriften er hindret'
    );
    return `Hvis ${heller ? 'også ' : ''}${liste(kort)}`;
  },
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
  /** Gjeldende frist uten forlengelser i andre saker (U-5). */
  somIKontrakten: (d: string) => `Fristen er ${dato(d)} etter kontrakten.`,
  /** Gjeldende frist med forlengelsene i andre saker, før lenkene til sakene (U-5). */
  forlenget: (d: string, iKontrakten: string) =>
    `Fristen er ${dato(d)} etter forlengelsene i andre saker. I kontrakten er fristen ${dato(iKontrakten)}.`,
  forlengelsen: (n: number) => `forlenget fristen med ${dager(n)}.`,
  sak: 'Sak',
  ukjent: (iKontrakten: string) =>
    `Fristen er ${dato(iKontrakten)} i kontrakten. Forlengelsene i andre saker kan ikke regnes med, fordi en annen sak i prosjektet ikke kan leses.`,
  ikkeRegistrert: 'Fristen er ikke registrert for prosjektet.',
  /** Vilkåret for et lag i fristsvaret (BF-45 U-3 og U-4). */
  vilkaar: (innsigelser: readonly Innsigelsen[], heller = false) =>
    VEDERLAGET.lagetVilkaar(innsigelser, heller),
  /** Et standpunkt brevet ga uten eget lag (U-3, OV-U42). */
  utenLag: (s: Standpunkt) => `${standpunkttekst(s, false)}.`,
  /**
   * Avslaget av dagene for én frist, med laget først og begrunnelsen slik den står i brevet (U-13,
   * MM-U50).
   */
  avslag: (begrunnelse: string | null) =>
    `Byggherren avslår dagene for fristen.${begrunnelse ? ` ${begrunnelse}` : ''}`,
  /** Handlingen under forespørselen etter punkt 33.6.2 (U-6). */
  svarPaaForesporsel: 'Svar på forespørselen',
  /** Linja ved «Trekk kravet», før og etter byggherrens svar (U-6, prototypen). */
  trekk: 'Du gir avkall på kravet om fristforlengelse.',
  trekkEtterSvar:
    'Du gir avkall på hele kravet om fristforlengelse, også det byggherren har godkjent.',
  /** Linja under raden for forsering etter punkt 33.8 (U-6, svar 3 A, OV-U2). */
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
