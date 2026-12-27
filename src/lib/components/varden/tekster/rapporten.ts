import { dager, kroner } from '#lib/kjernesak/endringsordre.ts';
import { NOEKKELTALLENE } from '#lib/kontroll/rapport.ts';
import type { Filter, Sorteringsfelt, Utvalg } from '../rapportvalg';
import { dato, haerdet, kl, kortDatoMedAar, liten, oppramset, samlet } from './format';
import { SAKSLISTE } from './saksliste';

/** «1 post», «2 poster». */
const antall = (n: number, en: string, flere = en) => samlet(`${n} ${n === 1 ? en : flere}`);
const kortDato = (d: string) => samlet(kortDatoMedAar(d));

/** Leddet kan deles etter «fradrag», så det får plass i en smal kolonne. */
const fradrag = (n: number) => `${antall(n, 'fradrag')} uten beløp`;

const VIS_SAKENE: Record<Utvalg, string> = {
  krevd: 'Vis vederlagskravene',
  'i-eo': 'Vis endringsordrene med vederlag',
  uenighet: 'Vis kravene som bestrider',
  frist: 'Vis fristkravene',
  'frist-i-eo': 'Vis endringsordrene med frist',
};
const FILTERNAVN: Record<Filter, string> = {
  'uten-svar': 'Uten registrert svar',
  'uten-beloep': 'Uten beløp',
  'ikke-med': 'Ikke med i summene',
};
/** Hvilke saker filteret tar med (T-2). */
const FILTERFORKLARING: Record<Filter, string> = {
  'uten-svar': 'Saker med en påberopelse eller et krav uten svar i et brev eller et dokument.',
  'uten-beloep':
    'Saker der et vederlagskrav, en post eller et fradrag er uten beløp, eller vederlagsjustering er varslet uten at kravet er sendt. Krav som er trukket, har falt bort eller inngår i en endringsordre, er ikke med.',
  'ikke-med':
    'Saker der et krav er trukket, har falt bort, bestrider en endringsordre eller inngår i en, og endringsordrer der alle postene er erstattet.',
};
const SORTERINGSNAVN: Record<Sorteringsfelt, string> = {
  sak: 'Saksnummer',
  vederlag: 'Krevd vederlag, størst først',
  frist: 'Krevd frist, flest dager først',
};

/** Rapporten for prosjektet (BF-53). Forklaringen av summene står i `src/lib/kontroll/rapport.ts`. */
export const RAPPORTEN = haerdet({
  rapport: 'Rapport',
  prosjektet: 'Prosjektet',
  standen: (tidspunkt: string) =>
    `Sakene slik de står nå. Regnet ut ${dato(tidspunkt)} ${kl(tidspunkt)}.`,
  regelversjon: (versjon: string) => `Regelversjon ${versjon}.`,
  sammeRapport: 'Begge parter ser samme rapport.',
  lastNed: 'Last ned som Excel',
  lasterNed: 'Henter fila …',
  filnavn: (prosjekt: string, d: string) => `Rapport ${prosjekt} ${d}.xlsx`,
  utenExcel: 'Excel-fila er ikke med i demoen.',
  lastNedFeil: 'Beklager, Excel-fila ble ikke hentet. Prøv igjen om litt.',
  laster: 'Regner ut rapporten …',
  lastefeil: 'Rapporten kunne ikke hentes',
  lastefeilBeklager: 'Beklager, rapporten ble ikke hentet. Prøv igjen om litt.',
  tom: 'Ingen krav om endringsordre eller endringsordrer ennå.',

  // Nøkkeltallene (U-2 og U-15)
  summene: 'Summene for prosjektet',
  ...NOEKKELTALLENE,
  krav: (n: number) => antall(n, 'krav'),
  kravOmEndringsordre: (n: number) => `${antall(n, 'krav')} om endringsordre`,
  kravMedBeloep: (n: number) => antall(n, 'krav med beløp'),
  medBeloep: (n: number) => antall(n, 'med beløp'),
  utenBeloep: (n: number) => antall(n, 'uten beløp'),
  varslet: (n: number) => antall(n, 'varslet'),
  bestriderEo: (n: number) => antall(n, 'bestrider en EO', 'bestrider en EO'),
  endringsordrer: (n: number) => antall(n, 'endringsordre', 'endringsordrer'),
  posterIEo: (poster: number, eo: number) =>
    `${antall(poster, 'post med beløp', 'poster med beløp')} i ${antall(eo, 'endringsordre', 'endringsordrer')}`,
  posterUtenBeloep: (n: number) => antall(n, 'post uten beløp', 'poster uten beløp'),
  /** Overslagene står ved siden av summen, og sier hvor mange poster de gjelder når noen mangler (T-14). */
  overslag: (sum: number, medOverslag: number, poster: number) =>
    `overslag ${kroner(sum)}${medOverslag < poster ? ` for ${medOverslag} av dem` : ''}`,
  fradragUtenBeloep: fradrag,
  fradragIkkeTrukket: (n: number) => `${fradrag(n)} er ikke trukket fra`,
  differansenI: (n: number) => `Differansen i ${antall(n, 'krav')} som bestrider en post`,
  differansenMangler: (n: number) => `${n} der differansen ikke kan regnes`,
  slikLeses: 'Slik leses summene',
  stolpen: {
    spoersmaal: 'Hva viser stolpen under et krevd beløp?',
    svar: 'Beløpet mot det største kravet som teller i summen. Krav uten beløp, trukne krav, krav som bestrider en endringsordre, og krav som inngår i en endringsordre, har ingen stolpe.',
  },

  // Regnestykket bak et nøkkeltall (U-5 og U-15). Leddene settes sammen i `rapportutvalg.ts`.
  visSakene: VIS_SAKENE,
  fjernUtvalget: 'Fjern utvalget',
  erSummenAvKrav: (n: number) => ` er summen av ${antall(n, 'krav')}`,
  ingenKravHarBeloep: 'Ingen av kravene har et beløp.',
  visesOgsaaIkkeIBeloepet: (uten: number, varslet: number) =>
    `${oppramset([
      ...(uten ? [antall(uten, 'krav uten beløp')] : []),
      ...(varslet ? [antall(varslet, 'varsel', 'varsler')] : []),
    ])} vises også, men er ikke med i beløpet`,
  ingenPostHarBeloep: 'Ingen av postene har et beløp.',
  erUtenBeloepIkkeMed: ' er uten beløp og er ikke med.',
  antallUtenBeloepIkkeMed: (n: number) => `${n} poster er uten beløp og er ikke med.`,
  overslagetEr: ({ sum, poster }: { sum: number; poster: number }, uten: number) =>
    poster < uten
      ? `Overslaget for ${poster} av dem er ${kroner(sum)}.`
      : poster === 1
        ? `Overslaget er ${kroner(sum)}.`
        : `Overslagene er til sammen ${kroner(sum)}.`,
  erFradragIkkeTrukket: (n: number) =>
    ` er ${n === 1 ? 'et ' : ''}fradrag uten beløp og er ikke trukket fra.`,
  antallFradragIkkeTrukket: (n: number) => `${n} fradrag er uten beløp og er ikke trukket fra.`,
  summenForHoey: 'Det gjør summen for høy.',
  erErstattetTellesIkke: ' er erstattet og telles ikke.',
  antallErstattetTellesIkke: (n: number) => `${n} poster er erstattet og telles ikke.`,
  parteneErEnige: ' (partene er enige om svaret på kravet)',
  minus: (krevd: string, iEo: string) => `${krevd} minus ${iEo}`,
  iPosten: (navn: string) => `i ${navn} i `,
  forAvslagetI: 'for avslaget i ',
  differansenISaken: 'Differansen i ',
  kanIkkeRegnesFordi: ' kan ikke regnes, fordi ',
  kanIkkeRegnesI: (n: number) => `Differansen i ${antall(n, 'krav')} kan ikke regnes.`,
  kravetErUtenBeloep: 'kravet er uten beløp. ',
  erUtenBeloepet: ' er uten beløp. ',
  leggesIkkeTilNoenSum: 'Beløpet legges ikke til noen sum.',
  omFristforlengelse: ' om fristforlengelse',
  ingenFristkrav: 'Ingen har sendt et krav med et antall dager.',
  varslerVisesOgsaa: (n: number) =>
    `${antall(n, 'varsel', 'varsler')} vises også, men er ikke med i antallet`,
  dageneLeggesIkkeSammen: 'Dagene legges ikke sammen.',
  harFristforlengelse: ' har fristforlengelse',
  ikkeMedIBeloepet: 'Ikke med i beløpet',
  ikkeMedIAntallet: 'Ikke med i antallet',

  // Søket, filtrene og sorteringen (U-5 og U-12)
  finnSak: 'Finn sak',
  filterOgVisning: (n: number) => `Filter og visning${n ? ` (${n})` : ''}`,
  visBare: 'Vis bare',
  filternavn: FILTERNAVN,
  filterforklaring: FILTERFORKLARING,
  sorterEtter: SAKSLISTE.sorterEtter,
  sorteringsnavn: SORTERINGSNAVN,
  grupperEtterForhold: 'Grupper etter forhold',
  viser: (n: number, av: number) => `Viser ${n} av ${av} saker.`,
  vises: (n: number, av: number) => `${n} av ${av} saker vises`,
  ingenTreffSoek: SAKSLISTE.ingenTreffSoek,
  ingenTreff: 'Ingen saker passer med valgene.',
  visAlleSakene: SAKSLISTE.visAlle,
  endringsordrene: 'Endringsordrer',

  // Tabellen
  sakene: 'Sakene',
  kolonner: 'Kolonner',
  samlet: 'Samlet',
  vederlag: 'Vederlag',
  fristforlengelse: 'Fristforlengelse',
  frist: 'Frist',
  alleKolonner: 'Alle kolonner',
  aapneAlle: 'Åpne alle gruppene',
  lukkAlle: 'Lukk alle gruppene',
  sak: 'Sak',
  krEksMva: 'kr eks. mva.',
  krevd: 'Krevd',
  svar: 'Byggherrens svar',
  enighet: 'Registrert enighet',
  iEndringsordre: 'I endringsordre',
  iBrevet: 'I brevet',
  telles: 'Telles i summen',
  heleProsjektet: 'Hele prosjektet',
  ingenSaker: (gruppene: string) => `Ingen saker: ${gruppene}.`,
  svarOgEnighet: 'Svar og enighet',

  // Cellene
  ikkeKrevd: 'Ikke krevd',
  bareVarslet: 'Varslet',
  trukket: 'Trukket',
  faltBort: 'Falt bort',
  beloepMangler: 'Uten beløp',
  ingen: 'Ingen',
  avslag: 'Avslag',
  kravposterUtenBeloep: (n: number) => antall(n, 'kravpost uten beløp', 'kravposter uten beløp'),
  venterPaaTilbud: (poster: string[]) => `${oppramset(poster)} venter på tilbud`,
  avslaattOppgjoersform: (poster: string[]) => `Oppgjørsformen for ${oppramset(poster)} er avslått`,
  subsidiaert: (verdi: string) => `Subsidiært ${/^\d/.test(verdi) ? verdi : liten(verdi)}`,
  sendt: (d: string | null) => (d ? `Sendt ${kortDato(d)}` : 'Datoen er ukjent'),
  sendtIfoelge: (d: string | null, part: string) =>
    `${d ? `Sendt ${kortDato(d)}` : 'Ukjent dato'} ifølge ${part}`,
  dager: (n: number) => samlet(dager(n)),
  /** Utsagnet i en endringsordre slik en annen rad viser til det: «V1 i EO-002». */
  utsagnI: (navn: string | null, kode: string) => `${navn ?? 'avslaget'} i ${kode}`,
  bestrider: (utsagn: string) => `Bestrider ${utsagn}`,
  bestridtI: (navn: string | null, kode: string) => `${navn ?? 'Avslag'} bestridt i ${kode}`,
  postenErPaa: (beloepene: string[]) =>
    `${beloepene.length === 1 ? 'Posten' : 'Postene'} er på ${oppramset(beloepene)}`,
  differanse: (beloep: number) => `Differanse ${kroner(beloep)}`,
  differansenKanIkkeRegnes: 'Differansen kan ikke regnes',
  iBrevetErDet: (beloep: string) => `I brevet ${beloep}`,
  postUtenBeloep: (navn: string) => `${navn} uten beløp`,
  fradragPostUtenBeloep: (navn: string) => `Fradrag ${navn} uten beløp`,

  // Linja under tittelen
  inngaarI: (kode: string) => `Inngår i ${kode}`,
  ikkePaaberopt: 'Påberopelsen er ikke sendt',
  byggherrensSvar: (svar: string) => `byggherrens svar: ${liten(svar)}`,
  svarIkkeRegistrertPaa: {
    forhold: 'Svar ikke registrert på påberopelsen',
    vederlag: 'Svar ikke registrert på vederlagskravet',
    frist: 'Svar ikke registrert på fristkravet',
  },
  svarIDokumentPaa: {
    forhold: 'Svar på påberopelsen i et dokument',
    vederlag: 'Svar på vederlagskravet i et dokument',
    frist: 'Svar på fristkravet i et dokument',
  },
  omfatter: 'Omfatter',
  utenKrav: 'Uten krav om endringsordre',
  medBeloepet: (navn: string, beloep: number | null) =>
    beloep === null ? navn : `${navn} på ${kroner(beloep)}`,
  erErstattetAv: (hva: string, av: string) => `${hva} er erstattet av ${av} i `,
  erstatter: (navn: string, hva: string) => `${navn} erstatter ${hva} i `,
  avslaget: 'avslaget',
  avslagetStor: 'Avslaget',
  tillegg: (beloep: number | null) =>
    beloep === null ? '. Tillegget kan ikke regnes' : `. Tillegg ${kroner(beloep)}`,
  erUtenBeloep: (navn: string, form: string, overslag: number | null) =>
    `${navn} er ${form.toLowerCase()} uten beløp${overslag === null ? '' : `, overslag ${kroner(overslag)}`}`,
  erFradrag: (navn: string) => `${navn} er et fradrag uten beløp og er ikke trukket fra`,
  utenTittel: 'Uten tittel',
});
