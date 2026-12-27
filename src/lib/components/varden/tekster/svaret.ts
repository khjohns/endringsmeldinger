import { opplistet, PARTEN, stor } from '#kjerne/frosset/brevdeler.ts';
import {
  FEILET_VED_VARSELET,
  medBeskrivelsen,
  VARSELTITTEL_I_TRAADEN,
} from '#kjerne/frosset/ordlyd.ts';
import { dager, kroner } from '#kjerne/frosset/tekst.ts';
import { SVARTITTEL_PAA_VARSELET, svaretGjelder } from '#kjerne/frosset/brevtittel.ts';
import type { Subsidiaergrunn } from '#kjerne/regler/forhold.ts';
import type {
  Innsigelseshjemmel,
  Kravpost,
  Kravpostvarsel,
  Kravpostvarselhjemmel,
  MenerOmVarselet,
  Oppgjoersform,
  Part,
  Svar,
  SvarbarVarselhjemmel,
} from '#kjerne/typer.ts';
import type { InnsigelsenGjaldt } from '#lib/kjernesak/innsigelser.ts';
import type { Innsigelsesvisning } from '../innsigelser';
import type { Endretpost } from '../oppdatertsvar';
import type { Brevref } from '../lesing';
import { BREVSTEG, brevref, brevrefMedDatoen, brevrefStor, formnavn } from './felles';
import { dato, kl, haerdet, oppramset, samlet } from './format';

export { FEILET_VED_VARSELET };

/** Forutsetningen om et sent varsel i svarskjemaene (#2183, G-2). */
export const innsigelsenOmVarselet = haerdet(
  (hjemmel: string, mener: MenerOmVarselet = 'for_sent') =>
    `innsigelsen om at varselet etter punkt ${hjemmel} ${FEILET_VED_VARSELET[mener]}`
);

// LV-U109: innsigelsen mot varselet etter punkt 34.4 med ordene brevet har.
const IKKE_VARSLET = {
  foer: 'totalentreprenøren ikke varslet før arbeidet',
  etter: 'ble igangsatt',
};

/** Bestemmelsene der ordene for innsigelsen er at varselet kom for sent (`innsigelsesordene`). */
const NEVNER_VARSELET: ReadonlySet<Innsigelseshjemmel> = new Set([
  '32.2',
  '33.4',
  '34.1.2',
  '34.1.3',
  '34.3.3',
]);

/**
 * Innsigelsen mot varselet, etter «gjør gjeldende at» og «innsigelsen om at». `post` er kravposten
 * den gjelder, og `henvisning` tar med punktet i NS 8407.
 */
export const innsigelsesordene = (
  hjemmel: Innsigelseshjemmel,
  { post, henvisning = false }: { post?: string; henvisning?: boolean } = {}
) => {
  switch (hjemmel) {
    case '34.4':
      return `${IKKE_VARSLET.foer}${post ? ` med ${post}` : ''} ${IKKE_VARSLET.etter}${henvisning ? ' (punkt 34.4)' : ''}`;
    case '33.6.1':
      return 'kravet ble spesifisert for sent';
    case '33.6.2':
      return `svaret på forespørselen om dagene${henvisning ? ' etter punkt 33.6.2' : ''} kom for sent`;
    default:
      return `varselet${henvisning ? ` etter punkt ${hjemmel}` : ''}${post ? ` for ${post}` : ''} kom for sent`;
  }
};

// Spørsmålet om varselet og nei-svaret med virkningen, per bestemmelse, i svaret på kravet og på
// varselet som står alene (#3016, #3018, #3022).
const UTEN_OPPHOLD = 'Ble det varslet uten ugrunnet opphold?';
const MANGLER_UTEN_OPPHOLD = 'Velg om varselet ble gitt uten ugrunnet opphold.';
const utenOpphold = (nei: string) => ({
  spoersmaal: UTEN_OPPHOLD,
  nei,
  mangler: MANGLER_UTEN_OPPHOLD,
});
const VARSELVALGET: Record<
  SvarbarVarselhjemmel,
  { spoersmaal: string; nei: string; mangler: string }
> = {
  '33.4': utenOpphold('Nei, kravet er tapt'),
  '34.1.2': utenOpphold('Nei, kravet er tapt'),
  '34.1.3': utenOpphold('Nei, påløpte utgifter er tapt'),
  '34.3.3': utenOpphold('Nei, justeringen begrenses'),
  '34.4': {
    spoersmaal: 'Ble det varslet før regningsarbeidet ble satt i gang?',
    nei: 'Nei',
    // Normalsvaret er en setning med en lenke, ikke et spørsmål (system.md).
    mangler: 'Ta stilling til varselet.',
  },
};

type Formen = Oppgjoersform | 'justerte_enhetspriser';
const FORMKNAPP: Record<Formen, string> = {
  tilbud: 'Fast sum',
  enhetspriser: 'Enhetspriser',
  justerte_enhetspriser: 'Justerte enhetspriser',
  regningsarbeid: 'Regningsarbeid',
};

const formnavnet = (m: Formen | null) =>
  m === 'justerte_enhetspriser' ? 'justerte enhetspriser' : formnavn(m);

/** Varselet i vederlaget slik det står etter «innsigelse mot», for ett eller flere varsler. */
const VARSELET_FOR_POSTEN = {
  '34.1.3': 'særskilt vederlagsjustering',
  '34.3.3': 'justering av enhetsprisene',
  '34.4': 'regningsarbeid',
} as const satisfies Record<Kravpostvarsel['hjemmel'], string>;

export const SKJEMA = haerdet({
  overskrift: 'Svar på kravet',
  lesBrevetHer: 'Les brevet',
  lukkBrevet: 'Lukk brevet',
  /** Brevet ved siden av skjemaet er lagt til uten tekst og uten vedlegg (#3066). */
  utenTekst: 'Løsningen har ikke teksten i dette brevet.',
  varselPunktTittel: 'Varselet om vederlagsjustering',
  // Standpunktet til varselet i leselinja og panelet før brevet kan lages (#3021).
  komITide: 'Kom i tide',
  komForSent: 'Kom for sent',
  // Varselet etter punkt 34.1.2 og 34.1.3 annet ledd i svaret på vederlagskravet, og etter punkt
  // 33.4 i svaret på fristkravet: vilkåret i spørsmålet og virkningen i svaret (#3016, #3018).
  varsletUtenOpphold: UTEN_OPPHOLD,
  ja: 'Ja',
  nei: 'Nei',
  neiKravetTapt: VARSELVALGET['34.1.2'].nei,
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
    tidTilVarselet: 'Tid til varselet',
    ikkeOppgitt: 'Ikke oppgitt',
    oppgittI: (b: Brevref) => `oppgitt av totalentreprenøren i ${brevref(b)}`,
    kalenderdager: (n: number) => `${n} kalenderdager`,
  },
  // Oppgjørsformen som knapperad med bare formen, og formen totalentreprenøren har tilbudt eller
  // krevd merket i knappen (#3016).
  formSpoersmaalKort: 'Oppgjørsform',
  formKnapp: (m: Formen) => FORMKNAPP[m],
  krevd: 'krevd',
  tilbudtLest: (beloep: number) => `Fast sum, totalentreprenørens tilbud, ${kroner(beloep)}`,
  krevdLest: (m: Formen) => `${FORMKNAPP[m]}, krevd av totalentreprenøren`,
  heleKnapp: 'Hele',
  // Kravet om spesifisert tilbud under oppgjørsformen; posten står for skjermleseren (#3016).
  krevTilbud: 'Krev spesifisert tilbud',
  tilbudFor: (post: string) => `for ${post}`,
  kravposten: 'kravposten',
  delerKnapp: 'Deler',
  // Svaret på oppgjørsformen, for fast sum og for en beregningsregel (#1756, prototype v3 `#svar`).
  godkjenner: (m: Formen) => `${m === 'tilbud' ? 'Godkjenner' : 'Godtar'} ${formnavnet(m)}`,
  menerForm: (m: Exclude<Formen, 'tilbud'>) => `Mener ${formnavnet(m)}`,
  godkjennerIkkeRegel: (m: Exclude<Formen, 'tilbud'>) => `Godtar ikke ${formnavnet(m)}`,
  kreverTilbudKort: 'krever spesifisert tilbud',
  // Punkt 34.4: normalsvaret er en setning, unntaket en lenke (prototype v4, VS-U63).
  varselRegning: 'Varselet før regningsarbeidet settes i gang (punkt 34.4).',
  ingenInnsigelse: 'Ingen innsigelse.',
  gjoerGjeldende: (hjemmel: SvarbarVarselhjemmel) =>
    `Du gjør gjeldende at ${innsigelsesordene(hjemmel)}.`,
  ikkeVarsletKnapp: 'Totalentreprenøren varslet ikke før arbeidet ble igangsatt',
  ingenInnsigelseLikevel: 'Ingen innsigelse likevel',
  // VS-U77 punkt 9, 10, 30 og 31: innsigelsen mot varselet for kravposten står fra et tidligere svar.
  varselJustering: 'Varselet om justering av enhetsprisene (punkt 34.3.3).',
  /**
   * #3454: med navnet på kravpostene den gjaldt, når den ikke står. `medVarselet` tar med brevet varselet sto i,
   * når innsigelser mot varsler i ulike brev står sammen.
   */
  tidligereInnsigelse: (x: Innsigelsesvisning, medVarselet: boolean) => {
    const { brev, sendt } = x.sist ?? x;
    const du = `Du har gjort gjeldende i ${brevrefMedDatoen(brev, sendt)} at`;
    const kravposter = x.utfall === 'staar' ? '' : oppramset(x.kravposter);
    const varselet = `varselet${medVarselet && x.mot ? ` i ${brevref(x.mot)}` : ''} ${FEILET_VED_VARSELET[x.sist?.mener ?? 'for_sent']}`;
    if (!kravposter) {
      const ordene = NEVNER_VARSELET.has(x.hjemmel) ? varselet : innsigelsesordene(x.hjemmel);
      return { foer: `${du} ${ordene}.`, kravposter, etter: '' };
    }
    return x.hjemmel === '34.4'
      ? { foer: `${du} ${IKKE_VARSLET.foer} med`, kravposter, etter: ` ${IKKE_VARSLET.etter}.` }
      : { foer: `${du} ${varselet} for`, kravposter, etter: '.' };
  },
  /** VS-U137 punkt 5: hvorfor innsigelsen ikke er fylt ut. For en kravpost sier spørsmålet det. */
  innsigelsenGjaldt: ({ utfall, hjemmel, iTideBetyr, kravpost }: Innsigelsesvisning) => {
    if (utfall === 'vises')
      return `Innsigelsen gjelder ikke ${kravpost ?? (hjemmel === '33.6.1' ? 'dette kravet' : hjemmel === '33.6.2' ? 'dette svaret' : 'dette varselet')}.`;
    if (utfall === 'staar' || iTideBetyr === 'gjelder_ikke') return '';
    return `Innsigelsen gjaldt et ${hjemmel === '33.6.1' ? 'tidligere krav' : 'annet varsel'}.`;
  },
  gjentarInnsigelsen: 'Svaret gjentar innsigelsen.',
  girOppInnsigelsen: 'Du gir opp innsigelsen.',
  girOppInnsigelsenKnapp: 'Gi opp innsigelsen',
  gjentaInnsigelsenKnapp: 'Gjenta innsigelsen',
  /** VS-U137 punkt 10 og 12: om innsigelsen for en annen kravpost også gjelder denne. */
  uavklart: {
    /** `varselbrev` er brevet med varselet kravposten viser til nå, når det er et annet enn før. */
    spoersmaal: (post: string, gjaldt: InnsigelsenGjaldt, varselbrev: Brevref | null) =>
      varselbrev
        ? `Gjelder innsigelsen også varselet i ${brevref(varselbrev)}, som ${post} viser til nå?`
        : `Gjelder innsigelsen ${gjaldt === 'annen_kravpost' ? 'også ' : ''}${post}?`,
    ja: (post: string, hjemmel: SvarbarVarselhjemmel, gjaldt: InnsigelsenGjaldt) =>
      hjemmel === '34.4'
        ? `Ja, totalentreprenøren varslet ikke før arbeidet med ${post} ble igangsatt`
        : gjaldt === 'annet_varsel'
          ? 'Ja, dette varselet kom også for sent'
          : `Ja, varselet kom for sent for ${post}`,
    nei: (post: string, gjaldt: InnsigelsenGjaldt) =>
      `Nei, innsigelsen gjelder ikke ${gjaldt === 'annet_varsel' ? 'dette varselet' : post}`,
    mangler: (gjaldt: InnsigelsenGjaldt | undefined) =>
      `Velg om innsigelsen gjelder ${gjaldt === 'annet_varsel' ? 'varselet' : 'kravposten'}.`,
    /** Svaret i et tidligere brev, når byggherren svarer på nytt. */
    gjaldtIkke: (b: Brevref, post: string) =>
      `Du har svart i ${brevref(b)} at innsigelsen ikke gjelder ${post}.`,
  },
  // VS-U77 punkt 8 og 30: «i tide» står mot senere kravversjoner.
  varseletITideFoer: (b: Brevref) => `Du hadde ingen innsigelse mot varselet i ${brevref(b)}.`,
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
  /** Rigg og drift har et beløp og ingen oppgjørsform (OV-U115 punkt 4). */
  teKreverBeloep: (beloep: number) => `Totalentreprenøren krever ${kroner(beloep)}`,
  // OV-U152: kravpostene etter punkt 34.1.3.
  saerskiltPost: {
    produktivitet: 'Særskilt vederlagsjustering for nedsatt produktivitet eller forstyrrelser',
    rigg_og_drift: 'Særskilt vederlagsjustering for rigg, drift og kapitalytelser',
  },
  // VS-U146 punkt 12 og 14: spørsmålet om innsigelsen for varslene ved en kravpost.
  innsigelsenMot: (hjemmel: Kravpostvarsel['hjemmel'], flere: boolean) =>
    `Har du en innsigelse mot ${flere ? 'varslene' : 'varselet'} om ${VARSELET_FOR_POSTEN[hjemmel]} (punkt ${hjemmel})?`,
  /** Overskriften over datoene for varselet etter punkt 34.1.3 i kravposten. */
  datoeneSaerskilt: (flere: boolean) =>
    `${flere ? 'Varslene' : 'Varselet'} om ${VARSELET_FOR_POSTEN['34.1.3']}`,
  /** Navnet på varselet foran den tidligere innsigelsen, når spørsmålet ikke har en egen overskrift. */
  varselSaerskilt: 'Varselet om særskilt vederlagsjustering (punkt 34.1.3).',
  // VS-U167: innsigelsen kan alltid legges til der skjemaet ikke spør.
  leggTilInnsigelse: (hjemmel: string) => `Legg til innsigelse mot varselet etter punkt ${hjemmel}`,
  innsigelsenIkkeVentet: (hjemmel: string) =>
    `Svar bare hvis du mener at totalentreprenøren skulle ha varslet etter punkt ${hjemmel}.`,
  manglerInnsigelsen: (hjemmel: string) =>
    `Svar på om du har en innsigelse mot varselet etter punkt ${hjemmel}.`,
  innsigelsenMaaGjelde: 'Innsigelsen må gjelde minst én kravpost.',
  // VS-U146 punkt 15: varslene innsigelsen gjelder, når kravposten bygger på flere.
  motVarslene: 'Hvilke varsler gjelder innsigelsen?',
  motVarsleneHjelp: 'Innsigelsen gjelder alle varslene hvis du ikke velger noen.',
  varseletGjelder: (gjelder: string | undefined, sted: Brevref) =>
    gjelder ? `${stor(gjelder)} (${brevref(sted)})` : `Varselet i ${brevref(sted)}`,
  // VS-U164 og VS-U165: det som gjelder for kravposten hvis innsigelsen fører frem.
  gjelderIkkePosten: 'Innsigelsen etter punkt 34.1.2 gjelder ikke kravposten',
  hvisForSentEtikett: 'Beløpet du godkjenner hvis innsigelsen etter punkt 34.1.2 fører frem',
  hvisForSentHjelp: (ogsaa3413: boolean) =>
    `Beløpet er 0 kr hvis du ikke skriver noe.${ogsaa3413 ? ' Det gjelder når også innsigelsen etter punkt 34.1.3 fører frem.' : ''}`,
  hvisForSentOver: 'Beløpet er høyere enn det neste beløpet du godkjenner. Endre ett av beløpene.',
  staarIgjenEtikett:
    'Det som står igjen av kravposten hvis innsigelsen etter punkt 34.1.2 fører frem',
  staarIgjenHjelp: 'Kravet i kravposten er tapt hvis du ikke skriver noe.',
  paaloepteUtgifter:
    'Oppgjørsformen gjelder ikke de påløpte utgiftene hvis innsigelsen etter punkt 34.1.3 fører frem.',
  beskrivJusteringen:
    'Beskriv i begrunnelsen hvordan enhetsprisene skal justeres hvis innsigelsen fører frem, for eksempel «1 100 kr per tonn».',
  // VS-U160: justeringen når byggherren mener en annen oppgjørsform.
  hvisJustertSpoersmaal: 'Skal enhetsprisene justeres hvis enhetspriser likevel gjelder?',
  svaretOmJusteringen: 'svaret ditt om justeringen av enhetsprisene',
  manglerHvisJustert: 'Velg om enhetsprisene skal justeres hvis enhetspriser likevel gjelder.',
  /** Linjene i «Punktene i brevet» og i den lukkede kravposten, med ordene brevet har (LV-U109). */
  linjeInnsigelsen: (
    hjemmel: Kravpostvarsel['hjemmel'],
    mener: MenerOmVarselet,
    begrenset?: number
  ) =>
    `Gjør gjeldende at ${
      hjemmel === '34.4'
        ? innsigelsesordene('34.4', { henvisning: true })
        : `varselet etter punkt ${hjemmel} ${FEILET_VED_VARSELET[mener]}`
    }${
      begrenset === undefined ? '' : `. Godkjenner ${kroner(begrenset)} hvis innsigelsen fører frem`
    }`,
  linjeHvisForSent: (
    x: { beloep: number } | { staarIgjen: string } | 'gjelder_ikke' | 'tapt',
    post: string | null
  ) => {
    if (x === 'gjelder_ikke') return `Innsigelsen gjelder ikke ${post ?? 'kravposten'}`;
    const i = post ? `${post}: ` : '';
    const teksten =
      x === 'tapt'
        ? 'kravet er tapt hvis innsigelsen fører frem'
        : 'beloep' in x
          ? `du godkjenner ${kroner(x.beloep)} hvis innsigelsen fører frem`
          : `dette står igjen hvis innsigelsen fører frem: ${x.staarIgjen}`;
    return post ? `${i}${teksten}` : stor(teksten);
  },
  begrensetEtikett: 'Beløpet du godkjenner hvis innsigelsen etter punkt 34.1.3 fører frem',
  begrensetHjelp: 'Kan være 0 kr. Det kan ikke være høyere enn beløpet du godkjenner under.',
  manglerBegrenset: 'Skriv beløpet du godkjenner hvis innsigelsen etter punkt 34.1.3 fører frem.',
  begrensetOver: 'Beløpet er høyere enn beløpet du godkjenner under. Endre ett av beløpene.',
  ikkeBesvart: 'Ikke besvart',
  endre: 'Endre',
  svarPaa: 'Svar',
  endrePost: (post: string) => `Endre svaret på ${post}`,
  svarPaaPost: (post: string) => `Svar på ${post}`,
  ferdig: 'Ferdig',
  gjelderHvis: 'Gjelder hvis',
  subsidiaert: 'Subsidiært',
  /** Under svaret som gjør svarene under subsidiære, med kravposten eller fristen når det bare gjelder én (#3024). */
  svareneUnderSubsidiaere: (gjelder?: string | null) =>
    gjelder ? `Svarene under om ${gjelder} er subsidiære.` : 'Svarene under er subsidiære.',
  standpunktetTilFormen: 'standpunktet ditt til oppgjørsformen',
  grunnen: (grunn: Subsidiaergrunn, brev: Brevref) =>
    grunn === 'avslaatt'
      ? `avslaget av forholdet i ${brevref(brev)}`
      : `innsigelsen mot varselet etter punkt 32.2 (${brevref(brev)})`,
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
  lagfeil: 'Vi kunne ikke beregne vilkårene for svaret.',
  manglerForm: 'Velg oppgjørsformen.',
  manglerJustering: 'Velg om du godtar justeringen av enhetsprisene.',
  manglerBeloep: 'Velg hvor mye av beløpet du godkjenner.',
  manglerDelbeloep: 'Skriv beløpet du godkjenner.',
  /** Med flere kravposter sier meldingen hvilken den gjelder. */
  iPosten: (post: string | null, tekst: string) => (post ? `${post}: ${tekst}` : tekst),
  forkast: 'Forkast utkast',
  behold: 'Behold utkastet',
});

/** Varselet byggherren kan svare på alene, med navnet i skjemaene for svaret på det. */
export const VARSELNAVNET = {
  '33.4': 'varselet om fristforlengelse',
  '34.1.2': 'varselet om vederlagsjustering',
  '34.1.3': 'varselet om særskilt vederlagsjustering',
  '34.3.3': 'varselet om justering av enhetsprisene',
  '34.4': 'varselet om regningsarbeid',
} as const satisfies Record<SvarbarVarselhjemmel, string>;

/**
 * Svaret på et varsel som står alene, i vederlaget (G-9 i BF-14, VS-U79, VS-U87 punkt 32) og i
 * fristen (VS-U96 punkt 32).
 */
export const VARSELSVARET = haerdet({
  punktet: (h: SvarbarVarselhjemmel) => `${stor(VARSELNAVNET[h])} (punkt ${h})`,
  ogsaa3412: 'Varselet gjelder også som varsel om vederlagsjustering etter punkt 34.1.2.',
  // #2359: ordene brevet bruker (`TEMAENE_I_SVARET_PAA_VARSELET` i `kjerne/frosset/brevtekst.ts`).
  justeringen: 'Justering av enhetsprisene (punkt 34.3.2)',
  // VS-U77 punkt 31: uten innsigelse etter punkt 34.4 trenger byggherren ikke svare.
  manglerInnsigelse: `Ingenting å sende. Varselet krever ikke svar. Gjør gjeldende at ${innsigelsesordene('34.4')}, eller forkast utkastet.`,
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
  ettSvarPerFrist: 'Ett svar per frist. Åpne en frist for å svare på den.',
  godkjennAlle: 'Godkjenn alle dagene',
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
  maatteForstaaIFristen: (n: number, frist: string) => `${dager(n)} for ${frist}`,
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

// Arbeidsvalget 26.10 i #1303, GR-U7, GR-U23, GR-U26 og OV-U45. GR-U43: løsningen vet bare hva
// som er registrert (oppdragsgiver 19.12 i #3147).
export const VIRKNING = haerdet({
  sammenfall: (kravet: 'fristforlengelse' | 'vederlagsjustering') =>
    `Svaret samsvarer med totalentreprenørens krav om ${kravet}. Partene er enige uten at totalentreprenøren må godta svaret.`,
  forbehold:
    'Det er ikke registrert svar på påberopelsen. Det er heller ikke registrert at byggherren har frafalt pålegget. Standpunktene i svaret gjelder hvis forholdet gir rett til kravet. Kravet faller bort hvis totalentreprenøren godtar et avslag på forholdet eller en innsigelse etter punkt 32.2.',
});

export const HOVEDLINJER = haerdet({
  tittel: BREVSTEG.punktene,
  tom: 'Velg et svar på spørsmålene, så vises standpunktene.',
  alternativer: 'Beløpene er alternativer, ikke tillegg.',
  krevd: (b: number) => `${kroner(b)} krevd`,
  seBrevet: 'Se brevet før sending',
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
  akseptOmfatterInnsigelsene:
    'Totalentreprenørens aksept omfatter hele svaret, også innsigelsene mot varslene.',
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
  varseletForkastet: 'Utkastet til varselet er forkastet.',
  kravetForkastet: 'Utkastet til kravet er forkastet.',
  svaretForkastet: 'Utkastet til svaret er forkastet.',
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
} as const);

/**
 * Informasjonsflaten og henvisningen til svaret utenfor løsningen i svaret på vederlag eller frist
 * (GR-U43, GR-U44, U-9 og D-10 i BF-08). Ordene i flaten er oppdragsgivers 19.12 (#3141).
 */
export const SVARET_UTENFOR = haerdet({
  ikkeRegistrert: 'Det er ikke registrert svar på påberopelsen.',
  forbeholdet: 'Brevet får et forbehold om at forholdet gir grunnlag for kravet.',
  visTil: 'Vis til et tidligere svar',
  fjern: 'Fjern henvisningen',
  // U-9 i BF-08: feltene nevner brevet for gjeldende versjon.
  henvisningen: (b: Brevref & { sendt: string | null }) =>
    `Vis til svaret du har gitt på påberopelsen i ${brevrefMedDatoen(b, b.sendt ?? b.registrert)}.`,
  henvisningenUten: 'Vis til svaret du har gitt på påberopelsen.',
  // U-9 i BF-08: et svar på en tidligere versjon er ikke et svar på gjeldende versjon.
  hjelpEldre: (gjeldende: Brevref, eldre: Brevref) =>
    `${brevrefStor(gjeldende)} er en oppdatert påberopelse. Et svar på ${brevref(eldre)} er ikke et svar på ${brevref(gjeldende)} i løsningen. Vis ikke til et svar du bare har gitt på ${brevref(eldre)}. Brevet får forbeholdet, og du kan nevne svaret under «Forbehold».`,
  dokumentet: 'Dokumentet med svaret',
  ikkeLagtTil: 'Et dokument som ikke er lagt til i saken',
  typen: 'Typen dokument',
  typene: { brev: 'Brev', e_post: 'E-post', annet_dokument: 'Annet dokument' },
  datoen: 'Datoen svaret ble sendt',
  identifikasjon: 'Kort beskrivelse av dokumentet',
  identifikasjonHjelp: 'For eksempel hvem som sendte det, og emnet.',
  manglerDokumentet: 'Velg dokumentet med svaret.',
  manglerTypen: 'Velg typen dokument.',
  manglerDatoen: 'Oppgi datoen svaret ble sendt.',
  manglerIdentifikasjon: 'Oppgi en kort beskrivelse av dokumentet.',
} as const);

/** Titlene i tråden på et brev med ett varsel om vederlagsjustering (#3092), for datolinja (#3109). */
export const VARSELTITLENE_I_TRAADEN = VARSELTITTEL_I_TRAADEN;

/** Det totalentreprenøren har endret i kravposten eller fristen (U-9 i BF-55). */
export const ENDRET_KRAV = haerdet(({ foer, naa }: Endretpost): string => {
  const siden = 'siden du begynte på svaret.';
  if (!foer)
    return `Totalentreprenøren har lagt til ${naa.form ? 'kravposten' : 'fristen'} ${siden}`;
  const tall = (n: number | null) => (naa.form ? kroner(n ?? 0) : samlet(dager(n ?? 0)));
  const endringen =
    foer.form !== naa.form
      ? `oppgjørsformen fra ${formnavnet(foer.form)} til ${formnavnet(naa.form)}`
      : `kravet fra ${tall(foer.tall)} til ${tall(naa.tall)}`;
  return `Totalentreprenøren har endret ${endringen} ${siden} Se over svaret.`;
});
