import { brevrefStor, KRAVET } from './felles';
import { dato, haerdet, kl, oppramset } from './format';
import type { InnsigelseIFristen } from '#kjerne/spor/frist/format.ts';
import type { Brevref } from '../lesing';
import type { Kravendring } from '#kjerne/utledning/kravendring.ts';
import type { Kravspor, Part } from '#kjerne/typer.ts';

const naar = (d: string) => `${dato(d)} ${kl(d)}`;
const brevord = (n: number) => `${n} brev`;

const overskriftene = (hvem: string) => ({
  maaHa: `${hvem} må ha`,
  maaHaFullmaktTil: `${hvem} må ha fullmakt til`,
  tilAvslaget: `${hvem} må ha fullmakt til å godkjenne avslaget`,
  tilBrevet: `${hvem} må ha fullmakt til å godkjenne brevet`,
});
const INGENTING_ER_SENDT = 'Ingenting er sendt til totalentreprenøren.';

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
  sendtAvHosAnnen: (part: Part, d: string) =>
    `Det er ikke brevet som er til godkjenning. ${part === 'TE' ? 'Totalentreprenøren' : 'Byggherren'} sendte det ${dato(d)}.`,
  breveneISaken: 'Brevene i saken',
  breveneErSendt: 'Brevene er sendt. Brevet du skal godkjenne, er ikke sendt ennå.',
  breveneErSendtHosAnnen: 'Brevene er sendt. Brevet som er til godkjenning, er ikke sendt ennå.',
  tilbakeTilBrevet: 'Tilbake til brevet til godkjenning',
  sammeKrav: 'Brev om samme krav',
  andreBrev: 'Andre brev i saken',

  // Panelet
  omBrevet: 'Brev til godkjenning',
  lagtFram: (navn: string, d: string) => `${navn}, ${naar(d)}`,
  svarerPaa: 'Svarer på',
  mottaker: 'Mottaker',
  kommentarFra: (navn: string) => `Kommentar fra ${navn}`,
  fullmaktsoverskrift: {
    godkjenneren: overskriftene('Du'),
    saksbehandleren: overskriftene('Godkjenneren'),
  },
  ubegrensetFullmakt: 'Ubegrenset fullmakt',
  ingenVerdi: (beloep: string) =>
    `Brevet godkjenner ingen beløp eller dager. Verdien er derfor ${beloep}.`,
  dagerUtenDagmulkt: (beloep: string) =>
    `Fristforlengelsen i brevet har ingen hverdager med dagmulkt. Verdien er derfor ${beloep}.`,
  returnerUtenFullmakt: 'Returner brevet hvis du ikke har fullmakten',
  endret: 'Endret',
  foer: (hva: string) => `Før ${hva}`,
  foerUbegrenset: 'ubegrenset fullmakt',
  endretSidenFramlegging: 'Fullmakten er endret siden svaret ble lagt fram. Brevet er ikke sendt.',
  ikkeSendtEndret: 'Brevet er ikke sendt. Fullmakten ble endret mens du leste.',

  // Hva fullmakten er regnet av
  beloepetByggherrenGodkjenner: 'Beløpet byggherren godkjenner',
  beloepetSubsidiaert: 'Beløpet hvis avslaget ikke fører frem',
  beloepetTotalentreprenoerenKrever: 'Beløpet totalentreprenøren krever',
  krevd: (spor: Kravspor) => `Kravet om ${KRAVET[spor]}`,
  godkjent: { vederlag: 'Vederlagsjustering', frist: 'Fristforlengelse' },
  dagmulkten: (dager: string, hverdager: number, sats: string) =>
    `${dager} gir ${hverdager} ${hverdager === 1 ? 'hverdag' : 'hverdager'} × ${sats} i dagmulkt`,
  sum: 'Sum',
  subsidiaertVederlag:
    'For vederlaget teller beløpet byggherren godkjenner hvis avslaget ikke fører frem.',
  subsidiaereDager: (
    dager: string,
    innsigelser: InnsigelseIFristen['innsigelse'][],
    frist: string | null
  ) => {
    const grunner = innsigelser.map((i) =>
      i === 'hindring'
        ? 'innsigelsen om at fremdriften ikke er hindret'
        : `innsigelsen etter punkt ${i}`
    );
    return `Byggherren godkjenner ${dager}${frist ? ` for «${frist}»` : ''} hvis ${oppramset(grunner)} ikke fører frem.`;
  },
  ubesvartForhold:
    'Forholdet er uavklart. Fullmakten regnes av det byggherren godkjenner hvis forholdet gir grunnlag for kravet.',
  avslaattForhold:
    'Fullmakten regnes av det byggherren godkjenner hvis avslaget på forholdet ikke fører frem.',
  innsigelseMotForholdet:
    'Fullmakten regnes av det byggherren godkjenner hvis innsigelsen mot varselet etter punkt 32.2 ikke fører frem.',
  innsigelseOgAvslag:
    'Fullmakten regnes av det byggherren godkjenner hvis verken innsigelsen etter punkt 32.2 eller avslaget på forholdet fører frem.',
  ubesvarteMedInnsigelse:
    'Byggherren er enig i forholdet hvis innsigelsen mot varselet etter punkt 32.2 ikke fører frem. Derfor teller også kravene brevet ikke svarer på, med i fullmakten.',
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
    `Verdien av svaret på varselet om ${KRAVET[spor]} kan ikke beregnes.`,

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
  medFullmakt: (beloep: string) => ` med fullmakt til ${beloep}`,
  medUbegrenset: ' med ubegrenset fullmakt',
  brevetErSendt: 'Brevet er sendt',
  godkjenteDa: (navn: string, d: string) => `${navn} godkjente brevet ${naar(d)}.`,
  returnertTil: (navn: string) => `Brevet er returnert til ${navn}`,
  returnerteDa: (navn: string, d: string) => `${navn} returnerte brevet ${naar(d)}.`,
  ingentingErSendt: INGENTING_ER_SENDT,
  maaRette: (navn: string) => `${navn} må rette brevet og legge det fram på nytt.`,
  maaVelge: (navn: string) => `${navn} må velge en annen godkjenner.`,
  skrev: (navn: string, tekst: string) => `${navn} skrev: «${tekst}»`,
  lesNeste: 'Les neste brev',
  seBreveneSomVenter: 'Se brevene som venter',

  // Når brevet ikke kan godkjennes
  ikkeLenger: 'Brevet er ikke lenger til godkjenning',
  tokTilbake: (navn: string, d: string) =>
    `${navn} tok brevet tilbake ${naar(d)}. Ingenting er sendt.`,
  trengerIkke: 'Du trenger ikke gjøre noe.',
  ikkeHosDeg: 'Brevet er ikke til godkjenning hos deg',
  venterPaa: (navn: string) => `Brevet venter på godkjenning fra ${navn}.`,
  endretSak: 'Brevet kan ikke sendes slik det er',
  kravendring: ({ spor, varsel, hva }: Kravendring, navn: string) => {
    const kravet = spor === 'forhold' ? 'påberopelsen' : `kravet om ${KRAVET[spor]}`;
    const varselet = `varselet om ${KRAVET[spor]}`;
    const hvilket = varsel ? varselet : kravet;
    const etter = `etter at ${navn} la fram brevet.`;
    if (hva === 'godtatt_svar')
      return `Totalentreprenøren har godtatt det tidligere svaret på ${hvilket} ${etter}`;
    if (varsel && hva === 'endret')
      return `Totalentreprenøren har brukt varselet i et krav om ${KRAVET[spor]} ${etter}`;
    if (hva === 'falt_bort')
      return `${hvilket[0]!.toUpperCase()}${hvilket.slice(1)} er falt bort ${etter}`;
    return hva === 'ny_dato'
      ? `Totalentreprenøren har endret en dato for ${spor === 'forhold' ? kravet : `varselet eller kravet om ${KRAVET[spor]}`} ${etter}`
      : `Totalentreprenøren har ${hva} ${hvilket} ${etter}`;
  },
  endretEtter: (navn: string) => `Saken er endret etter at ${navn} la fram brevet.`,
  brevetErIkkeSendt: 'Brevet er ikke sendt.',
  nyttNummer: (nummer: number | null) =>
    `Et annet brev er sendt i saken. Dette brevet får derfor ${nummer === null ? 'et nytt nummer' : `nummer ${nummer}`}.`,
  sammeTekst: 'Teksten er den samme.',
  endretIBrevet: 'Endret i brevet',
  endretIBrevetGrunn: (navn: string) =>
    `Saken er endret etter at ${navn} la fram brevet. Teksten i brevet er derfor en annen nå.`,
  lesFoerDuGodkjenner: 'Les brevet før du godkjenner det. Du kan også returnere det.',
  somLagtFram: 'Her står brevet slik det ble lagt fram.',
  tekstenFoer: 'Da brevet ble lagt fram',
  tekstenNaa: 'Slik det blir sendt',
  tattUt: 'Avsnittet er tatt ut.',
  nyttAvsnitt: 'Avsnittet er nytt.',
  deresRef: (ref: string) => `Deres ref. ${ref}`,
  godkjennerenSerEndringen: (godkjenner: string | null) =>
    godkjenner === null
      ? 'Du må lese det slik det er nå.'
      : `${godkjenner} ser hva som er endret, og kan godkjenne eller returnere brevet.`,
  endretSakMaa: (navn: string) =>
    `Du trenger ikke gjøre noe. ${navn} må se på endringen og legge fram brevet på nytt.`,
  endretSakBortfalt: (navn: string) => `Du trenger ikke gjøre noe. ${navn} må se på endringen.`,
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
    'Brevet ble ikke sendt. Det er endret siden du åpnet det. Se over brevet og godkjenn det på nytt.',
  ikkeSendt: 'Brevet ble ikke sendt.',
  ikkeSendtTittel: 'Brevet ble ikke sendt',
  ikkeReturnertTittel: 'Brevet ble ikke returnert',
  returUkjent: 'Vi vet ikke om brevet ble returnert. Prøv igjen.',
  ikkeReturnert: 'Brevet ble ikke returnert.',

  // Når saksbehandleren legger fram brevet
  leggFramBrevet: 'Legg fram brevet',
  regnerUt: 'Regner ut fullmakten …',
  grunnlagetFeilet: 'Fullmakten og godkjennerne kunne ikke hentes',
  godkjenner: 'Godkjenner',
  godkjennerHjelp:
    'Velg en annen enn deg selv i byggherrens team i prosjektet. Listen viser ikke hvem som har fullmakten.',
  svarteUtenFullmakt: 'Svarte at fullmakten mangler',
  velgGodkjenner: 'Velg godkjenneren.',
  ikkeITeam: 'Den du valgte, er ikke lenger med i byggherrens team i prosjektet. Velg en annen.',
  ingenGodkjennere: 'Ingen kan velges som godkjenner',
  ingenGodkjennereGrunn:
    'Godkjenneren må være en annen enn deg og være med i et av byggherrens team i prosjektet. Du er den eneste som er med nå.',
  ingenGodkjennereMaa:
    'Be den som administrerer prosjektet i Catenda, om å legge til en person. Utkastet er lagret.',
  kommentarTilGodkjenneren: 'Kommentar til godkjenneren',
  naarDuLeggerFram: 'Når du legger fram brevet',
  virkningerAvFramleggingen: [
    'Godkjenneren finner brevet under «Til godkjenning» og ser kommentaren og beregningen av fullmakten.',
    'Interne notater og andre utkast følger ikke med.',
    'Brevet sendes til totalentreprenøren når godkjenneren har godkjent det.',
  ],
  // Virkningene av svaret, hos saksbehandleren og godkjenneren
  naarBrevetErSendt: 'Når brevet er sendt',
  leggFram: 'Legg fram til godkjenning',
  leggerFram: 'Legger fram …',
  lagtFramFor: (navn: string) => `Brevet er lagt fram for ${navn}`,
  ikkeLagtFram: 'Brevet ble ikke lagt fram',
  ikkeLagtFramEndret:
    'Datoen eller nummeret i brevet er endret siden du åpnet brevet. Se over det og legg det fram på nytt.',
  ikkeLagtFramSaken:
    'Brevet ble ikke lagt fram, fordi saken er endret siden du åpnet brevet. Se over saken og brevet på nytt.',
  framleggingUkjent: 'Vi vet ikke om brevet ble lagt fram',
  framleggingUkjentMaa: 'Forbindelsen ble brutt. Prøv igjen. Brevet legges bare fram én gang.',
  etBrevVenter: (navn: string) => `Et annet brev i saken er til godkjenning hos ${navn}`,
  etBrevVenterMaa:
    'Vent til det er behandlet, eller ta det tilbake før du legger fram dette. Utkastet er lagret.',
  seBrevetSomVenter: 'Se brevet som venter',
  returnertFra: (navn: string) => `Returnert fra ${navn}`,

  // Kortet på siden for saken. `navn` er tittelen på brevet.
  brevet: 'Brevet',
  tilBrevet: 'Til brevet',
  kreverNaa: (naa: string, foer: string) => `Brevet krever nå ${naa}, før ${foer}.`,
  maaBekrefte: (godkjenner: string | null) =>
    godkjenner === null
      ? 'Du må bekrefte den nye fullmakten.'
      : `${godkjenner} må bekrefte den nye fullmakten. Du trenger ikke gjøre noe.`,
  hosDeg: (navn: string) => `${navn} er til godkjenning hos deg`,
  hos: (navn: string, godkjenner: string) => `${navn} er til godkjenning hos ${godkjenner}`,
  lagtFramAvDa: (hvem: string, d: string) => `Lagt fram av ${hvem} ${naar(d)}.`,
  harVentet: (dager: number) => `Har ventet i ${dager} ${dager === 1 ? 'dag' : 'dager'}.`,
  kravetBleSendt: (hva: 'kravet' | 'varselet' | 'paaberopelsen', d: string) =>
    `${{ kravet: 'Kravet', varselet: 'Varselet', paaberopelsen: 'Påberopelsen' }[hva]} ble sendt ${dato(d)}.`,
  alleKanTaTilbake: 'Alle hos byggherren kan ta brevet tilbake til det er sendt.',
  taTilbake: 'Ta brevet tilbake',
  tarTilbake: 'Tar brevet tilbake …',
  kanIkkeSendes: (navn: string) => `${navn} kan ikke sendes slik det er`,
  taTilbakeOgSeOver: 'Ta brevet tilbake, se over endringen og legg brevet fram på nytt.',
  taTilbakeBortfalt: 'Ta brevet tilbake og se om noe i det fortsatt skal besvares.',
  seOverEndringen: 'Se over endringen før du legger fram brevet på nytt.',
  erReturnert: (navn: string, av: string) => `${navn} er returnert fra ${av}`,
  manglerFullmakt: (av: string) => `${av} har svart at fullmakten mangler`,
  sitat: (tekst: string) => `«${tekst}»`,
  velgEnMed: (fullmakt: string) => `Velg en godkjenner med ${fullmakt}.`,
  medFullmaktTil: (beloep: string) => `fullmakt til ${beloep}`,
  medFullmaktTilBrevet: 'fullmakt til å godkjenne brevet',
  rett: 'Rett brevet',
  velgAnnen: 'Velg en annen godkjenner',
  erUtkast: (navn: string) => `${navn} er et utkast igjen`,
  erTattTilbake: (navn: string) => `${navn} er tatt tilbake`,
  tokTilbakeFra: (av: string, godkjenner: string, d: string) =>
    `${av} tok brevet tilbake fra ${godkjenner} ${naar(d)}. ${INGENTING_ER_SENDT}`,
  ikkeUtkastHer: (saksbehandler: string) =>
    `Utkastet er ikke i denne nettleseren. ${saksbehandler} kan ha det i sin. Ellers må svaret skrives på nytt.`,
  fortsettUtkastet: 'Fortsett utkastet',
  altSendt: (av: string, d: string) =>
    `Brevet er alt sendt. ${av} godkjente brevet ${naar(d)}, før det ble tatt tilbake. Et nytt svar må legges fram til godkjenning hvis svaret skal endres.`,
  altBehandlet: 'Brevet ble ikke tatt tilbake. Det venter ikke lenger på godkjenning.',
  ikkeTattTilbake: 'Brevet ble ikke tatt tilbake.',
  trekkUkjent: 'Vi vet ikke om brevet ble tatt tilbake. Prøv igjen.',
  kunneIkkeHentes: 'Godkjenningen kunne ikke hentes. Et brev kan vente på godkjenning i saken.',

  // Historikken på siden for saken (U-26)
  godkjenningen: 'Godkjenningen',
  bareTeamet: 'Bare byggherren ser dette.',
  tidspunkt: naar,
  historikk: {
    fram: (av: string, til: string, paaNytt: boolean) =>
      `${av} la fram brevet ${paaNytt ? 'på nytt ' : ''}for ${til}`,
    trukket: (av: string) => `${av} tok brevet tilbake`,
    returnert: (av: string) => `${av} returnerte brevet`,
    utenFullmakt: (av: string) => `${av} svarte at fullmakten mangler, og returnerte brevet`,
    godkjent: (av: string, fullmakt: string) =>
      `${av} bekreftet ${fullmakt} og godkjente brevet. Brevet ble sendt.`,
    fullmakten: 'fullmakten',
  },
});
