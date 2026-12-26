import { brevrefStor, KRAVET } from './felles';
import { dato, haerdet, kl } from './format';
import type { Brevref } from '../lesing';
import type { Kravspor, Part } from '#kjerne/typer.ts';

const naar = (d: string) => `${dato(d)} ${kl(d)}`;
const brevord = (n: number) => `${n} brev`;

/** Godkjenningen av byggherrens svar (BF-56). Ordlyden er godkjent i skissen `intern-godkjenning.html`. */
export const GODKJENNINGEN = haerdet({
  tittel: 'Til godkjenning',
  stempel: 'Til godkjenning · ikke sendt',
  settes: 'Settes ved godkjenning',

  // Køen
  sak: 'Sak og prosjekt',
  brev: 'Brev til totalentreprenøren',
  lagtFramAv: 'Lagt fram av',
  fullmaktDuMaaHa: 'Fullmakt du må ha',
  ubegrenset: 'Ubegrenset',
  tomTittel: 'Ingen brev venter på deg',
  ingenFunnet: 'Vi fant ingen brev som venter på deg',
  laster: 'Henter brevene …',
  lastefeil: 'Brevene kunne ikke hentes',
  ufullstendig: 'Lista kan mangle brev. Vi fikk ikke hentet brevene fra alle prosjektene.',
  venterPaaDeg: (n: number) => `${brevord(n)} venter på godkjenning fra deg`,
  eldste: (d: string) => `Det eldste ble lagt fram ${dato(d)}`,
  seBrevene: 'Se brevene',

  // Raden over brevet
  aapneSaken: 'Åpne saken',
  plass: (nr: number, av: number) => `${nr} av ${av} til godkjenning`,
  forrige: 'Forrige i køen',
  neste: 'Neste i køen',

  // Bryteren over arket
  brevene: 'Brevene',
  brevetTilGodkjenning: 'Brevet til godkjenning',
  kravetIBrev: (nr: number) => `Kravet i brev ${nr}`,
  varseletIBrev: (nr: number) => `Varselet i brev ${nr}`,
  paaberopelsenIBrev: (nr: number) => `Påberopelsen i brev ${nr}`,
  alleBrevene: (n: number) => `Alle ${n} brevene i saken`,
  sendtTidligere: (b: Brevref) => `${brevrefStor(b)} er sendt tidligere`,
  sendtAv: (part: Part, d: string) =>
    `Det er ikke brevet du skal godkjenne. ${part === 'TE' ? 'Totalentreprenøren' : 'Byggherren'} sendte det ${dato(d)}.`,
  breveneISaken: 'Brevene i saken',
  breveneErSendt: 'Brevene er sendt. Brevet du skal godkjenne, er ikke sendt ennå.',
  tilbakeTilBrevet: 'Tilbake til brevet til godkjenning',
  sammeKrav: 'Brev om samme krav',
  andreBrev: 'Andre brev i saken',

  // Panelet
  omBrevet: 'Brev til godkjenning',
  lagtFram: (navn: string, d: string) => `${navn}, ${naar(d)}`,
  svarerPaa: 'Svarer på',
  mottaker: 'Mottaker',
  kommentarFra: (navn: string) => `Kommentar fra ${navn}`,
  duMaaHa: 'Du må ha',
  duMaaHaFullmaktTil: 'Du må ha fullmakt til',
  ubegrensetFullmakt: 'Ubegrenset fullmakt',
  fullmaktTilAvslaget: 'Du må ha fullmakt til å godkjenne avslaget',
  fullmaktTilBrevet: 'Du må ha fullmakt til å godkjenne brevet',
  ingenVerdi: (beloep: string) =>
    `Brevet godkjenner ingen beløp eller dager. Verdien er derfor ${beloep}.`,
  dagerUtenDagmulkt: (beloep: string) =>
    `Fristforlengelsen i brevet har ingen hverdager med dagmulkt. Verdien er derfor ${beloep}.`,
  returnerUtenFullmakt: 'Returner brevet hvis du ikke har fullmakten',
  endret: 'Endret',
  foer: (hva: string) => `Før ${hva}`,
  foerUbegrenset: 'ubegrenset fullmakt',
  ikkeSendtEndret:
    'Brevet er ikke sendt. Fullmakten ble endret mens du leste. Innholdet i brevet er det samme.',

  // Hva fullmakten er regnet av
  beloepetByggherrenGodkjenner: 'Beløpet byggherren godkjenner',
  beloepetSubsidiaert: 'Beløpet hvis avslaget ikke fører frem',
  beloepetTotalentreprenoerenKrever: 'Beløpet totalentreprenøren krever',
  krevd: (spor: Kravspor) => `Kravet om ${KRAVET[spor]}`,
  godkjent: { vederlag: 'Vederlagsjustering', frist: 'Fristforlengelse' },
  dagmulkten: (dager: string, hverdager: number, sats: string) =>
    `${dager} gir ${hverdager} ${hverdager === 1 ? 'hverdag' : 'hverdager'} × ${sats} i dagmulkt`,
  sum: 'Sum',
  avslaattMedSubsidiaert:
    'Byggherren avslår kravene, men brevet sier også hva byggherren godkjenner hvis avslaget ikke fører frem. Beløpet er regnet av det.',
  subsidiaert:
    'Brevet sier også hva byggherren godkjenner hvis avslaget ikke fører frem. Beløpet er regnet av det.',
  ubesvarteTeller:
    'I dette brevet tar byggherren på seg risikoen for forholdet. Kravene brevet ikke svarer på, teller derfor med slik totalentreprenøren har sendt dem.',

  // Hvorfor verdien er ukjent
  derforUbegrenset: 'Derfor kreves ubegrenset fullmakt.',
  kravIkkeSendt: (spor: Kravspor) =>
    `Brevet sier at byggherren har risikoen for forholdet, og totalentreprenøren har ikke sendt krav om ${KRAVET[spor]} ennå.`,
  utenFastBeloep: 'En kravpost i brevet gjøres opp uten fast beløp.',
  kravUtenFastBeloep:
    'Totalentreprenøren krever oppgjør uten fast beløp for en kravpost brevet ikke svarer på.',
  dagerUtenVerdi: 'Dagmulkten for fristforlengelsen kan ikke beregnes.',
  bareVarselet: (spor: Kravspor) =>
    `Brevet svarer bare på varselet om ${KRAVET[spor]}, så kravet har ikke noe beløp ennå.`,

  // Når du godkjenner
  naarDuGodkjenner: 'Når du godkjenner',
  virkninger: (
    nr: number | null,
    mottaker: string,
    saksbehandler: string,
    medKommentar: boolean
  ) => [
    `${nr === null ? 'Brevet' : `Brev ${nr}`} sendes til ${mottaker} med det samme.`,
    'Du står som avsender.',
    `${saksbehandler} står som den som har utarbeidet brevet.`,
    `Totalentreprenøren ser ikke ${medKommentar ? 'kommentaren eller ' : ''}beregningen av fullmakten.`,
  ],
  stilling: 'Stillingen din',
  stillingHjelp: 'Står under navnet ditt i brevet.',
  bekreftBeloep: (beloep: string) => `Jeg har fullmakt til ${beloep}`,
  bekreftUbegrenset: 'Jeg har ubegrenset fullmakt',
  bekreftAvslaget: 'Jeg har fullmakt til å godkjenne avslaget',
  bekreftBrevet: 'Jeg har fullmakt til å godkjenne brevet',
  manglerBekreftelse: 'Bekreft fullmakten. Har du den ikke, returnerer du brevet.',
  godkjenn: 'Godkjenn og send til totalentreprenøren',
  sender: 'Sender …',
  returnerTil: (navn: string) => `Returner til ${navn}`,

  // Returen
  ingentingSendes: 'Ingenting sendes til totalentreprenøren.',
  hvorfor: 'Hvorfor returnerer du brevet?',
  endres: 'Noe må endres i brevet',
  utenFullmakt: 'Jeg har ikke fullmakten som kreves',
  velgerEnAnnen: (navn: string) => `${navn} velger en annen godkjenner`,
  kommentarTil: (navn: string) => `Kommentar til ${navn}`,
  returner: 'Returner brevet',
  returnerer: 'Returnerer …',
  avbryt: 'Avbryt',
  velgHvorfor: 'Velg hvorfor du returnerer.',
  skrivEndring: 'Skriv hva som må endres.',

  // Etterpå
  sendtTil: (mottaker: string) => `Brevet er sendt til ${mottaker}`,
  duGodkjente: (med: string) => `Du godkjente brevet${med}.`,
  duGodkjenteDa: (d: string) => `Du godkjente brevet ${naar(d)}.`,
  medFullmakt: (beloep: string) => ` med fullmakt til ${beloep}`,
  medUbegrenset: ' med ubegrenset fullmakt',
  brevetErSendt: 'Brevet er sendt',
  godkjenteDa: (navn: string, d: string) => `${navn} godkjente brevet ${naar(d)}.`,
  returnertTil: (navn: string) => `Brevet er returnert til ${navn}`,
  returnert: 'Brevet er returnert',
  returnerteDa: (navn: string, d: string) => `${navn} returnerte brevet ${naar(d)}.`,
  ingentingErSendt: 'Ingenting er sendt til totalentreprenøren.',
  maaRette: (navn: string) => `${navn} må rette brevet og legge det fram på nytt.`,
  maaVelge: (navn: string) => `${navn} må velge en annen godkjenner.`,
  duSkrev: (tekst: string) => `Du skrev: «${tekst}»`,
  skrev: (navn: string, tekst: string) => `${navn} skrev: «${tekst}»`,
  lesNeste: 'Les neste brev',
  seBreveneSomVenter: 'Se brevene som venter',

  // Når brevet ikke kan godkjennes
  ikkeLenger: 'Brevet er ikke lenger til godkjenning',
  tokTilbake: (navn: string, d: string) =>
    `${navn} tok brevet tilbake ${naar(d)}. Ingenting er sendt.`,
  tattTilbake: 'Teamet som la fram brevet, har tatt det tilbake. Ingenting er sendt.',
  trengerIkke: 'Du trenger ikke gjøre noe.',
  ikkeHosDeg: 'Brevet er ikke til godkjenning hos deg',
  venterPaa: (navn: string) => `Brevet venter på godkjenning fra ${navn}.`,
  endretSak: 'Brevet kan ikke sendes slik det er',
  endretSakGrunn: (navn: string) =>
    `Saken er endret etter at ${navn} la fram brevet. Brevet er ikke sendt.`,
  endretSakMaa: (navn: string) =>
    `Du trenger ikke gjøre noe. ${navn} må se på endringen og legge fram brevet på nytt.`,
  kanIkkeAapne: 'Du kan ikke åpne dette brevet',
  kanIkkeAapneGrunn:
    'Bare de som er med i byggherrens team i prosjektet, kan godkjenne det. Du er ikke med nå.',
  kanIkkeAapneFeil: 'Er det feil, tar du kontakt med den som la fram brevet.',
  finnesIkke: 'Brevet er ikke til godkjenning, eller du har ikke tilgang til det.',
  inaktiv: 'Kontrakten er inaktiv',
  inaktivGrunn: 'Brevet kan ikke godkjennes. Ingenting er sendt.',
  kanIkkeVises: 'Brevet kunne ikke lages',

  // Når utfallet er ukjent
  vetIkke: 'Vi vet ikke om brevet er sendt',
  avbrutt: 'Forbindelsen ble brutt da du godkjente. Brevet kan være sendt.',
  kontrollerFoerst: 'Kontroller før du gjør noe mer. Brevet sendes bare én gang.',
  kontroller: 'Kontroller om brevet er sendt',
  kontrollerer: 'Kontrollerer …',
  kontrollertIkkeSendt:
    'Brevet er ikke sendt. Vi har kontrollert det. Godkjenn det på nytt for å sende det.',
  kunneIkkeKontrollere: 'Vi fikk ikke kontrollert det. Prøv igjen om litt.',
  lagetPaaNytt:
    'Brevet ble ikke sendt. Datoen eller nummeret er endret siden du åpnet det. Se over brevet og godkjenn det på nytt.',
  ikkeSendt: 'Brevet ble ikke sendt.',
  ikkeSendtTittel: 'Brevet ble ikke sendt',
  ikkeReturnertTittel: 'Brevet ble ikke returnert',
  returUkjent: 'Vi vet ikke om brevet ble returnert. Prøv igjen.',
  ikkeReturnert: 'Brevet ble ikke returnert.',
});
