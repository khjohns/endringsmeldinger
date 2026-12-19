import { haerdet, oppramset } from './format';

const TALLORD = ['null', 'ett', 'to', 'tre', 'fire', 'fem', 'seks', 'sju', 'åtte', 'ni', 'ti'];
const antallKrav = (n: number) => `${TALLORD[n] ?? n} krav`;

/**
 * Skjemaet for endringsordren (BF-06, skissen `endringsordre-v12.html`, #3000): byggherrens del
 * med postene og avslagene (EO-U49 punkt 21–23, 69 og 70), uten godkjenningen (#818).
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
  // Postene (skissen versjon 12, `#utkast`). «Post» er ordet i malen, ikke «utsagn» (BF-06).
  vederlaget: 'Vederlagsjustering',
  fristen: 'Fristforlengelse',
  beloepeneEksMva: 'Beløpene er eks. mva.',
  ingenKrav: (spor: 'vederlag' | 'frist') =>
    spor === 'vederlag'
      ? 'Sakene har ingen krav om vederlagsjustering.'
      : 'Sakene har ingen krav om fristforlengelse.',
  postkolonne: 'Post',
  gjelderKolonne: 'Gjelder',
  krevdKolonne: 'Krevd',
  endringsordrenKolonne: 'Endringsordren',
  endre: 'Endre',
  endrePost: (nr: string) => `Endre ${nr}`,
  svar: 'Svar',
  svarPaa: (krav: string) => `Svar på ${krav}`,
  endreValget: (krav: string) => `Endre svaret på ${krav}`,
  ingenPost: 'Ingen post',
  avslaas: 'Avslås',
  ikkeUtfylt: 'Ikke fylt ut',
  samlet: (n: number) => `Samlet for ${antallKrav(n)}`,
  produktivitet: 'Særskilt vederlagsjustering',
  /** Kravet inne i en setning, som i avvisningen fra kjernen (`KRAV_UTEN_VALG`). */
  omKravposten: (betegnelse: string, sak: string) => `kravposten ${betegnelse} i ${sak}`,
  omProduktiviteten: (sak: string) => `den særskilte vederlagsjusteringen i ${sak}`,
  omFristkravet: (sak: string) => `kravet om fristforlengelse i ${sak}`,
  // Den åpne posten.
  kraveneIPosten: 'Kravene posten gjelder',
  kraveneIPostenHjelp: (spor: 'vederlag' | 'frist') =>
    spor === 'vederlag'
      ? 'Velg flere krav når beløpet ikke kan fordeles på kravene.'
      : 'Velg flere krav når dagene ikke kan fordeles på kravene.',
  krevd: (hva: string) => `krevd ${hva}`,
  harPosten: (nr: string) => `har posten ${nr}`,
  utenPost: 'ingen post',
  avslaatt: 'avslått',
  /** #opplosning i skissen: kravet som er tatt ut, står uten post. */
  tattUt: (krav: string, nr: string) =>
    `${krav} står uten post når det tas ut av ${nr}. Kontroller beløpet i ${nr}.`,
  tattUtFristen: (krav: string, nr: string) =>
    `${krav} står uten post når det tas ut av ${nr}. Kontroller dagene i ${nr}.`,
  /** #samling i skissen: posten kravet sto i, fjernes når den står uten krav. */
  fjernesVedSamling: (nr: string) => `${nr} fjernes hvis kravet samles her.`,
  form: 'Oppgjørsform',
  former: [
    {
      verdi: 'tilbud' as const,
      tekst: 'Fast sum',
      forklaring: 'Ett fast beløp for arbeidet (punkt 34.2.1).',
    },
    {
      verdi: 'enhetspriser' as const,
      tekst: 'Kontraktens enhetspriser',
      forklaring: 'Arbeidet gjøres opp etter enhetsprisene i kontrakten (punkt 34.3.1).',
    },
    {
      verdi: 'justerte' as const,
      tekst: 'Justerte enhetspriser',
      forklaring: 'Enhetsprisene i kontrakten justeres for avviket (punkt 34.3.2).',
    },
    {
      verdi: 'regningsarbeid' as const,
      tekst: 'Regningsarbeid',
      forklaring: 'Arbeidet gjøres opp etter kostnadene, med påslag (punkt 34.4).',
    },
  ],
  formnavn: {
    tilbud: 'Fast sum',
    enhetspriser: 'Kontraktens enhetspriser',
    justerte: 'Justerte enhetspriser',
    regningsarbeid: 'Regningsarbeid',
  },
  beloep: 'Beløp',
  overslag: 'Overslag',
  overslagHjelp: 'Overslaget står i brevet. Det er en opplysning, ikke et tilbud.',
  overslagKort: (beloep: string) => `Overslag ${beloep}`,
  overslagetTilTe: (beloep: string) => `Totalentreprenøren har oppgitt et overslag på ${beloep}.`,
  brukOverslaget: 'Bruk overslaget',
  antallDager: 'Antall dager fristen forlenges',
  antallDagerSamlet: 'Antall dager fristen forlenges for kravene samlet',
  enigeOm: (dager: string, frist: string) => `Partene er enige om ${dager} for ${frist}.`,
  avvikerFraEnigheten: 'Posten avviker fra den registrerte enigheten.',
  brukDagene: (dager: string) => `Bruk ${dager}`,
  ferdig: 'Ferdig',
  fjernPosten: 'Fjern posten',
  avslaaKravet: 'Avslå kravet',
  /** EO-U49 punkt 69: kravet uten post (#post-uten-krav i skissen). */
  utenValgTittel: (krav: string) => `${krav[0].toUpperCase()}${krav.slice(1)} har ingen post`,
  utenValgTekst:
    'Velg om kravet inngår i en post, eller om byggherren avslår det. Uten et valg kan endringsordren ikke sendes.',
  egenPost: 'Gi kravet en post',
  inngaarIPost: (nr: string) => `Inngår i ${nr}`,
  /** EO-U49 punkt 70: avslaget er byggherrens standpunkt, ikke et tilbud. */
  avslaattTittel: (krav: string) => `Byggherren avslår ${krav}`,
  avslaattTekst: 'Avslaget er byggherrens standpunkt til kravet, ikke et tilbud.',
  angreAvslaget: 'Angre avslaget',
  lukkValget: 'Lukk',
  sumFasteBeloep: 'Sum faste beløp',
  // Hva som mangler før brevet kan lages.
  velgForm: (nr: string) => `Velg oppgjørsformen i ${nr}.`,
  skrivBeloepet: (nr: string) => `Skriv beløpet i ${nr}.`,
  beloepetKanIkkeLeses: (nr: string) =>
    `Beløpet i ${nr} kan ikke leses. Skriv et beløp i hele kroner.`,
  overslagetKanIkkeLeses: (nr: string) =>
    `Overslaget i ${nr} kan ikke leses. Skriv et beløp i hele kroner.`,
  skrivDagene: (nr: string) => `Skriv dagene i ${nr} som et helt tall.`,
  velgForKravet: (krav: string) => `Velg en post for ${krav}, eller avslå det.`,
  // Panelet til høyre, med punktene i brevet (skissen versjon 12).
  panel: 'Punktene i brevet',
  beskrevet: 'Beskrevet',
  ikkeBeskrevet: 'Ikke beskrevet',
  ingenKonsekvenser: 'Ingen',
  ubesvart: 'Ikke besvart',
  seBrevet: 'Se brevet før sending',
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
  /** EO-U49 punkt 8 og 12: sakene endringsordren omfatter, lukkes når den er sendt. */
  lukkes: (sakene: string[]) =>
    `${oppramset(sakene)} lukkes. Krav, svar og trekk i ${sakene.length > 1 ? 'dem' : 'den'} avvises etter det.`,
  /** EO-U49 punkt 69 og 70: kravene byggherren avslår, står før sendingen. */
  avslaar: (krav: string[]) => `Endringsordren avslår ${oppramset(krav)}.`,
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
