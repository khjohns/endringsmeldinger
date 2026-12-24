import { liste, PARTEN, stor } from '#kjerne/frosset/brevdeler.ts';
import { KORRESPONDANSETYPEN } from '#kjerne/frosset/tekst.ts';
import type {
  Korrespondansetype,
  Kravpostvarselhjemmel,
  Part,
  Sendemaate,
  Spor,
} from '#kjerne/typer.ts';
import type { Brevet, Brevref, Rettingen } from '../lesing';
import { GRENSEN_FOR_VEDLEGG, SPORNAVN, VARSELNAVN, brevref, brevrefStor } from './felles';
import type { Korrespondansehva, Korrespondansekategori } from './typer';
import { dato, haerdet } from './format';
import { RETTING } from './retting';
import { innsigelsesordene } from './svaret';

const KORRESPONDANSEORD: Record<
  Korrespondansehva,
  {
    bestemt: string;
    typen: string;
    typenMangler: string;
    dokumentet: string;
    dokumentMangler: string;
  }
> = {
  korrespondanse: {
    bestemt: 'korrespondansen',
    typen: 'Hva legger du til?',
    typenMangler: 'Velg hva du legger til.',
    dokumentet: 'Dokumentet',
    dokumentMangler: 'Legg ved dokumentet.',
  },
  varsel: {
    bestemt: 'varselet',
    typen: 'Hvordan ble varselet gitt?',
    typenMangler: 'Velg hvordan varselet ble gitt.',
    dokumentet: 'Dokumentet du varslet i',
    dokumentMangler: 'Legg ved dokumentet du varslet i.',
  },
  krav: {
    bestemt: 'kravet',
    typen: 'Hvordan ble kravet sendt?',
    typenMangler: 'Velg hvordan kravet ble sendt.',
    dokumentet: 'Dokumentet med kravet',
    dokumentMangler: 'Legg ved dokumentet med kravet.',
  },
  svar: {
    bestemt: 'svaret',
    typen: 'Hvordan ble svaret sendt?',
    typenMangler: 'Velg hvordan svaret ble sendt.',
    dokumentet: 'Dokumentet med svaret',
    dokumentMangler: 'Legg ved dokumentet med svaret.',
  },
  aksept: {
    bestemt: 'aksepten',
    typen: 'Hvordan ble aksepten sendt?',
    typenMangler: 'Velg hvordan aksepten ble sendt.',
    dokumentet: 'Dokumentet med aksepten',
    dokumentMangler: 'Legg ved dokumentet med aksepten.',
  },
};

/**
 * Korrespondansen sendt utenfor løsningen, i den felles komponenten for varselet, kravet, svaret
 * og aksepten (OV-U79, OV-U80, OV-U98, VS-U34, A1 i #2056). Ordene følger fristkravet (#2063).
 */
export const KORRESPONDANSEN = haerdet({
  typen: (hva: Korrespondansehva) => KORRESPONDANSEORD[hva].typen,
  // G-14 i BF-49: typene og ordene er kjernens, og et notat er «dokument» der (arbeidsvalget 1 A
  // 16.11 i #807), så valget sier at det gjelder begge.
  typer: (Object.keys(KORRESPONDANSETYPEN) as Korrespondansetype[]).map((verdi) => ({
    verdi,
    tekst:
      verdi === 'notat' ? 'Notat eller annet dokument' : stor(KORRESPONDANSETYPEN[verdi].ubestemt),
  })),
  // VS-U129 ved varselet etter punkt 32.2, og VS-U72 ved varsler og krav etter kapittel 33 og 34.
  kapittelB:
    'Etter kapittel B i kontraktsgrunnlaget skal varsel om endring sendes på byggherrens skjema. I prosjekter som bruker byggherrens prosjekthotell, skal skjemaet sendes der. Ellers sendes det per post eller som PDF i e-post til avtalt adresse. En e-post alene eller et møtereferat er ikke nok.',
  sendemaaten: 'Hvordan ble brevet sendt?',
  sendemaater: [
    { verdi: 'post', tekst: 'Per post' },
    { verdi: 'pdf_e_post', tekst: 'Som PDF i e-post' },
    { verdi: 'prosjekthotell', tekst: 'I prosjekthotellet' },
    { verdi: 'annen_maate', tekst: 'På annen måte' },
  ] satisfies { verdi: Sendemaate; tekst: string }[],
  dato: 'Datoen det ble sendt',
  // OV-U80: datoen for varselet settes én gang.
  // U-1 i BF-49: i skjemaet for korrespondanse står setningen om varselet ved varslene.
  datoHjelp: (hva: Korrespondansehva) =>
    hva === 'korrespondanse'
      ? 'Datoen avsenderen oppgir.'
      : 'Datoen avsenderen oppgir. Den settes én gang.',
  dokumentet: (hva: Korrespondansehva) => KORRESPONDANSEORD[hva].dokumentet,
  dokumentetHjelp: (hva: Korrespondansehva) =>
    hva === 'korrespondanse'
      ? `Legges til i saken. Opptil ${GRENSEN_FOR_VEDLEGG}.`
      : `Legges til i saken og ved brevet. Opptil ${GRENSEN_FOR_VEDLEGG}.`,
  dokumentetIkkeEnnaa: 'Dokumentet kan ikke legges ved ennå.',
  beskrivelse: (hva: Korrespondansehva) => `Kort beskrivelse av ${KORRESPONDANSEORD[hva].bestemt}`,
  beskrivelseHjelp: 'Kort, med egne ord.',
  mangler: (hva: Korrespondansehva) => ({
    type: KORRESPONDANSEORD[hva].typenMangler,
    sendemaate: 'Velg hvordan brevet ble sendt.',
    dato: `Oppgi datoen ${KORRESPONDANSEORD[hva].bestemt} ble sendt.`,
    dokument: KORRESPONDANSEORD[hva].dokumentMangler,
    beskrivelse: `Beskriv ${KORRESPONDANSEORD[hva].bestemt}.`,
  }),
});

/** Korrespondansen en retting gjelder, med beskrivelsen og datoen den ble lagt til (U-12 i BF-49). */
const rettingen = (r: Rettingen) =>
  `${r.beskrivelse ? `«${r.beskrivelse}»` : 'korrespondansen'} (lagt til ${dato(r.registrert)})`;

/**
 * Skjemaet for korrespondanse sendt utenfor løsningen og lagt til i saken (OV-U79, OV-U80, OV-U98,
 * prototypen `grunnlagsoversikt.html#reg-skjema`, arbeidsvalget 16.11 i #807).
 */
export const LEGG_TIL = haerdet({
  tittel: 'Legg til korrespondanse',
  tittelPaaNytt: 'Legg til korrespondansen på nytt',
  /** U-12 i BF-49: skjemaet er utfylt fra dokumentasjonen det retter. */
  paaNytt: (r: Rettingen) => `Legges til i stedet for ${rettingen(r)}. Endre det som var feil.`,
  // OV-U80.
  vurderes: 'Dokumentet legges til slik det er. Innholdet vurderes ikke.',
  // U-2 og U-3 i BF-49.
  avsenderen: 'Hvem sendte det?',
  avsendere: [
    { verdi: 'TE', tekst: 'Totalentreprenøren' },
    { verdi: 'BH', tekst: 'Byggherren' },
  ] satisfies { verdi: Part; tekst: string }[],
  avsenderMangler: 'Velg hvem som sendte det.',
  motparten:
    'Du legger til noe motparten har sendt. Det står som dokumentasjon til avsenderen selv sier hva det er.',
  gjelder: 'Gjelder',
  gjelderHjelp: 'Velger du ingen, står det ved saken.',
  kategorien: 'Hva er det etter kontrakten?',
  // #3082: svarene er kategorien i tråden (`merke`), og dokumentasjonen har en forklaring.
  dokumentasjonForklaring: 'For eksempel en avklaring',
  kategorienMangler: 'Velg hva det er etter kontrakten.',
  // OV-U80: løsningen utleder ikke noe av dokumentasjonen.
  // OV-U80: skjemaet åpnes i samme forløp og viser til korrespondansen.
  // U-5 i BF-49 og #2455: varslene i ett brev, også i flere spor.
  varslene: 'Hvilke varsler?',
  varsleneHjelp:
    'Ett varsel per rad, slik dokumentet varslet dem. Varslene er gitt den dagen dokumentet ble sendt.',
  varselnavn: VARSELNAVN,
  /** #3137: en ny rad har ingen bestemmelse før parten velger den. */
  varselIkkeValgt: 'Nytt varsel',
  velgVarselet: 'Velg hva dokumentet varslet.',
  klarOverHjelp: 'Datoen dokumentet oppgir, hvis det oppgir en.',
  neste: {
    krav: 'Kravskjemaet åpnes når du går videre. Det viser til korrespondansen, og du fyller det ut slik kravet står i dokumentet, uten begrunnelsen.',
    svar: 'Svarskjemaet åpnes når du går videre. Det viser til korrespondansen, og du fyller det ut slik svaret står i dokumentet, uten begrunnelsen.',
  },
  /** VS-U74. */
  kravetErVarselet:
    'Et brev som både varsler og krever, legger du til som krav. Kravet gjelder da også som varselet.',
  svaret: 'Hvilket svar godtok du?',
  svaretHjelp: 'Byggherrens svar i saken. Aksepten gjelder fra datoen du oppgir.',
  svaretMangler: 'Velg svaret aksepten gjelder.',
  svaretValg: (b: Brevet) => `${brevrefStor(b)} av ${dato(b.sendt ?? b.registrert)}`,
  /** OV-U131: korrespondansen motparten har lagt til, som denne kan være. */
  samme: (motparten: Part, hva: Korrespondansehva = 'korrespondanse') =>
    `Har ${PARTEN[motparten]} lagt til ${hva === 'korrespondanse' ? 'denne korrespondansen' : KORRESPONDANSEORD[hva].bestemt}?`,
  sammeHjelp: (motparten: Part) =>
    `Velg den hvis ${PARTEN[motparten]} har lagt til det samme. Brevene i saken viser den da én gang med begge datoene.`,
  /** Korrespondanse uten beskrivelse heter det brevet heter. */
  sammeValg: (b: Brevet) => brevrefStor(b),
  sammeSendt: (b: Brevet) =>
    `Sendt ${dato(b.sendt ?? b.registrert)} ifølge ${PARTEN[b.lagtTilAv]}.`,
  leggTil: 'Legg til',
  gaaVidere: 'Gå videre',
  avbryt: 'Avbryt',
  lagtTil: {
    dokumentasjon: 'Korrespondansen er lagt til.',
    varsel: 'Varselet er lagt til.',
    krav: 'Kravet er lagt til.',
    svar: 'Svaret er lagt til.',
    aksept: 'Aksepten er lagt til.',
  },
  /** Linja øverst i krav- og svarskjemaet (OV-U80). */
  fra: (omtale: string) => `Legges til fra ${omtale}.`,
  // OV-U80: løsningen lager ingen brevtekst, og der skjemaet og dokumentet spriker, er
  // dokumentet partens meddelelse.
  fraHjelp:
    'Det lages ingen brevtekst. Der skjemaet og dokumentet spriker, er det dokumentet som er sendt.',
  endre: 'Endre korrespondansen',
  /** Et krav eller svar er bundet til korrespondansen sin, så sporet har ett om gangen (#3334). */
  iGang: (hva: 'krav' | 'svar', korrespondansen: string) =>
    `Du holder på å legge til ${hva}et i ${korrespondansen}. Legg til eller forkast det først. Det du har fylt ut her, blir stående.`,
  tilIGang: { krav: 'Fortsett utkastet til kravet', svar: 'Fortsett utkastet til svaret' },
  /** Kvitteringen når et annet utkast står i sporet. */
  forkastet: (hva: 'krav' | 'svar', korrespondansen: string) =>
    `Utkastet til ${hva}et i ${korrespondansen} er forkastet.`,
  staar: (hva: 'krav' | 'svar', korrespondansen: string) =>
    `Utkastet til ${hva}et i ${korrespondansen} står.`,
  /** Utkastet på siden, med korrespondansen kravet eller svaret står i. */
  utkasttittel: (tittel: string, korrespondansen: string) => `${tittel} i ${korrespondansen}`,
  /** Utkastet av selve korrespondansen, når den har type, avsender og dato. */
  korrespondansetittel: (tittel: string, korrespondansen: string) =>
    `${tittel}: ${korrespondansen}`,
  utkast: 'Utkast · ikke lagt til',
  ikkeLagtTilFeil: 'Korrespondansen ble ikke lagt til.',
  mangler: 'Dette mangler før det kan legges til:',
  leggTilKravet: 'Legg til kravet',
  leggTilSvaret: 'Legg til svaret',
  /** OV-U102. */
  kravUtenforRekken: (spor: Spor) =>
    `Kravet er sendt før totalentreprenørens siste krav om ${SPORNAVN[spor].toLowerCase()}. Det blir ikke gjeldende krav, men kravet om ${SPORNAVN[spor].toLowerCase()} ble først sendt med det.`,
  /** OV-U103. */
  svarUtenforRekken:
    'Svaret er sendt før byggherrens gjeldende svar på kravet. Det blir ikke gjeldende og erstatter ikke det nyere svaret.',
  /** OV-U143, OV-U123 punkt 16. */
  svarPaaBortfalt: (spor: Spor) =>
    spor === 'forhold'
      ? 'Svaret gjelder en påberopelse som ikke står i saken lenger. Det vises med datoen det ble sendt, og er ikke et svar på en ny påberopelse.'
      : 'Svaret gjelder et krav som ikke står i saken lenger. Det vises med datoen det ble sendt, og er ikke et svar på et nytt krav.',
  /** U-10 og U-11 i BF-49: kategorien og merket ved korrespondansen i tråden. */
  merke: {
    dokumentasjon: 'Dokumentasjon',
    varsel: 'Varsel',
    krav: 'Krav',
    svar: 'Svar',
    aksept: 'Aksept',
  } satisfies Record<Korrespondansekategori, string>,
  ikkeFyltUt: 'Skjemaet er ikke fylt ut',
  /** U-12 i BF-49. */
  /** U-7 i BF-49: svaret lagt til der byggherrens innsigelse mot varselet står. */
  somI: (b: Brevref) => `Som i ${brevref(b)}`,
  tausOmVarselet: 'Svaret sier ikke noe om varselet',
  /** #3082: det tredje svaret i knapperaden i et svar lagt til (`Kortsvar`). */
  ikkeOmtalt: 'Ikke omtalt',
  /** VS-U119: svaret lagt til sier ikke noe om spesifiseringen eller svaret på forespørselen. */
  tausOmSpesifiseringen: 'Svaret sier ikke noe om spesifiseringen',
  tausOmForesporselen: 'Svaret sier ikke noe om forespørselen',
  svaretOmVarseletMangler: 'Velg hva svaret sier om varselet.',
  forSentSomFoer: (b: Brevref, hjemmel: Kravpostvarselhjemmel, post?: string) =>
    `Byggherren har gjort gjeldende at ${innsigelsesordene(hjemmel, { post })} (${brevref(b)}).`,
  /** U-15 i BF-49, OV-U120: et eldre krav er varselet for kravposten. */
  // Språkfila, «Varselet i kravet»: hvor varselet ble gitt, ikke at kravet er varselet.
  varseletErEldreKrav: (
    b: Brevref,
    sendt: string | null,
    retting: Brevref | null,
    post?: string
  ) => {
    const datoITeksten = sendt && b.nummer !== null && !retting ? `, sendt ${dato(sendt)}` : '';
    const rettet =
      sendt && retting ? ` ${RETTING.iSvaret({ dato: sendt, brev: retting }, 'kravet')}` : '';
    return `Varselet${post ? ` for ${post}` : ''} ble gitt med kravet i ${brevref(b)}${datoITeksten}.${rettet}`;
  },
  /** U-15 i BF-49: ved det eldre kravet i tråden, i formen fra «Varselet i kravet» i språkfila. */
  varseletGittMedKravet: (poster: readonly string[]) =>
    `Varselet for ${liste([...poster])} ble gitt med dette kravet.`,
  /** U-9 i BF-49: krav- eller svarskjemaet lukkes uten at det er lagt til. */
  avbrudd: {
    tittel: (hva: 'krav' | 'svar') =>
      `Legge til korrespondansen uten ${hva === 'krav' ? 'kravet' : 'svaret'}?`,
    tekst: (hva: 'krav' | 'svar') =>
      `Korrespondansen står da i saken som dokumentasjon, med merket «Skjemaet er ikke fylt ut». Den sier ingenting om ${
        hva === 'krav' ? 'saken' : 'kravet'
      } før du legger den til på nytt som ${hva}.`,
    ja: 'Legg til som dokumentasjon',
    nei: 'Ikke legg til',
    tilbake: 'Tilbake til skjemaet',
    lagtTil: 'Korrespondansen er lagt til som dokumentasjon. Skjemaet er ikke fylt ut.',
  },
  /** OV-U104 og MM-U50 punkt 8. */
  sammeDag: (brev: readonly Brevref[]) =>
    `Sendt samme dag som ${liste([...new Set(brev.map(brevref))])}. Rekkefølgen er ikke kjent. Det er ikke avgjort hvilket brev som kom først, eller hvem som er bundet.`,
});
