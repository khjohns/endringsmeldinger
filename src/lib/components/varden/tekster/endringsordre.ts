import type { Spor } from '#kjerne/typer.ts';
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
  /** EO-U80, EO-U86: endringsordren er byggherrens nye svar på forholdet i saken. */
  nyttSvar: (
    sak: string,
    {
      svaret,
      betinget,
    }: { svaret: 'innsigelse' | 'avslag'; betinget: readonly ('vederlag' | 'frist')[] }
  ) => {
    const kravene = oppramset(
      betinget.map((s) => (s === 'vederlag' ? 'vederlagsjustering' : 'fristforlengelse'))
    );
    const [svarene, dem] =
      betinget.length > 1
        ? [`Svarene på kravene om ${kravene}`, 'dem']
        : [`Svaret på kravet om ${kravene}`, 'kravet'];
    return [
      `I ${sak} har byggherren ${svaret === 'innsigelse' ? 'en innsigelse etter punkt 32.2' : 'avslått forholdet'}.`,
      ...(betinget.length
        ? [`${svarene} gjelder bare hvis forholdet gir grunnlag for ${dem}.`]
        : []),
      'Endringsordren sier at byggherren er enig i forholdet.',
      ...(betinget.length ? ['Da faller vilkåret bort.'] : []),
    ].join(' ');
  },
  sakstittel: 'Tittel',
  sakstittelHjelp: 'Står i sakslisten og i brevet.',
  endringen: 'Endringen',
  /** EO-U71, når ingen av sakene gjelder en endring. Ved nei heter delen som i brevet. */
  paaleggerEndring: 'Pålegger endringsordren også en endring?',
  paaleggerEndringHjelp: 'Ingen av sakene gjelder en endring.',
  ja: 'Ja',
  nei: 'Nei',
  svarPaaPaalegget: 'Svar på om endringsordren også pålegger en endring.',
  utenPaalegg: 'Beskrivelse',
  byggherrensBeskrivelse: 'Byggherrens beskrivelse',
  beskrivelseUtenPaaleggHjelp: 'Beskriv det endringsordren gjelder. Brevet har ikke noe pålegg.',
  beskrivUtenPaalegg: 'Beskriv det endringsordren gjelder.',
  beskrivelse: 'Beskrivelse av endringen',
  beskrivelseHjelp:
    'Beskriv hele endringen. Ta med følgene endringen har for SHA og kvalitet. Beskrivelsen er byggherrens pålegg.',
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
  fyllUt: 'Fyll ut',
  fyllUtPost: (nr: string) => `Fyll ut ${nr}`,
  kravetISaken: (sak: string) => `Kravet i ${sak}`,
  svar: 'Svar',
  svarPaa: (krav: string) => `Svar på ${krav}`,
  endreValget: (krav: string) => `Endre svaret på ${krav}`,
  ingenPost: 'Ingen post',
  avslaas: 'Avslås',
  ikkeUtfylt: 'Ikke fylt ut',
  samlet: (n: number) => `Samlet for ${antallKrav(n)}`,
  /** Kravet inne i en setning, som i avvisningen fra kjernen (`KRAV_UTEN_VALG`). */
  omKravposten: (betegnelse: string, sak: string) => `kravposten ${betegnelse} i ${sak}`,
  omFristkravet: (sak: string) => `kravet om fristforlengelse i ${sak}`,
  // Den åpne posten.
  kraveneIPosten: 'Kravene posten gjelder',
  kraveneIPostenHjelp: (spor: 'vederlag' | 'frist') =>
    spor === 'vederlag'
      ? 'Velg flere krav når beløpet ikke kan fordeles på kravene.'
      : 'Velg flere krav når dagene ikke kan fordeles på kravene.',
  harPosten: (nr: string) => `Kravet har posten ${nr}.`,
  utenPost: 'Kravet har ingen post.',
  avslaatt: 'Kravet avslås.',
  /** #opplosning i skissen: kravet som er tatt ut, står uten post. */
  tattUt: (krav: string, nr: string) =>
    `${krav} står uten post når det tas ut av ${nr}. Kontroller beløpet i ${nr}.`,
  tattUtFristen: (krav: string, nr: string) =>
    `${krav} står uten post når det tas ut av ${nr}. Kontroller dagene i ${nr}.`,
  /** #samling i skissen: posten kravet sto i, fjernes når den står uten krav. */
  fjernesVedSamling: (nr: string) => `${nr} fjernes hvis kravet samles her.`,
  formnavn: {
    tilbud: 'Fast sum',
    enhetspriser: 'Kontraktens enhetspriser',
    justerte: 'Justerte enhetspriser',
    regningsarbeid: 'Regningsarbeid',
  },
  /** Etikettene i oppgjørsfeltene (`Oppgjoersfelt`), som i kravskjemaet. */
  oppgjoersfeltene: {
    beloep: 'Beløp',
    beloepHjelp: 'Beløpet er byggherrens tilbud.',
    overslag: 'Overslag',
    overslagHjelp: 'Overslaget står i brevet. Det er en opplysning, ikke et tilbud.',
  },
  overslagKort: (beloep: string) => `Overslag ${beloep}`,
  overslagetTilTe: (beloep: string) => `Totalentreprenøren har oppgitt et overslag på ${beloep}.`,
  brukOverslaget: 'Bruk overslaget',
  antallDager: 'Antall dager fristen forlenges',
  antallDagerSamlet: 'Antall dager fristen forlenges for kravene samlet',
  svaretGa: (dager: string, frist: string) => `Byggherrens svar ga ${dager} for ${frist}.`,
  /** Kravet er mot en endringsordre, så dagene kan også komme fra postene som står (EO-U73, EO-U84). */
  etterSvaret: (dager: string, frist: string) =>
    `Etter byggherrens svar er det ${dager} for ${frist}.`,
  /** EO-U84: dagene i de bestridte postene som det ikke er krevd noe for. */
  staarUendret: (dager: string, flere: boolean) =>
    `${flere ? 'De bestridte postene gir til sammen' : 'Posten som er bestridt, gir'} ${dager}. Totalentreprenøren krever ingen endring av dem.`,
  medDagerSomStaar: (dager: string) =>
    `De bestridte postene gir også ${dager} som totalentreprenøren ikke krever endret. Ta dem med i antallet.`,
  avvikerFraDagene: 'Posten avviker fra dagene i byggherrens svar.',
  avvikerFraDageneEtterSvaret: 'Posten avviker fra dagene etter byggherrens svar.',
  brukDagene: (dager: string) => `Bruk ${dager}`,
  ferdig: 'Ferdig',
  fjernPosten: 'Fjern posten',
  avslaaKravet: 'Avslå kravet',
  /** EO-U49 punkt 69: kravet uten post (#post-uten-krav i skissen). */
  utenValgTekst:
    'Velg om kravet inngår i en post, eller om byggherren avslår det. Uten et valg kan endringsordren ikke sendes.',
  egenPost: 'Gi kravet en egen post',
  svaretPaaKravet: 'Hvordan svarer endringsordren på kravet?',
  teKrever: (hva: string) => `Totalentreprenøren krever ${hva}.`,
  inngaarIPost: (nr: string) => `Inngår i ${nr}`,
  /** EO-U49 punkt 70: avslaget er byggherrens standpunkt, ikke et tilbud. */
  avslaattTekst: 'Avslaget er byggherrens standpunkt til kravet, ikke et tilbud.',
  sumFasteBeloep: 'Sum faste beløp',
  // Hva som mangler før brevet kan lages.
  velgForm: (nr: string) => `Velg oppgjørsformen i ${nr}.`,
  velgEnhetsprisene: (nr: string) => `Velg om enhetsprisene i ${nr} er kontraktens eller justerte.`,
  skrivBeloepet: (nr: string) => `Skriv beløpet i ${nr}.`,
  beloepetKanIkkeLeses: (nr: string) =>
    `Beløpet i ${nr} kan ikke leses. Skriv et beløp i hele kroner.`,
  overslagetKanIkkeLeses: (nr: string) =>
    `Overslaget i ${nr} kan ikke leses. Skriv et beløp i hele kroner.`,
  overslagetOver0: (nr: string) =>
    `Overslaget i ${nr} må være over 0 kr. La feltet stå tomt uten overslag.`,
  skrivDagene: (nr: string) => `Skriv dagene i ${nr} som et helt tall.`,
  velgForKravet: (krav: string) => `Velg en post for ${krav}, eller avslå det.`,
  // Panelet til høyre, med punktene i brevet (skissen versjon 12).
  panel: 'Punktene i brevet',
  beskrevet: 'Beskrevet',
  ikkeBeskrevet: 'Ikke beskrevet',
  seBrevet: 'Se brevet før sending',
  forkastTittel: 'Forkaste endringsordren?',
  forkastTekst:
    'Endringsordren sendes ikke, og EO-saken opprettes ikke. Det du har skrevet, slettes. Det kan ikke gjøres om.',
  mangler: 'Dette mangler før brevet kan lages:',
  skrivTittelen: 'Skriv tittelen.',
  beskrivEndringen: 'Beskriv endringen.',
  ventPaaSakene: 'Vent til sakene er hentet.',
  ingenMerking: 'Nummeret til endringsordren kunne ikke hentes, så brevet kan ikke vises.',
  // Brevkontrollen.
  sendTekst: 'Send til totalentreprenøren',
  /** U-29 i BF-06: byggherren bekrefter brevet og sakene som stenges. */
  kontrollert: 'Jeg har kontrollert brevet og sakene som stenges',
  tilbakeTil: 'skjemaet',
  /** EO-U49 punkt 8 og 12: sakene endringsordren omfatter, stenges når den er sendt. */
  stenges: (sakene: string[]) =>
    `${oppramset(sakene)} stenges. Krav, svar og trekk i ${sakene.length > 1 ? 'dem' : 'den'} avvises etter det.`,
  /** EO-U49 punkt 69 og 70: kravene byggherren avslår, står før sendingen. */
  avslaar: (krav: string[]) => `Endringsordren avslår ${oppramset(krav)}.`,
  sendes: 'Endringsordren sendes til totalentreprenøren og står i en ny sak. Ingen saker stenges.',
  usikkert: {
    tittel: 'Vi vet ikke om endringsordren ble sendt',
    forklaring:
      'Prøv å sende igjen. Ble den sendt, får du kvitteringen, og den sendes ikke to ganger.',
  },
  sendt: 'Endringsordren er sendt til totalentreprenøren.',
  // Saksomslaget (#3000, «Knyttet til» i `grunnlagsoversikt-v2.html`).
  knyttetTil: 'Knyttet til',
  omfatterDenne: 'Endringsordren omfatter denne saken',
  /** Endringsordren i kortene i saken den omfatter (#3720), med en av setningene etter navnet. */
  navnet: { foerNummeret: 'Endringsordre', utenNummer: 'Endringsordren' },
  /** Raden for byggherren i «Tilknyttede krav». */
  svarI: { foerNummeret: 'Svar i endringsordre', utenNummer: 'Svar i endringsordren' },
  /** I datolinja, etter «besvart i» (#3728). */
  iDatolinja: { foerNummeret: 'endringsordre', utenNummer: 'endringsordren' },
  erSvaret: (spor: Spor) =>
    `er byggherrens svar på ${spor === 'forhold' ? 'påberopelsen' : 'kravet'}.`,
  omfatterSaken: 'omfatter saken.',
});
