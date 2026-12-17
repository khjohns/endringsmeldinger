import { KRAVET } from './felles';
import { haerdet, oppramset } from './format';

/**
 * Skjemaet for endringsordren (BF-06, skissen `endringsordre-v12.html`, #3000): byggherrens del
 * slik kjernen kan den i del 1 av #2999, uten postene om vederlag og frist og uten godkjenningen.
 */
export const ENDRINGSORDREN = haerdet({
  tittel: 'Ny endringsordre',
  sakene: 'Sakene endringsordren omfatter',
  ingenSaker: 'Endringsordren omfatter ingen KOE-saker.',
  leggTilSak: 'Legg til sak',
  velgSak: 'Velg saken endringsordren skal omfatte',
  ingenSakerAaLeggeTil: 'Prosjektet har ingen flere KOE-saker som kan legges til.',
  lukkVelgeren: 'Lukk',
  fjern: 'Fjern',
  fjernSak: (sak: string) => `Fjern ${sak}`,
  henterSaken: 'Henter saken …',
  sakenKunneIkkeHentes: (sak: string) => `${sak} kunne ikke hentes. Prøv å legge den til igjen.`,
  utenKode: 'Uten nummer',
  sakstittel: 'Tittel',
  sakstittelHjelp: 'Står i sakslisten og i brevet.',
  endringen: 'Endringen',
  beskrivelse: 'Beskrivelse av endringen',
  beskrivelseHjelp: 'Beskriv hele endringen. Beskrivelsen er byggherrens pålegg.',
  konsekvenser: 'Konsekvenser',
  harKonsekvenser: 'Har endringen konsekvenser for SHA, kvalitet eller annet?',
  ja: 'Ja',
  nei: 'Nei',
  hvilke: 'Hva har endringen konsekvenser for?',
  sha: 'SHA',
  kvalitet: 'Kvalitet',
  annet: 'Annet',
  konsekvensbeskrivelse: 'Beskriv konsekvensene',
  // Panelet til høyre, med punktene i brevet (skissen versjon 12).
  panel: 'Punktene i brevet',
  beskrevet: 'Beskrevet',
  ikkeBeskrevet: 'Ikke beskrevet',
  ingenKonsekvenser: 'Ingen',
  ubesvart: 'Ikke besvart',
  sendesTil: 'Endringsordren sendes til totalentreprenøren når du sender.',
  seBrevet: 'Se brevet før sending',
  avbryt: 'Avbryt',
  forkastTittel: 'Forkaste endringsordren?',
  forkastTekst:
    'Endringsordren sendes ikke, og EO-saken opprettes ikke. Det du har skrevet, slettes. Det kan ikke gjøres om.',
  mangler: 'Dette mangler før brevet kan lages:',
  skrivTittelen: 'Skriv tittelen.',
  beskrivEndringen: 'Beskriv endringen.',
  svarPaaKonsekvenser: 'Svar på om endringen har konsekvenser.',
  velgKonsekvens: 'Velg hva endringen har konsekvenser for.',
  ventPaaSakene: 'Vent til sakene er hentet.',
  ingenMerking: 'Nummeret til endringsordren kunne ikke hentes, så brevet kan ikke vises.',
  // Brevkontrollen.
  sendTekst: 'Send til totalentreprenøren',
  /** U-29 i BF-06: byggherren bekrefter brevet og sakene som lukkes. */
  kontrollert: 'Jeg har kontrollert brevet og sakene som lukkes',
  tilbakeTil: 'skjemaet',
  /** EO-U39 punkt 8 og 12: sakene endringsordren omfatter, lukkes når den er sendt. */
  lukkes: (sakene: string[]) =>
    `${oppramset(sakene)} lukkes. Krav, svar og trekk i ${sakene.length > 1 ? 'dem' : 'den'} avvises etter det.`,
  /** U-28 i BF-06 og EO-U39 punkt 9: kravet står uten svar, og saken lukkes likevel. */
  ubesvartKrav: (sak: string, krav: string[]) =>
    `Endringsordren svarer ikke på kravet om ${oppramset(krav)} i ${sak}. Saken lukkes likevel.`,
  sendes: 'Endringsordren sendes til totalentreprenøren og står i en ny sak. Ingen saker lukkes.',
  usikkert: {
    tittel: 'Vi vet ikke om endringsordren ble sendt',
    forklaring:
      'Prøv å sende igjen. Ble den sendt, får du kvitteringen, og den sendes ikke to ganger.',
  },
  sendt: 'Endringsordren er sendt til totalentreprenøren.',
  // Saksomslaget (#3000, «Knyttet til» i `grunnlagsoversikt-v2.html`).
  knyttetTil: 'Knyttet til',
  omfatterDenne: 'Endringsordren omfatter denne saken',
});

/** Kravene i saken endringsordren ikke svarer på, med ordene i teksten over. */
export const kravnavn = (spor: readonly ('vederlag' | 'frist')[]) => spor.map((s) => KRAVET[s]);
