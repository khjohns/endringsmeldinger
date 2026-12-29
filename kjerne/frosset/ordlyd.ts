import type {
  Blankettledd,
  Dokumenttype,
  Hjemmel,
  Korrespondansetype,
  MenerOmVarselet,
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

export const punktnavn = (nummer: number | null) => (nummer === null ? null : `punkt ${nummer}`);

/**
 * Et tidligere brev slik et senere brev omtaler det (LV-U44, LV-U45, oppdragsgiver 04.11 i #1570):
 * med merkingen, eller med parten, typen og datoen for et dokument.
 */
export const OMTALEN = {
  punktIDokument: (navn: string | null, dokument: string) =>
    navn ? `${navn} i ${dokument}` : dokument,
  medMerking: (merking: string, dato: string) => `brev ${merking} av ${dato}`,
  registrert: (avsender: Part | null, type: Korrespondansetype, dato: string) =>
    avsender === null
      ? `${KORRESPONDANSETYPEN[type].bestemt} av ${dato}`
      : `${PARTENS[avsender]} ${KORRESPONDANSETYPEN[type].ubestemt} av ${dato}`,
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
export const KRAVET_ETTER_33_6_1 = 'kravet om antall dager etter punkt 33.6.1';

/** Det byggherren gjør gjeldende kom for sent, i kortform av `VARSELET` i brevteksten (LV-U4 punkt 5). */
export const SENT_I_LINJEN = {
  '33.4': VARSELET_ETTER_33_4,
  '33.6.2': 'svaret på forespørselen etter punkt 33.6.2',
};

/** Det byggherren mener er galt med varselet, etter «varselet etter punkt 32.2» (VS-U146 punkt 14). */
export const FEILET_VED_VARSELET: Record<MenerOmVarselet, string> = {
  for_sent: 'kom for sent',
  mangler: 'mangler',
  for_sent_og_mangler: 'mangler og uansett kom for sent',
};

/**
 * Det samme som leddsetning, der `om` er varselet med brevet det står i, eller `null` når
 * totalentreprenøren ikke har vist til noe varsel. «Mangler» viser ikke til noe brev, for byggherren
 * mener at varselet ikke er gitt.
 */
export const feiletVedVarselet = (mener: MenerOmVarselet, om: Setning | null): Setning => {
  if (om === null) return [`varselet etter punkt 32.2 ${FEILET_VED_VARSELET[mener]}`];
  return {
    for_sent: [...om, ' kom for sent'],
    mangler: ['varselet etter punkt 32.2 mangler'],
    for_sent_og_mangler: [
      'varselet etter punkt 32.2 mangler, og at ',
      ...om,
      ' uansett kom for sent',
    ],
  }[mener];
};

/** Kunnskapsdatoen etter § 34.1.3 annet ledd (VS-U86 punkt 12, designdelen i VS-U86). */
export const KUNNSKAPSDATOEN = {
  /** Som leddsetning, i brevene og meldingene. */
  leddsetning: (dato: string) => `å ha blitt klar over at utgiftene ville påløpe ${dato}`,
  /** Som TEs opplysning, ved varselet og i svaret. */
  oppgitt: (leddsetning: string) => `Totalentreprenøren oppgir ${leddsetning}.`,
};

// ---------- Linjen for byggherrens standpunkt (`linje.ts`) ----------

export const LINJENS_ORDLYD = {
  sent: (hjemmel: keyof typeof SENT_I_LINJEN, mener: MenerOmVarselet = 'for_sent') =>
    `${SENT_I_LINJEN[hjemmel]} ${FEILET_VED_VARSELET[mener]}`,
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
 * Det svaret gjelder: i tittelen, «krav om …», og i forbeholdet når brevet svarer på
 * flere krav, «kravet om …» (LV-U80, LV-U81). Svaret på et varsel som står alene,
 * nevner varselet (VS-U87 punkt 30–32, VS-U79).
 */
type DetSvaretGjelder = { tittel: string; del: string };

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
  },
  '33.6.1': { tittel: 'spesifiseringen av fristkravet', del: 'spesifiseringen av fristkravet' },
  '33.6.2': { tittel: 'totalentreprenørens svar på forespørselen', del: 'svaret på forespørselen' },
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
  // VS-U146 punkt 11. Ordlyden er et designvalg.
  bytte_av_varsel: 'Bytte av varselet etter punkt 32.2',
  retting_av_varseldato: 'Retting av datoen for varselet etter punkt 32.2',
  // VS-U164. Ordlyden er et designvalg.
  viser_til_varsel: 'Henvisning til varselet etter punkt 34.1.2',
  // U-3 i BF-47 (LV-U25). Ordlyden er et designvalg.
  foresporsel: 'Forespørsel om spesifisert krav',
  // Begrunnelsen etter punkt 33.6.2 annet ledd b (LV-U25, BF-20 steg 6). Ordlyden er et designvalg.
  foresporselssvar: 'Svar på forespørselen om spesifisert krav',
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

/** Ordene i brevteksten og byggherrens svar (LV-U4, LV-U34, LV-U41 og vedtakene ved hver nøkkel). */
export const BREVTEKSTENS_ORDLYD = {
  /** Saken med kode og tittel, slik brevene nevner den (LV-U44, KA-U22). */
  sak: (kode: string, tittel: string) => `sak ${kode} («${tittel}»)`,
  /** A4: vedleggene står i teksten med filnavnet. */
  vedlegg: (filnavn: string[]) => `Brevet har vedlegg: ${liste(filnavn.map((f) => `«${f}»`))}.`,
  /** Ledeteksten foran byggherrens forbehold når brevet svarer på flere krav (LV-U81, KA-U87, GR-U34). */
  forbeholdFor: (del: string, hjemmel: Hjemmel | undefined, arbeid: string | undefined) =>
    `Forbehold for svaret på ${del}${hjemmel ? medBeskrivelsen(hjemmel, arbeid) : ''}:`,
  omArbeidet: (varselet: string, hjemmel: Hjemmel, arbeid: string | undefined) =>
    `${varselet}${medBeskrivelsen(hjemmel, arbeid)}`,
  /** LV-U98 punkt 2: «derfor», og «derfor uansett» når en innsigelse foran gjør standpunktet subsidiært (V14). */
  derfor: (uansett: boolean) => (uansett ? 'derfor uansett' : 'derfor'),

  /** LV-U76, LV-U77 og LV-U49: forbeholdet i forespørselen etter § 33.6.2. */
  foresporselen: {
    sendesForTilfellet: (flere: boolean) =>
      `Forespørselen sendes for det tilfellet at ${flere ? 'innsigelsene' : 'innsigelsen'} ikke fører frem.`,
  },
  /** EO-U54, EO-U55, LV-U84 punkt 1. Ordlyden er design. */
  bestridelse: (utsagn: string[], endringsordre: string, brevet: string) =>
    `Totalentreprenøren bestrider ${liste(utsagn)} i ${endringsordre}, sendt i ${brevet}.`,
  aksept: {
    godtar: (svaretGjelder: string, brevet: string) =>
      `Totalentreprenøren godtar byggherrens svar på ${svaretGjelder} i ${brevet}.`,
    forutsetterForholdet: 'Godtakelsen gjelder bare dersom forholdet gir grunnlag for kravet.',
    ikkeForholdet: (godtar: string, enigI: string) =>
      `${godtar} Totalentreprenøren er enig i ${enigI}, men ikke i byggherrens standpunkt til forholdet.`,
    etterFristen: (aksept: string, frist: string) =>
      `${aksept} Aksepten er sendt etter akseptfristen ${frist} i byggherrens svar.`,
    innsigelsen: (
      hjemmel: Hjemmel,
      mener: MenerOmVarselet,
      kilder: { gjelder?: string; sted?: string; dato?: string }[]
    ) => {
      const hva =
        hjemmel === '34.4'
          ? 'merknaden'
          : hjemmel === '32.2'
            ? 'også byggherrens innsigelse'
            : 'innsigelsen';
      const feil =
        hjemmel === '34.4' && mener === 'for_sent'
          ? 'totalentreprenøren ikke varslet før arbeidet ble igangsatt'
          : `${hjemmel === '33.6.2' ? 'svaret på forespørselen' : 'varselet'} ${FEILET_VED_VARSELET[mener]}`;
      return (
        `Totalentreprenøren godtar ${hva} etter punkt ${hjemmel} om at ${feil}.` +
        kilder
          .map(({ gjelder, sted, dato }) => {
            const navn = hjemmel === '34.4' ? 'Merknaden' : 'Innsigelsen';
            const varsel = sted
              ? ` ${navn} gjelder varselet${gjelder ? ` om «${gjelder}»` : ''} i ${sted}.`
              : '';
            return (
              varsel +
              (dato ? ` Byggherren gjorde først ${navn.toLowerCase()} gjeldende ${dato}.` : '')
            );
          })
          .join('')
      );
    },
    kravet: (kravetOm: string, brevet: string) => `kravet om ${kravetOm} i ${brevet}`,
    fallerBort: (kravene: string[]) => `${stor(liste(kravene))} faller bort.`,
    avsluttet: 'Saken er avsluttet.',
    aapen: 'Saken er fortsatt åpen.',
  },
  trekk: {
    bareForholdet: (sak: string) =>
      `Totalentreprenøren trekker påberopelsen av forholdet i ${sak}.`,
    forholdet: (sak: string) =>
      `Totalentreprenøren trekker sitt krav i ${sak}. Trekket er avkall på alle krav i saken, også vederlag og fristforlengelse byggherren har godkjent. Trekket opphever ikke et pålegg, en endringsordre, en utførelsesplikt eller byggherrens rettigheter etter en avtale.`,
    kravet: (kravetOm: string, sak: string, brevet: string, verdi: string) =>
      `Totalentreprenøren trekker kravet om ${kravetOm} i ${sak}, fremsatt i ${brevet} (${verdi}). Trekket er avkall på dette kravet, også det byggherren har godkjent.`,
  },
  /** Punkt 10 i samlevedtaket for retting av sendt brev (MM-U59), med henvisningen etter LV-U44. */
  korrigering: (datoenGjelder: string, dato: string, brevet: string, tidligere: string) =>
    `Totalentreprenøren oppgir nå at ${datoenGjelder} ${dato}. I ${brevet} oppga totalentreprenøren ${tidligere}.`,
  /** Det den forrige datoen gjaldt, når korrigeringen også retter det (VS-U146 punkt 17). */
  gjaldtNoeAnnet: (datoenGjaldt: string, tidligere: string) => `at ${datoenGjaldt} ${tidligere}`,
  /** VS-U86 punkt 14, U-5 i BF-48. */
  kunnskapsdato: {
    oppgirNaa: (leddsetning: string) => `Totalentreprenøren oppgir nå ${leddsetning}.`,
    gjelder: (varselet: string, brevet: string) => `Opplysningen gjelder ${varselet} i ${brevet}.`,
    tidligere: (brevet: string, dato: string) => `I ${brevet} oppga totalentreprenøren ${dato}.`,
  },
  /** MM-U47 punkt 2 og LV-U53: henvisningen. */
  innlegg: (part: Part, brevet: string) => `${stor(PARTEN[part])} viser til ${brevet}:`,
};

/**
 * EO-U73 ledd 2: hva posten, fradraget eller fristen blir, og forskjellen fra det som står.
 * `kilden` sier hvem som mener det, når det ikke er en endringsordre som gjør det.
 */
export const OPPGJOERETS_ORD = {
  kilden: { krav: 'Med kravet', svar: 'Med byggherrens svar' },
  blir: (kilden: string | null, hva: string, verdi: string) =>
    kilden === null ? `${stor(hva)} blir ${verdi}.` : `${kilden} blir ${hva} ${verdi}.`,
  posten: 'posten',
  fradraget: (posten?: string) => (posten ? `fradraget i ${posten}` : 'fradraget'),
  samletFor: (utsagn: string[]) => `det samlede oppgjøret for ${liste(utsagn)}`,
  fristforlengelsen: 'fristforlengelsen',
  etFradrag: (beloep: string) => `et fradrag på ${beloep}`,
  forskjellen: (verdi: string, retning: 'mer' | 'mindre' | 'større') =>
    `Det er ${verdi} ${retning} enn før.`,
  uendret: 'Det er det samme som før.',
  /** EO-U63: et fradrag byggherren fører på nytt med samme beløp. */
  sammeFradrag: 'Det er det samme som før, og ikke et nytt fradrag.',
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
      frist: (sak: string) => `avslaget på kravet om fristforlengelse i ${sak}`,
    },
  },
  /** EO-U73 ledd 1: postene, fradraget eller dagene som står når byggherren avslår kravet. */
  avslagetEndrerIkke: (poster: string[]) => `${liste(poster)} står som før.`,
  /** EO-U49 punkt 39 og 40: det posten erstatter, med KOE-en som bestrider det. */
  erstatter: {
    post: (navn: string, sakensKode: string) => `${navn} i endringsordre ${sakensKode}`,
    avslag: (sakensKode: string) => `et avslag i endringsordre ${sakensKode}`,
    linje: (utsagn: string[], saker: string[]) =>
      `Posten erstatter ${liste(utsagn)}. Totalentreprenøren bestrider det i ${liste(saker)}.`,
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
  maaGodtasPaaNytt: 'Totalentreprenøren må godta dette svaret.',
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
    utarbeidetAv: 'Utarbeidet av',
    godkjentAv: 'Godkjent av',
    /** Underskriveren på én linje, i et brev som ikke er en blankett. */
    underskriveren: (etikett: string, navn: string, stilling: string | null) =>
      `${etikett} ${[navn, ...(stilling ? [stilling] : [])].join(', ')}`,
    elektroniskGodkjent: 'Dokumentet er elektronisk godkjent.',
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

  /** `mente` er det innsigelsen i `foer` gikk ut på (VS-U146 punkt 13). */
  forSent: (
    om: Setning,
    foer: Blankettledd | null,
    foelgen?: string,
    mener: MenerOmVarselet = 'for_sent',
    mente: MenerOmVarselet = mener,
    svar = false
  ): Setning => [
    'Byggherren gjør gjeldende at ',
    ...(mener === 'mangler'
      ? svar
        ? om
        : ['varselet mangler']
      : mener === 'for_sent_og_mangler'
        ? [
            svar ? 'svaret mangler, og at ' : 'varselet mangler, og at ',
            ...om,
            ' uansett kom for sent',
          ]
        : [...om, ' kom for sent']),
    ...(foer === null ? [] : [', jf. innsigelsen i ', foer]),
    ...(foer === null || mente === mener
      ? []
      : [` om at ${svar ? 'svaret' : 'varselet'} ${FEILET_VED_VARSELET[mente]}`]),
    `${foelgen === undefined ? '' : `${foer === null ? '' : ','} og ${foelgen}`}.`,
  ],
  /** `post` er kravposten innsigelsen gis opp for, når den kan gjelde flere (VS-U137 punkt 12). */
  girOpp: (
    foer: Blankettledd,
    om: Setning,
    post?: string,
    mente: MenerOmVarselet = 'for_sent',
    svar = false
  ): Setning => [
    'Byggherren gir opp innsigelsen i ',
    foer,
    `${post === undefined ? '' : ` for ${post}`} og gjør ikke gjeldende at `,
    ...(mente === 'mangler'
      ? [svar ? 'svaret mangler.' : 'varselet mangler.']
      : mente === 'for_sent_og_mangler'
        ? [
            svar ? 'svaret mangler, eller at ' : 'varselet mangler, eller at ',
            ...om,
            ' kom for sent.',
          ]
        : [...om, ' kom for sent.']),
  ],
  /** Frafallet av en innsigelse mot et varsel i vederlaget (VS-U146 punkt 12). */
  girOppMot: (foer: Blankettledd, om: Setning, post?: string): Setning => [
    'Byggherren gir opp innsigelsen i ',
    foer,
    post === undefined ? ' mot ' : ` for ${post} mot `,
    ...om,
    '.',
  ],
  /** VS-U146 punkt 12 og 16. */
  ingenInnsigelse: (hjemmel: string): Setning => [
    `Byggherren har ingen innsigelse mot varselet etter punkt ${hjemmel}.`,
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
    /** Innsigelsen mot varselet etter punkt 32.2, der `om` er som i `feiletVedVarselet`. */
    varsel322: (svaret: Blankettledd, mener: MenerOmVarselet, om: Setning | null): Setning => [
      'Byggherren fastholder innsigelsen i ',
      svaret,
      ' om at ',
      ...feiletVedVarselet(mener, om),
      mener === 'for_sent' && om ? ' (punkt 32.2).' : '.',
    ],
    sentVarsel: (svaret: Blankettledd, varselbrevet: Blankettledd): Setning => [
      'Byggherren fastholder innsigelsen i ',
      svaret,
      ' om at varselet om fristforlengelse i ',
      varselbrevet,
      ' kom for sent (punkt 33.4).',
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

/** Det korte brevet om varselet påberopelsen bygger på (VS-U146 punkt 11). */
export const VARSELENDRINGENES_ORDLYD = {
  kravpostene: (betegnelsene: readonly string[]) =>
    `${betegnelsene.length > 1 ? 'kravpostene' : 'kravposten'} ${betegnelsene.map((p, i) => `${skillet(i, betegnelsene.length)}${p}`).join('')}`,
  varselet: (stedet: string, gjelder?: string) =>
    gjelder ? `varselet om «${gjelder}» i ${stedet}` : stedet,
  /** `fra` er brevet eller dokumentet før byttet, eller `null` når påberopelsen selv var varselet. */
  bytte: (
    til: readonly string[],
    paaberopelsen: string,
    fra: string | null,
    hjemmel = '32.2',
    krav = 'påberopelsen',
    gjelder?: string
  ) =>
    `Totalentreprenøren viser nå til ${til.map((sted, i) => `${skillet(i, til.length)}${sted}`).join('')} som varsel etter punkt ${hjemmel} for ${krav} i ${paaberopelsen}. Tidligere ${fra === null ? `var ${krav} selv varselet${gjelder ? ` om «${gjelder}»` : ''}` : `viste totalentreprenøren til ${fra}`}.`,
  retting: (
    varselet: string,
    dato: string,
    brevet: string,
    tidligere: string,
    hjemmel = '32.2',
    gjelder?: string
  ) =>
    `Totalentreprenøren har i ${brevet} oppgitt at varselet etter punkt ${hjemmel}${gjelder ? ` om «${gjelder}»` : ''} i ${varselet} ble sendt ${tidligere}. Datoen er feil. Varselet ble sendt ${dato}.`,
};
