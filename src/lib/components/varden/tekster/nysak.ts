import { GRENSEN_FOR_VEDLEGG } from './felles';
import { dato, haerdet } from './format';

/** Skjemaet for ny sak (BF-05, skissen versjon 3 med funnene F-1–F-8). */
export const NYSAK = haerdet({
  tittel: 'Nytt krav om endringsordre',
  forholdet: 'Forholdet du påberoper',
  forholdetHjelp: 'Velg bestemmelsen i kontrakten pålegget eller forholdet faller inn under.',
  sok: 'Søk etter forhold eller punkt',
  ingenTreff: 'Ingen forhold passer med søket.',
  antallTreff: (n: number) =>
    n === 0
      ? NYSAK.ingenTreff
      : n === 1
        ? 'Ett forhold passer med søket.'
        : `${n} forhold passer med søket.`,
  endre: 'Endre',
  staarFastInnledning: 'Forholdet står fast når brevet er sendt.',
  staarFast: 'Vil du påberope et annet forhold senere, oppretter du en ny sak.',
  sakstittel: 'Tittel på saken',
  sakstittelHjelp: 'Står i sakslisten og i brevet.',
  // Saken den nye kommer fra (GR-U40 punkt 9, VS-U146 punkt 20).
  fraSak: 'Saken den nye kommer fra',
  fraSakHjelp: 'Sakene viser til hverandre. Nevn saken i beskrivelsen hvis den skal stå i brevet.',
  ingenSakValgt: 'Ingen sak valgt',
  /** Designdelen i GR-U40. */
  fraSakStaar: (sak: string) => `Det som er krevd, svart og godtatt i ${sak}, står som før.`,
  fraSakVurderesIkke:
    'Det vurderes ikke her om kravet er omfattet av noe som er godkjent eller godtatt før, eller om varsler og frister er ivaretatt.',
  viserTilHverandre: (sak: string) => `Den nye saken og ${sak} viser til hverandre.`,
  beskrivelseHjelp: 'Hva som skjedde, når og hvordan, og hvorfor du mener det er en endring.',
  endringsordre: 'Endringsordrens nummer eller dato',
  /** GR-U40 punkt 7: endringsordren står fast, som forholdet. */
  endringsordreHjelp: 'Står fast når brevet er sendt.',
  vedlegg: 'Vedlegg',
  vedleggHjelp: `For eksempel pålegget selv, en tegning eller et referat. Hver fil kan være opptil ${GRENSEN_FOR_VEDLEGG}.`,
  velgFiler: 'Velg filer',
  lasterOpp: (filnavn: string) => `Laster opp ${filnavn} …`,
  fjernVedlegg: 'Fjern',
  fjernVedleggNavn: (filnavn: string) => `Fjern ${filnavn}`,
  forStorFil: (filnavn: string) =>
    `${filnavn} er større enn ${GRENSEN_FOR_VEDLEGG}. Velg en mindre fil.`,
  vedleggFeilet: (filnavn: string, melding: string) => `${filnavn} ble ikke lastet opp. ${melding}`,
  ventPaaOpplastingen: 'Vent til vedleggene er lastet opp.',
  /** LV-U46: en annen sak fikk nummeret før brevet ble sendt. */
  ingenMerking: 'Sakens nummer kunne ikke hentes, så brevet kan ikke vises.',
  // Panelet til høyre, som i de andre skjemaene i Varden (F-1).
  panel: 'Hovedlinjene i påberopelsen',
  panelTom: 'Velg forholdet, så vises påberopelsen.',
  // Tidslinja under panelet, med datoene TE fyller ut (oppdragsgiver 02.11, #1492).
  tidslinjeDato: (paalegg: boolean) => (paalegg ? 'Mottok pålegget' : 'Klar over forholdet'),
  oppgisIBrevet: 'Oppgis i påberopelsen',
  tidslinjeSendes: 'Påberopelsen sendes',
  naarDuSender: 'I dag når du sender',
  linjeForholdet: 'Forholdet',
  linjeTittel: 'Tittel på saken',
  // Der punkt 32.2 gjelder, sier brevet at TE varsler etter bestemmelsen (GR-U31, D-6).
  linjeVarsel: 'Varsel',
  varslerEtter322: 'Brevet varsler etter punkt 32.2',
  linjeVedlegg: 'Vedlegg',
  ingenVedlegg: 'Ingen vedlegg',
  seBrevet: 'Se brevet før sending',
  forkastTittel: 'Forkaste den nye saken?',
  forkastTekst:
    'Saken opprettes ikke, og brevet sendes ikke. Det du har skrevet, slettes. Det kan ikke gjøres om.',
  mangler: 'Dette mangler før brevet kan lages:',
  velgForholdet: 'Velg forholdet.',
  skrivTittelen: 'Skriv tittelen.',
  beskriv: (paalegg: boolean) => (paalegg ? 'Beskriv pålegget.' : 'Beskriv forholdet.'),
  datoen: (paalegg: boolean) =>
    paalegg
      ? 'Når mottok totalentreprenøren pålegget?'
      : 'Når ble totalentreprenøren klar over forholdet?',
  oppgiDatoen: (paalegg: boolean) =>
    paalegg
      ? 'Oppgi når totalentreprenøren mottok pålegget.'
      : 'Oppgi når totalentreprenøren ble klar over forholdet.',
  /** Uten datoen brevet får: klokka i basen avgjør den, og den kan avvike fra nettleserens (BF-46 U-5). */
  etterBrevet: (d: string) =>
    `Datoen ${dato(d)} er etter datoen brevet sendes. Skriv en tidligere dato.`,
  oppgiEndringsordren: 'Oppgi endringsordren.',
  virkning: 'Saken opprettes og forholdet står fast når brevet sendes.',
  sendTekst: 'Send til byggherren',
  tilbakeTil: 'skjemaet',
  // Et nytt forsøk sender samme saks-ID og kommando-ID, så serveren gir kvitteringen (#1526).
  usikkert: {
    tittel: 'Vi vet ikke om saken ble opprettet',
    forklaring:
      'Saken kan være opprettet og brevet sendt. Det blir bare én sak og ett brev hvis du sender igjen.',
  },
  kvittering: 'Påberopelsen er sendt.',
  avbrutt: 'Brevet er ikke sendt, og ingen sak er opprettet.',
  /** Den første påberopelsen i en sak som finnes, som en sak fra en topic (#2680). */
  iSaken: {
    tittel: 'Påberopelse av forholdet',
    forkastTittel: 'Forkaste påberopelsen?',
    forkastTekst: 'Brevet sendes ikke. Det du har skrevet, slettes. Det kan ikke gjøres om.',
    virkning: 'Forholdet står fast når brevet sendes.',
  },
});
