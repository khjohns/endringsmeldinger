import { opplistet, PARTEN, stor } from '#kjerne/frosset/brevdeler.ts';
import { medBeskrivelsen } from '#kjerne/frosset/ordlyd.ts';
import { dager, kroner } from '#kjerne/frosset/tekst.ts';
import { SVARTITTEL_PAA_VARSELET, svaretGjelder } from '#kjerne/frosset/brevtittel.ts';
import type { Subsidiaergrunn } from '#kjerne/regler/forhold.ts';
import type {
  Kravpost,
  Kravpostvarselhjemmel,
  Oppgjoersform,
  Part,
  Spor,
  Svar,
  SvarbarVarselhjemmel,
} from '#kjerne/typer.ts';
import type { Regel } from '../kommandoer';
import type { Brevref } from '../lesing';
import { BREVSTEG, brevref, brevrefStor, metodenavn } from './felles';
import { dato, kl, haerdet } from './format';

/** Forutsetningen om et sent varsel i svarskjemaene (#2183, G-2). */
export const innsigelsenOmVarselet = haerdet(
  (hjemmel: string) => `innsigelsen om at varselet etter punkt ${hjemmel} kom for sent`
);

// Spørsmålet om varselet og nei-svaret med virkningen, per bestemmelse, i svaret på kravet og på
// varselet som står alene (#3016, #3018, #3022).
const UTEN_OPPHOLD = 'Ble det varslet uten ugrunnet opphold?';
const MANGLER_UTEN_OPPHOLD = 'Velg om varselet ble gitt uten ugrunnet opphold.';
const VARSELVALGET: Record<
  SvarbarVarselhjemmel,
  { spoersmaal: string; nei: string; mangler: string }
> = {
  '33.4': { spoersmaal: UTEN_OPPHOLD, nei: 'Nei, kravet er tapt', mangler: MANGLER_UTEN_OPPHOLD },
  '34.1.2': { spoersmaal: UTEN_OPPHOLD, nei: 'Nei, kravet er tapt', mangler: MANGLER_UTEN_OPPHOLD },
  '34.1.3': {
    spoersmaal: UTEN_OPPHOLD,
    nei: 'Nei, påløpte utgifter er tapt',
    mangler: MANGLER_UTEN_OPPHOLD,
  },
  '34.3.3': {
    spoersmaal: UTEN_OPPHOLD,
    nei: 'Nei, justeringen begrenses',
    mangler: MANGLER_UTEN_OPPHOLD,
  },
  '34.4': {
    spoersmaal: 'Ble det varslet før regningsarbeidet ble satt i gang?',
    nei: 'Nei, kostnadene begrenses',
    mangler: 'Velg om varselet ble gitt før regningsarbeidet ble satt i gang.',
  },
};

const FORMKNAPP: Record<Oppgjoersform, string> = {
  tilbud: 'Fast sum',
  enhetspriser: 'Enhetspriser',
  regningsarbeid: 'Regningsarbeid',
};

export const SKJEMA = haerdet({
  /** Brevdataene i hodet på utkastet (system.md, #2178). */
  brevTil: (nummer: number | null, mottaker: string) =>
    `${nummer === null ? 'Brev' : `Brev ${nummer}`} til ${mottaker}`,
  vaarRef: (merking: string) => `Vår ref. ${merking}`,
  datoVedSending: 'Datoen settes ved sending',
  overskrift: 'Svar på kravet',
  // Omtalen av registrert korrespondanse har datoen i seg (LV-U45).
  /**
   * Brevet svaret gjelder, og sporet når det er gjeldende krav eller påberopelse: «Svarer på
   * gjeldende krav i brev 5 …» (system.md, «Det samme utenfor tråden»).
   */
  svarerPaa: (b: Brevref & { avsender: Part; sendt: string | null }, gjeldendeI?: Spor) =>
    `Svarer på ${gjeldendeI ? `gjeldende ${gjeldendeI === 'forhold' ? 'påberopelse' : 'krav'} i ` : ''}` +
    (b.nummer === null && b.omtale
      ? b.omtale
      : `${brevref(b)} fra ${PARTEN[b.avsender]}, ${dato(b.sendt ?? b.registrert)}`),
  // U-13, T-2 og T-4 i BF-08.
  forrigeSvar: (b: Brevref, endringsordre = false) =>
    `Det forrige svaret er ${brevref(b)}, og det står som det ble sendt${endringsordre ? ', også endringsordren i det' : ''}.`,
  // På smal skjerm åpnes brevet i skjemaet, ikke ved siden av.
  lesBrevet: 'Les brevet ved siden av',
  lesBrevetHer: 'Les brevet',
  lukkBrevet: 'Lukk brevet',
  varselPunktTittel: 'Varselet om vederlagsjustering',
  // Standpunktet til varselet i leselinja og panelet før brevet kan lages (#3021).
  komITide: 'Kom i tide',
  komForSent: 'Kom for sent',
  klarOver: (d: string, b: Brevref) =>
    `Totalentreprenøren oppgir at totalentreprenøren ble klar over forholdet ${dato(d)} (${brevref(b)}).`,
  // For registrert korrespondanse har omtalen datoen totalentreprenøren oppgir, og avstanden regnes til den
  // (LV-U45, #1596).
  kravSendt: (d: string, b: Brevref) =>
    b.omtale && b.art === 'registrert'
      ? `Kravet om vederlagsjustering står i ${b.omtale}.`
      : `Kravet om vederlagsjustering ble sendt ${dato(d)} (${brevref(b)}).`,
  avstand: (dager: number) =>
    `${dager} kalenderdager fra datoen totalentreprenøren oppgir til kravet ble sendt.`,
  // Varselet etter punkt 34.1.2 og 34.1.3 annet ledd i svaret på vederlagskravet, og etter punkt
  // 33.4 i svaret på fristkravet: vilkåret i spørsmålet og virkningen i svaret (#3016, #3018).
  varsletUtenOpphold: UTEN_OPPHOLD,
  ja: 'Ja',
  nei: 'Nei',
  neiKravetTapt: VARSELVALGET['34.1.2'].nei,
  neiUtgifteneTapt: VARSELVALGET['34.1.3'].nei,
  varselvalget: (h: SvarbarVarselhjemmel) => VARSELVALGET[h],
  manglerUtenOpphold: MANGLER_UTEN_OPPHOLD,
  // Datoene ved varselet som rader med navn, dato og kilde (#3016).
  datorader: {
    klarOverForholdet: 'Klar over forholdet',
    klarOverUtgiftene: 'Klar over utgiftene',
    varslet: 'Varslet',
    kravetSendt: 'Kravet sendt',
    tidBrukt: 'Tid brukt',
    tidTilKravet: 'Tid til kravet',
    ikkeOppgitt: 'Ikke oppgitt',
    oppgittI: (b: Brevref) => `oppgitt av totalentreprenøren i ${brevref(b)}`,
    rettetI: (b: Brevref) => `rettet i ${brevref(b)}`,
    kalenderdager: (n: number) => `${n} kalenderdager`,
  },
  // Oppgjørsformen som knapperad med bare formen, og formen totalentreprenøren har tilbudt eller
  // krevd merket i knappen (#3016).
  formSpoersmaalKort: 'Oppgjørsform',
  formKnapp: (m: Oppgjoersform) => FORMKNAPP[m],
  krevd: 'krevd',
  tilbudtLest: (beloep: number) => `Fast sum, totalentreprenørens tilbud, ${kroner(beloep)}`,
  krevdLest: (m: Oppgjoersform) => `${FORMKNAPP[m]}, krevd av totalentreprenøren`,
  heleKnapp: 'Hele',
  // Kravet om spesifisert tilbud under oppgjørsformen; posten står for skjermleseren (#3016).
  krevTilbud: 'Krev spesifisert tilbud',
  tilbudFor: (post: string) => `for ${post}`,
  kravposten: 'kravposten',
  delerKnapp: 'Deler',
  // Svaret på oppgjørsformen, for fast sum og for en beregningsregel (#1756, prototype v3 `#svar`).
  godkjenner: (m: Oppgjoersform) => `${m === 'tilbud' ? 'Godkjenner' : 'Godtar'} ${metodenavn(m)}`,
  menerForm: (m: Regel) => `Mener ${metodenavn(m)}`,
  godkjennerIkkeRegel: (m: Regel) => `Godtar ikke ${metodenavn(m)}`,
  kreverTilbudKort: 'krever spesifisert tilbud',
  // Punkt 34.4: normalsvaret er en setning, unntaket en lenke (prototype v4, VS-U63).
  varselRegning: 'Varselet før regningsarbeidet settes i gang (punkt 34.4).',
  ingenInnsigelse: 'Ingen innsigelse.',
  ikkeGittEllerForSent: 'Du gjør gjeldende at varselet ikke ble gitt eller kom for sent.',
  gjoerGjeldendeVarsel: 'Varselet ble ikke gitt eller kom for sent',
  // Svaret på varselet som står alene (VS-U77 punkt 31, S-16), og på kravposten med et registrert
  // varsel (VS-U121).
  varseletKomForSent: 'Du gjør gjeldende at varselet kom for sent.',
  gjoerGjeldendeForSent: 'Varselet kom for sent',
  ingenInnsigelseLikevel: 'Ingen innsigelse likevel',
  // VS-U77 punkt 9, 10, 30 og 31: innsigelsen mot varselet for kravposten står fra et tidligere svar.
  varselJustering: 'Varselet om justering av enhetsprisene (punkt 34.3.3).',
  innsigelsenStaar: (b: Brevref, hjemmel: SvarbarVarselhjemmel, ikkeGitt = true) =>
    `Du har gjort gjeldende i ${brevref(b)} at varselet ${innsigelsesordene(hjemmel, ikkeGitt)}.`,
  gjentarInnsigelsen: 'Svaret gjentar innsigelsen.',
  girOppInnsigelsen: 'Du gir opp innsigelsen.',
  girOppInnsigelsenKnapp: 'Gi opp innsigelsen',
  gjentaInnsigelsenKnapp: 'Gjenta innsigelsen',
  // VS-U77 punkt 8 og 30: «i tide» står mot senere kravversjoner.
  varseletITideFoer: (b: Brevref) => `Du har godkjent i ${brevref(b)} at varselet kom i tide.`,
  justeringSpoersmaal: 'Justeringen av enhetsprisene (punkt 34.3.2)',
  // Spørsmålet i et punkt med egen overskrift, i svaret på varselet som står alene.
  justeringSpoersmaalKort: 'Godtar du justeringen av enhetsprisene?',
  godkjennerJustering: 'Godtar justeringen',
  bestriderJustering: 'Bestrider justeringen',
  /** Til høyre på linja med labelen eller spørsmålet over et valgfritt felt (`Valgfri`). */
  valgfri: 'Valgfri',
  // Beløpet står etter tittelen i komponenten, med mono (#1467).
  beloepTittel: 'Vederlagsjustering',
  beloepSpoersmaal: 'Hvor mye av beløpet godkjenner du?',
  kravpostene: 'Kravpostene',
  ettSvarPerPost: 'Ett svar per kravpost. Åpne en kravpost for å svare på den.',
  godkjennAlleFormer: 'Godkjenn fast sum for alle kravpostene',
  godkjennAlle: 'Godkjenn alle beløpene',
  // Med en kravpost etter en beregningsregel (U-9 i BF-14).
  godkjennAlleFormerRegel: 'Godta oppgjørsformen totalentreprenøren krever for alle kravpostene',
  godkjennAlleFormerBlandet: 'Godkjenn fast sum og godta beregningsreglene for alle kravpostene',
  godkjennAlleFaste: 'Godkjenn alle kravpostene med fast sum som tilbudt',
  teTilbyr: (beloep: number, pns?: string) =>
    `Totalentreprenøren tilbyr fast sum, ${kroner(beloep)}${pns ? ` · PNS ${pns}` : ''}`,
  /**
   * Kravposten eller den særskilte posten etter en beregningsregel, med anslaget eller overslaget
   * TE oppgir (KA-U66, OV-U106).
   */
  teKreverRegel: (
    p: Pick<Kravpost, 'oppgjoersform' | 'justert' | 'anslag' | 'kostnadsoverslag' | 'pns'>
  ) => {
    const regel =
      p.oppgjoersform === 'regningsarbeid'
        ? 'regningsarbeid'
        : p.justert
          ? 'justerte enhetspriser'
          : 'kontraktens enhetspriser';
    const opplysning =
      p.oppgjoersform === 'regningsarbeid'
        ? p.kostnadsoverslag !== undefined && `kostnadsoverslag ${kroner(p.kostnadsoverslag)}`
        : p.anslag !== undefined && `anslag ${kroner(p.anslag)}`;
    return `Totalentreprenøren krever ${regel}${opplysning ? `, ${opplysning}` : ''}${p.pns ? ` · PNS ${p.pns}` : ''}`;
  },
  // Posten etter punkt 34.1.3 annet ledd (VS-U5, #2422).
  saerskiltPosten: 'Særskilt vederlagsjustering',
  /** I kravet om tilbud for posten (`tilbudFor`, OV-U106). */
  denSaerskiltePosten: 'den særskilte vederlagsjusteringen',
  begrensetEtikett: 'Beløpet du godkjenner etter begrensningen',
  begrensetHjelp: 'Kan være 0 kr. Det kan ikke være høyere enn beløpet du godkjenner under.',
  godkjennerEtterBegrensningen: (beloep: string) => `godkjenner ${beloep} kr etter begrensningen`,
  manglerSaerskiltITide:
    'Velg om varselet om særskilt vederlagsjustering ble gitt uten ugrunnet opphold.',
  manglerBegrenset: 'Skriv beløpet du godkjenner etter begrensningen.',
  begrensetOver:
    'Beløpet etter begrensningen er høyere enn beløpet du godkjenner under. Endre ett av beløpene.',
  ikkeBesvart: 'Ikke besvart',
  endre: 'Endre',
  svarPaa: 'Svar',
  endrePost: (post: string) => `Endre svaret på ${post}`,
  svarPaaPost: (post: string) => `Svar på ${post}`,
  ferdig: 'Ferdig',
  gjelderHvis: 'Gjelder hvis',
  standpunktetTilFormen: 'standpunktet ditt til oppgjørsformen',
  grunnen: (grunn: Subsidiaergrunn, brev: Brevref) =>
    grunn === 'avslaatt'
      ? `avslaget av forholdet i ${brevref(brev)}`
      : `${innsigelsenOmVarselet('32.2')} (${brevref(brev)})`,
  ikkeFoererFrem: 'ikke fører frem',
  hele: 'Hele beløpet',
  deler: 'Deler av beløpet',
  ingenting: 'Ingenting',
  belopEtikett: 'Beløpet du godkjenner',
  belopHjelp: (krevd: number) => `Mer enn 0 kr og mindre enn ${kroner(krevd)}.`,
  begrunnelse: 'Begrunnelse',
  begrunnelseHjelp:
    'Begrunnelsen står i brevet under punktet den gjelder, og kan vise til et annet punkt.',
  // #2359: ordet brevet bruker (`FORBEHOLDSPUNKTET` i `kjerne/frosset/brevtekst.ts`).
  forbehold: 'Forbehold',
  skrevet: 'Skrevet',
  staarIBrevet: 'Står i brevet',
  ikkeSkrevet: 'Ikke skrevet',
  forholdspunktet: 'Forholdet',
  forbeholdHjelp: 'Skriv forbehold som ikke står andre steder i skjemaet.',
  mangler: 'Dette mangler før brevet kan lages:',
  lagfeil: 'Vi kunne ikke beregne vilkårene for svaret. Prøv å laste saken på nytt.',
  manglerForm: 'Velg oppgjørsformen.',
  manglerJustering: 'Velg om du godtar justeringen av enhetsprisene.',
  manglerBeloep: 'Velg hvor mye av beløpet du godkjenner.',
  manglerDelbeloep: 'Skriv beløpet du godkjenner.',
  /** Med flere kravposter sier meldingen hvilken den gjelder. */
  iPosten: (post: string | null, tekst: string) => (post ? `${post}: ${tekst}` : tekst),
  forkast: 'Forkast utkast',
  behold: 'Behold utkastet',
  /** Hinderet kjernen gir for kravet (`hindrerSvarPaaKravet`). */
  ikkeStoettetHinder: (hinder: string) => `${hinder}. Svaret på det er ikke tilgjengelig ennå.`,
});

/** Varselet byggherren kan svare på alene, med navnet i skjemaene for svaret på det. */
const VARSELNAVNET = {
  '33.4': 'varselet om fristforlengelse',
  '34.1.2': 'varselet om vederlagsjustering',
  '34.1.3': 'varselet om særskilt vederlagsjustering',
  '34.3.3': 'varselet om justering av enhetsprisene',
  '34.4': 'varselet om regningsarbeid',
} as const satisfies Record<SvarbarVarselhjemmel, string>;

/**
 * Ordene for innsigelsen mot varselet, med `ikkeGitt` når innsigelsen etter § 34.4 sier at
 * varselet «ikke ble gitt eller kom for sent», som kjernen leser det (VS-U121).
 */
export const innsigelsesordene = (hjemmel: SvarbarVarselhjemmel, ikkeGitt = true) =>
  hjemmel === '34.4' && ikkeGitt ? 'ikke ble gitt eller kom for sent' : 'kom for sent';

/**
 * Svaret på et varsel som står alene, i vederlaget (G-9 i BF-14, VS-U79, VS-U87 punkt 32) og i
 * fristen (VS-U96 punkt 32).
 */
export const VARSELSVARET = haerdet({
  punktet: (h: SvarbarVarselhjemmel) => `${stor(VARSELNAVNET[h])} (punkt ${h})`,
  ogsaa3412: 'Varselet gjelder også som varsel om vederlagsjustering etter punkt 34.1.2.',
  // #2359: ordene brevet bruker (`TEMAENE_I_SVARET_PAA_VARSELET` i `kjerne/frosset/brevtekst.ts`).
  justeringen: 'Justering av enhetsprisene (punkt 34.3.2)',
  // VS-U77 punkt 31: uten innsigelse trenger byggherren ikke svare.
  manglerInnsigelse:
    'Ingenting å sende. Varselet krever ikke svar. Gjør gjeldende at det kom for sent, eller forkast utkastet.',
  // VS-U110: et svar som bare sier at varselet kom i tide, sendes ikke.
  utenInnsigelse:
    'Ingenting å sende. Byggherren trenger ikke svare når varselet kom i tide. Gjør gjeldende at det kom for sent, eller forkast utkastet.',
  // Handlingen står ved brevet, og brevet og arbeidet står i skjemaet (oppdragsgiver 27.11 i #2500).
  svar: (h: SvarbarVarselhjemmel) => `Svar på ${VARSELNAVNET[h]}`,
  nyttSvar: (h: SvarbarVarselhjemmel) => `Nytt svar på ${VARSELNAVNET[h]}`,
  /** U-8 i BF-37: beskrivelsen under navnet på varselet (VS-U105). Ordene er design. */
  arbeidet: (h: SvarbarVarselhjemmel, arbeid: string) =>
    `${h === '34.3.3' ? 'Justeringen gjelder' : 'Arbeidet varselet gjelder'}: ${arbeid}`,
  // Kortet med svarene fra forrige brev i høyre kolonne i svaret på varselet (VS-U65).
  svareneFoer: (b: Brevref) => `Svarene på kravet i ${brevref(b)}`,
  svareneStaar: 'Disse svarene står som før.',
  endreDem: 'Du sender et nytt svar på kravet hvis du vil endre dem.',
  svaretI: (b: Brevref) => `Svaret i ${brevref(b)}`,
  nyttSvarPaaKravet: 'Nytt svar på kravet',
  // VS-U96 punkt 38 og 39: svaret bare på varslene i vederlagskravet, per kravpost.
  bareVarslene: (poster: number) =>
    poster === 1
      ? 'Du svarer bare på varselet. Svaret gjelder ikke kravet.'
      : 'Du svarer bare på varslene. Svaret gjelder ikke kravet.',
  manglerPost: (poster: number) =>
    poster === 1 ? 'Ta stilling til varselet.' : 'Ta stilling til varselet for minst én kravpost.',
  svarPaaVarslene: 'Svar på varslene i kravet',
  /**
   * Tittelen kjernen gir svaret bare på varslene: varselet for én kravpost, ellers varslene i
   * kravet (`svaretGjelder`).
   */
  tittel: (poster: readonly { id: string; hjemmel: Kravpostvarselhjemmel }[]) =>
    poster.length === 1
      ? SVARTITTEL_PAA_VARSELET[poster[0]!.hjemmel]
      : `Svar på ${
          svaretGjelder({
            spor: 'vederlag',
            bareVarselet: true,
            standpunkter: poster.map((p) => ({ gjelder: p.id })),
          } as unknown as Pick<Svar, 'spor' | 'standpunkter' | 'bareVarselet'>).tittel
        }`,
  nyttSvarPaaVarslene: 'Nytt svar på varslene i kravet',
  // M-5 og U-8 i BF-37: svaret på flere varsler i samme brev, ett svar per varsel (#2451).
  svarPaaVarsleneI: (b: Brevref) => `Svar på varslene i ${brevref(b)}`,
  svarPaaFlere: 'Svar på varslene',
  hvertVarsel:
    'Ett svar per varsel. Har du ingen innsigelse mot et varsel, trenger du ikke svare på det.',
  manglerVarsel: 'Ta stilling til minst ett varsel.',
  /** Ledeteksten kjernen gir forbeholdet når brevet har flere svar (LV-U81). */
  forbeholdFor: (h: SvarbarVarselhjemmel, arbeid?: string) =>
    `Forbehold for svaret på ${VARSELNAVNET[h]}${medBeskrivelsen(h, arbeid || undefined)}`,
});

/**
 * Skjemaet for byggherrens svar på kravet om fristforlengelse (G-4 i BF-20, prototypene
 * `fristsvar.html` og `fristkrav-te.html#svar`). Ordene som er felles med svaret på vederlaget,
 * står i `SKJEMA`.
 */
export const FRISTSVAR = haerdet({
  kravSendt: (d: string, b: Brevref) =>
    b.omtale && b.art === 'registrert'
      ? `Kravet om fristforlengelse står i ${b.omtale}.`
      : `Kravet om fristforlengelse ble sendt ${dato(d)} (${brevref(b)}).`,
  foresporselSpoersmaal: 'Kom svaret på forespørselen om dagene i tide?',
  foresporselITide: 'Svarte i tide',
  foresporselForSent: 'Svarte for sent',
  // VS-U95: i stedet for spørsmålet om svaret kom i tide, og spørsmålet dekker alle tre valgene.
  begrunnelseSpoersmaal: 'Hvordan svarte totalentreprenøren på forespørselen om dagene?',
  begrunnelseIkkeSvar: 'Begrunnelsen er ikke et svar',
  begrunnelseIkkeSvarForklaring: (b: Brevref | null) =>
    `Totalentreprenørens begrunnelse${b ? ` i ${brevref(b)}` : ''} er ikke et svar på forespørselen etter punkt 33.6.2 annet ledd.`,
  // VS-U88, designdelen: «hindret av forholdet» nevner hindringen og årsaken (#3018).
  hindringTittel: 'Hindringen',
  hindringSpoersmaal: 'Er fremdriften hindret av forholdet?',
  hindringHjelp:
    'Svaret gjelder hele kravet. Mener du at fremdriften ikke er hindret for én av fristene, avslår du dagene for den fristen og begrunner det.',
  // Vilkåret i spørsmålet og virkningen i svaret (#3018).
  spesifiseringSpoersmaal: 'Ble kravet spesifisert uten ugrunnet opphold?',
  neiDageneBegrenses: 'Nei, dagene begrenses',
  // Svaret i panelet «Punktene i brevet» før brevet kan lages, uendret i #3018.
  hindret: 'Ja, fremdriften er hindret, og hindringen skyldes forholdet',
  ikkeHindret: 'Nei, fremdriften er ikke hindret, eller hindringen skyldes ikke forholdet',
  spesifisertITide: 'Spesifisert i tide',
  spesifisertForSent: 'Spesifisert for sent',
  dagerTittel: 'Fristforlengelse',
  heleKravetTapt: (hjemmel: '33.4' | '33.6.2') =>
    hjemmel === '33.4'
      ? 'du gjør gjeldende at varselet etter punkt 33.4 kom for sent, og at kravet er tapt for alle fristene'
      : 'du gjør gjeldende at svaret på forespørselen etter punkt 33.6.2 kom for sent, og at kravet er tapt for alle fristene',
  heleKravetIkkeHindret:
    'du legger ikke til grunn at fremdriften er hindret av forholdet, og ingen av fristene forlenges',
  forHeleKravet: (linjer: string[]) => `For hele kravet. ${linjer.map((l) => `${l}.`).join(' ')}`,
  ettSvarPerFrist: 'Ett svar per frist. Åpne en frist for å svare på den.',
  godkjennAlle: 'Godkjenn dagene som krevd for alle fristene',
  teKrever: (n: number) => `Totalentreprenøren krever ${dager(n)}`,
  maatteForstaaEtikett: 'Dagene du måtte forstå at totalentreprenøren hadde krav på',
  maatteForstaaHjelp: (grense: number | undefined) =>
    grense === undefined
      ? 'Høyst like mange dager som du godkjenner.'
      : `Høyst ${dager(grense)}. Det er dagene du godkjenner.`,
  dagerSpoersmaal: 'Hvor mange av dagene godkjenner du?',
  // U-14: når du gjør gjeldende at kravet ble spesifisert for sent.
  dagerSpoersmaalITide: 'Dagene du godkjenner hvis kravet ble spesifisert uten ugrunnet opphold',
  maatteForstaaLinje: (n: number) => `${dager(n)} du måtte forstå`,
  maatteForstaaPerFrist: (linjer: string[]) => `: ${opplistet(linjer)}`,
  // Knapperaden for dagene (#3018). Leselinja og brevet har egne ord.
  alle: 'Alle',
  noen: 'Noen',
  ingen: 'Ingen',
  deldagerEtikett: 'Godkjente dager',
  innsigelsenForesporsel:
    'innsigelsen om at svaret på forespørselen etter punkt 33.6.2 kom for sent',
  standpunktetHindring: 'standpunktet ditt om at fremdriften ikke er hindret av forholdet',
  innsigelsenSpesifisering: 'innsigelsen om at kravet ble spesifisert for sent',
  manglerForesporsel: 'Velg om svaret på forespørselen kom i tide.',
  manglerHindring: 'Velg om fremdriften er hindret av forholdet.',
  manglerSpesifisering: 'Velg om kravet ble spesifisert uten ugrunnet opphold.',
  manglerDager: 'Velg hvor mange av dagene du godkjenner.',
  manglerDeldager: 'Skriv et helt antall dager.',
  ugyldigeDeldager: 'Skriv et positivt helt antall dager.',
  deldagerUtenfor: (krevd: number) =>
    `Totalentreprenøren krever ${dager(krevd)}. Du kan ikke godkjenne flere.`,
  manglerMaatteForstaa:
    'Skriv dagene du måtte forstå at totalentreprenøren hadde krav på, som et helt antall.',
  maatteForstaaHoeyst: (grense: number) => `Skriv høyst ${dager(grense)}.`,
  leselinjeDager: (n: number, krevd: number) =>
    n === 0
      ? 'Avslått'
      : n === krevd
        ? n === 1
          ? '1 dag godkjent'
          : `Alle ${n} dagene godkjent`
        : `${n} av ${dager(krevd)} godkjent`,
});

// Arbeidsvalget 26.10 i #1303, GR-U7, GR-U23, GR-U26 og OV-U45.
export const VIRKNING = haerdet({
  sammenfall: (kravet: 'fristforlengelse' | 'vederlagsjustering') =>
    `Svaret samsvarer med totalentreprenørens krav om ${kravet}. Partene er enige uten at totalentreprenøren må godta svaret.`,
  forbehold:
    'Byggherren har ikke svart på påberopelsen. Byggherren har heller ikke avklart forholdet ved å frafalle pålegget. Standpunktene i svaret gjelder hvis forholdet gir rett til kravet. Enigheten om kravet får ingen virkning hvis totalentreprenøren godtar et avslag på forholdet.',
});

export const HOVEDLINJER = haerdet({
  tittel: BREVSTEG.punktene,
  tom: 'Velg et svar på spørsmålene, så vises standpunktene.',
  alternativer: 'Beløpene er alternativer, ikke tillegg.',
  krevd: (b: number) => `${kroner(b)} krevd`,
  seBrevet: 'Se brevet før sending',
  seHovedlinjene: 'Se hovedlinjene',
  kanIkkeLages: 'Brevet kan ikke lages ennå.',
  beloepUtenfor: (krevd: number) =>
    `Beløpet du godkjenner må være mer enn 0 kr og mindre enn ${kroner(krevd)}.`,
});

export const BREVKONTROLL = haerdet({
  utkast: 'Utkast · ikke sendt',
  tilbake: (hva: string) => `Tilbake til ${hva}`,
  /** «Tilbake til utkastet» etter en lenke til et annet brev i brevkontrollen. */
  utkastet: 'utkastet',
  mottaker: 'Mottaker',
  svarerPaa: 'Svarer på',
  viserTil: 'Viser til',
  svarerPaaBrev: (b: Brevref) => brevrefStor(b),
  datoSettes: 'Settes ved sending',
  /** Virkningen av sendingen, adskilt fra innholdet (oppdragsgiver 06.11, PR 1650). */
  naarDuSender: 'Når du sender',
  akseptOmfatter: 'Totalentreprenørens aksept omfatter hele svaret, også at varselet kom for sent.',
  kontrollert: 'Jeg har kontrollert brevet',
  hvorforIkke: 'Kryss av for at du har kontrollert brevet, så kan du sende.',
  sender: 'Sender …',
  sendSvaret: 'Send til totalentreprenøren',
  sendAksepten: 'Send til byggherren',
});

/** Sikre sendefeil i brevkontrollen (#2188, E-2). */
export const SENDEFEIL = haerdet({
  tittel: 'Brevet ble ikke sendt',
  ingenTilgang: 'Beklager, du har ikke tilgang til å sende brev i saken nå.',
  loggInn: 'Logg inn på nytt i en ny fane',
  /** Svar 6A fra oppdragsgiver 19.11 (#2209): 403 er oftest manglende tilgang, ikke utløpt innlogging. */
  kontaktAdministrator: 'Mangler du tilgang, kontakt den som administrerer prosjektet.',
  serverfeil: 'Beklager, det oppstod en feil hos oss. Utkastet er som før.',
  proevSenere: 'Prøv igjen om litt.',
  seOverBrevet: 'Se over brevet',
  nyttNummer: 'En annen sak fikk nummeret i brevet. Brevet har nå det nye nummeret.',
});

export const USIKKERT_UTFALL = haerdet({
  tittel: 'Vi vet ikke om brevet ble sendt',
  forklaring: 'Brevet sendes ikke to ganger.',
  proevIgjen: 'Prøv å sende igjen',
});

/** Brevet på arket (LV-U102). */
export const BREVET = haerdet({
  /** Eieren av logoen, under avsenderen i bunnteksten i byggherrens brev og logoens alternative tekst. */
  logoensEier: 'Oslo kommune',
});

export const MOTTATT = haerdet({
  fra: (n: number, part: Part, d: string) => `Brev ${n} · ${part} · mottatt ${dato(d)} ${kl(d)}`,
  sendt: (d: string) => `Sendt herfra ${dato(d)} ${kl(d)}.`,
  sendtMerke: (d: string) => `Sendt ${dato(d)} ${kl(d)}`,
  saken: 'saken',
  /** Brevet er sidens, ikke «ditt» (`docs/sprak.md`, «Brevet er sidens»). */
  sendtTil: (mottaker: Part) => `Brevet er sendt til ${PARTEN[mottaker]}.`,
  forkastet: 'Utkastet er forkastet.',
  sakenEndret:
    'Brevet ble ikke sendt, fordi saken er endret siden du åpnet kontrollen av brevet. Se over saken og brevet på nytt før du sender.',
});

/** Ordene i det felles svarskjemaet (`Svarskjema.svelte`). */
export const SVARSKJEMA = haerdet({
  postKolonne: 'Post',
  fristKolonne: 'Frist',
  kravetKolonne: 'Kravet',
  svaretKolonne: 'Svaret, slik det står i brevet',
  /** Den skjulte etiketten for svaret i hver rad, der overskriften står over kolonnen. */
  svaret: 'Svaret',
  forkastTekst:
    'Valgene og begrunnelsene du har skrevet i utkastet, slettes. Det kan ikke gjøres om.',
  kompaktLinje: 'Hovedlinjene og brevkontrollen',
} as const);

/**
 * Spørsmålet om svaret utenfor løsningen i svaret på vederlag eller frist (OV-U45, U-9 og D-10 i
 * BF-08), med ordene fra prototypen `forholdssvar.html`, `#henvisning`.
 */
export const SVARET_UTENFOR = haerdet({
  ikkeBesvart: (b: Brevref) => `Påberopelsen i ${brevref(b)} er ikke besvart.`,
  // Påberopelsen uten brev i tråden har spørsmålet uten brevet.
  ikkeBesvartUten: 'Påberopelsen er ikke besvart.',
  spoersmaalUten: 'Har du allerede svart utenfor løsningen på påberopelsen?',
  // LV-U42: omtalen av registrert korrespondanse har alt datoen den ble sendt.
  spoersmaal: (b: Brevref & { sendt: string | null }) =>
    `Har du allerede svart utenfor løsningen på påberopelsen i ${b.nummer === null && b.omtale ? b.omtale : `${brevref(b)} av ${dato(b.sendt ?? b.registrert)}`}?`,
  hjelp:
    'Brevet får forbeholdet om forholdet hvis du svarer nei. Brevet viser til svaret hvis du svarer ja.',
  // U-9 i BF-08: et svar på en tidligere versjon er ikke et svar på gjeldende versjon.
  hjelpEldre: (gjeldende: Brevref, eldre: Brevref) =>
    `${brevrefStor(gjeldende)} er en oppdatert påberopelse. Et svar på ${brevref(eldre)} blir ikke registrert som svar på ${brevref(gjeldende)}. Svar nei hvis du bare har svart på ${brevref(eldre)}. Brevet får da forbeholdet. Du kan nevne det tidligere svaret under «Forbehold».`,
  nei: (b?: Brevref) => (b ? `Nei, ikke på ${brevref(b)}` : 'Nei'),
  ja: (b?: Brevref) => (b ? `Ja, på ${brevref(b)}` : 'Ja'),
  dokumentet: 'Dokumentet med svaret',
  ikkeLagtTil: 'Et dokument som ikke er lagt til i saken',
  typen: 'Typen dokument',
  typene: { brev: 'Brev', e_post: 'E-post', annet_dokument: 'Annet dokument' },
  datoen: 'Datoen svaret ble sendt',
  identifikasjon: 'Kort beskrivelse av dokumentet',
  identifikasjonHjelp: 'For eksempel hvem som sendte det, og emnet.',
  manglerSvaret: 'Svar på om du allerede har svart utenfor løsningen.',
  manglerDokumentet: 'Velg dokumentet med svaret.',
  manglerTypen: 'Velg typen dokument.',
  manglerDatoen: 'Oppgi datoen svaret ble sendt.',
  manglerIdentifikasjon: 'Oppgi en kort beskrivelse av dokumentet.',
} as const);
