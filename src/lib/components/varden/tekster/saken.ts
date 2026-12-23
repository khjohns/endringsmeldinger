import type { Brevref } from '../lesing';
import { brevref } from './felles';
import { LEGG_TIL } from './korrespondansen';
import { dato, kl, haerdet } from './format';
import { TRAADEN } from './traaden';

/** Bekreftelsen ved forkasting av et utkast. */
export const BREVUTKAST = haerdet({
  forkastSpoersmaal: 'Forkaste utkastet?',
});

export const SAKEN = haerdet({
  kontraktsforhold: 'Kontraktsforhold',
  krav: 'Krav',
  utkast: 'Utkast',
  fortsettUtkastet: 'Fortsett utkastet',
  prototype: 'Termino · eksperimentell visning',
  kommune: 'Oslo kommune',
  foretak: 'Oslobygg KF',
  kontrakten: 'Kontrakten',
  prosjekt: 'Prosjekt',
  kontraktsform: 'Kontraktsform',
  byggherre: 'Byggherre',
  entreprenoer: 'Totalentreprenør',
  opprettet: 'Opprettet',
  /** Etter «Saker» i lenken over sakstittelen til sakslisten (#2987 valg 3). */
  sakerForSkjermleseren: ', til sakslisten i prosjektet',
  laster: 'Laster saken …',
  lastefeil: 'Saken kunne ikke hentes',
  lastefeilUgyldig: (medSakslisten: boolean) =>
    medSakslisten ? 'Kontroller lenken, eller åpne saken fra sakslisten.' : 'Kontroller lenken.',
  lastefeilBeklager: 'Beklager, serveren svarte med en feil. Prøv igjen om litt.',
  lastefeilNett:
    'Beklager, vi fikk ikke svar fra serveren. Kontroller nettforbindelsen, og prøv igjen.',
  lastefeilDetaljer: (aarsak: string) => `Teknisk melding: ${aarsak}`,
  sistForsoekt: (d: string) => `Sist forsøkt ${kl(d)}.`,
  manglerBrev: {
    sendt: 'Brevet er sendt, men siden er ikke oppdatert. Derfor vises det ikke her ennå.',
    lagtTil:
      'Korrespondansen er lagt til, men siden er ikke oppdatert. Derfor vises den ikke her ennå.',
    tidligere:
      'Siden er ikke oppdatert, så et brev du sendte eller la til tidligere, vises ikke her ennå.',
  },
  /** Under kvitteringen, som sier hva som er sendt eller lagt til. */
  ikkeOppdatert: 'Siden er ikke oppdatert, så det vises ikke her ennå.',
  utdatert: 'Siden er ikke oppdatert, så saken kan være endret siden du åpnet den.',
  oppdater: 'Oppdater siden',
  proevIgjen: 'Prøv igjen',
  proever: 'Prøver igjen …',
  finnesIkke: 'Saken finnes ikke, eller du har ikke tilgang til den',
  finnesIkkeForklaring: 'Kontroller lenken. Er du med i prosjektet, finner du saken i sakslisten.',
  tilSakslisten: 'Til sakslisten',
  /** Panelet til venstre som saksomslaget (panel B i `vederlagsoversikt.html`, #1899). */
  sporene: 'Forholdet og kravene i saken',
  partene: 'Partene',
  /** Står for midtprikken, som skjermleseren ikke leser. */
  skilleForSkjermleseren: ', ',
  /** Brevene som utgjør enigheten i sporet, i rekkefølgen i saken: «brev 5 og 6». */
  brevene: (b: Brevref[]) => {
    const ledd = b.every((x) => x.nummer !== null)
      ? b.map((x) => String(x.nummer))
      : b.map(brevref);
    const liste = ledd.length > 1 ? `${ledd.slice(0, -1).join(', ')} og ${ledd.at(-1)}` : ledd[0];
    return b.every((x) => x.nummer !== null) ? `brev ${liste}` : liste;
  },
  saksoversikt: (kode: string) => `Saksoversikt ${kode}`,
  /** OV-U86. */
  dokumentasjonIkkeSendt: 'Saken har dokumentasjon som er registrert, men ikke sendt herfra.',
  /** MM-U44, OV-U4. */
  ikkeForstaatt: `Saken har en hendelse som ikke kan leses. Kravene, svarene og fristene i saken vises derfor ikke. Brev kan ikke sendes herfra. Et varsel med frist sender du på annen måte, og legger til i saken etterpå med «${LEGG_TIL.tittel}».`,
  /** DL-U17 punkt 10 og OV-U123, også i sakslisten. */
  kontraktInaktiv:
    'Kontrakten er inaktiv. Sakene og brevene kan leses, men partene kan bare sende innlegg herfra. Fristene løper likevel. Et varsel med frist må sendes på en annen avtalt måte. Det kan legges til i saken med datoen det ble sendt, når kontrakten er aktiv igjen.',
  /** Navnet på lenken til saken i Catenda, ved lenken «Saker» (#2994). */
  iCatenda: 'Åpne saken i Catenda',
  /** Den synlige teksten i lenken til saken i Catenda (#2994). */
  catenda: 'Catenda',
  /** Som i tråden, med dagene som er igjen (system.md, «Det samme utenfor tråden»). */
  akseptfrist: TRAADEN.akseptfrist,
  /** U-6 i BF-46: aksepten er sendt etter akseptfristen, uten tolkning (HF-U23 punkt 7). */
  akseptEtterFristen: (frist: string) => `Aksepten er sendt etter akseptfristen ${dato(frist)}`,
  ikkeTilgjengelig: 'Dette er ikke tilgjengelig ennå.',
});
