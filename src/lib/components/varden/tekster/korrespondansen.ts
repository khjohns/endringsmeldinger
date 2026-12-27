import { PARTEN, stor } from '#kjerne/frosset/brevdeler.ts';
import { KORRESPONDANSETYPEN } from '#kjerne/frosset/tekst.ts';
import type {
  Dokumentpunkt,
  Korrespondansetype,
  Part,
  Punktart,
  Sendemaate,
  Spor,
  Varselhjemmel,
} from '#kjerne/typer.ts';
import { SVAR_I_DOKUMENT, VARSEL_ELLER_KRAV_I_DOKUMENT } from '#lib/kontroll/rapport.ts';
import type { Brevet, Rettingen } from '../lesing';
import { GRENSEN_FOR_VEDLEGG, KRAVET, SPORNAVN, VARSELNAVN, brevref, brevrefStor } from './felles';
import type { Korrespondansehva } from './typer';
import { dato, haerdet } from './format';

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
    bestemt: 'dokumentet',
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
};

/**
 * Feltene for et dokument sendt utenfor løsningen, i den felles komponenten `Korrespondansen.svelte`
 * (OV-U150 punkt 2). Ordene følger fristkravet (#2063).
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
  datoHjelp: (hva: Korrespondansehva) =>
    hva === 'korrespondanse'
      ? 'Er noe bare sagt, oppgir du datoen det ble sagt.'
      : 'Datoen avsenderen oppgir. Den settes én gang.',
  dokumentet: (hva: Korrespondansehva) => KORRESPONDANSEORD[hva].dokumentet,
  dokumentetHjelp: (hva: Korrespondansehva) =>
    hva === 'korrespondanse'
      ? // OV-U153.
        `Er noe bare sagt, laster du opp et referat eller et notat. Opptil ${GRENSEN_FOR_VEDLEGG}.`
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

/** Dokumentet en retting gjelder, med beskrivelsen og datoen den ble lagt til (U-12 i BF-49). */
const rettingen = (r: Pick<Rettingen, 'registrert'> & { beskrivelse: string | null }) =>
  `${r.beskrivelse ? `«${r.beskrivelse}»` : 'dokumentet'} (lagt til ${dato(r.registrert)})`;

/** Det en part har sagt i et dokument (OV-U150 punkt 1 og 2). */
export const PUNKTART: Record<Punktart, string> = haerdet({
  varsel: 'Varsel',
  krav: 'Krav',
  svar: 'Svar',
  godtakelse: 'Godtakelse',
  trekk: 'Trekk',
  foresporsel: 'Forespørsel',
  annet: 'Noe annet',
});

/** Skjemaet for et dokument som legges til i saken (OV-U150 punkt 2). */
export const LEGG_TIL = haerdet({
  tittel: 'Legg til dokument',
  tittelPaaNytt: 'Legg til dokumentet på nytt',
  /** U-12 i BF-49: skjemaet er utfylt fra dokumentet det retter. */
  paaNytt: (r: Pick<Rettingen, 'registrert'> & { beskrivelse: string | null }) =>
    `Legges til i stedet for ${rettingen(r)}. Endre det som var feil.`,
  // OV-U150 punkt 1.
  dokumentasjon:
    'Dokumentet er dokumentasjon. Bare et brev endrer det som er krevd, svart og godtatt i saken.',
  avsenderen: 'Hvem har sagt det?',
  avsendere: [
    { verdi: 'TE', tekst: 'Totalentreprenøren' },
    { verdi: 'BH', tekst: 'Byggherren' },
  ] satisfies { verdi: Part; tekst: string }[],
  arten: 'Hva er det?',
  velg: 'Velg',
  arter: (Object.keys(PUNKTART) as Punktart[]).map((verdi) => ({ verdi, tekst: PUNKTART[verdi] })),
  varselet: 'Hvilket varsel?',
  varsler: (Object.keys(VARSELNAVN) as Varselhjemmel[]).map((verdi) => ({
    verdi,
    tekst: `${VARSELNAVN[verdi]} (punkt ${verdi})`,
  })),
  gjelder: 'Hva gjelder det?',
  gjelderValg: [
    ...(Object.keys(SPORNAVN) as Spor[]).map((verdi) => ({ verdi, tekst: SPORNAVN[verdi] })),
    { verdi: 'saken' as const, tekst: 'Hele saken' },
  ],
  svarerPaa: 'Hva svarer det på?',
  ikkeOppgitt: 'Ikke oppgitt',
  punktMangler: {
    avsender: 'Velg hvem som har sagt det.',
    art: 'Velg hva det er.',
    hjemmel: 'Velg hvilket varsel det er.',
  },
  punkt: (n: number) => `Punkt ${n}`,
  /** Det som mangler i ett av flere punkter: «Punkt 2: velg hva det er.» */
  iPunktet: (n: number, tekst: string) =>
    `Punkt ${n}: ${tekst.charAt(0).toLowerCase()}${tekst.slice(1)}`,
  leggTilPunkt: 'Legg til et punkt',
  leggTilPunktHjelp: 'Sier dokumentet flere ting, legger du til ett punkt for hver av dem.',
  fjernPunkt: 'Fjern punktet',
  fjernPunktNavn: (n: number) => `Fjern punktet: punkt ${n}`,
  /** OV-U131: dokumentet motparten har lagt til, som dette kan være. */
  samme: (motparten: Part, hva: Korrespondansehva = 'korrespondanse') =>
    `Har ${PARTEN[motparten]} lagt til ${hva === 'korrespondanse' ? 'dette dokumentet' : KORRESPONDANSEORD[hva].bestemt}?`,
  sammeHjelp: (motparten: Part) =>
    `Velg det hvis ${PARTEN[motparten]} har lagt til det samme. Brevene i saken viser det da én gang med begge datoene.`,
  /** Et dokument uten beskrivelse heter det brevet heter. */
  sammeValg: (b: Brevet) => brevrefStor(b),
  sammeSendt: (b: Brevet) =>
    `Sendt ${dato(b.sendt ?? b.registrert)} ifølge ${PARTEN[b.lagtTilAv]}.`,
  leggTil: 'Legg til',
  avbryt: 'Avbryt',
  lagtTil: 'Dokumentet er lagt til.',
  /** Utkastet av dokumentet, når det har type, avsender og dato. */
  korrespondansetittel: (tittel: string, korrespondansen: string) =>
    `${tittel}: ${korrespondansen}`,
  utkast: 'Utkast · ikke lagt til',
  ikkeLagtTilFeil: 'Dokumentet ble ikke lagt til.',
  mangler: 'Dette mangler før det kan legges til:',
});

/**
 * Dokumentene som ikke er sendt som brev (OV-U150 punkt 4), og ordene som står i stedet for «ikke
 * varslet» og «ikke besvart» når et dokument sier noe annet.
 */
export const DOKUMENTENE = haerdet({
  tittel: 'Ikke sendt som brev',
  om: 'Dette står i dokumenter partene har lagt til. Det endrer ikke utfallet.',
  /** Dokumentet under beskrivelsen: «E-post av 12. oktober 2026, lagt til av byggherren». */
  dokumentet: (b: Pick<Brevet, 'korrespondansetype' | 'sendt' | 'registrert' | 'lagtTilAv'>) =>
    `${b.korrespondansetype ? stor(KORRESPONDANSETYPEN[b.korrespondansetype].ubestemt) : 'Dokument'} av ${dato(b.sendt ?? b.registrert)}, lagt til av ${PARTEN[b.lagtTilAv]}`,
  vis: (tittel: string) => `Vis dokumentet: ${tittel}`,
  /** Det parten har sagt, med bestemmelsen for et varsel og ellers det det gjelder. */
  punktet: (p: Pick<Dokumentpunkt, 'art' | 'hjemmel'>) =>
    p.art === 'varsel' && p.hjemmel ? VARSELNAVN[p.hjemmel] : PUNKTART[p.art],
  gjelder: (p: Pick<Dokumentpunkt, 'spor' | 'hjemmel' | 'gjelder'>) =>
    [
      p.hjemmel ? `punkt ${p.hjemmel}` : p.spor ? KRAVET[p.spor] : 'hele saken',
      ...(p.gjelder ? [p.gjelder] : []),
    ].join(', '),
  fra: (p: Part) => `fra ${PARTEN[p]}`,
  svarerPaa: (b: Brevet | null, d: string) =>
    `svarer på ${b ? (b.nummer === null ? (b.omtale ?? brevref(b)) : brevref(b)) : `et dokument av ${dato(d)}`}`,
  /** Betegnelsen og linja når et dokument sier noe annet enn «ikke varslet» og «ikke besvart». */
  sier: {
    varslet: {
      betegnelse: VARSEL_ELLER_KRAV_I_DOKUMENT,
      linje:
        'Det finnes et dokument med et varsel eller krav fra totalentreprenøren. Det endrer ikke utfallet.',
    },
    besvart: {
      betegnelse: SVAR_I_DOKUMENT,
      linje: 'Det finnes et dokument med et svar fra byggherren. Det endrer ikke utfallet.',
    },
  },
});
