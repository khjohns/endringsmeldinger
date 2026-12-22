import { dager, kroner } from '#lib/kjernesak/endringsordre.ts';
import { dato, haerdet, kl, kortDatoMedAar } from './format';

/** «1 post», «2 poster», med hardt mellomrom, så et ledd ikke deles over to linjer. */
const antall = (n: number, en: string, flere = en) =>
  `${n} ${n === 1 ? en : flere}`.replaceAll(' ', '\u00a0');

const FRADRAG = 'fradrag uten beløp';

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
  lastNedFeil: 'Beklager, Excel-fila ble ikke hentet. Prøv igjen om litt.',
  laster: 'Regner ut rapporten …',
  lastefeil: 'Rapporten kunne ikke hentes',
  lastefeilBeklager: 'Beklager, rapporten ble ikke hentet. Prøv igjen om litt.',
  tom: 'Ingen krav om endringsordre eller endringsordrer ennå.',

  // Nøkkeltallene (U-2 og U-15)
  summene: 'Summene for prosjektet',
  vederlagUtenforEo: 'Vederlag krevd utenfor EO',
  vederlagIEo: 'Vederlag i endringsordrer',
  uenighet: 'Uenighet om endringsordrer',
  fristUtenforEo: 'Fristforlengelse krevd utenfor EO',
  fristIEo: 'Endringsordrer med fristforlengelse',
  krav: (n: number) => antall(n, 'krav'),
  kravOmEndringsordre: (n: number) => antall(n, 'krav om endringsordre'),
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
  fradragUtenBeloep: (n: number) => antall(n, FRADRAG),
  fradragIkkeTrukket: (n: number) => `${antall(n, FRADRAG)} er ikke trukket fra`,
  differansenI: (n: number) => `Differansen i ${antall(n, 'krav')} som bestrider en post`,
  differansenMangler: (n: number) => `${n} der differansen ikke kan regnes`,
  slikLeses: 'Slik leses summene',
  stolpen: {
    spoersmaal: 'Hva viser stolpen under et krevd beløp?',
    svar: 'Beløpet mot det største kravet som teller i summen. Krav uten beløp, trukne krav, krav som bestrider en endringsordre, og krav som inngår i en endringsordre, har ingen stolpe.',
  },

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
  paaberopelsenTrukket: 'Påberopelsen trukket',
  avslagetGodtatt: 'Avslaget godtatt av totalentreprenøren',
  beloepMangler: 'Uten beløp',
  dagerMangler: 'Dager ikke oppgitt',
  ingen: 'Ingen',
  avslag: 'Avslag',
  kravposterUtenBeloep: (n: number) => antall(n, 'kravpost uten beløp', 'kravposter uten beløp'),
  subsidiaert: (verdi: string) =>
    `Subsidiært ${/^\d/.test(verdi) ? verdi : verdi.charAt(0).toLowerCase() + verdi.slice(1)}`,
  sendt: (d: string | null) => (d ? `Sendt ${kortDatoMedAar(d)}` : 'Datoen er ukjent'),
  sendtIfoelge: (d: string | null, part: string) =>
    `${d ? `Sendt ${kortDatoMedAar(d)}` : 'Ukjent dato'} ifølge ${part}`,
  dager,
  frister: (n: number) => antall(n, 'frist', 'frister'),
  /** Utsagnet i en endringsordre slik en annen rad viser til det: «V1 i EO-002». */
  utsagnI: (navn: string | null, kode: string) => `${navn ?? 'avslaget'} i ${kode}`,
  bestrider: (utsagn: string) => `Bestrider ${utsagn}`,
  bestridtI: (navn: string | null, kode: string) => `${navn ?? 'Avslag'} bestridt i ${kode}`,
  postenErPaa: (beloepene: string[]) =>
    beloepene.length === 1
      ? `Posten er på ${beloepene[0]}`
      : `Postene er på ${beloepene.slice(0, -1).join(', ')} og ${beloepene.at(-1)}`,
  differanse: (beloep: number) => `Differanse ${kroner(beloep)}`,
  differansenKanIkkeRegnes: 'Differansen kan ikke regnes',
  iBrevetErDet: (beloep: string) => `I brevet ${beloep}`,
  postUtenBeloep: (navn: string) => `${navn} uten beløp`,
  fradragPostUtenBeloep: (navn: string) => `Fradrag ${navn} uten beløp`,

  // Linja under tittelen
  inngaarI: (kode: string) => `Inngår i ${kode}`,
  ikkePaaberopt: 'Påberopelsen er ikke sendt',
  byggherrensSvar: (svar: string) =>
    `byggherrens svar: ${svar.charAt(0).toLowerCase()}${svar.slice(1)}`,
  svarIkkeRegistrertPaa: {
    forhold: 'Svar ikke registrert på påberopelsen',
    vederlag: 'Svar ikke registrert på vederlagskravet',
    frist: 'Svar ikke registrert på fristkravet',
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
