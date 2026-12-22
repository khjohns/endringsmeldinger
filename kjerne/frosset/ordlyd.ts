/**
 * Ordlyden tekstlaget deler (#2297, MM-U58): ordene i brevteksten, titlene og linjen for
 * byggherrens standpunkt, som rene funksjoner fra ferdige verdier til tekst. Hva brevet sier, og
 * avvisningene, står i sammensetningen: `brevtekst.ts`, `brevdeler.ts`, `brevtittel.ts`,
 * `linje.ts` og `tekst.ts`. Sporenes egen ordlyd står i `kjerne/spor/<spor>/ordlyd.ts`.
 */

import { PRODUKTIVITET } from '../spor/vederlag/ordlyd.ts';
import type {
  Blankettledd,
  Dokumenttype,
  Hjemmel,
  Korrespondansetype,
  Kravvarselhjemmel,
  Part,
  Spor,
  SvarbarVarselhjemmel,
  Varselhjemmel,
  Vederlagsvarselhjemmel,
} from '../typer.ts';
import type { Setning } from './blankettdeler.ts';

// ---------- Ordene i alle tekstene ----------

/** «1 dag», «12 dager». Brevteksten og meldingen om en senket revisjon bruker samme ord (#628). */
export const dager = (n: number) => `${n} ${n === 1 ? 'dag' : 'dager'}`;

/** Betegnelsene i rekkefølge, med «og» før den siste. */
export const opplistet = (a: string[]) =>
  a.length > 1 ? `${a.slice(0, -1).join(', ')} og ${a.at(-1)}` : a[0];

/** Delene i rekkefølge, med «og» før den siste. */
export function liste(deler: string[]): string {
  return deler.length < 2 ? deler.join('') : `${deler.slice(0, -1).join(', ')} og ${deler.at(-1)}`;
}

/** Skillet foran ledd `i` av `antall` i en oppramsing, som i `liste`. */
export const skillet = (i: number, antall: number): string =>
  i === 0 ? '' : i === antall - 1 ? ' og ' : ', ';

/** Teksten med stor forbokstav. */
export const stor = (t: string) => `${t[0].toUpperCase()}${t.slice(1)}`;

/** Teksten med liten forbokstav. */
export const liten = (t: string) => `${t.charAt(0).toLowerCase()}${t.slice(1)}`;

/** Setningen med punktum, også når den slutter på en forkortelse. */
export const punktum = (t: string) => (t.endsWith('.') ? t : `${t}.`);

/** Hardt mellomrom etter «punkt», «pkt.» og «kl.» foran et tall (svaret 16.11 i #2049). */
export const medHardeMellomrom = (tekst: string): string =>
  tekst.replace(/(?<!\p{L})([Pp]unkt|[Pp]kt\.|[Kk]l\.) (?=\d)/gu, '$1\u00a0');

/** Hele øre som kroner, med mellomrom mellom tusener og øre bare når de finnes: «150 000 kr». */
export function kronerAvOere(oere: bigint): string {
  const abs = oere < 0n ? -oere : oere;
  const gruppert = String(abs / 100n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  const rest = String(abs % 100n).padStart(2, '0');
  return `${oere < 0n ? '−' : ''}${gruppert}${rest === '00' ? '' : `,${rest}`}\u00a0kr`;
}

/** Et beløp i brevet er uten merverdiavgift, og teksten sier det (LV-U4 punkt 2). */
export const medEksMva = (kroner: string) => `${kroner} eks. mva.`;

/** V4 i brevform C: ledeteksten over partens begrunnelse under et punkt med låst tekst. */
export const LEDETEKSTEN_FOR_BEGRUNNELSEN = 'Begrunnelse';

const MAANEDER = [
  'januar',
  'februar',
  'mars',
  'april',
  'mai',
  'juni',
  'juli',
  'august',
  'september',
  'oktober',
  'november',
  'desember',
];

/** Kalenderdagen `åååå-mm-dd` med ord: «2. oktober 2026». */
export function datoMedOrd(kalenderdag: string): string {
  const [aar, maaned, dato] = kalenderdag.split('-');
  return `${Number(dato)}. ${MAANEDER[Number(maaned) - 1]} ${aar}`;
}

/** Parten skrevet fullt ut, midt i en setning i brevet eller en melding (`docs/sprak.md`). */
export const PARTEN: Record<Part, string> = { TE: 'totalentreprenøren', BH: 'byggherren' };

/** Parten med eieform, skrevet fullt ut i brevet (`docs/sprak.md`, LV-U45). */
export const PARTENS: Record<Part, string> = { TE: 'totalentreprenørens', BH: 'byggherrens' };

/**
 * Typen korrespondanse i ubestemt og bestemt form (OV-U79): brevet omtaler den med den ubestemte
 * (LV-U45), og Varden leser begge herfra (kravet 6917380675 i #807).
 */
export const KORRESPONDANSETYPEN: Record<
  Korrespondansetype,
  { ubestemt: string; bestemt: string }
> = {
  brev: { ubestemt: 'brev', bestemt: 'brevet' },
  e_post: { ubestemt: 'e-post', bestemt: 'e-posten' },
  moetereferat: { ubestemt: 'møtereferat', bestemt: 'møtereferatet' },
  // Arbeidsvalget 1 A 16.11 i #807: «dokument» gjelder både et notat og et annet dokument.
  notat: { ubestemt: 'dokument', bestemt: 'dokumentet' },
};

/**
 * Et tidligere brev slik et senere brev omtaler det (LV-U44, LV-U45, oppdragsgiver 04.11 i #1570):
 * med merkingen, eller med parten, typen og datoen for registrert korrespondanse.
 */
export const OMTALEN = {
  medMerking: (merking: string, dato: string) => `brev ${merking} av ${dato}`,
  registrert: (avsender: Part, type: Korrespondansetype, dato: string) =>
    `${PARTENS[avsender]} ${KORRESPONDANSETYPEN[type].ubestemt} av ${dato}`,
  /** GR-U34 punkt 6: dokumentet byggherren oppgir uten å ha lagt det til. */
  oppgitt: (type: Dokumenttype, dato: string) => `${PARTENS.BH} ${DOKUMENTTYPEN[type]} av ${dato}`,
};

/** Dokumenttypene i GR-U34 punkt 6 slik brevet nevner dem. */
const DOKUMENTTYPEN: Record<Dokumenttype, string> = {
  brev: 'brev',
  e_post: 'e-post',
  annet_dokument: 'dokument',
};

/** Beskrivelsen i varselet (VS-U96 punkt 27, VS-U105), med mellomrom foran. Ordlyden er design. */
export const medBeskrivelsen = (hjemmel: Hjemmel, beskrivelse: string | undefined): string =>
  beskrivelse === undefined
    ? ''
    : hjemmel === '34.3.3'
      ? ` («${beskrivelse}»)`
      : ` for arbeidet «${beskrivelse}»`;

/**
 * Etiketten for laget, med ordene i LV-U4 punkt 4: «videre subsidiært» for hvert lag fra det
 * tredje. Lik etikett betyr ikke samme lag (OV-U32).
 */
export const etikett = (lag: number): string =>
  lag === 1 ? 'prinsipalt' : lag === 2 ? 'subsidiært' : 'videre subsidiært';

export const VARSELET_ETTER_33_4 = 'varselet etter punkt 33.4';

/** Navnet lagslinjen gir innsigelsen mot et varsel (LV-U79, LV-U34). */
export const varselinnsigelse = (hjemmel: string, post?: string) =>
  `innsigelsen mot varselet etter punkt ${hjemmel}${post ? ` for ${post}` : ''}`;

/** Navnet lagslinjen gir innsigelsen et lag bygger på, etter hva den gjelder (LV-U79, LV-U34). */
export const INNSIGELSEN_MOT = {
  forholdet: 'innsigelsen mot forholdet',
  varselet: varselinnsigelse,
  beregningsregelen: (post: string) => `innsigelsen mot beregningsregelen for ${post}`,
  tilbudet: (post: string) => `innsigelsen mot tilbudet for ${post}`,
} as const;

/**
 * Vilkåret i lagslinjen (LV-U79, LV-U34): innsigelsene i det nærmeste laget foran som rammer
 * standpunktet, med «heller ikke» når standpunktet står i tredje lag eller senere.
 */
export function vilkaaretILagslinjen(
  [foerste, ...resten]: readonly [string, ...string[]],
  hellerIkke: boolean
): string {
  const eller = resten.length
    ? `${[foerste, ...resten.slice(0, -1)].join(', ')} eller ${resten.at(-1)}`
    : foerste;
  if (hellerIkke) return `hvis heller ikke ${eller} fører frem`;
  return resten.length ? `hvis verken ${eller} fører frem` : `hvis ${foerste} ikke fører frem`;
}

const iParentes = (hjemmel: string | undefined) => (hjemmel ? ` (${hjemmel})` : '');
const standpunkter = (til: string | null, flere: boolean) =>
  `${flere ? 'standpunkter' : 'standpunkt'}${til ? ` til ${til}` : ''}`;
/** «Subsidiært» i lag 2 og «videre subsidiært» fra lag 3 (LV-U4 punkt 4), i tall med standpunktene. */
const subsidiaer = (lag: number, flere: boolean) =>
  `${lag > 2 ? 'videre ' : ''}subsidiær${flere ? 'e' : 't'}`;

/** Det byggherren gjør gjeldende kom for sent, i kortform av `VARSELET` i brevteksten (LV-U4 punkt 5). */
export const SENT_I_LINJEN: Record<Hjemmel, string> = {
  '32.2': 'varselet etter punkt 32.2',
  '33.4': VARSELET_ETTER_33_4,
  '33.6.2': 'svaret på forespørselen etter punkt 33.6.2',
  '34.1.2': 'varselet etter punkt 34.1.2',
  '34.1.3': 'varselet etter punkt 34.1.3',
  '34.3.3': 'varselet etter punkt 34.3.3',
  '34.4': 'varselet etter punkt 34.4',
};

/** Kunnskapsdatoen etter § 34.1.3 annet ledd (VS-U86 punkt 12, designdelen i VS-U86). */
export const KUNNSKAPSDATOEN = {
  /** Som leddsetning, i brevene og meldingene. */
  leddsetning: (dato: string) => `å ha blitt klar over at utgiftene ville påløpe ${dato}`,
  /** Som TEs opplysning, ved varselet og i svaret. */
  oppgitt: (leddsetning: string) => `Totalentreprenøren oppgir ${leddsetning}.`,
};

// ---------- Byggeklossene i brevteksten (`brevdeler.ts`) ----------

/** KA-U52 punkt 4, LV-U56: setningen om kravversjonen et krav erstatter. */
export const kravetErstatter = (brevet: string) =>
  `Kravet erstatter ${PARTENS.TE} krav i ${brevet}.`;

/** Varselet gitt før kravet (VS-U55, VS-U51, VS-U53). Ordlyden er design (U-14 i BF-14). */
export const VARSELET_GITT = {
  /** «gitt i», eller med rettingen datoen kommer fra (LV-U83, MM-U63, LV-U92). */
  gittI: (rettetI: string | undefined) => (rettetI ? `ble ifølge ${rettetI} gitt i` : 'ble gitt i'),
  rettet: (brevet: string, dato: string) =>
    ` Totalentreprenøren har i ${brevet} opplyst at varselet ble sendt ${dato}.`,
  /** VS-U51: kravet sier at det er totalentreprenøren som opplyser det. */
  vedlagt: (hva: string, gitt: string, brevet: string, etter: string) =>
    `Totalentreprenøren opplyser at ${liten(hva)} ${gitt} ${brevet}. Brevet er vedlagt.${etter}`,
  iBrevet: (hva: string, gitt: string, brevet: string, etter: string) =>
    `${hva} ${gitt} ${brevet}.${etter}`,
};

// ---------- Linjen for byggherrens standpunkt (`linje.ts`) ----------

/** VS-U81, VS-U119: innsigelsen svaret leses med, står i et tidligere svar. */
export const SOM_FOER = ', som gjort gjeldende i et tidligere svar';

export const LINJENS_ORDLYD = {
  sent: (hjemmel: Hjemmel) => `${SENT_I_LINJEN[hjemmel]} kom for sent`,
  sentFoer: (hjemmel: Hjemmel) => `${SENT_I_LINJEN[hjemmel]} kom for sent${SOM_FOER}`,
  etikettert: (lag: number, tekst: string) => `${etikett(lag)} ${tekst}`,
  linje: (ledd: string[]) => `Byggherrens standpunkt: ${ledd.join(', ')}.`,
};

// ---------- Titlene (`brevtittel.ts`) ----------

export const KRAVTITTEL: Record<Spor, string> = {
  forhold: 'Krav om endring',
  vederlag: 'Krav om vederlagsjustering',
  frist: 'Krav om fristforlengelse',
};

/**
 * Det svaret gjelder: i tittelen, «krav om …», og i overskriften på svaret og i forbeholdet når
 * brevet svarer på flere krav, «kravet om …» (LV-U80, LV-U81). Svaret på et varsel som står alene,
 * nevner varselet (VS-U87 punkt 30–32, VS-U79).
 */
type DetSvaretGjelder = { tittel: string; del: string; overskrift?: string };

export const SVARET_GJELDER: Record<Spor | SvarbarVarselhjemmel, DetSvaretGjelder> = {
  forhold: { tittel: 'forholdet', del: 'forholdet' },
  vederlag: { tittel: 'krav om vederlagsjustering', del: 'kravet om vederlagsjustering' },
  frist: { tittel: 'krav om fristforlengelse', del: 'kravet om fristforlengelse' },
  '34.1.2': { tittel: 'varsel om vederlagsjustering', del: 'varselet om vederlagsjustering' },
  '34.1.3': {
    tittel: 'varsel om særskilt vederlagsjustering',
    del: 'varselet om særskilt vederlagsjustering',
  },
  '34.3.3': {
    tittel: 'varsel om justering av enhetsprisene',
    del: 'varselet om justering av enhetsprisene',
  },
  // Svar 3 A 13.12 i #2764 (`docs/sprak.md`).
  '34.4': {
    tittel: 'varsel før regningsarbeidet settes i gang',
    del: 'varselet om regningsarbeid',
    overskrift: 'varselet før regningsarbeidet settes i gang',
  },
  '33.4': { tittel: 'varsel om fristforlengelse', del: 'varselet om fristforlengelse' },
};

/**
 * VS-U96 punkt 38: svaret bare på varslene etter § 34.3.3 og § 34.4 for flere kravposter i
 * vederlagskravet. Ordlyden er design.
 */
export const VARSLENE_I_VEDERLAGSKRAVET: DetSvaretGjelder = {
  tittel: 'varslene i krav om vederlagsjustering',
  del: 'varslene i kravet om vederlagsjustering',
};

export const UTSAGNSTITTEL = {
  aksept: 'Aksept av svaret',
  trekk: 'Trekk av kravet',
  // #1635, oppdragsgiver 04.12: trekket av forholdet trekker hele saken (KA-U51). Ordlyden er et designvalg.
  trekkAvForholdet: 'Trekk av krav om endringsordre',
  // U-5 og G-6 i BF-48 (VS-U86 punkt 14). Ordlyden er et designvalg.
  kunnskapsdato: 'Når utgiftene etter punkt 34.1.3 ble kjent',
  // U-3 i BF-47 (LV-U25). Ordlyden er et designvalg.
  foresporsel: 'Forespørsel om spesifisert krav',
  // Begrunnelsen etter punkt 33.6.2 annet ledd b (LV-U25, BF-20 steg 6). Ordlyden er et designvalg.
  foresporselssvar: 'Svar på forespørselen om spesifisert krav',
} as const;

/** U-3 i BF-50: tittelen på brevet med rettingen av datoen for et varsel eller et krav. Ordlyden er design. */
export const RETTINGSTITTEL = {
  varsel: 'Sendedatoen for varselet',
  krav: 'Sendedatoen for kravet',
} as const;

/** Navnene på varslene i vederlagskravskjemaet og på enkeltvarslene i tråden (BF-45 U-8, #2360). */
export const VEDERLAGSVARSLENES_NAVN: Record<Vederlagsvarselhjemmel, string> = {
  '34.1.2': 'Varsel om vederlagsjustering',
  '34.1.3': 'Varsel om særskilt vederlagsjustering',
  '34.3.3': 'Varsel om justering av enhetsprisene',
  '34.4': 'Varsel før regningsarbeidet settes i gang',
};

/** Det varselet gjelder, i tittelen i tråden: «Varsel om regningsarbeid» (oppdragsgiver 18.12 i #3092). */
const VARSLET: Record<Varselhjemmel, string> = {
  '32.2': 'forholdet',
  '33.4': 'fristforlengelse',
  '34.1.2': 'vederlagsjustering',
  '34.1.3': 'særskilt vederlagsjustering',
  '34.3.3': 'justering av enhetsprisene',
  '34.4': 'regningsarbeid',
};

/**
 * Tittelen i tråden på et brev med ett varsel om vederlagsjustering. Varselet etter punkt 34.4 har
 * en kort tittel der; navnet ellers står uendret (oppdragsgiver 18.12 i #3092).
 */
export const VARSELTITTEL_I_TRAADEN = {
  '34.1.2': `Varsel om ${VARSLET['34.1.2']}`,
  '34.1.3': `Varsel om ${VARSLET['34.1.3']}`,
  '34.3.3': `Varsel om ${VARSLET['34.3.3']}`,
  '34.4': `Varsel om ${VARSLET['34.4']}`,
} satisfies Record<Vederlagsvarselhjemmel, string>;

export const TITLENES_ORDLYD = {
  /** «Svar på» det svaret eller svarene gjelder (LV-U80, LV-U34). */
  svar: (gjelder: string) => `Svar på ${gjelder}`,
  /** LV-U93: tittelen på brevet med korrigeringen etter punkt 10 i MM-U59. */
  korrigering: (datoenGjelder: string) => `Korrigering av datoen ${datoenGjelder}`,
  /** Tittelen med sakens kode, slik skrivingen fryser den (LV-U27). */
  medSakskode: (tittel: string, sakensKode: string) => `${tittel} i sak ${sakensKode}`,
  /** Svaret på påberopelsen i tittelen i tråden når brevet svarer på flere krav. */
  paaberopelsen: 'påberopelsen',
  svarene: (gjelder: string[]) => gjelder.join(' og '),
  /** Kravene i tittelen på en blankett, med «krav om» én gang. */
  kravene: (gjelder: string[]) => `krav om ${liste(gjelder)}`,
  /** Tittelen i tråden på et brev uten tittel, som bare har varsler. */
  utenTittel: 'Brev',
  /** Det varslene og kravene i sporet gjelder. */
  VARSLET_I_SPORET: {
    forhold: 'forholdet',
    vederlag: 'vederlagsjustering',
    frist: 'fristforlengelse',
  } satisfies Record<Spor, string>,
  VARSLET,
  varsler: (varslet: string[]) => `Varsel om ${varslet.join(' og ')}`,
  /** Brevet med flere varsler av samme type, eller varsler av tre eller flere typer (#3092, #3120). */
  flereVarsler: (varslet: string[]) => `Varsler om ${varslet.join(' og ')}`,
};

// ---------- Brevteksten (`brevtekst.ts`) ----------

/** Bestemmelsen varselet er gitt etter; etter OV-U25 gjelder varselet i § 34.1.3 tredje ledd bare annet ledd (LV-U29). */
const VARSLET_ETTER: Record<Kravvarselhjemmel, string> = {
  '33.4': 'NS 8407 punkt 33.4',
  '34.1.2': 'NS 8407 punkt 34.1.2',
  '34.1.3': 'NS 8407 punkt 34.1.3 tredje ledd',
  '34.3.3': 'NS 8407 punkt 34.3.3 første ledd',
  '34.4': 'NS 8407 punkt 34.4',
};

/** TEs eget varsel, slik brevteksten nevner det (LV-U4 punkt 3, OV-U5). */
const VARSEL_OM: Record<Kravvarselhjemmel, string> = {
  '33.4': `om fristforlengelse etter ${VARSLET_ETTER['33.4']}`,
  '34.1.2': `om vederlagsjustering etter ${VARSLET_ETTER['34.1.2']}`,
  '34.1.3': `om særskilt justering for nedsatt produktivitet eller forstyrrelser etter ${VARSLET_ETTER['34.1.3']}`,
  // Ordlyden for varslene etter § 34.3.3 og § 34.4 er design etter VS-U48 (#1663).
  '34.3.3': `om justering av enhetsprisene etter ${VARSLET_ETTER['34.3.3']}`,
  '34.4': `om regningsarbeid etter ${VARSLET_ETTER['34.4']}`,
};

/**
 * VS-U15 og LV-U19: det TE varsler at TE vil kreve. Slås opp ved kallet, fordi ordlyden i
 * vederlaget importerer denne fila.
 */
const vilKreve = (hjemmel: Kravvarselhjemmel): string =>
  ({
    '33.4': 'fristforlengelse',
    '34.1.2': 'justering av vederlaget',
    '34.1.3': `særskilt justering av vederlaget etter annet ledd for ${PRODUKTIVITET}`,
    '34.3.3': 'justering av enhetsprisene',
    '34.4': 'oppgjør som regningsarbeid',
  })[hjemmel];

/** GR-U34 punkt 3 med GR-U33 og GR-U43: forbeholdet, som henvisningen i punkt 6 også har. */
const FORBEHOLDET_FOR_FORHOLDET = [
  'Standpunktene ovenfor gjelder under forutsetning av at forholdet gir grunnlag for kravet.',
] as const;

/** Ordene i brevteksten og byggherrens svar (LV-U4, LV-U34, LV-U41 og vedtakene ved hver nøkkel). */
export const BREVTEKSTENS_ORDLYD = {
  /** Saken med kode og tittel, slik brevene nevner den (LV-U44, KA-U22). */
  sak: (kode: string, tittel: string) => `sak ${kode} («${tittel}»)`,
  /** A4: vedleggene står i teksten med filnavnet. */
  vedlegg: (filnavn: string[]) => `Brevet har vedlegg: ${liste(filnavn.map((f) => `«${f}»`))}.`,
  /** Overskriften på svaret når brevet svarer på flere krav (LV-U80, LV-U34). */
  svardelen: (del: string) => `Svar på ${del}`,
  /** Overskriftene i svaret (KA-U87 punkt 1, OV-U73). */
  forbehold: 'Forbehold',
  oversikt: 'Beløpene',
  /** Ledeteksten foran byggherrens forbehold når brevet svarer på flere krav (LV-U81, KA-U87, GR-U34). */
  forbeholdFor: (del: string, hjemmel: Hjemmel | undefined, arbeid: string | undefined) =>
    `Forbehold for svaret på ${del}${hjemmel ? medBeskrivelsen(hjemmel, arbeid) : ''}:`,
  /** U-6 i BF-37: overskriften på varselet i et brev med flere varsler. Ordlyden er design. */
  varselnavn: {
    '33.4': 'Varsel om fristforlengelse (punkt 33.4)',
    '34.1.2': 'Varsel om vederlagsjustering (punkt 34.1.2)',
    '34.1.3': 'Varsel om særskilt vederlagsjustering (punkt 34.1.3)',
    '34.3.3': 'Varsel om justering av enhetsprisene (punkt 34.3.3)',
    '34.4': 'Varsel før regningsarbeidet settes i gang (punkt 34.4)',
  } satisfies Record<Kravvarselhjemmel, string>,
  /** Temaene i svaret på et varsel som står alene (VS-U96 punkt 30–32). */
  temaetIVarselsvaret: {
    forholdet: 'Forholdet',
    '34.1.2': 'Varselet om vederlagsjustering (punkt 34.1.2)',
    '34.1.3': 'Varselet om særskilt vederlagsjustering (punkt 34.1.3)',
    '34.3.3': 'Varselet om justering av enhetsprisene (punkt 34.3.3)',
    '34.4': 'Varselet før regningsarbeidet settes i gang (punkt 34.4)',
    '33.4': 'Varselet om fristforlengelse (punkt 33.4)',
    justering: 'Justering av enhetsprisene (punkt 34.3.2)',
  },

  // Standpunktet om rettidighet (LV-U4 punkt 5, OV-U28, KA-U64, VS-U77, VS-U87).
  varselet: 'varselet',
  komForSent: 'kom for sent',
  ikkeGittEllerForSent: 'ikke ble gitt eller kom for sent',
  jfInnsigelsen: (brevet: string) => `, jf. innsigelsen i ${brevet}`,
  forPosten: (varselet: string, betegnelse: string) => `${varselet} for ${betegnelse}`,
  omVarselet: (varselet: string, annet: string | null, brevet: string) =>
    `${varselet}${annet === null ? '' : ` (${annet})`} i ${brevet}`,
  omArbeidet: (varselet: string, hjemmel: Hjemmel, arbeid: string | undefined) =>
    `${varselet}${medBeskrivelsen(hjemmel, arbeid)}`,
  gjoerIkkeGjeldende: (om: string, hjemmel?: string) =>
    `byggherren gjør ikke gjeldende at ${om} kom for sent${iParentes(hjemmel)}.`,
  girOpp: (brevet: string, om: string, hjemmel?: string) =>
    `byggherren gir opp innsigelsen i ${brevet} og gjør ikke gjeldende at ${om} kom for sent${iParentes(hjemmel)}.`,
  /** VS-U63: etter § 34.4 er «i tide» at byggherren gir opp innsigelsen. */
  girOppOm: (brevet: string | undefined, om: string, forSent: string, hjemmel?: string) =>
    `byggherren gir opp innsigelsen${brevet ? ` i ${brevet}` : ''} om at ${om} ${forSent}${iParentes(hjemmel)}.`,
  /**
   * «Byggherren gjør gjeldende at `om` kom for sent», med hjemmelen sist i parentes (V8 i brevform C),
   * henvisningen og følgen (#1905 punkt 7, LV-U98 punkt 1). «Videre» står når standpunktet er
   * subsidiært (V13).
   */
  forSent: (
    om: string,
    kom: string,
    jf: string,
    foelgen: string | undefined,
    hjemmel?: string,
    videre = false
  ) =>
    `byggherren gjør${videre ? ' videre' : ''} gjeldende at ${om} ${kom}${iParentes(hjemmel)}${jf}${foelgen ? `, og ${foelgen}` : ''}.`,
  /** LV-U98 punkt 2: «derfor», og «derfor uansett» når en innsigelse foran gjør standpunktet subsidiært (V14). */
  derfor: (uansett: boolean) => (uansett ? 'derfor uansett' : 'derfor'),
  /** V2 i brevform C: varselet står i kravet innledningen viser til. */
  iKravet: 'kravet',
  /** Avslaget av forholdet i samme brev (LV-U98 punkt 3, arbeidsvalget 07.12 i #2737). */
  punktetOvenfor: (nummer: number) => `punkt ${nummer} ovenfor`,
  /**
   * LV-U98 punkt 4 og LV-U85 punkt 2: hvilke standpunkter som er subsidiære, etter innsigelsen som
   * gjør dem det (V13, arbeidsvalget 07.12 i #2737). `til` er posten, eller `null` for hele kravet.
   */
  lagsetning: (til: string | null, flere: boolean, lag: number, derfor: boolean) =>
    `Byggherrens ${standpunkter(til, flere)} nedenfor er ${derfor ? 'derfor ' : ''}${subsidiaer(lag, flere)}.`,

  /** HF-U23 punkt 2: akseptfristen med datoen. Ordlyden er arbeidsvalget 14.11 i #502. */
  akseptfrist: (dato: string) => `Akseptfrist: ${dato}.`,

  /** Innledningen i svaret bare på varselet i kravet (VS-U96 punkt 39). Ordlyden er design. */
  bareVarselet: (kravetOm: string, brevet: string) =>
    `Byggherren svarer bare på varselet i totalentreprenørens krav om ${kravetOm} i ${brevet}. Byggherren har ikke tatt stilling til kravet.`,
  /**
   * VS-U113: innledningen når varselet for en kravpost ble gitt i et annet brev enn kravversjonen.
   * `brevet` er brevet varselet ble gitt i, eller `null` for kravversjonen selv. Ordlyden er design.
   */
  bareVarseletGittI: (
    varslene: readonly (readonly [post: string, brevet: string | null])[],
    kravetOm: string,
    brevet: string
  ) => {
    const deler = varslene.map(
      ([post, brevet]) => `varselet for ${post}, som ble gitt i ${brevet ?? 'kravet'}`
    );
    // Hver del slutter med en leddsetning, så kommaet står også foran «og».
    const opplistet =
      deler.length < 2 ? deler.join('') : `${deler.slice(0, -1).join(', ')}, og ${deler.at(-1)}`;
    return `Byggherren svarer bare på ${opplistet}. Byggherren har ikke tatt stilling til totalentreprenørens krav om ${kravetOm} i ${brevet}.`;
  },
  svarerPaa: (beskrivelse: string) => `Byggherren svarer på ${beskrivelse}.`,
  /** LV-U73: setningene om byggherrens forrige svar, med mellomrom foran. */
  forrigeSvar: (brevet: string) =>
    ` Dette er byggherrens nye svar. Byggherrens forrige svar står i ${brevet}.`,

  /** Punktet «Forholdet» med det byggherren sa i et tidligere brev (OV-U32, MM-U50, LV-U41). */
  forholdetIEtTidligereBrev: {
    prekludert: (brevet: string) =>
      `Byggherren har i ${brevet} gjort gjeldende at totalentreprenørens varsel etter NS 8407 punkt 32.2 kom for sent.`,
    endringsordren: (brevet: string) =>
      `Byggherren har avslått kravet på endringsordre i ${brevet}.`,
    risikoen: (brevet: string) =>
      `Byggherren har i ${brevet} svart at byggherren ikke har risikoen for forholdet.`,
    forholdet: (brevet: string) => `Byggherren har avslått forholdet i ${brevet}.`,
  },

  /** LV-U76, LV-U77 og LV-U49: forbeholdet i forespørselen etter § 33.6.2. */
  foresporselen: {
    /** U-3 i BF-47: overskriften på punktet med forespørselen (oppdragsgiver 15.12, #2654). */
    punkt: 'Forespørselen',
    sentVarsel: (varselet: string, brevetMedVarselet: string, brevetMedInnsigelsen: string) =>
      `at ${varselet} i ${brevetMedVarselet} kom for sent, jf. innsigelsen i ${brevetMedInnsigelsen}`,
    avslaget: {
      endringsordren: 'avslaget av kravet på endringsordre',
      risikoen: 'at byggherren ikke har risikoen for forholdet',
      forholdet: 'avslaget av forholdet',
    },
    jfSvaret: (avslaget: string, brevet: string) => `${avslaget}, jf. svaret i ${brevet}`,
    fastholder: (lag: number, hva: string) =>
      lag === 1
        ? `Byggherren fastholder ${etikett(1)} ${hva}.`
        : `${stor(etikett(lag))} fastholder byggherren ${hva}.`,
    sendesForTilfellet: (flere: boolean) =>
      `Forespørselen sendes for det tilfellet at ${flere ? 'innsigelsene' : 'innsigelsen'} ikke fører frem.`,
  },

  /** GR-U34 punkt 3–5 med GR-U33 og GR-U43: forbeholdet når forholdet er ubesvart. */
  forbeholdetForForholdet: FORBEHOLDET_FOR_FORHOLDET,

  /** GR-U34 punkt 6 med GR-U33: henvisningen til svaret på forholdet gitt utenfor løsningen. */
  henvisningTilSvaret: (paaberopelsen: string, brevet: string, dokumentet: string) => [
    `For byggherrens standpunkt til totalentreprenørens ${paaberopelsen} i ${brevet} vises det til ${dokumentet}.`,
    ...FORBEHOLDET_FOR_FORHOLDET,
    'Henvisningen og forbeholdet endrer ikke byggherrens tidligere meddelte standpunkt til forholdet.',
  ],

  /** Det svaret viser til, med brevet det står i (LV-U4 punkt 7). */
  beskrevet: {
    kravet: (kravetOm: string | undefined, brevet: string) =>
      `${PARTENS.TE} krav${kravetOm ? ` om ${kravetOm}` : ''} i ${brevet}`,
    svaret: (brevet: string) => `byggherrens svar i ${brevet}`,
    varselet: (hjemmel: Kravvarselhjemmel, arbeid: string | undefined, brevet: string) =>
      `${PARTENS.TE} varsel ${VARSEL_OM[hjemmel]}${medBeskrivelsen(hjemmel, arbeid)} i ${brevet}`,
    foresporselssvaret: (brevet: string) =>
      `${PARTENS.TE} svar i ${brevet} på forespørselen etter NS 8407 punkt 33.6.2`,
  },

  /** Utsagnene (LV-U4 punkt 3 og 6–13, VS-U15 og KA-U22 ordrett, MM-U47 punkt 2). */
  varsel: (hjemmel: Kravvarselhjemmel, arbeid: string | undefined, sak: string) =>
    `Totalentreprenøren varsler etter ${VARSLET_ETTER[hjemmel]} at totalentreprenøren vil kreve ${vilKreve(hjemmel)}${medBeskrivelsen(hjemmel, arbeid)} som følge av forholdet i ${sak}.`,
  ogsaaEtter3412: 'Dette er også et varsel om vederlagsjustering etter NS 8407 punkt 34.1.2.',
  /** EO-U54, EO-U55, LV-U84 punkt 1. Ordlyden er design. */
  bestridelse: (utsagn: string[], endringsordre: string, brevet: string) =>
    `Totalentreprenøren bestrider ${liste(utsagn)} i ${endringsordre}, sendt i ${brevet}.`,
  aksept: {
    godtar: (svaretGjelder: string, brevet: string) =>
      `Totalentreprenøren godtar byggherrens svar på ${svaretGjelder} i ${brevet}.`,
    ikkeForholdet: (godtar: string, enigI: string) =>
      `${godtar} Totalentreprenøren er enig i ${enigI}, men ikke i byggherrens standpunkt til forholdet.`,
    etterFristen: (aksept: string, frist: string) =>
      `${aksept} Aksepten er sendt etter akseptfristen ${frist} i byggherrens svar.`,
  },
  trekk: {
    forholdet: (sak: string) =>
      `Totalentreprenøren trekker sitt krav i ${sak}. Trekket er avkall på alle krav i saken, også vederlag og fristforlengelse byggherren har godkjent. Trekket opphever ikke et pålegg, en endringsordre, en utførelsesplikt eller byggherrens rettigheter etter en avtale.`,
    kravet: (kravetOm: string, sak: string, brevet: string, verdi: string) =>
      `Totalentreprenøren trekker kravet om ${kravetOm} i ${sak}, fremsatt i ${brevet} (${verdi}). Trekket er avkall på dette kravet, også det byggherren har godkjent.`,
  },
  /** LV-U18 setning 1, ordrett med saken satt inn. */
  foresporsel: (sak: string) =>
    `Byggherren ber etter NS 8407 punkt 33.6.2 totalentreprenøren angi og begrunne det antall dager totalentreprenøren krever som fristforlengelse som følge av forholdet i ${sak}. Svarer ikke totalentreprenøren, tapes kravet på fristforlengelse. Har totalentreprenøren ikke grunnlag for å beregne kravet, skal totalentreprenøren i stedet begrunne hvorfor grunnlaget ikke foreligger.`,
  /** LV-U18 setning 2. */
  foresporselssvar: (brevet: string) =>
    `Totalentreprenøren svarer på byggherrens forespørsel etter NS 8407 punkt 33.6.2 i ${brevet} at grunnlaget for å beregne kravet ikke foreligger (punkt 33.6.2 annet ledd b).`,
  /** Punkt 10 i samlevedtaket for retting av sendt brev (MM-U59), med henvisningen etter LV-U44. */
  korrigering: (datoenGjelder: string, dato: string, brevet: string, tidligere: string) =>
    `Totalentreprenøren oppgir nå at ${datoenGjelder} ${dato}. I ${brevet} oppga totalentreprenøren ${tidligere}.`,
  /** VS-U86 punkt 14, U-5 i BF-48. */
  kunnskapsdato: {
    oppgirNaa: (leddsetning: string) => `Totalentreprenøren oppgir nå ${leddsetning}.`,
    gjelder: (varselet: string, brevet: string) => `Opplysningen gjelder ${varselet} i ${brevet}.`,
    tidligere: (brevet: string, dato: string) => `I ${brevet} oppga totalentreprenøren ${dato}.`,
  },
  /** Punkt 8 i MM-U59, U-3 og D-9 i BF-50. Ordlyden er design. */
  retting: {
    // Påberopelsen er ikke et krav (`docs/sprak.md`).
    kort: { paaberopelse: 'Påberopelsen', krav: 'Kravet', varsel: 'Varselet' },
    riktig: (kort: string, dato: string) => `Datoen er feil. ${kort} ble sendt ${dato}.`,
    rettetFoer: (brevet: string, omtale: string, dato: string, riktig: string) =>
      `I ${brevet} ble det oppgitt at ${omtale} ble sendt ${dato}. ${riktig}`,
    lagtTil: (
      omtale: string,
      lagtTil: string,
      sendt: string,
      paaberopelse: boolean,
      riktig: string
    ) =>
      `${stor(omtale)} ble lagt til i saken ${lagtTil} med ${sendt} som datoen ${paaberopelse ? 'den' : 'det'} ble sendt. ${riktig}`,
    oppgitt: (omtale: string, brevet: string, sendt: string, riktig: string) =>
      `Totalentreprenøren har oppgitt at ${omtale} i ${brevet} ble sendt ${sendt}. ${riktig}`,
  },
  /** MM-U47 punkt 2 og LV-U53: henvisningen. */
  innlegg: (part: Part, brevet: string) => `${stor(PARTEN[part])} viser til ${brevet}:`,

  /** Opplysningene (LV-U4 punkt 10 og 11). */
  opplysning: {
    sendtEllerMottatt: (varsel: string | undefined, hva: string, dato: string) =>
      `${varsel ? `varselet etter NS 8407 punkt ${varsel} i brevet` : 'brevet'} ble ${hva} ${dato}`,
    endringsordre: (brevet: string | null, oppfylt: boolean) =>
      `${brevet ?? 'brevet'} ${oppfylt ? 'var' : 'ikke var'} en endringsordre etter NS 8407 punkt 31.3`,
    opplyser: (part: Part, opplysningen: string) =>
      `${stor(PARTEN[part])} opplyser at ${opplysningen}.`,
  },
};

// ---------- Endringsordren i en EO-sak (`endringsordretekst` i `brevtekst.ts`) ----------

/** Konsekvensene endringen kan ha, i rekkefølgen i skjemaet (BF-06). */
const KONSEKVENSENE = { sha: 'SHA', kvalitet: 'kvalitet', annet: 'annet' } as const;

/** EO-U49 punkt 17, 19 og 20, og EO-U22. */
export const ENDRINGSORDRENS_ORD = {
  tittel: (sakensKode: string) => `Endringsordre ${sakensKode}`,
  endringen: {
    overskrift: 'Endringen',
    ledetekst: 'Beskrivelse av endringen',
    paalegg:
      'Byggherren pålegger totalentreprenøren endringen som er beskrevet her, etter NS 8407 punkt 31.3.',
  },
  sakene: {
    overskrift: 'Sakene endringsordren omfatter',
    /** En KOE-sak uten kode, fordi den ikke har brev fra løsningen (LV-U47). */
    utenKode: (tittel: string) => `saken «${tittel}»`,
    /** Én setning per sak, med brevet med påberopelsen (LV-U44, LV-U53). */
    omfatter: (sak: string, paaberopelsen: string) =>
      `Endringsordren omfatter ${sak}, påberopt i ${paaberopelsen}.`,
    /** EO-U49 punkt 19. */
    enigIForholdet: (sak: string) =>
      `Byggherren er enig i forholdet i ${sak}, slik endringsordren beskriver og omfatter det.`,
    /**
     * EO-U49 punkt 19 (EO-U47, EO-U22): den faste teksten. Setningen om sporene nevner sporene med en
     * post for saken, og står ikke uten.
     */
    ikkeEnEndring: (sak: string, forholdet: string, sporene: ('vederlag' | 'frist')[]) =>
      `I ${sak} påberoper totalentreprenøren ${forholdet.toLowerCase()}.${
        sporene.length
          ? ` For dette forholdet gjelder endringsordren ${liste(sporene.map((s) => (s === 'vederlag' ? 'vederlagsjustering' : 'fristforlengelse')))}.`
          : ''
      } Endringsordren innebærer ikke at byggherren mener forholdet er en endring.`,
  },
  /** EO-U54: et utsagn i endringsordren omtalt i bestridelsen, og endringsordren. */
  bestridt: {
    endringsordre: (sakensKode: string) => `endringsordre ${sakensKode}`,
    post: (navn: string) => `post ${navn}`,
    avslag: {
      kravpost: (betegnelse: string, sak: string) =>
        `avslaget på kravposten «${betegnelse}» i ${sak}`,
      produktivitet: (sak: string) => `avslaget på kravet om særskilt vederlagsjustering i ${sak}`,
      frist: (sak: string) => `avslaget på kravet om fristforlengelse i ${sak}`,
    },
  },
  /**
   * EO-U49 punkt 39 og 40, EO-U57: det posten eller avslaget erstatter, med KOE-en som bestrider
   * det, og tillegget når det regnes. Ordlyden er design.
   */
  erstatter: {
    post: (navn: string, sakensKode: string) => `${navn} i endringsordre ${sakensKode}`,
    avslag: (sakensKode: string) => `et avslag i endringsordre ${sakensKode}`,
    linje: (hva: 'Posten' | 'Avslaget', utsagn: string[], saker: string[]) =>
      `${hva} erstatter ${liste(utsagn)}, som totalentreprenøren bestrider i ${liste(saker)}.`,
    tillegg: (beloep: string) => `Tillegget mot det posten erstatter, er ${beloep}.`,
    /** EO-U61: tillegget for gruppen, når flere poster eller avslag erstatter. */
    tilleggForGruppen: (utsagn: string[], beloep: string) =>
      `Tillegget samlet for det som erstatter ${liste(utsagn)}, er ${beloep}.`,
    /** EO-U63: fradraget som erstatter, har samme beløp som det bestridte. */
    fradragetStaar: (utsagn: string[]) =>
      `Fradraget i ${liste(utsagn)} står. Dette er ikke et nytt fradrag.`,
  },
  /** EO-U49 punkt 21–24 og 69–70: postene og avslagene, med kravene under posten. */
  poster: {
    overskrift: { vederlag: 'Vederlagsjustering', frist: 'Fristforlengelse' },
    navn: (spor: 'vederlag' | 'frist', n: number) => `${spor === 'vederlag' ? 'V' : 'F'}${n}`,
    oppgjoer: {
      tilbud: 'som fast sum etter NS 8407 punkt 34.2.1',
      enhetspriser: 'etter kontraktens enhetspriser etter NS 8407 punkt 34.3.1',
      justert: 'etter kontraktens enhetspriser, justert etter NS 8407 punkt 34.3.2',
      regningsarbeid: 'som regningsarbeid etter NS 8407 punkt 34.4',
    },
    beloep: (navn: string, beloep: string, oppgjoer: string) => `${navn}: ${beloep} ${oppgjoer}.`,
    utenBeloep: (navn: string, oppgjoer: string) => `${navn}: Gjøres opp ${oppgjoer}.`,
    /** GFK-U37 og GFK-U38: fradraget for det som går ut av kontraktsarbeidet. */
    fradrag: (navn: string, beloep: string | null, oppgjoer: string) =>
      `${navn}: Fradrag ${beloep ? `på ${beloep} ` : ''}for det som går ut av kontraktsarbeidet, ${oppgjoer}.`,
    /** Punkt 24. */
    overslag: (beloep: string) =>
      `Overslaget er ${beloep}. Overslaget er en opplysning og ikke et tilbud.`,
    /** Dagene og fristen for hver frist i posten. Dagene summeres ikke (punkt 26). */
    frist: (navn: string, frister: [number, string][]) =>
      `${navn}: ${liste(frister.map(([n, frist]) => `${dager(n)} for ${frist}`))}.`,
    omtale: (omtale: string) => `Posten gjelder: ${omtale}`,
    svarerPaa: {
      kravpost: (betegnelse: string, sak: string) =>
        `Posten svarer på kravposten «${betegnelse}» i ${sak}.`,
      produktivitet: (sak: string) =>
        `Posten svarer på kravet om særskilt vederlagsjustering i ${sak}.`,
      frist: (sak: string) => `Posten svarer på kravet om fristforlengelse i ${sak}.`,
    },
    /** Punkt 21 og 25: posten gjengir en registrert enighet og viser til brevet. */
    gjengir: (brevet: string) => `Posten gjengir enigheten i ${brevet}.`,
    tilbud: 'Postene er byggherrens tilbud.',
    tilbudUtenomGjengivelsen:
      'Postene er byggherrens tilbud, unntatt en post som gjengir en enighet.',
    /** Punkt 69 og 70, «avslår» etter P5. */
    avslag: {
      kravpost: (betegnelse: string, sak: string) =>
        `Byggherren avslår kravposten «${betegnelse}» i ${sak}.`,
      produktivitet: (sak: string) =>
        `Byggherren avslår kravet om særskilt vederlagsjustering i ${sak}.`,
      frist: (sak: string) => `Byggherren avslår kravet om fristforlengelse i ${sak}.`,
    },
  },
  konsekvenser: {
    overskrift: 'Konsekvenser',
    ledetekst: 'Beskrivelse',
    har: (hva: (keyof typeof KONSEKVENSENE)[]) =>
      `Endringen har konsekvenser for ${liste(hva.map((k) => KONSEKVENSENE[k]))}.`,
    ingen: 'Endringen har ingen konsekvenser for SHA, kvalitet eller annet.',
  },
};

// ---------- Brevblanketten (`blankett.ts` og `blankettdeler.ts`, #3161) ----------

/** Kravene i sporene, slik svaret på forholdet nevner dem (eksempel 3, 5 og 11). */
export const kravenesOmtale = (om: readonly string[]) =>
  `${om.length > 1 ? 'kravene' : 'kravet'} om ${liste([...om])}`;

/**
 * Ordene delene i blanketten har felles. En setning med en henvisning til et brev er delt i leddene,
 * med henvisningen som `L`. Ordlyden er prototypens (`docs/design/prototyper/brevblankett.html`).
 */
export const BLANKETTENS_ORDLYD = {
  /** Hodet, underskriften, vedleggene, kopien og bunnteksten (BL-14–BL-16). */
  hode: {
    eksMva: 'Beløp eks. mva.',
    sak: 'Sak',
    brev: 'Brev',
    dato: 'Dato',
    fra: 'Fra',
    til: 'Til',
    svarerPaa: 'Svarer på',
    gjelder: 'Gjelder',
    vedlegg: 'Vedlegg',
    kopi: 'Kopi',
    kontrakten: (deler: string[]) => deler.join(' · '),
    parten: (organisasjon: string, part: Part) => `${organisasjon} (${PARTEN[part]})`,
    ved: (navn: string) => `v/ ${navn}`,
    underskriftFor: (avsender: string) => `For ${avsender}`,
    arkivsak: (saksnummer: string) => `Arkivsak ${saksnummer}`,
    avsenderlinje: (avsender: string, adresse: string[]) =>
      [avsender, ...(adresse.length ? [adresse.join(', ')] : [])].join(' · '),
    vedlegget: (nummer: number, filnavn: string) => `${nummer} ${filnavn}`,
    paaberopelse: 'påberopelse',
    byggherrensSvar: (gjelder: string) => `byggherrens svar på ${gjelder}`,
    umerketBrev: (avsender: Part, dato: string) => `${PARTEN[avsender]}s brev av ${dato}`,
    merketBrev: (merking: string, dato: string) => `${merking} av ${dato}`,
    i: ' i ',
  },
  /** BL-20: kortformen når brevnummeret er entydig i saken. */
  brevet: (nummer: number, dato: string) => `brev ${nummer} av ${dato}`,
  del: 'del',
  gjelderBareDersom: ' gjelder bare dersom ',
  hvis: (vilkaar: string) => `hvis ${vilkaar}`,
  begrunnelsen: {
    TE: 'Totalentreprenørens begrunnelse',
    BH: 'Byggherrens begrunnelse',
  } satisfies Record<Part, string>,
  forbeholdet: {
    TE: 'Totalentreprenørens forbehold',
    BH: 'Byggherrens forbehold',
  } satisfies Record<Part, string>,
  forbehold: 'Forbehold',
  akseptfrist: 'Akseptfrist',

  forSent: (om: Setning, foer: Blankettledd | null, foelgen?: string): Setning => [
    'Byggherren gjør gjeldende at ',
    ...om,
    ' kom for sent',
    ...(foer === null ? [] : [', jf. innsigelsen i ', foer]),
    `${foelgen === undefined ? '' : `${foer === null ? '' : ','} og ${foelgen}`}.`,
  ],
  girOpp: (foer: Blankettledd, om: Setning): Setning => [
    'Byggherren gir opp innsigelsen i ',
    foer,
    ' og gjør ikke gjeldende at ',
    ...om,
    ' kom for sent.',
  ],
  gjoerIkkeGjeldende: (om: Setning): Setning => [
    'Byggherren gjør ikke gjeldende at ',
    ...om,
    ' kom for sent.',
  ],
  erstatter: (brevet: Blankettledd): Setning => [
    'Kravet erstatter totalentreprenørens krav i ',
    brevet,
    '.',
  ],
  /** LV-U73. */
  forrigeSvar: (brevet: Blankettledd): Setning => [
    'Dette er byggherrens nye svar. Byggherrens forrige svar står i ',
    brevet,
    '.',
  ],

  sammendrag: {
    overskrift: 'Sammendrag',
    del: 'Del',
    /** Kolonnene i svaret (BL-11) og i totalentreprenørens samlede brev (BL-25). */
    kravISvaret: 'Totalentreprenørens krav',
    krav: 'Totalentreprenørens påberopelse og krav',
    svar: 'Byggherrens svar',
  },

  /** Eksempel 12: innsigelsene forespørselen fastholder (LV-U76, LV-U77), med kilden. */
  fastholdt: {
    sentVarsel: (
      svaret: Blankettledd,
      varselbrevet: Blankettledd,
      hjemmel: '32.2' | '33.4'
    ): Setning => [
      'Byggherren fastholder innsigelsen i ',
      svaret,
      ` om at ${hjemmel === '33.4' ? 'varselet om fristforlengelse' : 'varselet'} i `,
      varselbrevet,
      ` kom for sent (punkt ${hjemmel}).`,
    ],
    sendesFor: BREVTEKSTENS_ORDLYD.foresporselen.sendesForTilfellet,
    avslaget: (svaret: Blankettledd, hva: 'endringsordren' | 'risikoen' | 'forholdet'): Setning => [
      `Byggherren fastholder ${hva === 'risikoen' ? 'standpunktet' : 'avslaget'} i `,
      svaret,
      {
        endringsordren: ' av kravet på endringsordre.',
        risikoen: ' om at byggherren ikke har risikoen for forholdet.',
        forholdet: ' av forholdet.',
      }[hva],
    ],
  },
};
