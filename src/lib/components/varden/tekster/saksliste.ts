import { haerdet } from './format';
/** Sakslisten i prosjektet (#1450, prototypen `saksliste-v2.html`, MM-U37–MM-U39). */
export const SAKSLISTE = haerdet({
  saker: 'Saker',
  koe: 'Krav om endringsordre',
  eo: 'Endringsordrer',
  antall: (n: number) => `${n} ${n === 1 ? 'sak' : 'saker'}`,
  /** Sakene med en sakstype ingen fane viser, så de ikke forsvinner uten spor (kravet 02.11 i #1423). */
  utenFane: (n: number) =>
    `${n} ${n === 1 ? 'sak' : 'saker'} til har en sakstype ingen av fanene viser.`,
  /** TEs påbegynte påberopelse, som bare den som skrev den, ser (svaret 2A i #1450, #1508). */
  ettUtkast: '1 utkast',
  utkastIkkeSendt: 'Utkast · ikke sendt',
  /** DL-U17 punkt 10: skjemaet for et nytt krav åpnes ikke så lenge. */
  utkastInaktiv:
    'Utkastet ditt til et nytt krav er lagret i denne nettleseren, og kan åpnes når kontrakten er aktiv igjen.',
  nyKoe: 'Nytt krav om endringsordre',
  sak: 'Sak',
  krevdVederlag: 'Krevd vederlag',
  krevdFrist: 'Krevd frist',
  /** Et fristkrav for flere frister har ingen sum (KA-U74). */
  frister: (n: number) => `${n} frister`,
  eksMva: 'eks. mva.',
  sisteBrev: 'Siste brev',
  /** Avsenderen av sakens siste brev, til brevkoden er bygget (#1174). */
  brevFra: (avsender: string) => `Fra ${avsender}`,
  ingenBrev: 'Ingen brev',
  forholdMedPunkt: (navn: string, punkt: string) => `${navn} · pkt. ${punkt}`,
  ikkeKrevd: 'Ikke krevd',
  varslet: 'Varslet',
  trukket: 'trukket',
  utenTittel: 'Uten tittel',
  inngaarIEo: (kode: string) => `Inngår i ${kode}`,
  paaberopelsenTrukket: 'Påberopelsen trukket',
  avslagetGodtatt: 'Avslaget godtatt av totalentreprenøren',
  // Nøkkeltallene
  vederlagUtenforEo: 'Krevd vederlag utenfor EO',
  fristkravUtenforEo: 'Fristkrav utenfor EO',
  kravEksMva: (n: number) => `${n} krav eks. mva.`,
  tallene: 'Tallene for kravene',
  vederlag: 'Vederlag',
  fristforlengelse: 'Fristforlengelse',
  krevdUtenforEo: 'Krevd utenfor EO',
  krav: (n: number) => `${n} krav`,
  varsletAntall: (n: number) => `${n} varslet`,
  utenBeloep: (n: number) => `${n} uten beløp`,
  // Verktøylinja
  sakstype: 'Sakstype',
  vis: 'Vis',
  fortsett: 'Fortsett',
  nyttKravKort: 'Nytt krav',
  nyEo: 'Ny endringsordre',
  nyEoKort: 'Ny',
  utvalg: 'Utvalg',
  alle: 'Alle',
  iEo: 'Inngår i EO',
  ikkeIEo: 'Ikke i EO',
  avsluttet: 'Avsluttet av totalentreprenøren',
  sorterEtter: 'Sorter etter',
  opprettet: 'Opprettet',
  soek: 'Søk i sakene',
  ingenTreffSoek: (q: string) => `Ingen saker passer med «${q}».`,
  ingenTreff: {
    eo: 'Ingen saker inngår i en endringsordre.',
    'ikke-eo': 'Alle sakene inngår i en endringsordre.',
    avsluttet: 'Ingen saker er avsluttet av totalentreprenøren.',
  } as Record<string, string>,
  visAlle: 'Vis alle sakene',
  // Tilstandene
  laster: 'Laster sakene …',
  lastefeil: 'Sakene kunne ikke lastes',
  lastefeilBeklager: 'Beklager, sakene ble ikke hentet. Prøv igjen om litt.',
  tomKoe: 'Ingen krav om endringsordre ennå.',
  tomKoeTe: 'Ingen krav om endringsordre ennå. Et nytt krav begynner med påberopelsen.',
  tomEo: 'Ingen endringsordrer ennå.',
  tomEoForklaring: 'Endringsordrene sendes av byggherren.',
});
